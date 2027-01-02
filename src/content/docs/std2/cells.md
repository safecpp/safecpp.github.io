---
title: 'cell, ref_cell and unsafe_cell'
description: 'Values that can be changed through a shared borrow.'
---

Values that can be changed through a shared borrow.

```cpp
template<class T+> class cell;
template<class T+> class ref_cell;
template<class T+> class unsafe_cell;
```

A shared borrow, `const T^`, normally means that the value doesn't change while
the borrow is in use. A cell is the exception: code that has only a
`const cell<T>^` can still change what is inside. Use one for a counter or a
cache in an object that is otherwise only read, or for a value that several
owners share through an `rc`. They are Rust's `Cell<T>`, `RefCell<T>` and
`UnsafeCell<T>`, and do the work of `mutable` members in C++.

Each kind keeps this safe in its own way:

- `cell` only copies the value in and out. It is for small values such as
  numbers and flags.
- `ref_cell` lends the value, and counts the borrows while the program runs.
  It is for everything else.
- `unsafe_cell` gives a pointer and leaves the rest to you. It is for writing
  new kinds of cell.

A cell can't be shared between threads. `atomic` and `mutex` do the same work
there.

The lifetimes in the type of a cell have to match exactly. A
`const cell<const int^/a>^` can't be passed where the borrow inside has a
shorter lifetime, because the function could then store a borrow in it that
ends too early.

## `cell`

### `cell`

```cpp
constexpr explicit cell(T t) noexcept safe;
```

Makes a cell that holds `t`. `T` has to be a type that is copied by copying its
bytes and has no destructor, such as `int`, `bool`, a struct of those, or a
shared borrow. A mutable borrow isn't allowed, because `get` would make a second
one. `cpy c` makes another cell with a copy of the value.

- **Rust:** `Cell::new`, `clone`

```cpp
cell<int> c(1);
cell<int> copy = cpy c;
copy.set(2);
assert(c.get() == 1 && copy.get() == 2);
```

### `cell::get`

```cpp
constexpr T get(const self^) safe;
```

Returns a copy of the value.

- **Rust:** `get`

```cpp
cell<int> c(5);
int value = c.get();
c.set(6);
assert(value == 5);  // a copy, so it doesn't follow the cell
```

### `cell::set`

```cpp
constexpr void set(const self^, T t) safe;
```

Puts `t` in place of the value. It takes a shared borrow of the cell, so it can
be called on a member of an object that is borrowed as `const`.

- **Rust:** `set`

```cpp
struct page {
  string text;
  cell<int> views;  // can change in a page that is only borrowed as const
};

void show(const page^ p) safe {
  p->views.set(p->views.get() + 1);
}
```

```cpp
page p{string("Hello"), cell<int>(0)};
show(p);
show(p);
assert(p.views.get() == 2);
```

### `cell::replace`

```cpp
constexpr T replace(const self^, T t) noexcept safe;
```

Puts `t` in place of the value and returns the old one.

- **Rust:** `replace`

```cpp
cell<int> c(1);
int old = c.replace(2);
assert(old == 1 && c.get() == 2);
```

## `ref_cell`

A `ref_cell` checks while the program runs what the borrow checker otherwise
checks when it compiles: at any time there can be any number of readers, or one
writer. Breaking the rule panics, or gives `.none` with the `try_` members.

### `ref_cell`

```cpp
explicit ref_cell(T t) noexcept safe;
```

Makes a cell that holds `t`. `T` can be any type. A `ref_cell` can't be copied.

- **Rust:** `RefCell::new`

```cpp
ref_cell<string> name(string("Ada"));
const ref_cell<string>^ shared = name;
{
  auto m = shared.borrow_mut();
  mut (*mut m).append(" Lovelace");
}  // m is dropped here, which ends the borrow
assert(*shared.borrow() == "Ada Lovelace");
```

### `ref_cell::borrow`

```cpp
[[nodiscard]] constexpr ref borrow(const self^) noexcept safe;
```

Borrows the value for reading. `*` on the result gives the value, and the borrow
lasts until the result is dropped.

- **Panics:** if the value is borrowed for writing, or if there are already
  `INT_MAX` borrows
- **Rust:** `borrow`

```cpp
ref_cell<int> c(10);
auto a = c.borrow();
auto b = c.borrow();  // any number of readers
assert(*a + *b == 20);
```

### `ref_cell::try_borrow`

```cpp
[[nodiscard]] constexpr optional<ref> try_borrow(const self^) noexcept safe;
```

As `borrow`, but returns `.none` if the value is borrowed for writing.

