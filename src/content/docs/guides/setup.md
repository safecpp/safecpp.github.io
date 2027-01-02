---
title: Set up your environment
description: Get the Safe C++ compiler and its tools, connect your editor and your AI coding agent, and take a code base onto Safe C++.
---

This page takes you from nothing installed to a code base that builds with
the Safe C++ compiler and has its first safe functions. Each step links to
the page with the detail.

## What you get

One package holds the compiler and its tools. They are Clang's own tools,
built from the fork, so they understand the dialect.

| Tool | What it is for |
|---|---|
| `clang++` | The compiler. It compiles ordinary C++ as Clang does, and Safe C++ in files that have `#feature on safety`. |
| `<std2.h>` | The safe standard library. It is installed with the compiler and needs no include path. |
| `clangd` | Shows the compiler's errors, the borrow checker's among them, in your editor as you type. |
| `clang-tidy` | Rewrites existing code towards the dialect: adds `safe`, turns reference parameters into borrows. |
| `clang-format` | Formats the new syntax. |
| The agent skill | Teaches an AI coding agent the dialect, which no model has seen in training. It is a separate download. |

## 1. Get the compiler

**From a release.** Packages are published on the
[releases page](https://github.com/safecpp/llvm-project/releases) for Linux
and Windows on x86-64. Download the one for your platform, unpack it
anywhere, and put its `bin` directory first on your `PATH`. On Linux:

```sh
tar -xf safecxx-clang-VERSION-linux-x86_64.tar.xz
export PATH="$PWD/safecxx-clang-VERSION-linux-x86_64/bin:$PATH"
clang++ --version   # says "Safe C++" and the version
```

The package has no C++ standard library or linker of its own. It uses the
ones on your system, so install your distribution's GCC and its C++ library
first, as you would for any Clang. std2 needs a C++ library that has
`<format>`: GCC 13's or later (Ubuntu 24.04, Fedora 38, Debian 13), or
libc++. On an older system, `#include <std2.h>` stops with "'format' file
not found". The sanitizer runtimes are not in the
package.

On Windows, unpack `safecxx-clang-VERSION-windows-x86_64.7z` with
[7-Zip](https://www.7-zip.org/) or Windows 11's File Explorer (versions up to
0.1.1 are a `.zip`), and run the compiler from a Visual Studio 2022 "x64
Native Tools" command prompt, since it uses Microsoft's C++ library and linker:

```bat
set PATH=C:\path\to\safecxx-clang-VERSION-windows-x86_64\bin;%PATH%
clang++ --version
```

:::caution[Windows is much less tested]
Linux is where the compiler is developed and its test suite runs. On
Windows each release is checked by compiling and running one program and by
the borrow checker rejecting another; the test suite has not been run
there. Expect faults that Linux doesn't have, and please report them.
:::

**From source.** If there is no package for your platform, or you want the
sanitizers, [build the compiler](/guides/install/). It takes a while and a
lot of memory.

Then compile the [first program](/guides/install/#your-first-program) to see
that it works.
To check it more thoroughly, run the
[test suite](/evidence/#run-the-tests-yourself) against it.

## 2. Build your project with it

Change nothing in the code yet. Point your build at the new compiler, and
have it write `compile_commands.json`, which the tools below read. With
CMake:

```sh
cmake -S . -B build -G Ninja \
  -DCMAKE_CXX_COMPILER="$(command -v clang++)" \
  -DCMAKE_EXPORT_COMPILE_COMMANDS=ON
ninja -C build
```

A file without `#feature on safety` is ordinary C++, so a project that
builds with Clang builds unchanged. One that has only ever been built with
GCC or MSVC may need the small fixes any move to Clang needs. Get the tests
passing before going on: they are what tells you later that a step kept the
program's behaviour.

Files that turn the safety feature on need C++20. The rest of the project
[can stay on C++17](/faq/#can-i-use-c17).

## 3. Connect your editor

Use clangd from the package, not the one your editor or distribution
supplies: a stock clangd can't parse the dialect.

- **VS Code:** install the clangd extension, set `clangd.path` to the
  package's `bin/clangd`, and turn off the Microsoft C++ extension's
  IntelliSense for the project, since the two compete.
- **Other editors:** point the language-server client at the same `clangd`.

clangd takes each file's flags from `compile_commands.json`. For a project
without one, put a `.clangd` file at its root:

```yaml
CompileFlags:
  Compiler: /path/to/bin/clang++
  Add: [-std=c++20]
```

Use `clang-format` from the package as your formatter as well. It handles
the new syntax after a `#feature on safety` line. [Tools](/guides/tools/)
has more on each.

## 4. Connect your AI coding agent

Safe C++ is not in any model's training data, so an agent writes C++ habits
that the compiler rejects. The
[agent skill](https://github.com/safecpp/safecxx-agent-skill) gives it the
rules, a syntax reference, the compiler's errors with their fixes, and the
std2 library, and a script that compiles a file and reports the errors.

Tell the script where the compiler is:

```sh
export SAFECXX_BIN=/path/to/safecxx-clang-VERSION-linux-x86_64/bin
```

**Claude Code** installs it as a plugin, which also compiles each file after
every edit and hands the errors back:

```sh
claude plugin marketplace add safecpp/safecxx-agent-skill
claude plugin install safecxx@safecxx
```

**Other agents:** clone the repository and point the agent at its
`AGENTS.md`, or copy `skills/safecxx/` to where the agent keeps its skills.
Have it run `scripts/check.py` on a file after changing it.

## 5. Take a code base onto Safe C++

Work on one module at a time, with the program building and its tests
passing after every step. A library or module with a clear interface is the
best place to start.

1. **Turn the feature on in one file.** Add `#feature on safety` at the top.
   Nothing is checked yet, because nothing is `safe`, but a few constructs
   change meaning and need small fixes, most of which the compiler's fix-its
   supply. Build and run the tests.

2. **Let the tools do the mechanical part.** Commit first, then run
   [`safecxx_migrate.py`](/guides/tools/#the-whole-migration-in-one-command),
   which is in the package:

   ```sh
   python3 /path/to/package/share/safecxx/safecxx-migrate/safecxx_migrate.py \
     -p build src/parser.cpp
   ```

   It turns reference and pointer parameters into borrows, with their call
   sites, adds `safe` to the functions, applies the compiler's fix-its, and
   repeats until nothing more changes. Then it lists the errors that are
   left. Read the diff before going on.

   What it produces compiles sooner than it is safe: wherever a function
   does something the compiler can't check, the tool puts that statement in
   an `unsafe { }` block. A file of pointer-heavy code comes out with many
   of them. They are the list of work for the next step, not the result.

   The script is a work in progress, and new in version 0.1.1. With a
   0.1.0 package, run the two clang-tidy checks directly:

   ```sh
   clang-tidy -checks='-*,safecxx-param-to-borrow,safecxx-mark-safe' \
     -fix-errors -fix-notes -p build src/parser.cpp
   ```

3. **Fix what the compiler reports, leaves first.** Start with the functions
   that call nothing else of yours. Each error names an operation to
   rewrite: a borrow for a pointer, `std2::vector` for `std::vector`,
   `std2::expected` for an exception. Where a function can't be made safe
   yet, take its `safe` off again and come back to it. A borrow error points
   at a real aliasing problem: restructure the code, don't reach for
   `unsafe`.

   Then go through the `unsafe` blocks the tool added.
   [`safecxx_unsafe_audit.py`](/guides/tools/#what-isnt-checked-the-unsafe-audit)
   lists them with what each one holds, and adds up the causes: a raw
   pointer to turn into a borrow, a `std` type to replace with its std2
   one, a function of yours to make `safe`. Each one you remove is code the
   compiler now checks.

4. **Keep the boundary ordinary.** The rest of the program calls safe
   functions directly, so callers don't change. Where safe code meets `std`
   types, convert once at the edge with
   [`from_std` and `to_std`](/std2/interop/). Operations that can't be
   checked go in a small `unsafe { }` block, with a comment immediately
   above it that starts `SAFETY:` and says why it is sound:

   ```cpp
   // SAFETY: p comes from v.data(), and i < v.size() was checked above.
   unsafe { x = p[i]; }
   ```

5. **Move on to the next file.** Run `safecxx_migrate.py` again as you go:
   each change lets more functions qualify.

If other compilers must still build the code, the macros in
`<safecxx_compat.h>` expand to `safe` and `unsafe` here and to nothing
elsewhere. That covers files that use only those two keywords; a file with
borrows or std2 needs this compiler.

[From C++ to Rust](/guides/migrate/) goes through these steps in more
detail, with a worked example, and carries on to the port to Rust. The
[tour](/guides/tour/) introduces the language, and the
[examples](/guides/examples/) show the std2 equivalent of each part of the
standard library.

## Keep it checked

- **In CI,** build with the Safe C++ compiler, so that a change that breaks
  a `safe` function fails the build.
- **Run your tests under the sanitizers** as well, for the code that is
  still `unsafe`. That needs a compiler [built from source](/guides/install/#sanitizers-and-fuzzing)
  with the runtimes.
- **For code that must not stop,** such as a server, the clang-tidy check
  `safecxx-panicking-call` reports each std2 call that can panic and names
  the form that returns the failure instead. It is not meant for all code.

The compiler is [experimental](/status/). Use it to experiment and to
prepare code for Rust, not yet to build what you ship.
