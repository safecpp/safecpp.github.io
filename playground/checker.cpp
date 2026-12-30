// The playground's checker: clang's frontend as a library with a C interface,
// built for WebAssembly by build.sh and called from src/playground/worker.js.
//
// It runs what 'clang++ -fsyntax-only' runs: the parser, the semantic analysis
// and the borrow checker. No code generator is linked in, so it can't produce
// or run a program.

#include "clang/Basic/Diagnostic.h"
#include "clang/Basic/DiagnosticOptions.h"
#include "clang/Basic/FileManager.h"
#include "clang/Basic/SourceManager.h"
#include "clang/Frontend/CompilerInstance.h"
#include "clang/Frontend/CompilerInvocation.h"
#include "clang/Frontend/FrontendActions.h"
#include "clang/Frontend/PrecompiledPreamble.h"
#include "clang/Frontend/TextDiagnosticPrinter.h"
#include "clang/Lex/Lexer.h"
#include "llvm/ADT/SmallString.h"
#include "llvm/Support/JSON.h"
#include "llvm/Support/MemoryBuffer.h"
#include "llvm/Support/VirtualFileSystem.h"
#include "llvm/Support/raw_ostream.h"

#include <cstdlib>
#include <list>
#include <memory>
#include <string>
#include <vector>

using namespace clang;

namespace {

constexpr const char MainFile[] = "/example.cpp";

/// The headers, which stay loaded between checks.
llvm::vfs::InMemoryFileSystem &headers() {
  static auto FS =
      llvm::makeIntrusiveRefCnt<llvm::vfs::InMemoryFileSystem>();
  return *FS;
}

/// Records each diagnostic as JSON, and prints it as the compiler does.
class Recorder : public DiagnosticConsumer {
  TextDiagnosticPrinter Printer;
  const LangOptions *LangOpts = nullptr;

public:
  llvm::json::Array Diagnostics;

  Recorder(raw_ostream &OS, DiagnosticOptions &Opts) : Printer(OS, Opts) {}

  void BeginSourceFile(const LangOptions &LO, const Preprocessor *PP) override {
    LangOpts = &LO;
    Printer.BeginSourceFile(LO, PP);
  }
  void EndSourceFile() override {
    Printer.EndSourceFile();
    LangOpts = nullptr;
  }

  void HandleDiagnostic(DiagnosticsEngine::Level Level,
                        const Diagnostic &Info) override {
    DiagnosticConsumer::HandleDiagnostic(Level, Info);
    Printer.HandleDiagnostic(Level, Info);

    llvm::SmallString<128> Message;
    Info.FormatDiagnostic(Message);
    llvm::json::Object D{{"level", levelName(Level)},
                         {"message", llvm::json::fixUTF8(Message)}};
    if (Info.hasSourceManager() && Info.getLocation().isValid())
      addLocation(D, Info);
    Diagnostics.push_back(std::move(D));
  }

private:
  static llvm::StringRef levelName(DiagnosticsEngine::Level Level) {
    switch (Level) {
    case DiagnosticsEngine::Ignored:
    case DiagnosticsEngine::Remark:
    case DiagnosticsEngine::Note:
      return "note";
    case DiagnosticsEngine::Warning:
      return "warning";
    case DiagnosticsEngine::Error:
    case DiagnosticsEngine::Fatal:
      return "error";
    }
    llvm_unreachable("unknown level");
  }

  /// The byte offsets of R in the main file, or false if it is elsewhere.
  bool offsets(const SourceManager &SM, CharSourceRange R, unsigned &Begin,
               unsigned &End) const {
    SourceLocation B = SM.getFileLoc(R.getBegin());
    SourceLocation E = SM.getFileLoc(R.getEnd());
    if (!SM.isWrittenInMainFile(B) || !SM.isWrittenInMainFile(E))
      return false;
    Begin = SM.getFileOffset(B);
    End = SM.getFileOffset(E);
    if (R.isTokenRange() && LangOpts)
      End += Lexer::MeasureTokenLength(E, SM, *LangOpts);
    return Begin <= End;
  }

