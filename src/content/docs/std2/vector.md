---
title: 'vector'
description: 'A contiguous, growable array that owns its elements.'
---

A contiguous, growable array that owns its elements.

```cpp
template<class T+> class vector;
```

Its capacity doubles when it fills, so `push_back` takes amortized constant
time. It is Rust's `Vec<T>` and `std::vector<T>`.

Three differences from `std::vector` matter in safe code:

- An index out of bounds panics; it is never undefined behaviour.
- While a borrow of an element is in use, the vector can't be changed, so an
  element can't move or go away under a borrow of it.
- `pop_back`, `remove` and `swap_remove` return the element they take out.

## Making a vector

### `vector`

```cpp
constexpr vector() safe;
vector(initializer_list<T> ilist) safe;
vector(const vector^ rhs) safe;
```

Makes an empty vector, one with the elements of a braced list, or a copy of
another vector. An empty vector allocates nothing. A copy is written `cpy v`
and copies each element, so it needs a `T` that can be copied.

- **Rust:** `Vec::new()`, `vec![1, 2, 3]`, `v.clone()`

```cpp
vector<int> empty;
vector<int> v = {1, 2, 3};
vector<int> copy = cpy v;
mut copy.push_back(4);
assert(empty.empty());
assert(v.size() == 3 && copy.size() == 4);
```

### `with_capacity`

```cpp
static vector with_capacity(size_type n) safe;
```

Makes an empty vector with room for `n` elements, so that adding up to `n` of
them allocates only once.

- **Rust:** `Vec::with_capacity`

```cpp
auto v = vector<int>::with_capacity(100);
assert(v.empty() && v.capacity() == 100);
```

## Size and elements

### `size`

```cpp
size_type size(const self^) noexcept safe;
```

Returns the number of elements.

- **Rust:** `len`

```cpp
vector<int> v = {1, 2, 3};
assert(v.size() == 3);
```

### `capacity`

```cpp
size_type capacity(const self^) noexcept safe;
```

Returns how many elements the vector can hold before it allocates again.

- **Rust:** `capacity`

```cpp
auto v = vector<int>::with_capacity(8);
mut v.push_back(1);
assert(v.capacity() == 8);
```

### `empty`

```cpp
[[nodiscard]] bool empty(const self^) noexcept safe;
```

Returns whether there are no elements.

- **Rust:** `is_empty`

```cpp
vector<int> v;
assert(v.empty());
mut v.push_back(1);
assert(!v.empty());
```

### `operator[]`

```cpp
const T^ operator[](const self^, size_type i) safe;
T^ operator[](self^, size_type i) safe;
const T^ operator[](const self^, size_type i, no_runtime_check);
T^ operator[](self^, size_type i, no_runtime_check);
```

Gives element `i`, to read or, with `mut`, to change.

- **Panics:** if `i >= size()`
- **Rust:** `v[i]`

```cpp
vector<int> v = {10, 20, 30};
assert(v[1] == 20);
mut v[1] = 25;
assert(v[1] == 25);
```

`v[i; unsafe]` calls the overloads that don't check the index. They aren't
`safe`, so the program has to know that `i` is in bounds.

- **Rust:** `get_unchecked`

```cpp
vector<int> v = {10, 20, 30};
int sum = 0;
for (std::size_t i = 0; i < v.size(); ++i)
  sum += v[i; unsafe];  // i is in bounds
assert(sum == 60);
```

### `front`

```cpp
const T^ front(const self^) noexcept safe;
T^ front(self^) noexcept safe;
```

Borrows the first element.

- **Panics:** if the vector is empty
- **Rust:** `v.first().unwrap()`

```cpp
vector<int> v = {10, 20, 30};
assert(*v.front() == 10);
*mut v.front() = 11;
assert(v[0] == 11);
```

### `back`

```cpp
const T^ back(const self^) noexcept safe;
T^ back(self^) noexcept safe;
```

Borrows the last element.

- **Panics:** if the vector is empty
- **Rust:** `v.last().unwrap()`

