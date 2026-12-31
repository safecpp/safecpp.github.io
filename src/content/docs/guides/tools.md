---
title: Tools
description: clangd, clang-tidy, clang-format and the Rust adapter kit for Safe C++.
---

The fork builds the usual Clang tools, and they understand the dialect.

The Python scripts on this page are in a release package from version 0.1.1,
under `share/safecxx/`, where they find the package's compiler by
themselves. They are also in the compiler's repository, under `clang/utils/`,
and there they use the compiler in `$SAFECXX_BIN` or on `PATH`.

## clangd

clangd from this build parses `#feature on safety` files and reports the
borrow checker's errors as you type, in any editor with a language-server
client. Point your editor at `build/bin/clangd` and generate a
`compile_commands.json` for your project as usual.

## clang-tidy

The `safecxx` module helps move existing code to the dialect:

| Check | What it does |
|---|---|
| `safecxx-mark-safe` | Adds `safe` to functions. It doesn't decide whether a body is safe: compile afterwards, and each error names an operation to rewrite |
| `safecxx-param-to-borrow` | Rewrites reference and pointer parameters to borrows, and updates their call sites |
| `safecxx-panicking-call` | Reports std2 calls that can panic and names the form that returns the failure instead. For code that must not stop, such as a server; not meant for all code |

```sh
build/bin/clang-tidy -checks='-*,safecxx-mark-safe,safecxx-param-to-borrow' -fix file.cpp -- -std=c++20
```

The compiler's own errors carry fix-its as well: introducing a lifetime
parameter, adding an outlives clause, putting an unsafe operation in an
unsafe region: `unsafe { }` around a statement, `if (unsafe cond)`, or
`: unsafe m(expr)` in a constructor.

## The whole migration in one command

:::caution[Work in progress]
This script is new and has been run on a handful of libraries. Expect rough
edges, and commit your work before running it. It needs version 0.1.1 or
later, or a compiler built from the current source: the 0.1.0 packages are
older than it.
:::

The checks and the compiler's fix-its depend on each other: a parameter can
be rewritten only once its calls resolve, and some fix-its appear only after
others are applied. `clang/utils/safecxx-migrate/safecxx_migrate.py`, in the
compiler's repository, runs them in the order that works and repeats each
stage until it changes nothing:

```sh
python3 share/safecxx/safecxx-migrate/safecxx_migrate.py -p build
```

```text
  1. parameters to borrows, pass 1: 943 fixes applied (39 files run)
  1. parameters to borrows, pass 2: 62 fixes applied (38 files run)
  1. parameters to borrows, pass 3: 2 fixes applied (36 files run)
  1. parameters to borrows, pass 4: 0 fixes applied (6 files run)
  2. mark functions safe: 579 fixes applied (39 files run)
  3. compiler fix-its, pass 1: 1714 fixes applied (39 files run)
  3. compiler fix-its, pass 2: 12 fixes applied (38 files run)
  3. compiler fix-its, pass 3: 0 fixes applied (6 files run)

  3312 fixes applied in all

  left for a person: 279 errors in 42 files
       50  calling '...', which is not '...', is unsafe in a safe context
       40  cannot initialize a parameter of type '...' with an lvalue of type '...'
      ...
```

It rewrites files in place, so it refuses to run on files with uncommitted
changes. Only code with `#feature on safety` is changed; `--add-feature`
adds the directive to the source files that lack it. For a few files without
a `compile_commands.json`, give the compiler flags after `--`:

```sh
python3 safecxx_migrate.py src/a.cpp -- -std=c++20 -Iinclude
```

The files are done in turn, so that a shared header is fixed once, and a
pass leaves out the files nothing has changed for. `-j 16` runs sixteen
clang-tidy processes at once and applies their fixes together; it needs the
Python module `yaml`. On leveldb, 39 files, the run takes 27 seconds with it
and about four minutes without.

