---
title: 'rc'
description: 'One value with several owners on one thread.'
---

One value with several owners on one thread.

```cpp
template<class T+> class rc {
public:
  class weak;
};
```

Each `rc` is an owner, and copying one makes another owner of the same value. The
value is destroyed when its last owner goes. Use it where no single part of the
program outlives all the others, such as a node that several others refer to. It
is Rust's `Rc<T>` and, on one thread, `std::shared_ptr<T>`.

- The counting isn't safe between threads, so an `rc` can't be given to another
  thread. `arc` is the one that can.
- The value can only be read, since other owners see it too. Put a `cell` or a
  `ref_cell` inside to change it.
- Owners that refer to each other in a circle are never freed. Make one of the
  links a `weak`, which refers to the value without owning it.

## Making an `rc`

### `rc`

```cpp
explicit rc(T t) safe;
rc(const rc^ rhs) safe;
```

Moves `t` into new memory with one owner, or adds an owner to a value. A copy is
written `cpy r`. It copies no value, so it is quick, and works for any `T`.

- **Panics:** if memory runs out
- **Rust:** `Rc::new`, `Rc::clone`

```cpp
rc<string> a(string("shared"));
rc<string> b = cpy a;  // a second owner; the string isn't copied
drp a;
assert(*b == "shared");
```

With a `cell` inside, each owner can change the value, and all of them see it:

```cpp
rc<cell<int>> a(cell<int>(1));
rc<cell<int>> b = cpy a;
b->set(2);
assert(a->get() == 2);
```

### `try_new`

```cpp
[[nodiscard]] static expected<rc, T> try_new(T t) noexcept safe;
```

Moves `t` into new memory with one owner, as the constructor does. If memory
runs out, `.err` gives `t` back; the constructor panics there.

- **Rust:** `Rc::try_new`

```cpp
match (rc<string>::try_new(string("shared"))) {
  .ok(r)  => assert(*r == "shared" && r.strong_count() == 1);
  .err(s) => assert(s == "shared");  // no memory: the string is back
};
```

## Reading the value

### `operator*`

```cpp
const T^ operator*(const self^) noexcept safe;
```

Gives the value, for reading.

- **Rust:** `*r`

```cpp
rc<int> r(5);
assert(*r == 5);
```

### `operator->`

```cpp
const T^ operator->(const self^) noexcept safe;
```

Reaches a member of the value, for reading.

- **Rust:** `r.field`

```cpp
rc<string> r(string("text"));
assert(r->size() == 4);
```

## Counting the owners

### `strong_count`

```cpp
std::size_t strong_count(const self^) noexcept safe;
```

Returns how many `rc`s own the value.

- **Rust:** `Rc::strong_count`

```cpp
rc<int> a(1);
rc<int> b = cpy a;
assert(a.strong_count() == 2);
drp b;
assert(a.strong_count() == 1);
```

### `weak_count`

```cpp
std::size_t weak_count(const self^) noexcept safe;
```

Returns how many `weak`s refer to the value.

- **Rust:** `Rc::weak_count`

```cpp
rc<int> a(1);
auto w = a.downgrade();
assert(a.weak_count() == 1 && a.strong_count() == 1);
```

### `ptr_eq`

```cpp
bool ptr_eq(const self^, const rc^ other) noexcept safe;
```

Returns whether both own the same value in memory, not just equal ones.

- **Rust:** `Rc::ptr_eq`

```cpp
rc<int> a(1);
rc<int> b = cpy a;
rc<int> c(1);
assert(a.ptr_eq(b));
assert(!a.ptr_eq(c));  // equal values, but two of them
```

## Changing or taking the value

### `get_mut`

```cpp
optional<T^> get_mut(self^) noexcept safe;
```

Gives the value for writing if nothing else refers to it. Returns `.none` if there
is another `rc` or a `weak`.

- **Rust:** `Rc::get_mut`

```cpp
rc<int> a(1);
*(mut a.get_mut()).or_panic() = 2;
assert(*a == 2);
rc<int> b = cpy a;
assert((mut a.get_mut()).is_none());  // b would see the change
```

### `make_mut`

```cpp
T^ make_mut(self^) safe requires(is_clone_v<T>);
```

Gives the value for writing, and makes sure that no other owner sees the change.
If there are other owners, this one first gets a copy of the value for itself. If
there are only `weak`s, the value moves away from them, and their `upgrade` gives
`.none` from then on. Needs a `T` that can be copied.

- **Panics:** if memory runs out
- **Rust:** `Rc::make_mut`

```cpp
rc<int> a(1);
rc<int> b = cpy a;
*mut a.make_mut() = 2;  // a gets a value of its own first
assert(*a == 2 && *b == 1);
```