```cpp
vector<int> v = {10, 20, 30};
assert(*v.back() == 30);
```

### `get`

```cpp
optional<const T^> get(const self^, size_type i) noexcept safe;
```

Borrows element `i`, or returns `.none` if there is no such element. Use it
when the index may be out of bounds; `v[i]` panics there.

- **Rust:** `get`

```cpp
vector<int> v = {10, 20, 30};
assert(*v.get(1).or_panic() == 20);
assert(v.get(3).is_none());
int found = match (v.get(7)) {
  .some(x) => *x;
  .none    => -1;
};
assert(found == -1);
```

### `get_mut`

```cpp
optional<T^> get_mut(self^, size_type i) noexcept safe;
```

Borrows element `i` to change it, or returns `.none` if there is no such
element.

- **Rust:** `get_mut`

```cpp
vector<int> v = {10, 20, 30};
*(mut v.get_mut(1)).or_panic() += 1;
assert(v[1] == 21);
assert((mut v.get_mut(3)).is_none());
```

### `first`, `last`

```cpp
optional<const T^> first(const self^) noexcept safe;
optional<const T^> last(const self^) noexcept safe;
```

Borrows the first or the last element, or returns `.none` if the vector is
empty; `front` and `back` panic there.

- **Rust:** `first`, `last`

```cpp
vector<int> v = {10, 20, 30};
assert(*v.first().or_panic() == 10);
assert(*v.last().or_panic() == 30);
vector<int> none;
assert(none.first().is_none() && none.last().is_none());
```

### `first_mut`, `last_mut`

```cpp
optional<T^> first_mut(self^) noexcept safe;
optional<T^> last_mut(self^) noexcept safe;
```

Borrows the first or the last element to change it, or returns `.none` if
the vector is empty.

- **Rust:** `first_mut`, `last_mut`

```cpp
vector<int> v = {10, 20, 30};
*(mut v.first_mut()).or_panic() = 1;
*(mut v.last_mut()).or_panic() = 3;
assert((v == vector<int>{1, 20, 3}));
vector<int> none;
assert((mut none.last_mut()).is_none());
```

### `slice`

```cpp
const [T; dyn]^ slice(const self^) noexcept safe;
[T; dyn]^ slice(self^) noexcept safe;
```

Borrows all the elements as a slice. Sorting, searching and the other
algorithms work on slices, so this is how to use them on a vector.

- **Rust:** `as_slice`, `as_mut_slice`

```cpp
vector<int> v = {3, 1, 2};
sort(mut v.slice());
assert(v[0] == 1 && v[2] == 3);
```

### `data`

```cpp
const T* data(const self^) noexcept safe;
T* data(self^) noexcept safe;
```

Returns a pointer to the first element, for calling C functions. It is null if
the vector has never allocated. Using the pointer is unsafe.

- **Rust:** `as_ptr`, `as_mut_ptr`

```cpp
vector<int> v = {1, 2, 3};
const int* p = v.data();
unsafe { assert(p[2] == 3); }
```

### `contains`

```cpp
bool contains(const self^, const T^ value) safe;
```

Returns whether an element equals `value`. It looks at each element in turn.

- **Rust:** `contains`

```cpp
vector<int> v = {1, 2, 3};
assert(v.contains(2));
assert(!v.contains(7));
```

### `operator==`

```cpp
bool operator==(const self^, const vector^ rhs) safe;
```

Returns whether both have the same length and equal elements.

- **Rust:** `==`

```cpp
vector<int> a = {1, 2};
vector<int> b = {1, 2};
assert(a == b);
```

### `operator<`, `>`, `<=`, `>=`

```cpp
bool operator<(const self^, const vector^ rhs) safe;
bool operator>(const self^, const vector^ rhs) safe;
```

Compares in dictionary order: the first pair of elements that differ decides,
and a vector that the other starts with comes first.

- **Rust:** `<`, `>`, `<=`, `>=`

```cpp
vector<int> a = {1, 2};
vector<int> b = {1, 2, 0};
vector<int> c = {1, 3};
assert(a < b && b < c);
assert(c > a && a <= a && b >= a);
```

