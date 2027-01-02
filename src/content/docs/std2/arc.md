---
title: 'arc'
description: 'One value with several owners, which can be on different threads.'
---

One value with several owners, which can be on different threads.

```cpp
template<class T+> class arc;
template<class T+> class arc<T>::weak;
```

Copying an `arc` makes another owner of the same value; the value itself isn't
copied. The value is destroyed when its last owner is dropped. Use `arc` to give
several threads one value when none of them clearly outlives the others. When they
all end within one function, `thread::scope` lets them borrow the value and no
`arc` is needed. It is Rust's `Arc<T>` and does the job of `std::shared_ptr<T>`.

Three differences from `std::shared_ptr` matter:

- An `arc` always has a value. There is no null `arc`.
- The value can only be read, because other owners may be reading it. To change a
  shared value, put it in a `mutex` or make it an `atomic`: `arc<mutex<int>>`.
- An `arc` can go to another thread only if its value is `send` and `sync`. The
  compiler checks this.

On one thread, `rc` does the same with less work for the counts.

Owners that refer to each other in a circle are never destroyed. Make one of the
references an `arc<T>::weak`, which doesn't keep the value alive.

An `arc` compares, hashes and prints as its value does.

## Making an arc

### `arc`

```cpp
explicit arc(T t) safe;
template<typename T2> explicit arc(T2 t) safe;
arc(const arc^ rhs) safe;
```

Moves `t` into memory of its own and becomes its first owner. The second form
makes the `T` from a value of another type. A copy, written `cpy a`, is another
owner of the same value and takes the same short time for any `T`.

- **Panics:** if memory runs out
- **Rust:** `Arc::new`, `Arc::clone`

```cpp
arc<string> a(string("shared"));
arc<string> b = cpy a;  // another owner of the same string
thread t([b = rel b]() safe { assert(b->size() == 6); });
(rel t).join();
assert(*a == "shared");
```

### `try_new`

```cpp
[[nodiscard]] static expected<arc, T> try_new(T t) noexcept safe;
```

Moves `t` into memory of its own, as the constructor does. If memory runs out,
`.err` gives `t` back; the constructor panics there.

- **Rust:** `Arc::try_new`

```cpp
match (arc<string>::try_new(string("shared"))) {
  .ok(a)  => assert(*a == "shared" && a.strong_count() == 1);
  .err(s) => assert(s == "shared");  // no memory: the string is back
};
```

## Reading and changing the value

### `arc::operator*`

```cpp
const T^ operator*(const self^) noexcept safe;
```

Borrows the value, to read it.

- **Rust:** `*a`

```cpp
arc<int> a(5);
assert(*a == 5);
```

### `arc::operator->`

```cpp
const T^ operator->(const self^) noexcept safe;
```

Uses a member of the value. It can call the members that don't change the value,
which for an `atomic` or a `mutex` is all that is needed.

- **Rust:** `a.member`

```cpp
arc<atomic<int>> hits(atomic<int>(0));
arc<atomic<int>> same = cpy hits;
same->fetch_add(1);
assert(hits->load() == 1);
```

### `arc::get_mut`

```cpp
optional<T^> get_mut(self^) noexcept safe;
```

Borrows the value to change it, if this is the only `arc` and there is no `weak`.
Otherwise it gives `.none`.

- **Rust:** `Arc::get_mut`

```cpp
arc<int> a(1);
*mut a.get_mut().or_panic() = 2;
assert(*a == 2);
arc<int> b = cpy a;
assert((mut a.get_mut()).is_none());  // 'b' shares the value
```

### `arc::make_mut`

```cpp
T^ make_mut(self^) safe requires(is_clone_v<T>);
```

Borrows the value to change it, whether it is shared or not. If other `arc`s share
the value, this one first gets a copy of its own, and the others keep the old
value. If there are only `weak`s, the value moves to new memory and they are left
without one. Needs a `T` that can be copied.

- **Panics:** if memory runs out
- **Rust:** `Arc::make_mut`

```cpp
arc<int> a(1);
arc<int> b = cpy a;
*mut a.make_mut() = 2;  // 'a' gets a value of its own first
assert(*a == 2 && *b == 1);
```

### `arc::try_make_mut`

```cpp
[[nodiscard]] optional<T^> try_make_mut(self^) safe requires(is_clone_v<T>);
```

Borrows the value to change it as `make_mut` does, or returns `.none`, with the
`arc` as it was, if memory runs out for the value's new place; `make_mut` panics
there.

- **Rust:** none

```cpp
arc<int> a(1);
arc<int> b = cpy a;
match (mut a.try_make_mut()) -> void {
  .some(value) => *value = 2;  // 'a' has a value of its own now
  .none        => { }          // no memory: both still share 1
};
assert(*b == 1);
```

