---
title: 'deque'
description: 'A double-ended queue: elements can be added and removed quickly at both ends.'
---

A double-ended queue: elements can be added and removed quickly at both ends.

```cpp
template<class T+> class deque;
```

Use `deque` when elements arrive at one end and leave at the other, or come and
go at both. Adding and removing at either end takes amortized constant time.
For everything else use `vector`, whose elements can be borrowed as one slice.
It is Rust's `VecDeque<T>` and `std::deque<T>`.

The elements are in one ring buffer: a block of memory in which the first
element can be anywhere, and the elements after the end of the block go on at
its start. Positions are always counted from the first element, so that isn't
visible to the program, except that the elements can't be borrowed as one
slice.

Four differences from `std::deque` matter in safe code:

- An index out of bounds panics; it is never undefined behaviour.
- While a borrow of an element is in use, the deque can't be changed.
- `pop_front`, `pop_back` and `remove` return the element they take out.
- The elements move when the deque grows. In `std::deque` they stay in place.

The examples use `format("{}", d)`, which gives the elements as text, to show
what a deque holds.

## Making a deque

### `deque`

```cpp
constexpr deque() safe;
deque(initializer_list<T> ilist) safe;
deque(const deque^ rhs) safe;
```

Makes an empty deque, one with the elements of a braced list, or a copy of
another deque. An empty deque allocates nothing. A
copy is written `cpy d` and copies each element, so it needs a `T` that can be
copied.

`to<deque<T>>(it)` makes a deque of the items that an iterator gives.

- **Rust:** `VecDeque::new()`, `VecDeque::from([1, 2, 3])`, `d.clone()`

```cpp
deque<int> d;
assert(d.empty());
mut d.push_back(1);
mut d.push_back(2);
deque<int> copy = cpy d;
mut copy.push_front(0);
assert(d.size() == 2 && copy.size() == 3);

deque<int> list = {1, 2, 3};
deque<int> counted = to<deque<int>>(views::iota(1, 4));
assert(format("{}", counted) == "[1, 2, 3]");
assert(list == counted);
```

## Size and elements

### `size`

```cpp
size_type size(const self^) noexcept safe;
```

Returns the number of elements.

- **Rust:** `len`

```cpp
deque<int> d = to<deque<int>>(views::iota(1, 4));
assert(d.size() == 3);
```

### `capacity`

```cpp
size_type capacity(const self^) noexcept safe;
```

Returns how many elements the deque can hold before it allocates again.

- **Rust:** `capacity`

```cpp
deque<int> d;
assert(d.capacity() == 0);
mut d.reserve(8);
mut d.push_back(1);
assert(d.capacity() == 8);
```

### `empty`

```cpp
[[nodiscard]] bool empty(const self^) noexcept safe;
```

Returns whether there are no elements.

- **Rust:** `is_empty`

```cpp
deque<int> d;
assert(d.empty());
mut d.push_back(1);
assert(!d.empty());
```

### `operator[]`

```cpp
const T^ operator[](const self^, size_type i) noexcept safe;
T^ operator[](self^, size_type i) noexcept safe;
```

Gives element `i`, counted from the front, to read or, with `mut`, to change.

- **Panics:** if `i >= size()`
- **Rust:** `d[i]`

```cpp
deque<int> d;
mut d.push_back(10);
mut d.push_back(20);
mut d.push_front(5);
assert(d[0] == 5 && d[2] == 20);
mut d[2] = 25;
assert(d[2] == 25);
```

### `get`

```cpp
optional<const T^> get(const self^, size_type i) noexcept safe;
```

Borrows element `i`, or returns `.none` if there is no such element;
`operator[]` panics there.

- **Rust:** `get`

```cpp
deque<int> d = to<deque<int>>(views::iota(1, 4));
assert(*d.get(1).or_panic() == 2);
assert(d.get(3).is_none());
```

### `get_mut`

```cpp
optional<T^> get_mut(self^, size_type i) noexcept safe;
```

Borrows element `i` to change it, or returns `.none` if there is no such
element.

- **Rust:** `get_mut`

```cpp
deque<int> d = to<deque<int>>(views::iota(1, 4));
*(mut d.get_mut(1)).or_panic() = 20;
assert(d[1] == 20);
assert((mut d.get_mut(3)).is_none());
```

### `first`, `last`

