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
