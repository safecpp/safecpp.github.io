---
title: FAQ
description: How Safe C++ compares with other approaches, and what using it involves.
---

## About the project

### What is it for?

Porting C++ to Rust. A port often stalls on the borrow checker, which rejects
ways of writing code that are ordinary in C++. Safe C++ lets you reshape the
code while it is still C++, with the same checks, until it is in a form that
can be converted to Rust mechanically. See
[From C++ to Rust](/guides/migrate/).

### Is it useful if I never port to Rust?

Yes, for finding bugs. Putting existing code under the checker turns up
dangling references, invalidated iterators and uses after a move, whether or
not the code is ever ported.

### Is it sound?

No, not fully. C++ is very large, and how its features interact is close to
impossible to map completely, let alone test. I have built a
[decent test suite](/evidence/), and the more I prod and poke at the
compiler, the more unsafe code I find that it accepts. Treat a clean compile
as strong evidence, not as proof. [Status](/status/) lists what is known.

### Will it be proposed to the C++ committee?

Not by me. This is never going to be accepted by the committee, so I am not
going to write a paper. If someone else wants to, feel free.

### Was it written with AI?

Largely, yes. The design is other people's work, the Safe C++ proposal and
Rust above all, and AI was used heavily to implement what they had already
designed. [AI-generated](/ai/) describes how.

### Why does std2 look like Rust's standard library?

On purpose. The point is to make converting C++ to Rust easier, so std2's
types and interfaces line up with the ones the code will use after the port.
The [mapping](/reference/rust-mapping/) pairs them.

## Compared to other approaches

### Why not just use Rust?

For new code, do. Safe C++ is for code that is already C++. It lets you
change the design first, one function at a time with the program still
building, and the language afterwards. See
[From C++ to Rust](/guides/migrate/).

### How is this different from sanitizers?

Sanitizers find memory errors at run time, on the paths your tests happen to
take. Safe C++ rejects them at compile time, on every path. Use both.

### How is this different from clang-tidy, `lifetimebound` or Profiles?

Those catch common mistakes but don't track every borrow, so they miss some.
Safe C++ checks every borrow, across function calls, as Rust does. The price
is new syntax and some rewriting.

### How does it compare with Fil-C or Carbon?

Fil-C makes existing C and C++ safe at run time without source changes, at a
cost in speed. Carbon is a new language. Safe C++ checks at compile time and
stays in C++.

### How does it relate to Circle?

Sean Baxter designed Safe C++ and first implemented it in Circle, a
closed-source compiler. This is the same design in Clang, with a few
differences, mostly to match Rust. The [specification](/reference/spec/)
marks each one.

## Using it

### Do I have to change my existing code?

No. A file without `#feature on safety` is ordinary C++. You opt in one file
at a time and mark functions `safe` as they become checkable.

### Can safe and unsafe code call each other?

Yes. Ordinary code calls safe functions directly. A safe function calls
ordinary code inside an `unsafe { }` block.

### Can I use the standard library?

From unsafe code, yes. Safe code uses [std2](/std2/), and the parts of `std`
that can't break memory safety, such as most of `<cmath>`.

### Is there a run-time cost?

Only for checks Rust also makes: array bounds and integer division by zero.
`-fsafecxx-no-panic` removes them. Borrows compile to plain pointers.

### Can I use C++17?

Not in a file that turns the safety feature on. The compiler requires C++20
there and stops with an error below it, whether or not the file includes
std2. The reason is std2, which needs concepts, `consteval` and `<format>`
from C++20.

The rest of the project can stay on C++17, because the standard is chosen for
each source file and the object files link together:

```sh
clang++ -std=c++20 -c parser.cpp   # uses #feature on safety
clang++ -std=c++17 -c main.cpp     # ordinary C++17
clang++ main.o parser.o -o app
```

A header is compiled with the standard of the file that includes it. So a
C++17 file can't include a header that has `#feature on safety`, borrows,
`safe` or `<std2.h>` in it. Give it a header of ordinary declarations, with
the safe code behind them.

### Does it run on Windows?

Yes, with less testing behind it. There are packages for Linux and Windows
on x86-64. Linux is where the compiler is developed and where its test suite
runs; on Windows each release is checked by compiling and running one
program. [Status](/status/) says more.

### Why a fork and not a plugin?

The language needs new syntax and new types, which a Clang plugin can't add.