### `arc::try_unwrap`

```cpp
[[nodiscard]] expected<T, arc> try_unwrap(self) noexcept safe;
```

Takes the value out, if this is the only `arc`. Otherwise it gives this `arc` back
as the error. `weak`s don't prevent it, and are left without a value.

If two threads try at the same moment with the last two `arc`s, it can happen that
neither gets the value.

- **Rust:** `Arc::try_unwrap`

```cpp
arc<string> a(string("text"));
arc<string> b = cpy a;
arc<string> back = (rel a).try_unwrap().err_or_panic();  // 'b' shares it
drp b;
string s = (rel back).try_unwrap().or_panic();
assert(s == "text");
```

## Comparing and counting

### `arc::ptr_eq`

```cpp
bool ptr_eq(const self^, const arc^ other) noexcept safe;
```

Returns whether both own the same value in memory. `==` compares the values
instead.

- **Rust:** `Arc::ptr_eq`

```cpp
arc<int> a(1);
arc<int> b = cpy a;
arc<int> c(1);
assert(a.ptr_eq(b));
assert(!a.ptr_eq(c));  // equal, but another value
```

### `arc::strong_count`

```cpp
std::size_t strong_count(const self^) noexcept safe;
```

Returns how many `arc`s own the value. Another thread can change the number at any
moment, so use it for tests and messages, not to decide whether the value is
shared. `get_mut` decides that correctly.

- **Rust:** `Arc::strong_count`

```cpp
arc<int> a(1);
arc<int> b = cpy a;
assert(a.strong_count() == 2);
drp b;
assert(a.strong_count() == 1);
```

### `arc::weak_count`

```cpp
std::size_t weak_count(const self^) noexcept safe;
```

Returns how many `weak`s refer to the value. Another thread can change the number
at any moment.

- **Rust:** `Arc::weak_count`

```cpp
arc<int> a(1);
auto w = a.downgrade();
assert(a.weak_count() == 1 && a.strong_count() == 1);
```

## Weak references

An `arc<T>::weak` refers to the value without keeping it alive. Use it for a cache,
or for the way back from a child to its parent.

### `arc::downgrade`

```cpp
weak downgrade(const self^) noexcept safe;
```

Makes a weak reference to the value.

- **Rust:** `Arc::downgrade`

```cpp
arc<int> a(5);
arc<int>::weak w = a.downgrade();
assert(*w.upgrade().or_panic() == 5);
drp a;
assert(w.upgrade().is_none());
```

### `arc::weak`

```cpp
weak(const weak^ rhs) safe;
```

A copy, written `cpy w`, is another weak reference to the same value. The first one
comes from `downgrade`; there is no empty `weak`.

- **Rust:** `Weak::clone`

```cpp
arc<int> a(1);
arc<int>::weak w = a.downgrade();
arc<int>::weak other = cpy w;
assert(a.weak_count() == 2);
```

### `arc::weak::upgrade`

```cpp
optional<arc> upgrade(const self^) noexcept safe;
```

Gives a new owner of the value, or `.none` if the value has been destroyed. While
that owner lives, the value stays.

- **Rust:** `Weak::upgrade`

```cpp
arc<int> a(5);
auto w = a.downgrade();
match (w.upgrade()) {
  .some(owner) => assert(*owner == 5);
  .none => assert(false);
};
```

## Sharing through an interface

### `arc<dyn I>`

```cpp
template<class U+>
arc/(where U: T)(arc<U> r) noexcept safe;
template<class U+>
explicit arc/(where U: T)(U t) safe;
arc(const arc^ rhs) safe;
```

Here `T` is `dyn I`. An `arc<dyn I>` owns an object of any type that implements the
interface `I`. Make one from such an object, or from an `arc` of one. In the second
case both share the same object and its counts.

To give one to another thread, write `arc<dyn I + send + sync>`. It accepts only
objects that are both.

It has the members `operator*`, `operator->`, `get_mut`, `ptr_eq`, `downgrade`,
`strong_count` and `weak_count`, and a `weak` of its own. It has no `make_mut` and
no `try_unwrap`, because they need to know the size of the object.

- **Panics:** if memory runs out, when made from an object
- **Rust:** `Arc<dyn I>`

```cpp
interface shape {
  int area(const self^) safe;
};
struct square { int side; };
impl square : shape {
  int area(const self^) safe override { return self->side * self->side; }
};
```

```cpp
arc<dyn shape> a(square{3});
arc<square> s(square{4});
arc<dyn shape> b = cpy s;  // shares the square with 's'
assert(a->area() == 9 && b->area() == 16);
assert(s.strong_count() == 2);

arc<dyn shape + send + sync> c(square{5});
int area = thread::spawn([c = rel c]() safe { return c->area(); }).join();
assert(area == 25);
```
