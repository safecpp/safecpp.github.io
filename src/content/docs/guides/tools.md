---
title: Tools
description: clangd, clang-tidy, clang-format and the Rust adapter kit for Safe C++.
---

The fork builds the usual Clang tools, and they understand the dialect.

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
parameter, adding an outlives clause, wrapping an operation in `unsafe { }`.

## How much is safe: the progress report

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