## Adding elements

### `push_back`

```cpp
void push_back(self^, T t) safe;
```

Adds `t` at the end. The vector takes ownership of it.

- **Rust:** `push`

```cpp
vector<string> names;
mut names.push_back(string("Ada"));
mut names.push_back(string("Grace"));
assert(names.size() == 2);
```

### `insert`

```cpp
void insert(self^, size_type i, T t) safe;
```

Puts `t` before position `i`, moving the later elements up by one. `i` can be
`size()`, which adds at the end.

- **Panics:** if `i > size()`
- **Rust:** `insert`

```cpp
vector<int> v = {1, 3};
mut v.insert(1, 2);
assert((v == vector<int>{1, 2, 3}));
```

### `try_insert`

```cpp
[[nodiscard]] expected<(), T> try_insert(self^, size_type i, T t) safe;
```

Inserts `t` before position `i`, as `insert` does. If `i > size()` or memory
runs out, the vector is left as it was and `.err` gives `t` back; `insert`
panics there.

- **Rust:** none

```cpp
vector<string> v = {string("a"), string("c")};
assert((mut v.try_insert(1, string("b"))).is_ok());
assert(v.size() == 3 && v[1] == "b");
// Position 9 doesn't exist: the string comes back.
string back = (mut v.try_insert(9, string("z"))).err_or_panic();
assert(back == "z" && v.size() == 3);
```

### `try_insert_range`, `try_append_range`, `try_resize`

```cpp
[[nodiscard]] bool try_insert_range(self^, size_type i, const [T; dyn]^ s) safe;
[[nodiscard]] bool try_append_range(self^, const [T; dyn]^ s) safe;
[[nodiscard]] bool try_resize(self^, size_type n, T value) safe;
```

Do what `insert_range`, `append_range` and `resize` do, and return true. Where
those panic, the vector is left as it was and the result is false: if
`i > size()`, and if memory runs out for the vector. Copying an element can
still panic if the element's own copy runs out of memory.

- **Rust:** none

```cpp
vector<int> v = {1, 4};
vector<int> middle = {2, 3};
assert(!mut v.try_insert_range(3, middle.slice()));  // past the end
assert(mut v.try_insert_range(1, middle.slice()));
assert(mut v.try_append_range(middle.slice()));
assert(mut v.try_resize(7, 0));
assert((v == vector<int>{1, 2, 3, 4, 2, 3, 0}));
```

### `try_clone`

```cpp
[[nodiscard]] optional<vector> try_clone(const self^) safe;
```

Returns a copy of the vector, as `cpy v` makes, or `.none` if memory runs out
for it; `cpy` panics there.

- **Rust:** none

```cpp
vector<int> v = {1, 2, 3};
match (v.try_clone()) {
  .some(copy) => assert(copy == v);
  .none       => assert(v.size() == 3);  // no memory: v is untouched
};
```

### `try_with_capacity`, `try_append`, `try_extend`, `try_shrink_to_fit`

```cpp
[[nodiscard]] static optional<vector> try_with_capacity(size_type n) noexcept safe;
[[nodiscard]] expected<(), vector> try_append(self^, vector other) noexcept safe;
template<iterator I> [[nodiscard]] expected<(), T> try_extend(self^, I it) safe;
[[nodiscard]] bool try_shrink_to_fit(self^) noexcept safe;
```

Do what `with_capacity`, `append`, `extend` and `shrink_to_fit` do, and report
running out of memory where those panic. `try_append` gives `other` back in
`.err` and leaves the vector as it was. `try_extend` stops at the first item
there is no room for and gives that item back in `.err`; the items before it
stay in the vector, and the rest are still in the iterator, which
`views::by_ref` keeps for you. `try_shrink_to_fit` returns false and keeps the
capacity.

- **Rust:** `Vec::try_with_capacity`; none for the others