- **Panics:** if there are already `INT_MAX` borrows
- **Rust:** `try_borrow`

```cpp
ref_cell<int> c(10);
assert(c.try_borrow().is_some());
auto writer = c.borrow_mut();
assert(c.try_borrow().is_none());
```

### `ref_cell::borrow_mut`

```cpp
[[nodiscard]] constexpr ref_mut borrow_mut(const self^) noexcept safe;
```

Borrows the value for writing. No other borrow can be made until the result is
dropped, so keep it in a block of its own, or drop it with `drp`, as soon as the
change is done.

- **Panics:** if the value is borrowed, for reading or for writing
- **Rust:** `borrow_mut`

```cpp
ref_cell<int> c(10);
{
  auto m = c.borrow_mut();
  *mut m += 1;
}
assert(*c.borrow() == 11);
```

### `ref_cell::try_borrow_mut`

```cpp
[[nodiscard]] constexpr optional<ref_mut> try_borrow_mut(const self^) noexcept safe;
```

As `borrow_mut`, but returns `.none` if the value is borrowed.

- **Rust:** `try_borrow_mut`

```cpp
ref_cell<int> c(10);
{
  auto reader = c.borrow();
  assert(c.try_borrow_mut().is_none());
}
assert(c.try_borrow_mut().is_some());
```

### `ref_cell::get_mut`

```cpp
constexpr T^ get_mut(self^) noexcept safe;
```

Gives the value for writing when you have the cell itself, or a mutable borrow
of it. Nothing else can be using the cell then, so there is nothing to check and
it can't panic.

- **Rust:** `get_mut`

```cpp
ref_cell<int> c(10);
*mut c.get_mut() = 20;
assert(*c.borrow() == 20);
```

### `ref`

```cpp
class ref/(a) {
public:
  ref(const ref^ rhs) safe;
  const T^ operator*(const self^) noexcept safe;
};
```

What `borrow` returns: one reader of the value. `cpy r` makes another reader. The
cell can't be moved or dropped while a `ref` to it exists. A `ref` that is given
to `forget` never ends its borrow, so the cell can't be written after that.

- **Panics:** a copy, if there are already `INT_MAX` borrows
- **Rust:** `Ref`, `Ref::clone`

```cpp
ref_cell<int> c(10);
auto first = c.borrow();
auto second = cpy first;
drp first;
assert(c.try_borrow_mut().is_none());  // second still reads
drp second;
assert(c.try_borrow_mut().is_some());
```

### `ref::operator*`

```cpp
constexpr const T^ operator*(const self^) noexcept safe;
```

Gives the value, for reading.

- **Rust:** `*r`

```cpp
ref_cell<string> c(string("text"));
auto r = c.borrow();
assert((*r).size() == 4);
```

### `ref_mut::operator*`

```cpp
constexpr const T^ operator*(const self^) noexcept safe;
constexpr T^ operator*(self^) noexcept safe;
```

Gives the value, to read with `*m` or to change with `*mut m`. A `ref_mut` is
what `borrow_mut` returns. It can't be copied, since that would make a second
writer.

- **Rust:** `*m`

```cpp
ref_cell<int> c(1);
auto m = c.borrow_mut();
*mut m = 2;
assert(*m == 2);
```

## `unsafe_cell`

### `unsafe_cell`

```cpp
unsafe_cell() = default;
constexpr explicit unsafe_cell(T t) noexcept safe;
```

Makes a cell that holds a default value or `t`. Copying the cell copies the
value.

- **Rust:** `UnsafeCell::new`

```cpp
unsafe_cell<int> c(1);
unsafe_cell<int> copy = cpy c;
unsafe {
  *copy.get() = 2;  // nothing else uses the value now
  assert(*c.get() == 1 && *copy.get() == 2);
}
```

### `unsafe_cell::get`

```cpp
constexpr T* get(const self^) noexcept safe;
```

Returns a pointer to the value, through which it can be changed. Getting the
pointer is safe, but using it isn't. While you write, there must be no borrow of
the value, and while you read, no mutable borrow of it.

- **Rust:** `get`

```cpp
// Counts calls, also through a shared borrow.
class counter {
  unsafe_cell<int> n_;

public:
  counter() safe : n_(0) {}

  int next(const self^) safe {
    // No borrow of the value ever leaves this class, so none is live here.
    unsafe { return ++*self->n_.get(); }
  }
};
```

```cpp
counter c;
const counter^ shared = c;
assert(shared.next() == 1);
assert(shared.next() == 2);
```
