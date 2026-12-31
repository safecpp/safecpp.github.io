---
title: Evidence
description: What Safe C++ for Clang is tested against.
---

What the compiler is checked against, as of December 2026. None of this is a
proof, and there is no machine-checked one yet.

## Test suites

| Suite | Size | What it checks |
|---|---|---|
| Safe C++ | 1,064 tests, none failing (2 don't apply to this setup) | Every language feature, and std2 |
| Clang's own | About 24,000 tests; one fails, on how the driver reads the environment | Ordinary C++ still works |
| The original proposal's | 105 tests, run unmodified | The design is the proposal's |
| Rust's compiler | 209 tests, translated | Each is accepted or rejected as rustc does |
| Rust's standard library | 45 files, translated | std2 behaves as Rust's `std` does |
| NIST Juliet | 44 known bugs | Double free, use after free, uninitialized reads and returned stack addresses are all rejected |

The Safe C++ suite, with the translated Rust and Juliet tests, is public:
[safecpp/safecxx-tests](https://github.com/safecpp/safecxx-tests).

### Run the tests yourself

You need a compiler [package](/guides/setup/#1-get-the-compiler), Python, and
LLVM's `FileCheck` and `split-file`, which your distribution's LLVM tools
have.

```sh
git clone https://github.com/safecpp/safecxx-tests.git
cd safecxx-tests
pip install lit pyyaml
lit -v --param safecxx=/path/to/package/bin/clang .
```

With release 0.1.1 on Linux, 799 tests pass and none fail. Another 189 are
skipped, nearly all because the packages leave out the sanitizer runtimes.
The suite was written on Linux and has not passed on Windows. The
repository's README has the details.

## Checks against Rust's tools

- **rustc.** Random programs are written in both languages. One that Safe C++
  accepts and rustc rejects may be a hole in the checker; confirmed ones are
  fixed and kept as tests.
- **Polonius.** Rust's next-generation borrow checker must reach the same
  verdict on every function of the test suite and of generated programs.

## Fuzzing and sanitizers

std2's containers run side by side with `std`'s on random input, and any
difference fails. The parser is fuzzed too. std2's tests also run under
AddressSanitizer and ThreadSanitizer.

## Libraries ported

Each keeps its own tests passing and gives the same output as the original.

| Library | What is safe code now |
|---|---|
| [json11](https://github.com/dropbox/json11) | Parser and serializer; also taken on to Rust |
| [snappy](https://github.com/google/snappy) | Compression and decompression |
| [double-conversion](https://github.com/google/double-conversion) | Number formatting and parsing |
| [tinyxml2](https://github.com/leethomason/tinyxml2) | The document tree, parser and printer |

## Circle

Where the proposal is silent, the original compiler, Circle, was asked by
compiling small programs with it. Where Circle and Rust disagree, this
compiler follows Rust.