```cpp
vector<int> v = vector<int>::try_with_capacity(8).or_panic();
assert(v.capacity() >= 8 && v.empty());
vector<int> more = {1, 2};
match (mut v.try_append(rel more)) {
  .ok(_)     => assert(v.size() == 2);
  .err(back) => assert(back.size() == 2 && v.empty());  // no memory
};
match (mut v.try_extend(views::iota(3, 6))) {
  .ok(_)     => assert((v == vector<int>{1, 2, 3, 4, 5}));
  .err(item) => assert(item >= 3);  // the item there was no room for
};
if (mut v.try_shrink_to_fit()) assert(v.capacity() == v.size());
```

### `append`

```cpp
void append(self^, vector other) safe;
```

Moves the elements of `other` to the end of this vector. `other` is used up,
so it is given with `rel`.

- **Rust:** `append`

```cpp
vector<int> v = {1, 2};
vector<int> more = {3, 4};
mut v.append(rel more);  // 'more' can't be used after this
assert((v == vector<int>{1, 2, 3, 4}));
```

### `append_range`

```cpp
void append_range(self^, const [T; dyn]^ s) safe;
```

Adds a copy of each element of a slice. Needs a `T` that can be copied.

- **Rust:** `extend_from_slice`

```cpp
vector<int> v = {1, 2};
vector<int> more = {3, 4};
mut v.append_range(more.slice());
assert(v.size() == 4 && more.size() == 2);
```

### `insert_range`

```cpp
void insert_range(self^, size_type i, const [T; dyn]^ s) safe;
```

Puts a copy of each element of a slice before position `i`. Needs a `T` that
can be copied.

- **Panics:** if `i > size()`
- **Rust:** `splice(i..i, ...)`

```cpp
vector<int> v = {1, 4};
vector<int> middle = {2, 3};
mut v.insert_range(1, middle.slice());
assert((v == vector<int>{1, 2, 3, 4}));
```

### `extend`

```cpp
template<iterator I> void extend(self^, I it) safe;
```

Adds every item that an iterator gives. The items must have the type `T`.

- **Rust:** `extend`

```cpp
vector<int> v = {1, 2};
mut v.extend(views::iota(3, 6));
assert((v == vector<int>{1, 2, 3, 4, 5}));
```

### `resize`

```cpp
void resize(self^, size_type n, T value) safe;
```

Makes the size `n`, by dropping the elements after that or by adding copies of
`value`. Needs a `T` that can be copied.

- **Rust:** `resize`

```cpp
vector<int> v = {1, 2, 3};
mut v.resize(5, 9);
assert((v == vector<int>{1, 2, 3, 9, 9}));
mut v.resize(1, 0);
assert(v.size() == 1);
```

### `reserve`

```cpp
void reserve(self^, size_type n) safe;
```

Makes the capacity at least `n`, counted from the start as in `std::vector`.
Rust's `reserve` counts the elements to add.

- **Rust:** `reserve(n - len)`

```cpp
vector<int> v;
mut v.reserve(50);
assert(v.capacity() >= 50 && v.empty());
```

### `try_reserve`

```cpp
[[nodiscard]] bool try_reserve(self^, size_type n) noexcept safe;
```

Makes the capacity at least `n`, as `reserve` does, and returns true. If the
memory can't be had, the vector is left as it was and the result is false;
`reserve` panics there. After it returns true, `push_back` allocates nothing
until the vector holds `n` elements.

- **Rust:** `try_reserve_exact(n - len)`

```cpp
vector<int> v;
assert(!mut v.try_reserve(std::size_t(-1)));  // no such memory
assert(v.capacity() == 0);
if (mut v.try_reserve(50)) {
  for (int i = 0; i < 50; ++i)
    mut v.push_back(i);  // allocates nothing
  assert(v.size() == 50);
}
```

### `try_push_back`

```cpp
[[nodiscard]] expected<(), T> try_push_back(self^, T t) noexcept safe;
```

Adds `t` at the end, as `push_back` does. If the vector is full and can't
grow, it is left as it was and `.err` gives `t` back; `push_back` panics there.

- **Rust:** `try_reserve(1)`, then `push`

