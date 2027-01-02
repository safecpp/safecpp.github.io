---
title: 'Releases'
description: 'What changed in each release of the Safe C++ compiler and its tools.'
---

What changed in each release of the Safe C++ compiler and its tools, newest
first. The packages of every release are on [GitHub](https://github.com/safecpp/llvm-project/releases);
[Set up your environment](/guides/setup/) says how to use one.

## 0.1.2

[Packages of 0.1.2](https://github.com/safecpp/llvm-project/releases/tag/safecxx-v0.1.2)

### Language

- Slices work in constant expressions. A pointer or borrow to a slice can be
  made from an array, passed, stored, indexed and written through, and can be
  the value of a `constexpr` variable or the initializer of a static. An
  index outside the slice is not a constant expression.
- `match` works in constant expressions, including arms that leave it with
  `return`, `break`, `continue` or `return?`, and a `match` in the
  initializer of a namespace-scope constant or in a `static_assert`.
- A range-based `for` over a std2 iterator works in constant expressions.

### std2

- About 700 functions of std2 are `constexpr`: string views of every
  character type, `optional`, `expected`, slices, tuples, the algorithms and
  the views over them, checked arithmetic, character tests, number parsing,
  hashing, `abs` of a floating-point number, the members of
  `chrono::time_point`, and the interfaces of the built-in types. The
  containers that allocate, files, clocks and shared ownership are not.
- New integer functions, all `constexpr`: `overflowing_add`,
  `overflowing_sub`, `overflowing_mul`, `overflowing_neg` and
  `overflowing_abs`, which return the wrapped value and whether the exact
  result didn't fit; `pow`, which panics when the result doesn't fit, with
  `checked_pow`, `wrapping_pow`, `saturating_pow` and `overflowing_pow`;
  `signum`; and `rotl` and `rotr` for signed integers. The exponent of `pow`
  can be of any integer type, and `pow(2, 10)` after `using namespace std2`
  is this function also in a file that includes `<cmath>`.
- A std2 panic in a constant expression is reported as a call of
  `panic_in_constant_expression`, with the message of the panic in a note.

### Diagnostics and fix-its

- A `/` with no lifetime after the `^` of a borrow, as in `int^/ 3`, is
  reported as a missing lifetime name. It was reported as a missing `)`.
- The fix-it that adds `unsafe` is offered for a statement, condition or
  match arm that starts with a subscript of a std2 container, such as
  `v[0] = 1;`.
- After a block as a match arm outside a function, the rest of the match is
  no longer misread.

### Tools

- `safecxx-unsafe-audit` and `safecxx-progress` compile with no error limit,
  so a file with more than 20 errors is counted in full.
- `FileCheck` and `split-file` are in the packages: a package and lit are
  all the Safe C++ test suite needs.
- The Windows package is a `.7z` archive, which is much smaller than the
  `.zip` was. Unpack it with 7-Zip or Windows 11's File Explorer.
- `-Xclang -fsafecxx-constexpr-trace=<file>` writes a line to the file for
  each function that a constant expression called.

### Fixes

- The compiler no longer stops with an internal error in the borrow check
  of a function defined after the error limit was reached.
- A use-after-free in the compiler is fixed. It could occur when compiling a
  match binding of which `rel` or `drp` had ended a member.

## 0.1.1

[Packages of 0.1.1](https://github.com/safecpp/llvm-project/releases/tag/safecxx-v0.1.1)

### Tools

- `safecxx-migrate` runs the whole migration pipeline in one command. It is
  faster, and no longer loses the fixes of a file that reaches the error
  limit.
- `safecxx-unsafe-audit` is new: it lists the unsafe regions of a code base
  for review, with what each one is needed for.
- The packages carry the Python scripts under `share/safecxx/`:
  `safecxx-migrate`, `safecxx-progress`, `safecxx-unsafe-audit` and
  `safecxx-adapter-kit`. Each uses the tools of the package it is in.

### Diagnostics and fix-its

- The fix-it that adds `unsafe` is offered for conditions, for member
  initializers and for statements without braces, and is placed where the
  statement or condition begins.

## 0.1.0

[Packages of 0.1.0](https://github.com/safecpp/llvm-project/releases/tag/safecxx-v0.1.0)

The first public release: the Safe C++ compiler, clangd, clang-tidy and
clang-format for Linux and Windows on x86-64. The Windows package is much
less tested than the Linux one.