```cpp
optional<const T^> first(const self^) noexcept safe;
optional<const T^> last(const self^) noexcept safe;
```

Borrows the first or the last element, or returns `.none` if the deque is
empty; `front` and `back` panic there.

- **Rust:** `front`, `back`

```cpp
deque<int> d = to<deque<int>>(views::iota(1, 4));
assert(*d.first().or_panic() == 1);
assert(*d.last().or_panic() == 3);
deque<int> none;
assert(none.first().is_none() && none.last().is_none());
```

### `first_mut`, `last_mut`

```cpp
optional<T^> first_mut(self^) noexcept safe;
optional<T^> last_mut(self^) noexcept safe;
```

Borrows the first or the last element to change it, or returns `.none` if
the deque is empty.

- **Rust:** `front_mut`, `back_mut`

```cpp
deque<int> d = to<deque<int>>(views::iota(1, 4));
*(mut d.first_mut()).or_panic() = 10;
*(mut d.last_mut()).or_panic() = 30;
assert(d[0] == 10 && d[2] == 30);
deque<int> none;
assert((mut none.first_mut()).is_none());
```

### `front`

```cpp
const T^ front(const self^) noexcept safe;
T^ front(self^) noexcept safe;
```

Borrows the first element.

- **Panics:** if the deque is empty
- **Rust:** `d.front().unwrap()`

```cpp
deque<int> d = to<deque<int>>(views::iota(1, 4));
assert(*d.front() == 1);
*mut d.front() = 10;
assert(d[0] == 10);
```

### `back`

```cpp
const T^ back(const self^) noexcept safe;
T^ back(self^) noexcept safe;
```

Borrows the last element.

- **Panics:** if the deque is empty
- **Rust:** `d.back().unwrap()`

```cpp
deque<int> d = to<deque<int>>(views::iota(1, 4));
assert(*d.back() == 3);
*mut d.back() = 30;
assert(d[2] == 30);
```

### `operator==`

```cpp
bool operator==(const self^, const deque^ rhs) safe;
```

Returns whether both have the same length and equal elements. `!=` works too.

- **Rust:** `==`, `!=`

```cpp
deque<int> a = to<deque<int>>(views::iota(1, 4));
deque<int> b = cpy a;
assert(a == b);
mut b.push_back(4);
assert(a != b);
```

## Adding elements

### `push_back`

```cpp
void push_back(self^, T t) safe;
```

Adds `t` at the end. The deque takes ownership of it.

- **Rust:** `push_back`

```cpp
deque<string> names;
mut names.push_back(string("Ada"));
mut names.push_back(string("Grace"));
assert(*names.back() == "Grace");
```

### `push_front`

```cpp
void push_front(self^, T t) safe;
```

Adds `t` at the front, so that every other element's position goes up by one.
No element moves, unless the buffer is full and has to grow.

- **Rust:** `push_front`

```cpp
deque<int> d;
mut d.push_front(2);
mut d.push_front(1);
assert(format("{}", d) == "[1, 2]");
```

### `insert`

```cpp
void insert(self^, size_type i, T t) safe;
```

Puts `t` before position `i`. `i` can be `size()`, which adds at the end. The
elements before `i` or those after it move by one, whichever are fewer.

- **Panics:** if `i > size()`
- **Rust:** `insert`

```cpp
deque<int> d;
mut d.push_back(1);
mut d.push_back(3);
mut d.insert(1, 2);
assert(format("{}", d) == "[1, 2, 3]");
```

### `try_insert`

```cpp
[[nodiscard]] expected<(), T> try_insert(self^, size_type i, T t) safe;
```

Inserts `t` before position `i`, as `insert` does. If `i > size()` or memory
runs out, the deque is left as it was and `.err` gives `t` back; `insert`
panics there.

- **Rust:** none

```cpp
deque<int> d;
mut d.push_back(1);
mut d.push_back(3);
assert((mut d.try_insert(1, 2)).is_ok());
assert((mut d.try_insert(9, 7)).err_or_panic() == 7);  // 7 comes back
assert(format("{}", d) == "[1, 2, 3]");
```

### `resize`

```cpp
void resize(self^, size_type n, T value) safe;
```

Makes the size `n`, by dropping the elements after that or by adding copies of
`value` at the end. Needs a `T` that can be copied.

- **Rust:** `resize`