```cpp
vector<string> v;
match (mut v.try_push_back(string("a"))) {
  .ok(_)  => assert(v.size() == 1);
  .err(s) => assert(s == "a" && v.empty());  // no memory: the string is back
};
```

## Removing elements

### `pop_back`

```cpp
optional<T> pop_back(self^) noexcept safe;
```

Takes out the last element and returns it, or returns `.none` if the vector is
empty.

- **Rust:** `pop`

```cpp
vector<int> v = {1, 2};
assert(mut v.pop_back() == optional<int>(.some(2)));
mut v.clear();
assert((mut v.pop_back()).is_none());
```

### `remove`

```cpp
T remove(self^, size_type i) safe;
```

Takes out element `i` and returns it, moving the later elements down by one.

- **Panics:** if `i >= size()`
- **Rust:** `remove`

```cpp
vector<int> v = {1, 2, 3};
int removed = mut v.remove(0);
assert(removed == 1);
assert((v == vector<int>{2, 3}));
```

### `swap_remove`

```cpp
T swap_remove(self^, size_type i) safe;
```

Takes out element `i` and returns it, and puts the last element in its place.
It doesn't keep the order, but takes the same short time for any `i`.

- **Panics:** if `i >= size()`
- **Rust:** `swap_remove`

```cpp
vector<int> v = {1, 2, 3, 4};
int removed = mut v.swap_remove(0);
assert(removed == 1);
assert((v == vector<int>{4, 2, 3}));
```

### `try_remove`, `try_swap_remove`

```cpp
[[nodiscard]] optional<T> try_remove(self^, size_type i) safe;
[[nodiscard]] optional<T> try_swap_remove(self^, size_type i) safe;
```

Remove and return element `i`, as `remove` and `swap_remove` do, or return
`.none` if `i` is out of bounds; `remove` and `swap_remove` panic there.

- **Rust:** none

```cpp
vector<int> v = {1, 2, 3, 4};
assert((mut v.try_remove(0)).or_panic() == 1);
assert((mut v.try_swap_remove(0)).or_panic() == 2);
assert((v == vector<int>{4, 3}));
assert((mut v.try_remove(2)).is_none());
assert((mut v.try_swap_remove(2)).is_none());
assert(v.size() == 2);
```

### `erase`

```cpp
void erase(self^, size_type first, size_type last) safe;
```

Drops the elements from `first` up to, but not including, `last`.

- **Panics:** unless `first <= last <= size()`
- **Rust:** `drain(first..last)`

```cpp
vector<int> v = {1, 2, 3, 4};
mut v.erase(1, 3);
assert((v == vector<int>{1, 4}));
```

### `try_erase`

```cpp
[[nodiscard]] bool try_erase(self^, size_type first, size_type last) safe;
```

Drops the elements `[first, last)`, as `erase` does, and returns true. Unless
`first <= last <= size()`, the vector is left as it was and the result is
false; `erase` panics there.

- **Rust:** none

```cpp
vector<int> v = {1, 2, 3, 4};
assert(!mut v.try_erase(3, 5));  // past the end
assert(!mut v.try_erase(3, 1));  // reversed
assert(v.size() == 4);
assert(mut v.try_erase(1, 3));
assert((v == vector<int>{1, 4}));
```

### `split_off`

```cpp
vector split_off(self^, size_type i) safe;
```

Takes out the elements from `i` on and returns them in a vector of their own.

- **Panics:** if `i > size()`
- **Rust:** `split_off`

```cpp
vector<int> v = {1, 2, 3, 4};
vector<int> tail = mut v.split_off(1);
assert(v.size() == 1);
assert((tail == vector<int>{2, 3, 4}));
```

### `try_split_off`

```cpp
[[nodiscard]] optional<vector> try_split_off(self^, size_type i) safe;
```

Removes the elements from position `i` on and returns them, as `split_off`
does, or returns `.none`, with the vector as it was, if `i > size()` or memory
runs out; `split_off` panics there.

- **Rust:** none