### `try_make_mut`

```cpp
[[nodiscard]] optional<T^> try_make_mut(self^) safe requires(is_clone_v<T>);
```

Gives the value for writing as `make_mut` does, or returns `.none`, with the `rc`
as it was, if memory runs out for the value's new place; `make_mut` panics
there. The only owner with no `weak`s needs no memory, so it never fails.

- **Rust:** none

```cpp
rc<int> a(1);
rc<int> b = cpy a;
match (mut a.try_make_mut()) -> void {
  .some(value) => *value = 2;  // a has a value of its own now
  .none        => { }          // no memory: a and b still share 1
};
assert(*b == 1);
```

### `try_unwrap`

```cpp
[[nodiscard]] expected<T, rc> try_unwrap(self) noexcept safe;
```

Uses up the `rc` and returns the value, if this is the only owner. Otherwise it
returns the `rc` itself as the error, so nothing is lost. `weak`s don't prevent
it; they are left without a value.

- **Rust:** `Rc::try_unwrap`

```cpp
rc<string> a(string("text"));
rc<string> b = cpy a;
rc<string> back = (rel a).try_unwrap().err_or_panic();  // b is an owner too
drp b;
string s = (rel back).try_unwrap().or_panic();
assert(s == "text");
```

## Referring without owning

### `downgrade`

```cpp
weak downgrade(const self^) noexcept safe;
```

Makes a `weak` that refers to the value but doesn't keep it alive.

- **Rust:** `Rc::downgrade`

```cpp
rc<int> r(1);
rc<int>::weak w = r.downgrade();
assert(w.upgrade().is_some());
drp r;
assert(w.upgrade().is_none());
```

### `weak`

```cpp
class weak {
public:
  weak(const weak^ rhs) safe;
  optional<rc> upgrade(const self^) noexcept safe;
};
```

A reference to a value that `rc`s own. Only `downgrade` and copying another `weak`
make one. The value is destroyed when the last `rc` goes, but its memory is freed
only when the last `weak` is gone too.

- **Rust:** `rc::Weak`

```cpp
rc<int> r(1);
auto w = r.downgrade();
auto w2 = cpy w;
assert(r.weak_count() == 2);
```

### `weak::upgrade`

```cpp
optional<rc> upgrade(const self^) noexcept safe;
```

Returns a new owner of the value, or `.none` if the value has been destroyed. This
is the only way to reach the value from a `weak`.

- **Rust:** `upgrade`

```cpp
rc<int> r(5);
auto w = r.downgrade();
rc<int> again = w.upgrade().or_panic();
drp r;
assert(*again == 5);  // the new owner keeps the value alive
```

## Values of different types

### `rc<dyn I>`

```cpp
template<class U+> rc/(where U: T)(rc<U> r) noexcept safe;
template<class U+> explicit rc/(where U: T)(U t) safe;
```

An `rc<dyn I>` shares an object of any type that implements the interface `I`, and
uses it through the methods of `I`. An `rc<U>` converts to it. The object stays
where it is, so the other owners still share it and the counts include all of
them.

It has the members of the other `rc`s except `make_mut` and `try_unwrap`. It has
its own `weak`, and an `rc<U>::weak` doesn't convert to that.

- **Panics:** the form that takes a value, if memory runs out
- **Rust:** `Rc<dyn I>`

```cpp
interface speaker {
  string speak(const self^) safe;
};

struct dog {};
impl dog : speaker {
  string speak(const self^) safe override { return string("woof"); }
};
```

```cpp
rc<dog> d(dog{});
rc<dyn speaker> s = cpy d;  // shares the same dog
assert(d.strong_count() == 2);
assert(s->speak() == "woof");
rc<dyn speaker> other(dog{});
assert(!other.ptr_eq(s));
```

## Interfaces

### Interfaces of `rc`

```cpp
impl rc<T> : cloneable;   // for any T: another owner
impl rc<T> : equal;       // and ordered, hashable, display
impl rc<T> : from<T>;
```

An `rc` can be compared, hashed and formatted when its value can. Each acts on
the value, so two `rc`s with equal values are equal. `ptr_eq` is the test for the
same value. There is no `operator==`; compare the values with `*a == *b`.

- **Rust:** `Clone`, `PartialEq`, `Ord`, `Hash`, `Display`, `From<T>`

```cpp
rc<int> a(1);
rc<int> b(1);
assert(a.equal::eq(^const b));  // compares the values
assert(display_string(^const a) == "1");
rc<int> c = into<rc<int>>(3);
assert(*c == 3);
```