```cpp
deque<int> d = to<deque<int>>(views::iota(1, 4));
mut d.resize(5, 9);
assert(format("{}", d) == "[1, 2, 3, 9, 9]");
mut d.resize(1, 0);
assert(d.size() == 1);
```

### `reserve`

```cpp
void reserve(self^, size_type n) safe;
```

Makes the capacity at least `n`, counted from the first element. Rust's
`reserve` counts the elements to add.

- **Rust:** `reserve(n - len)`

```cpp
deque<int> d;
mut d.reserve(50);
assert(d.capacity() >= 50 && d.empty());
```

### `try_reserve`

```cpp
[[nodiscard]] bool try_reserve(self^, size_type n) noexcept safe;
```

Makes the capacity at least `n`, as `reserve` does, and returns true. If the
memory can't be had, the deque is left as it was and the result is false;
`reserve` panics there.

- **Rust:** `try_reserve_exact(n - len)`

```cpp
deque<int> d;
assert(!mut d.try_reserve(std::size_t(-1)));  // no such memory
assert(mut d.try_reserve(50));
assert(d.capacity() >= 50 && d.empty());
```

### `try_push_back`, `try_push_front`

```cpp
[[nodiscard]] expected<(), T> try_push_back(self^, T t) noexcept safe;
[[nodiscard]] expected<(), T> try_push_front(self^, T t) noexcept safe;
```

Add `t` at the end or at the front, as `push_back` and `push_front` do. If the
deque is full and can't grow, it is left as it was and `.err` gives `t` back;
`push_back` and `push_front` panic there.

- **Rust:** `try_reserve(1)`, then `push_back` or `push_front`

```cpp
deque<int> d;
assert((mut d.try_push_back(2)).is_ok());
assert((mut d.try_push_front(1)).is_ok());
assert(format("{}", d) == "[1, 2]");
```

### `try_resize`, `try_shrink_to_fit`, `try_clone`

```cpp
[[nodiscard]] bool try_resize(self^, size_type n, T value) safe;
[[nodiscard]] bool try_shrink_to_fit(self^) noexcept safe;
[[nodiscard]] optional<deque> try_clone(const self^) safe;
```

Do what `resize`, `shrink_to_fit` and `cpy` do, and report running out of memory
where those panic: the first two return false and leave the deque as it was,
and `try_clone` returns `.none`. Copying an element can still panic if the
element's own copy runs out of memory.

- **Rust:** none

```cpp
deque<int> d;
if (mut d.try_resize(3, 7)) assert(format("{}", d) == "[7, 7, 7]");
match (d.try_clone()) {
  .some(copy) => assert(copy == d);
  .none       => assert(d.size() == 3);  // no memory: d is untouched
};
if (mut d.try_shrink_to_fit()) assert(d.capacity() == d.size());
```

## Removing elements

### `pop_front`

```cpp
optional<T> pop_front(self^) noexcept safe;
```

Takes out the first element and returns it, or returns `.none` if the deque is
empty.

- **Rust:** `pop_front`

```cpp
deque<int> d;
mut d.push_back(1);
mut d.push_back(2);
assert(mut d.pop_front() == optional<int>(.some(1)));
assert(mut d.pop_front() == optional<int>(.some(2)));
assert((mut d.pop_front()).is_none());
```

### `pop_back`

```cpp
optional<T> pop_back(self^) noexcept safe;
```

Takes out the last element and returns it, or returns `.none` if the deque is
empty.

- **Rust:** `pop_back`

```cpp
deque<int> d;
mut d.push_back(1);
mut d.push_back(2);
assert(mut d.pop_back() == optional<int>(.some(2)));
assert(d.size() == 1);
```

### `remove`

```cpp
T remove(self^, size_type i) safe;
```

Takes out element `i` and returns it. The elements before it or those after it
move by one to close the gap, whichever are fewer.

- **Panics:** if `i >= size()`
- **Rust:** `d.remove(i).unwrap()`

```cpp
deque<int> d = to<deque<int>>(views::iota(1, 5));
int removed = mut d.remove(1);
assert(removed == 2);
assert(format("{}", d) == "[1, 3, 4]");
```

### `try_remove`

```cpp
[[nodiscard]] optional<T> try_remove(self^, size_type i) safe;
```

Removes and returns element `i`, as `remove` does, or returns `.none` if `i` is
out of bounds; `remove` panics there.

- **Rust:** `remove`

