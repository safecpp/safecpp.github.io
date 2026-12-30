---
title: A tour of Safe C++
description: The language one piece at a time, with the Rust form alongside.
---


Each piece of the language, with the Rust form beside it. Everything here
needs `#feature on safety` at the top of the file.

## Safe and unsafe

A function marked `safe` may only do what the compiler can check.

| Safe C++ | Rust |
|---|---|
| `void f() safe { ... }` | `fn f() { ... }` |
| a function without `safe` | `unsafe fn` |
| `unsafe { ... }` | `unsafe { ... }` |

In a safe function these are errors outside an `unsafe` block: dereferencing
or doing arithmetic on a raw pointer, calling a function not declared `safe`,
reading a union member, naming a mutable global, `delete`, `throw`, `try` and
inline assembly. Borrow checking applies inside `unsafe` blocks too.

Every `unsafe` says why it is sound, in a comment that starts with
`SAFETY:` on the lines immediately above it, as in Rust:

```cpp
// SAFETY: p comes from v.data(), and i < v.size() was checked above.
unsafe { x = p[i]; }
```

The comment states what makes the operation valid here, not what it does. A
reviewer reads these comments to check the code the compiler can't.

## Ownership: `rel`, `cpy` and `drp`

Moves are destructive, as in Rust: after `rel x`, `x` can't be used until it
is assigned again. Copies of class types are written out.

| Safe C++ | Rust | Meaning |
|---|---|---|
| `T y = rel x;` | `let y = x;` | Move. `x` is unusable until assigned again. |
| `T y = cpy x;` | `let y = x.clone();` | Copy. |
| `drp x;` | `drop(x);` | Destroy now. |
| `return x;` | `x` | A local is moved out. |

A value is destroyed once, at the end of its scope, unless it was moved out.

## Borrows

| Safe C++ | Rust |
|---|---|
| `const T^` | `&T` |
| `T^` | `&mut T` |
| `^const x` | `&x` |
| `^x` | `&mut x` |

```cpp
void bump(int^ p) safe { *p += 1; }
int read(const int^ p) safe { return *p; }

void use() safe {
  int x = 1;
  bump(^x);        // a mutable borrow, written out
  int r = read(x); // an lvalue binds to const T^ implicitly
}
```

Mutation is marked where it happens. `mut` picks non-const member functions
and allows mutable borrows of its operands:

```cpp
mut v.push_back(1);
```

The borrow checker rejects a mutation while a shared borrow is still in use,
a use after a move, and a borrow that outlives what it points to.

## Lifetimes

Most lifetimes are inferred. When a function returns a borrow and has more
than one borrowed input, name the lifetime:

```cpp
auto longer/(a)(const std2::string^/a x, const std2::string^/a y) safe
  -> const std2::string^/a {
  if (x.size() >= y.size()) return x;
  return y;
}
```

| Safe C++ | Rust |
|---|---|
| `const int^/a` | `&'a i32` |
| `/static` | `'static` |
| `/(a, b where b : a)` | `<'a, 'b: 'a>` |
| `struct view/(a) { const int^/a p; };` | `struct View<'a> { p: &'a i32 }` |

Elision follows Rust's rules: the result takes `self`'s lifetime, or the only
input lifetime.

## Classes and `self`

```cpp
struct counter {
  int n;
  int get(const self^) safe { return self->n; }   // &self
  void add(self^, int k) safe { self->n += k; }   // &mut self
  int into(self) safe { return self.n; }           // self
};

void use(counter c) safe {
  mut c.add(1);
  int n = c.get();
}
```

## `choice` and `match`

A `choice` is a sum type, like a Rust `enum`; `match` takes it apart and must
cover every alternative.

```cpp
choice shape {
  default empty,
  circle(double),
  rect(double, double)
};

double area(const shape^ s) safe {
  return match(*s) -> double {
    .empty => 0.0;
    .circle(r) => 3.14159 * r * r;
    .rect([w, h]) => w * h;
  };
}
```

Arms can carry guards (`.circle(r) if r > 1.0 => ...`), integer ranges
(`1..=9`), and blocks whose value is their last expression statement:

```cpp
.ok(v) => { int w = v * 2; w + 1; }
```

### Errors without exceptions

`std2::optional` and `std2::expected` are choices: `.some(x)` / `.none` and
`.ok(v)` / `.err(e)`. `return? e` is Rust's `?`: it gives the payload of
`.ok` or `.some`, or returns the error from the function.

```cpp
std2::expected<int, parse_error> sum(std2::string_view a,
                                     std2::string_view b) safe {
  int x = return? parse_int(a);
  int y = return? parse_int(b);
  return .ok(x + y);
}
```

`break? e` and `continue? e` do the same for loops. `.or_panic()` takes the
payload or stops the program, as Rust's `unwrap()` does.

## Tuples, arrays and slices

| Safe C++ | Rust |
|---|---|
| `(int, double)`, `t.0` | `(i32, f64)`, `t.0` |
| `[int; 4] a {1, 2, 3, 4};` | `let a: [i32; 4] = [1, 2, 3, 4];` |
| `const [int; dyn]^` | `&[i32]` |
| `s[i]` | `s[i]`, which panics when out of bounds |

## Interfaces

Interfaces are Rust's traits, implemented outside the class:

```cpp
interface shape_like {
  double area(const self^) safe;
  double twice(const self^) safe { return 2 * self.area(); }
};

impl circle : shape_like {
  double area(const self^) safe override { return 3.14 * self->r * self->r; }
};

template<class T> requires impl<T, shape_like>
double total(const T^ x) safe { return x.shape_like::area(); }
```

`send` and `sync` mark which types may cross threads, and the compiler checks
them when a value is handed to `std2::thread`.

## The std2 library

`<std2.h>` ships with the compiler. It has safe versions of the containers
and utilities you'd expect: `vector`, `string`, `string_view`, `map`,
`unordered_map`, `deque`, `binary_heap`, `box`, `rc`, `arc`, `cell`,
`ref_cell`, `mutex`, `thread`, `optional`, `expected`, and formatting with
`std2::format` and `std2::println`. Generic code uses the core interfaces:
`cloneable`, `equal`, `ordered`, `hashable`, `display`, `default_value` and
`error`.

## Going further

- The [specification](/reference/spec/) is the full language definition.
- [std2 by feature](/std2/) explains every function of std2, each with an example.
- The [mapping to Rust](/reference/rust-mapping/) covers every construct and std2 type.
