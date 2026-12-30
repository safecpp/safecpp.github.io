---
title: 'std2 by feature'
description: 'Every feature of std2, with a definition and an example for each function.'
---

Every feature of std2, with a definition and an example for each function.

std2 is the standard library that comes with the compiler. Its types and
functions have interfaces that the borrow checker can check, so a program that
uses them in safe code can't use an object after it is gone, read outside an
array or have a data race. Where `std` leaves a mistake undefined, std2 stops
the program with a message, which is called a panic.

## Using it

```cpp
#feature on safety
#include <std2.h>

int main() safe {
  std2::vector<int> v = {1, 2, 3};
  mut v.push_back(4);
  std2::println("{} elements", v.size());
}
```

`import std2;` works in place of the `#include`, once the module has been
built.

## Reading these pages

- The examples are the bodies of safe functions, after
  `using namespace std2;`. They are part of the project's tests: each one is
  compiled and run, and an `assert` shows what is true at that point.
- `self^` in a declaration means that the function changes the object. It is
  called with `mut`: `mut v.push_back(4)`. `const self^` only reads, and `self`
  uses the object up, so it is called with `rel`.
- `T^` is a borrow through which the object can be changed, and `const T^` one
  that can only read. See the [tour](/guides/tour/) for how borrows work.
- "Panics" says when a function stops the program, and "Rust" names the
  function that does the same in Rust.

What `std` has and std2 doesn't is in [What std2 leaves out](/std2/left-out/).
The exact rules are in the [std2 specification](/reference/std2/).