```cpp
deque<int> d = to<deque<int>>(views::iota(1, 5));
assert((mut d.try_remove(1)).or_panic() == 2);
assert((mut d.try_remove(3)).is_none());
assert(format("{}", d) == "[1, 3, 4]");
```

### `truncate`

```cpp
void truncate(self^, size_type n) safe;
```

Drops the elements from `n` on, the last one first. Does nothing if there are
no more than `n`.

- **Rust:** `truncate`

```cpp
deque<int> d = to<deque<int>>(views::iota(1, 4));
mut d.truncate(1);
assert(d.size() == 1);
mut d.truncate(5);  // longer than the deque: no effect
assert(d.size() == 1);
```

### `clear`

```cpp
void clear(self^) safe;
```

Drops every element and keeps the capacity.

- **Rust:** `clear`

```cpp
deque<int> d = to<deque<int>>(views::iota(1, 4));
mut d.clear();
assert(d.empty() && d.capacity() >= 3);
```

### `retain`

```cpp
template<class F> void retain(self^, F keep) safe;
```

Keeps the elements for which `keep` returns true, in order, and drops the
others. `keep` is given a `const T^`.

- **Rust:** `retain`

```cpp
deque<int> d = to<deque<int>>(views::iota(1, 5));
mut d.retain([](const int^ x) safe { return *x % 2 == 0; });
assert(format("{}", d) == "[2, 4]");
```

### `retain_mut`

```cpp
template<class F> void retain_mut(self^, F keep) safe;
```

As `retain`, but `keep` is given a `T^`, so it can change the elements it
keeps.

- **Rust:** `retain_mut`

```cpp
deque<int> d = to<deque<int>>(views::iota(1, 5));
mut d.retain_mut([](int^ x) safe { *x *= 10; return *x > 20; });
assert(format("{}", d) == "[30, 40]");
```

### `shrink_to_fit`

```cpp
void shrink_to_fit(self^) safe;
```

Gives back the memory that the elements don't use.

- **Rust:** `shrink_to_fit`

```cpp
deque<int> d;
mut d.reserve(100);
mut d.push_back(1);
mut d.shrink_to_fit();
assert(d.capacity() == 1);
```

## Changing the order

### `swap`

```cpp
void swap(self^, size_type i, size_type j) safe;
```

Exchanges two elements.

- **Panics:** if either is out of bounds
- **Rust:** `swap`

```cpp
deque<int> d = to<deque<int>>(views::iota(1, 4));
mut d.swap(0, 2);
assert(format("{}", d) == "[3, 2, 1]");
```

### `try_swap`

```cpp
[[nodiscard]] bool try_swap(self^, size_type i, size_type j) safe;
```

Exchanges two elements, as `swap` does, and returns true. If either position
is out of bounds, the deque is left as it was and the result is false; `swap`
panics there.

- **Rust:** none

```cpp
deque<int> d = to<deque<int>>(views::iota(1, 4));
assert(!mut d.try_swap(0, 3));
assert(mut d.try_swap(0, 2));
assert(format("{}", d) == "[3, 2, 1]");
```

## Going through the elements

A `for` over a deque uses these: `for (const T^ x : d)` gives the elements to
read, `for (T^ x : mut d)` to change, and `for (T x : rel d)` to keep.

### `iter`

```cpp
deque_iterator<T> iter(const self^) noexcept safe;
deque_iterator_mut<T> iter(self^) noexcept safe;
```

Gives a borrow of each element from front to back, to read or, with `mut`, to
change.

- **Rust:** `iter`, `iter_mut`

```cpp
deque<int> d = to<deque<int>>(views::iota(1, 4));
int sum = 0;
for (const int^ x : d.iter())
  sum += *x;
assert(sum == 6);
for (int^ x : mut d)
  *x *= 10;
for (int^ x : mut d.iter())
  *x += 1;
assert(d == deque<int>{11, 21, 31});
```

### `into_iter`

```cpp
deque_into_iterator<T> into_iter(self) noexcept safe;
```

Uses up the deque and gives each element by value, from front to back. Elements
that haven't been given out are dropped with the iterator.

- **Rust:** `into_iter`

```cpp
deque<string> names;
mut names.push_back(string("Ada"));
mut names.push_back(string("Grace"));
string all;
for (string name : (rel names).into_iter())
  mut all.append(name.str());
assert(all == "AdaGrace");
```