```cpp
vector<int> v = {1, 2, 3, 4};
assert((mut v.try_split_off(5)).is_none());
vector<int> tail = (mut v.try_split_off(1)).or_panic();
assert(v.size() == 1);
assert((tail == vector<int>{2, 3, 4}));
```

### `truncate`

```cpp
void truncate(self^, size_type n) safe;
```

Drops the elements from `n` on. Does nothing if there are no more than `n`.

- **Rust:** `truncate`

```cpp
vector<int> v = {1, 2, 3};
mut v.truncate(1);
assert(v.size() == 1);
mut v.truncate(5);  // longer than the vector: no effect
assert(v.size() == 1);
```

### `clear`

```cpp
void clear(self^) safe;
```

Drops every element and keeps the capacity.

- **Rust:** `clear`

```cpp
vector<int> v = {1, 2, 3};
mut v.clear();
assert(v.empty() && v.capacity() >= 3);
```

### `retain`

```cpp
template<class F> void retain(self^, F keep) safe;
```

Keeps the elements for which `keep` returns true, in order, and drops the
others. `keep` is given a `const T^`.

- **Rust:** `retain`

```cpp
vector<int> v = {1, 2, 3, 4};
mut v.retain([](const int^ x) safe { return *x % 2 == 0; });
assert((v == vector<int>{2, 4}));
```

### `retain_mut`

```cpp
template<class F> void retain_mut(self^, F keep) safe;
```

As `retain`, but `keep` is given a `T^`, so it can change the elements it
keeps.

- **Rust:** `retain_mut`

```cpp
vector<int> v = {1, 2, 3, 4};
mut v.retain_mut([](int^ x) safe { *x *= 10; return *x > 20; });
assert((v == vector<int>{30, 40}));
```

### `dedup`

```cpp
void dedup(self^) safe;
```

Drops each element that equals the one before it. In a sorted vector, that
leaves one of each.

- **Rust:** `dedup`

```cpp
vector<int> v = {1, 1, 2, 2, 1};
mut v.dedup();
assert((v == vector<int>{1, 2, 1}));
```

### `shrink_to_fit`

```cpp
void shrink_to_fit(self^) safe;
```

Gives back the memory that the elements don't use.

- **Rust:** `shrink_to_fit`

```cpp
auto v = vector<int>::with_capacity(100);
mut v.push_back(1);
mut v.shrink_to_fit();
assert(v.capacity() == 1);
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
vector<int> v = {1, 2, 3};
mut v.swap(0, 2);
assert((v == vector<int>{3, 2, 1}));
```

### `try_swap`

```cpp
[[nodiscard]] bool try_swap(self^, size_type i, size_type j) safe;
```

Exchanges two elements, as `swap` does, and returns true. If either position
is out of bounds, the vector is left as it was and the result is false; `swap`
panics there.

- **Rust:** none

```cpp
vector<int> v = {1, 2, 3};
assert(!mut v.try_swap(0, 3));
assert((v == vector<int>{1, 2, 3}));
assert(mut v.try_swap(0, 2));
assert((v == vector<int>{3, 2, 1}));
```

## Going through the elements

A `for` over a vector uses these: `for (const T^ x : v)` calls `iter`.

### `iter`

```cpp
slice_iterator<const T> iter(const self^) noexcept safe;
slice_iterator<T> iter(self^) noexcept safe;
```

Gives a borrow of each element, to read or, with `mut`, to change.

- **Rust:** `iter`, `iter_mut`

```cpp
vector<int> v = {1, 2, 3};
int sum = 0;
for (const int^ x : v.iter())
  sum += *x;
assert(sum == 6);
for (int^ x : mut v.iter())
  *x *= 10;
assert(v[2] == 30);
```

### `into_iter`

```cpp
into_iterator<T> into_iter(self) noexcept safe;
```

Uses up the vector and gives each element by value. Elements that haven't been
given out are dropped with the iterator.

- **Rust:** `into_iter`

```cpp
vector<string> names = {string("Ada"), string("Grace")};
string all;
for (string name : (rel names).into_iter())
  mut all.append(name.str());
assert(all == "AdaGrace");
```