  void addLocation(llvm::json::Object &D, const Diagnostic &Info) const {
    const SourceManager &SM = Info.getSourceManager();
    SourceLocation Loc = SM.getFileLoc(Info.getLocation());
    PresumedLoc P = SM.getPresumedLoc(Loc);
    if (P.isValid()) {
      D["line"] = P.getLine();
      D["column"] = P.getColumn();
      if (!SM.isWrittenInMainFile(Loc))
        D["file"] = llvm::json::fixUTF8(P.getFilename());
    }

    // What to underline: the range that starts at the location, or else the
    // token there.
    unsigned Begin, End;
    if (!offsets(SM, CharSourceRange::getTokenRange(Loc), Begin, End))
      return;
    for (const CharSourceRange &R : Info.getRanges()) {
      unsigned B, E;
      if (R.isValid() && offsets(SM, R, B, E) && B == Begin && E > End)
        End = E;
    }
    D["begin"] = Begin;
    D["end"] = End;

    llvm::json::Array Edits;
    for (const FixItHint &F : Info.getFixItHints()) {
      unsigned B, E;
      if (F.isNull() || F.InsertFromRange.isValid() ||
          !offsets(SM, F.RemoveRange, B, E))
        return;
      Edits.push_back(llvm::json::Object{
          {"begin", B},
          {"end", E},
          {"text", llvm::json::fixUTF8(F.CodeToInsert)}});
    }
    if (!Edits.empty())
      D["edits"] = std::move(Edits);
  }
};

/// Whether a compilation reports anything, a missing header included: compiling
/// a preamble passes over that one in silence.
class Watcher : public DiagnosticConsumer, public PreambleCallbacks {
  struct Includes : PPCallbacks {
    bool &Reported;
    explicit Includes(bool &Reported) : Reported(Reported) {}
    bool FileNotFound(llvm::StringRef) override {
      Reported = true;
      return false;
    }
  };

public:
  bool Reported = false;