What it leaves is the work that needs judgement: calls to functions that
aren't safe yet, pointers that own memory, `std` types to replace with std2
ones.

The run turns errors into unsafe regions; it doesn't make the code safe.
Every `unsafe` it adds is code the compiler doesn't check, and there are
many: about 1,700 in leveldb's 39 files. Narrow each one or rewrite the code
so it isn't needed, and give those that stay a `// SAFETY:` comment. The
progress report below counts them, and the unsafe audit lists them.

## How much is safe: the progress report

:::caution[Work in progress]
This script is new and has been run on a handful of libraries. Expect rough
edges.
:::

`clang/utils/safecxx-progress/safecxx_progress.py`, in the compiler's
repository, says how far a code base has come. It compiles every file of a
`compile_commands.json` and adds up what the compiler found:

```sh
python3 safecxx_progress.py -p build
```

```text
  functions                           count  share    lines  share
    safe                                579  64.3%     7192  77.8%
    feature on, not yet safe            322  35.7%     2049  22.2%
    feature off                           0   0.0%        0   0.0%

  unsafe blocks                         263   (289 lines)
  lines the compiler checks            6903  74.7%
  safe functions portable to Rust       505 of 579
```

It also gives the numbers for each directory and lists the largest functions
that aren't safe yet, which are the ones to do next. `--fail-under 60` makes
it fail when the share of safe functions drops below 60%, for a build that
must not go backwards, and `--json` writes the numbers to a file.

The numbers measure conversion, not safety: what is inside an `unsafe` block
is not checked, however large the share of safe functions.

## What isn't checked: the unsafe audit

:::caution[Work in progress]
This script is new and has been run on a handful of libraries. Expect rough
edges, and commit your work before running it. It needs version 0.1.1 or
later, or a compiler built from the current source: the 0.1.0 packages are
older than it.
:::

Every `unsafe` is code the compiler doesn't check, so a code base needs a
list of them. `clang/utils/safecxx-unsafe-audit/safecxx_unsafe_audit.py`, in
the compiler's repository, lists each unsafe block, condition,
mem-initializer and match arm with the function it is in and the reason
given for it: the comment that starts `SAFETY:` on the lines immediately
above.

```sh
python3 safecxx_unsafe_audit.py -p build
```

```text
src/buffer.cpp
     26  block, in Buffer::read
         unsafe { return *p; }
         holds: pointer dereference
         SAFETY: the caller passes a pointer to a live int.
     32  block, in Buffer::sum
         unsafe { total = legacy(total); }
         holds: call to legacy
         no SAFETY comment

  unsafe regions                 7   (10 lines)
  with a SAFETY comment          5   71.4%
  without one                    2

  what the regions are needed for           regions   only that
    raw pointer                                   5          5
    call into the project                         1          1
    call outside the project                      1          1
```

It also says what each region holds that needs the `unsafe`, and adds that
up: raw pointers, legacy references, calls of the project's own functions
that aren't `safe` yet, and calls outside the project such as into the
standard library. With the lists of the functions most regions call, that
says what to change next to have fewer regions: make a function `safe`,
turn a pointer into a borrow, or move a type to std2.

`--missing` lists only the regions without a reason, `--markdown` writes a
checklist for a review, and `--fail-undocumented` fails a build that has a
region without one.

The list says where the unchecked code is and what was claimed for it, not
whether the claim is true. Reading each reason against its code is the
review.

## clang-format

clang-format knows the new syntax after a `#feature on safety` line: borrows
are written `T^ x` in every style, and lifetimes, `match`, `choice`, `impl`,
`=>` and array types keep their form.

## Porting to Rust: the adapter kit

`clang/utils/safecxx-adapter-kit` generates the glue for porting one safe
function at a time to Rust and comparing the two implementations on recorded
inputs. It reads the per-function report the compiler writes with
`-fsafecxx-port-report=<file>`. See the [mapping to Rust](/reference/rust-mapping/)
for how each construct translates.
