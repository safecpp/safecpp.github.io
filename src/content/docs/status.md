---
title: Status
description: What works, what doesn't, and what may change in Safe C++ for Clang.
---

Safe C++ for Clang is experimental software. Don't build what you ship with it, and
don't rely on it for security.

- **Not proven sound.** It is [tested hard](/evidence/), but a program it
  accepts may still have a memory-safety bug it should have caught.
- **Still changing.** Syntax and std2 can change between versions without
  notice.
- **One platform.** Only Linux on x86-64 is built and tested.
- **Not tuned.** Generated code is checked for correctness, not measured for
  speed.

## Known limitations

- **Exceptions.** Safe code can't throw or catch; use `std2::expected` and
  `return?`. An exception that reaches a safe function ends the program, and
  a panic can't be caught.
- **Overflow.** Signed overflow wraps, as in Rust's release builds;
  `-fsafecxx-overflow-panic` makes it panic. Unsigned arithmetic always wraps.
  Division by zero always panics.
- **Coroutines.** They work in safe code, and `std2::generator` uses them.
  There is no task type yet.
- **C++26.** `template for` is rejected where the safety feature is on.
  Contracts and usable reflection aren't in Clang yet.
- **Pointers to members.** The borrow checker doesn't follow them, so they
  need `unsafe`.
- **The standard library.** See [what std2 leaves out](/std2/left-out/).

The [specification](/reference/spec/) has the full list under "Known gaps",
and marks every difference from the original proposal.