  void HandleDiagnostic(DiagnosticsEngine::Level, const Diagnostic &) override {
    Reported = true;
  }
  std::unique_ptr<PPCallbacks> createPPCallbacks() override {
    return std::make_unique<Includes>(Reported);
  }
};

/// The directives a program starts with, compiled. Most of a check is
/// compiling std2, so programs that start alike share it.
struct Preamble {
  std::string Std;
  PrecompiledPreamble Compiled;
};

/// Returns the compiled start of the program Main, or null if it has none or
/// if compiling it reports anything: a preamble's diagnostics are given only
/// when it is compiled, so such a program is checked as a whole.
const PrecompiledPreamble *
findPreamble(const CompilerInvocation &Invocation, llvm::StringRef Std,
             const llvm::MemoryBuffer &Main,
             llvm::IntrusiveRefCntPtr<llvm::vfs::FileSystem> FS) {
  // The most recently used comes first.
  static std::list<Preamble> Cache;
  constexpr size_t MaxCached = 2;

  PreambleBounds Bounds =
      ComputePreambleBounds(Invocation.getLangOpts(), Main, /*MaxLines=*/0);
  if (Bounds.Size == 0)
    return nullptr;
  for (auto It = Cache.begin(); It != Cache.end(); ++It)
    if (It->Std == Std &&
        It->Compiled.CanReuse(Invocation, Main, Bounds, *FS)) {
      Cache.splice(Cache.begin(), Cache, It);
      return &Cache.front().Compiled;
    }

  DiagnosticOptions Opts;
  Watcher Watch;
  auto Diags = CompilerInstance::createDiagnostics(*FS, Opts, &Watch,
                                                   /*ShouldOwnClient=*/false);
  auto Built = PrecompiledPreamble::Build(
      Invocation, &Main, Bounds, Diags, FS,
      std::make_shared<PCHContainerOperations>(), /*StoreInMemory=*/true,
      /*StoragePath=*/"", Watch);
  if (!Built || Watch.Reported)
    return nullptr;
  while (Cache.size() >= MaxCached)
    Cache.pop_back();
  Cache.push_front(Preamble{Std.str(), std::move(*Built)});
  return &Cache.front().Compiled;
}

std::string check(llvm::StringRef Source, llvm::StringRef Std) {
  std::string StdArg = ("-std=" + Std).str();
  // The frontend arguments the driver passes for this target. The target is
  // 64-bit, so that sizes are the same as on a desktop computer.
  std::vector<const char *> Args = {
      "-triple", "wasm64-unknown-emscripten",
      "-fsyntax-only",
      "-main-file-name", "example.cpp",
      "-resource-dir", "/resource",
      "-internal-isystem", "/include/compat",
      "-internal-isystem", "/include/c++/v1",
      "-internal-isystem", "/resource/include",
      "-internal-isystem", "/include",
      StdArg.c_str(),
      "-fdeprecated-macro",
      "-ferror-limit", "19",
      "-fgnuc-version=4.2.1",
      "-fno-implicit-modules", "-fskip-odr-check-in-gmf",
      "-fcxx-exceptions", "-fexceptions",
      "-x", "c++",
      MainFile};

  auto MainFS = llvm::makeIntrusiveRefCnt<llvm::vfs::InMemoryFileSystem>();
  MainFS->addFile(MainFile, 0, llvm::MemoryBuffer::getMemBufferCopy(Source));
  auto Files = llvm::makeIntrusiveRefCnt<llvm::vfs::OverlayFileSystem>(
      llvm::IntrusiveRefCntPtr<llvm::vfs::FileSystem>(&headers()));
  Files->pushOverlay(MainFS);
  llvm::IntrusiveRefCntPtr<llvm::vfs::FileSystem> FS = Files;

  std::string Text;
  llvm::raw_string_ostream OS(Text);
  auto Invocation = std::make_shared<CompilerInvocation>();
  DiagnosticOptions ArgOpts;
  auto ArgDiags = CompilerInstance::createDiagnostics(
      *FS, ArgOpts, new TextDiagnosticPrinter(OS, ArgOpts));
  bool ArgsOK = CompilerInvocation::CreateFromArgs(*Invocation, Args, *ArgDiags);

  unsigned Errors = 0, Warnings = 0;
  llvm::json::Array Diagnostics;
  if (ArgsOK) {
    // The buffers are owned by the file system, and no output file is written.
    Invocation->getFrontendOpts().DisableFree = false;
    // Runs one check, with or without the compiled start of the program.
    auto Run = [&](const PrecompiledPreamble *P) {
      auto Copy = std::make_shared<CompilerInvocation>(*Invocation);
      llvm::IntrusiveRefCntPtr<llvm::vfs::FileSystem> RunFS = FS;
      if (P)
        // The invocation frees the buffer.
        P->AddImplicitPreamble(
            *Copy, RunFS,
            llvm::MemoryBuffer::getMemBufferCopy(Source, MainFile).release());
      Text.clear();
      CompilerInstance CI(Copy);
      CI.setVirtualFileSystem(RunFS);
      CI.setVerboseOutputStream(OS);
      auto *R = new Recorder(OS, CI.getDiagnosticOpts());
      CI.createDiagnostics(R, /*ShouldOwnClient=*/true);
      SyntaxOnlyAction Action;
      CI.ExecuteAction(Action);
      Errors = R->getNumErrors();
      Warnings = R->getNumWarnings();
      Diagnostics = std::move(R->Diagnostics);
    };
    auto Main = llvm::MemoryBuffer::getMemBufferCopy(Source, MainFile);
    const PrecompiledPreamble *P = findPreamble(*Invocation, Std, *Main, FS);
    Run(P);
    // A preamble does not keep the line of an #include, which a diagnostic in a
    // header names.
    if (P && llvm::StringRef(Text).contains(
                 ("In file included from " + llvm::Twine(MainFile) + ":").str()))
      Run(nullptr);
  }

  llvm::json::Object Result{{"ok", ArgsOK && Errors == 0},
                            {"errors", Errors},
                            {"warnings", Warnings},
                            {"text", llvm::json::fixUTF8(OS.str())},
                            {"diagnostics", std::move(Diagnostics)}};
  std::string JSON;
  llvm::raw_string_ostream(JSON) << llvm::json::Value(std::move(Result));
  return JSON;
}

std::string LastResult;

} // namespace

extern "C" {

/// Adds a header. The contents are copied; the caller frees both arguments.
void checker_add_header(const char *Path, const char *Data, size_t Size) {
  headers().addFile(
      Path, 0,
      llvm::MemoryBuffer::getMemBufferCopy(llvm::StringRef(Data, Size), Path));
}

/// Checks a source file and returns the result as null-terminated JSON, which
/// is valid until the next call.
const char *checker_check(const char *Source, size_t Size, const char *Std) {
  LastResult = check(llvm::StringRef(Source, Size), Std);
  return LastResult.c_str();
}
}
