---
title: 'Slices and algorithms'
description: 'A borrow of a row of elements, and the functions that work on it.'
---

A borrow of a row of elements, and the functions that work on it.

```cpp
const [T; dyn]^   // for reading
[T; dyn]^         // for changing the elements
```

A slice borrows any number of elements that lie next to each other: a whole
`vector`, an array, or a part of one. It is a pointer and a length. Write a
function that reads several elements to take a `const [T; dyn]^`, and it works for
all of them. It is Rust's `&[T]` and `&mut [T]`, and `std::span`.

- The slice type is part of the language. std2 adds the functions on this page.
- Containers give their elements as a slice with `slice()`: `v.slice()` to read,
  `mut v.slice()` to change.
- While a slice is in use, its container can't grow, shrink or go away.

In the declarations below, a function that takes `[T; dyn]^/a` also accepts a slice
for reading. `T` is then `const`, and so is what it returns.

## The slice type

### `[T; dyn]`

```cpp
const [T; dyn]^ s = a;    // a is a T[N] or a [T; N]
[T; dyn]^ s = ^a;
```

An array converts to a slice. A slice itself can't be a variable, only a borrow of
one can.

- **Rust:** `&a[..]`, `&mut a[..]`

```cpp
int sum(const [int; dyn]^ s) safe {
  int total = 0;
  for (const int^ x : s)
    total += *x;
  return total;
}
```

```cpp
vector<int> v = {1, 2, 3};
[int; 2] a = {4, 5};
assert(sum(v.slice()) == 6);
assert(sum(a) == 9);  // an array converts to a slice
```

### `operator[]`

```cpp
s[i]
s[i; unsafe]
```

Gives element `i`. A slice for changing needs no `mut` here, because it is already a
mutable borrow.

- **Panics:** if `i` is out of bounds
- **Rust:** `s[i]`

```cpp
[int; 3] a = {1, 2, 3};
[int; dyn]^ s = ^a;
s[0] = 10;
assert(s[0] == 10 && s[2] == 3);
```

`s[i; unsafe]` doesn't check the index, so the program has to know that `i` is in
bounds.

- **Rust:** `get_unchecked`

```cpp
[int; 3] a = {1, 2, 3};
const [int; dyn]^ s = a;
int total = 0;
for (std::size_t i = 0; i < (*s)~length; ++i)
  total += s[i; unsafe];  // i is in bounds
assert(total == 6);
```

### `~length`

```cpp
(*s)~length
```

The number of elements.

- **Rust:** `len`

```cpp
vector<int> v = {1, 2, 3};
const [int; dyn]^ s = v.slice();
assert((*s)~length == 3);
```

### `~as_pointer`

```cpp
(*s)~as_pointer
```

A pointer to the first element, for calling C functions. Using the pointer is unsafe.

- **Rust:** `as_ptr`, `as_mut_ptr`

```cpp
vector<int> v = {1, 2, 3};
const [int; dyn]^ s = v.slice();
const int* p = (*s)~as_pointer;
unsafe { assert(p[2] == 3); }
```

### `slice_from_raw_parts`

```cpp
template<class T>
constexpr auto slice_from_raw_parts/(a)(const T* p, std::size_t n) -> const [T; dyn]^/a;
template<class T>
constexpr auto slice_from_raw_parts/(a)(T* p, std::size_t n) -> [T; dyn]^/a;
```

Makes a slice of the `n` elements that start at `p`, such as those a C function
returned. It isn't `safe`: the elements have to be there for as long as the slice is
used, and nothing else can use them while a slice for changing exists.

- **Rust:** `slice::from_raw_parts`, `slice::from_raw_parts_mut`

```cpp
vector<int> v = {1, 2, 3};
const int* p = v.data();
unsafe { const [int; dyn]^ s = slice_from_raw_parts(p, 2); }
assert((*s)~length == 2 && s[1] == 2);
```

## Taking a part

### `subslice`

```cpp
template<class T>
constexpr auto subslice/(a)([T; dyn]^/a s, std::size_t begin, std::size_t end) noexcept safe
  -> [T; dyn]^/a;
template<class T, std::size_t N>
constexpr auto subslice/(a)([T; N]^/a s, std::size_t begin, std::size_t end) noexcept safe
  -> [T; dyn]^/a;
template<class T, std::size_t N>
constexpr auto subslice/(a)(const [T; N]^/a s, std::size_t begin, std::size_t end) noexcept safe
  -> const [T; dyn]^/a;
```

Returns the elements from `begin` up to, but not including, `end`. It takes a slice or
an array.

- **Panics:** unless `begin <= end` and `end` is at most the length
- **Rust:** `&s[begin..end]`, `&mut s[begin..end]`

```cpp
vector<int> v = {0, 1, 2, 3, 4};
const [int; dyn]^ middle = subslice(v.slice(), 1, 4);
assert((*middle)~length == 3 && middle[0] == 1);
sort(subslice(mut v.slice(), 0, 2), [](const int^ a, const int^ b) safe {
  return *a > *b;
});
assert((v == vector<int>{1, 0, 2, 3, 4}));
```

### `checked_subslice`

```cpp
template<class T>
[[nodiscard]] constexpr auto checked_subslice/(a)([T; dyn]^/a s, std::size_t begin, std::size_t end) noexcept safe
  -> optional<[T; dyn]^/a>;
template<class T, std::size_t N>
[[nodiscard]] constexpr auto checked_subslice/(a)([T; N]^/a s, std::size_t begin, std::size_t end) noexcept safe
  -> optional<[T; dyn]^/a>;
template<class T, std::size_t N>
[[nodiscard]] constexpr auto checked_subslice/(a)(const [T; N]^/a s, std::size_t begin, std::size_t end) noexcept safe
  -> optional<const [T; dyn]^/a>;
```

Returns what `subslice` returns, or `.none` where `subslice` panics. Use it when the
positions come from outside the program.

- **Rust:** `s.get(begin..end)`, `s.get_mut(begin..end)`

```cpp
vector<int> v = {0, 1, 2, 3, 4};
assert(checked_subslice(v.slice(), 1, 9).is_none());  // past the end
assert(checked_subslice(v.slice(), 3, 1).is_none());  // reversed
const [int; dyn]^ middle = checked_subslice(v.slice(), 1, 4).or_panic();
assert((*middle)~length == 3 && middle[0] == 1);
```

### `split_at`

```cpp
template<class T>
constexpr auto split_at/(a)([T; dyn]^/a s, std::size_t mid) noexcept safe
  -> pair<[T; dyn]^/a, [T; dyn]^/a>;
```

Cuts a slice in two: the elements before `mid`, and those from `mid` on. Both halves
can be changed at the same time, even by two threads. Two calls of `subslice` don't
allow that, because the borrow checker can't see that the parts are separate.

- **Panics:** if `mid` is more than the length
- **Rust:** `split_at`, `split_at_mut`

```cpp
vector<int> v = {1, 2, 3, 4};
auto [low, high] = split_at(mut v.slice(), 2);
low[0] = high[1];  // both halves are in use at once
high[1] = 9;
assert((v == vector<int>{4, 2, 3, 9}));
```

### `checked_split_at`

```cpp
template<class T>
[[nodiscard]] constexpr auto checked_split_at/(a)([T; dyn]^/a s, std::size_t mid) noexcept safe
  -> optional<pair<[T; dyn]^/a, [T; dyn]^/a>>;
```

Returns what `split_at` returns, or `.none` if `mid` is more than the length.

- **Rust:** `split_at_checked`, `split_at_mut_checked`

```cpp
vector<int> v = {1, 2, 3, 4};
assert(checked_split_at(v.slice(), 5).is_none());
auto [low, high] = checked_split_at(mut v.slice(), 2).or_panic();
low[0] = high[1];
assert(v[0] == 4);
```

### `get`

```cpp
template<class T>
constexpr auto get/(a)([T; dyn]^/a s, std::size_t i) noexcept safe -> optional<T^/a>;
```

Borrows element `i`, or returns `.none` where `s[i]` would panic.

- **Rust:** `get`, `get_mut`

```cpp
vector<int> v = {10, 20};
assert(*get(v.slice(), 1).or_panic() == 20);
assert(get(v.slice(), 2).is_none());
```

### `first`

```cpp
template<class T> constexpr auto first/(a)([T; dyn]^/a s) noexcept safe -> optional<T^/a>;
```

Borrows the first element, or returns `.none` if there are no elements.

- **Rust:** `first`, `first_mut`

```cpp
vector<int> v = {10, 20};
assert(*first(v.slice()).or_panic() == 10);
vector<int> none;
assert(first(none.slice()).is_none());
```

### `last`

```cpp
template<class T> constexpr auto last/(a)([T; dyn]^/a s) noexcept safe -> optional<T^/a>;
```

Borrows the last element, or returns `.none` if there are no elements.

- **Rust:** `last`, `last_mut`

```cpp
vector<int> v = {10, 20};
*last(mut v.slice()).or_panic() = 21;
assert(v[1] == 21);
```

### `to_array`

```cpp
template<std::size_t N, class T>
constexpr auto to_array(const [T; dyn]^ s) safe -> optional<[T; N]>
  requires(is_clone_v<T> && N != 0);
```

Returns a copy of the elements as an array of `N`, or `.none` if the slice doesn't have
exactly that many. Needs a `T` that can be copied.

- **Rust:** `<[T; N]>::try_from(s)`

```cpp
vector<int> v = {1, 2, 3};
[int; 3] a = to_array<3>(v.slice()).or_panic();
assert(a[2] == 3);
assert(to_array<2>(v.slice()).is_none());
```

## Going through the elements

### `for` over a slice or an array

```cpp
slice_iterator<const T> iter(const self^) noexcept safe;   // const T^ x : s
slice_iterator<T> iter(self^) noexcept safe;               // T^ x : s
array_into_iterator<T, N> iter(self) safe;                 // T x : a, arrays only
```

A `for` loop goes through a slice directly. It gives a `const T^` for each element of a
slice for reading, and a `T^` for one for changing. The declarations are those of the
interface `make_iter`, which the loop calls for you.

- **Rust:** `for x in s`

```cpp
vector<int> v = {1, 2, 3};
[int; dyn]^ s = mut v.slice();
for (int^ x : s)
  *x *= 10;
assert((v == vector<int>{10, 20, 30}));
```

An array works in the same way through `a` and `^a`. With `rel a`, the loop uses up the
array and gives the elements themselves. An array of simple values such as `int` is
copied instead and needs no `rel`.

- **Rust:** `for x in a`

```cpp
[string; 2] names = {string("Ada"), string("Grace")};
for (string^ name : ^names)
  mut name->append("!");
string all;
for (string name : rel names)  // takes the strings out of the array
  mut all.append(name);
assert(all == "Ada!Grace!");
```

### `chunks`

```cpp
template<class T>
constexpr auto chunks/(a)([T; dyn]^/a s, std::size_t size) noexcept safe -> chunks_iterator<T>/a;
```

Goes through the slice in pieces of `size` elements. The last piece is shorter if they
don't divide evenly. The pieces of a slice for changing can be used at the same time.

- **Panics:** if `size` is zero
- **Rust:** `chunks`, `chunks_mut`

```cpp
vector<int> v = {1, 2, 3, 4, 5};
vector<int> sums;
for (const [int; dyn]^ c : chunks(v.slice(), 2))
  mut sums.push_back(sum(c));
assert((sums == vector<int>{3, 7, 5}));  // the last chunk has one element
```

### `windows`

```cpp
template<class T>
constexpr auto windows/(a)(const [T; dyn]^/a s, std::size_t size) noexcept safe
  -> windows_iterator<T>/a;
```

Gives every run of `size` neighbours: the first `size` elements, then those one further
on, and so on. There are none if the slice is shorter than `size`. The runs overlap, so
they are for reading only.

- **Panics:** if `size` is zero
- **Rust:** `windows`

```cpp
vector<int> v = {1, 4, 9, 16};
vector<int> steps;
for (const [int; dyn]^ w : windows(v.slice(), 2))
  mut steps.push_back(w[1] - w[0]);
assert((steps == vector<int>{3, 5, 7}));
```

### `split`

```cpp
template<class T, class F>
constexpr auto split/(a)([T; dyn]^/a s, F at) safe -> split_iterator<T, F>/a;
```

Gives the pieces between the elements for which `at` returns true. Those elements are in
no piece. Two of them side by side have an empty piece between them. `at` is given a
`const T^`.

- **Rust:** `split`, `split_mut`

```cpp
vector<int> v = {1, 2, 0, 3};
vector<int> sums;
auto is_zero = [](const int^ x) safe { return *x == 0; };
for (const [int; dyn]^ piece : split(v.slice(), is_zero))
  mut sums.push_back(sum(piece));
assert((sums == vector<int>{3, 3}));
```

## `slice_iterator`

What `iter` of a slice, a `vector` or an array returns. A
`slice_iterator<const T>` can be copied. A `slice_iterator<T>` can't, because two of
them would give the same element for changing twice.

### `slice_iterator`

```cpp
constexpr slice_iterator([T; dyn]^/a s) noexcept safe;
constexpr slice_iterator(T* p, T* end) noexcept;
```

Makes an iterator over the elements of a slice.

- **Rust:** `s.iter()`, `s.iter_mut()`

```cpp
vector<int> v = {1, 2};
slice_iterator<const int> it(v.slice());
slice_iterator<const int> copy = it;
assert(*(mut it.next()).or_panic() == 1);
assert(*(mut copy.next()).or_panic() == 1);
```

The form with two pointers goes through the elements from `p` up to `end`. It isn't
`safe`: the elements have to be there for as long as the iterator and what it gives are
used, and nothing else can use them if they can be changed.

- **Rust:** `slice::from_raw_parts(p, n).iter()`

```cpp
vector<int> v = {1, 2, 3};
const int* p = v.data();
unsafe { slice_iterator<const int> it(p, p + 2); }
assert(count(it) == 2);
```

### `slice_iterator::next`

```cpp
constexpr optional<T^/a> next(self^) noexcept safe;
```

Gives a borrow of the next element, or `.none` at the end. The borrow can be used for as
long as the slice, also after the iterator is gone.

- **Rust:** `next`

```cpp
vector<int> v = {1, 2};
auto it = v.iter();
assert(*(mut it.next()).or_panic() == 1);
assert(*(mut it.next()).or_panic() == 2);
assert((mut it.next()).is_none());
```

### `slice_iterator::next_back`

```cpp
constexpr optional<T^/a> next_back(self^) noexcept safe;
```

Gives the last element that hasn't been given yet, or `.none` if there are no more.
`views::reverse` uses it.

- **Rust:** `next_back`

```cpp
vector<int> v = {1, 2, 3};
auto it = v.iter();
assert(*(mut it.next_back()).or_panic() == 3);
assert(*(mut it.next()).or_panic() == 1);
```

### `slice_iterator::take_rest`

```cpp
constexpr auto take_rest(self^) noexcept safe -> slice_iterator<T>/a;
```

Returns an iterator over the elements that haven't been given yet, and leaves this one
at the end.

- **Rust:** `mem::take(&mut it)`

```cpp
vector<int> v = {1, 2, 3};
auto it = mut v.iter();
*(mut it.next()).or_panic() = 10;
for (int^ x : mut it.take_rest())
  *x = 0;
assert((mut it.next()).is_none());
assert((v == vector<int>{10, 0, 0}));
```

## `chunks_iterator`

What `chunks` returns. Like a `slice_iterator`, it can be copied only if its elements
are for reading.

### `chunks_iterator`

```cpp
constexpr chunks_iterator([T; dyn]^/a s, std::size_t size) noexcept safe;
```

The same as `chunks(s, size)`.

- **Panics:** if `size` is zero
- **Rust:** `slice::Chunks`, `slice::ChunksMut`

```cpp
vector<int> v = {1, 2, 3};
chunks_iterator<const int> it(v.slice(), 2);
assert(sum((mut it.next()).or_panic()) == 3);
```

### `chunks_iterator::next`

```cpp
constexpr optional<[T; dyn]^/a> next(self^) noexcept safe;
```

Gives the next piece, or `.none` at the end.

- **Rust:** `next`

```cpp
vector<int> v = {1, 2, 3};
auto it = chunks(v.slice(), 2);
assert(sum((mut it.next()).or_panic()) == 3);
assert(sum((mut it.next()).or_panic()) == 3);
assert((mut it.next()).is_none());
```

### `chunks_iterator::next_back`

```cpp
constexpr optional<[T; dyn]^/a> next_back(self^) noexcept safe;
```

Gives the last piece that hasn't been given yet. If there is a shorter piece, it comes
first from this side.

- **Rust:** `next_back`

```cpp
vector<int> v = {1, 2, 3};
auto it = chunks(v.slice(), 2);
const [int; dyn]^ last_chunk = (mut it.next_back()).or_panic();
assert((*last_chunk)~length == 1 && last_chunk[0] == 3);
```

### `chunks_iterator::take_rest`

```cpp
constexpr auto take_rest(self^) noexcept safe -> chunks_iterator<T>/a;
```

Returns an iterator over the pieces that haven't been given yet, and leaves this one at
the end.

- **Rust:** `mem::take(&mut it)`

```cpp
vector<int> v = {1, 2, 3, 4};
auto it = chunks(mut v.slice(), 2);
[int; dyn]^ head = (mut it.next()).or_panic();
for ([int; dyn]^ c : mut it.take_rest())
  fill(c, 0);
head[0] = 9;
assert((v == vector<int>{9, 2, 0, 0}));
```

## `windows_iterator`

What `windows` returns.

### `windows_iterator`

```cpp
constexpr windows_iterator(const [T; dyn]^/a s, std::size_t size) noexcept safe;
```

The same as `windows(s, size)`.

- **Panics:** if `size` is zero
- **Rust:** `slice::Windows`

```cpp
vector<int> v = {1, 2, 3};
windows_iterator<int> it(v.slice(), 2);
assert(count(it) == 2);
```

### `windows_iterator::next`

```cpp
constexpr optional<const [T; dyn]^/a> next(self^) noexcept safe;
```

Gives the next run, or `.none` at the end.

- **Rust:** `next`

```cpp
vector<int> v = {1, 2, 3};
auto it = windows(v.slice(), 2);
assert(sum((mut it.next()).or_panic()) == 3);
assert(sum((mut it.next()).or_panic()) == 5);
assert((mut it.next()).is_none());
```

### `windows_iterator::next_back`

```cpp
constexpr optional<const [T; dyn]^/a> next_back(self^) noexcept safe;
```

Gives the last run that hasn't been given yet.

- **Rust:** `next_back`

```cpp
vector<int> v = {1, 2, 3};
auto it = windows(v.slice(), 2);
assert(sum((mut it.next_back()).or_panic()) == 5);
```

## `split_iterator`

What `split` returns. It owns the function `at`, which may change as it is called, so a
loop has to take the iterator itself: `for (... : rel it)`.

### `split_iterator`

```cpp
constexpr split_iterator([T; dyn]^/a s, F at) safe;
```

The same as `split(s, at)`.

- **Rust:** `slice::Split`, `slice::SplitMut`

```cpp
vector<int> v = {1, 0, 2};
auto is_zero = [](const int^ x) safe { return *x == 0; };
split_iterator<const int, decltype(is_zero)> it(v.slice(), is_zero);
std::size_t pieces = count(rel it);
assert(pieces == 2);
```

### `split_iterator::next`

```cpp
constexpr optional<[T; dyn]^/a> next(self^) safe;
```

Gives the next piece, or `.none` after the last.

- **Rust:** `next`

```cpp
vector<int> v = {1, 2, 0, 4};
auto it = split(v.slice(), [](const int^ x) safe { return *x == 0; });
assert(sum((mut it.next()).or_panic()) == 3);
assert(sum((mut it.next()).or_panic()) == 4);
assert((mut it.next()).is_none());
```

## `array_into_iterator`

What a `for` loop over an array by value uses. It holds the array inside itself and
allocates nothing. Elements that haven't been given out are dropped with it. It can't be
copied.

### `array_into_iterator`

```cpp
constexpr explicit array_into_iterator([T; N] items) noexcept safe;
```

Takes over an array.

- **Rust:** `a.into_iter()`

```cpp
[string; 2] names = {string("Ada"), string("Grace")};
array_into_iterator<string, 2> it(rel names);
string first_name = (mut it.next()).or_panic();
assert(first_name == "Ada");  // it drops "Grace"
```

### `array_into_iterator::next`

```cpp
constexpr optional<T> next(self^) noexcept safe;
```

Gives the next element by value, or `.none` at the end.

- **Rust:** `next`

```cpp
array_into_iterator<int, 2> it([int; 2]{1, 2});
assert((mut it.next()).or_panic() == 1);
assert((mut it.next()).or_panic() == 2);
assert((mut it.next()).is_none());
```

## Sorting

The functions from here on are the algorithms. They compare elements with `<` and `==`,
or with the interfaces `ordered` and `equal` if the element type implements them.

Where a function takes `less`, it is called with two `const T^` and returns whether the
first belongs before the second. The function must be `safe`. If it contradicts itself,
the order of the result is wrong, but nothing worse happens.

### `sort`

```cpp
template<class T> constexpr void sort([T; dyn]^ s) safe;
template<class T, class F> constexpr void sort([T; dyn]^ s, F less) safe;
```

Puts the elements in ascending order, or in the order of `less`. Equal elements can
change places with each other. It allocates nothing.

- **Rust:** `sort_unstable`, `sort_unstable_by`

```cpp
vector<int> v = {3, 1, 2};
sort(mut v.slice());
assert((v == vector<int>{1, 2, 3}));
sort(mut v.slice(), [](const int^ a, const int^ b) safe { return *a > *b; });
assert((v == vector<int>{3, 2, 1}));
```

### `stable_sort`

```cpp
template<class T> void stable_sort([T; dyn]^ s) safe;
template<class T, class F> void stable_sort([T; dyn]^ s, F less) safe;
```

As `sort`, but equal elements stay in the order they had. It allocates memory for the
positions of the elements.

- **Rust:** `sort`, `sort_by`

```cpp
vector<int> v = {21, 10, 20, 11};
// Compares the tens only.
stable_sort(mut v.slice(), [](const int^ a, const int^ b) safe {
  return *a / 10 < *b / 10;
});
assert((v == vector<int>{10, 11, 21, 20}));
```

### `sort_by_key`

```cpp
template<class T, class K> constexpr void sort_by_key([T; dyn]^ s, K key) safe;
```

Sorts by what `key` returns for each element, such as one of its members. `key` is given
a `const T^`, and can return a borrow of a part of the element. It is called for each
comparison, so it should be quick.

- **Rust:** `sort_unstable_by_key`

```cpp
struct person {
  string name;
  int age;
};
```

```cpp
vector<person> v;
mut v.push_back(person{string("Grace"), 45});
mut v.push_back(person{string("Ada"), 36});
sort_by_key(mut v.slice(), [](const person^ p) safe { return p->age; });
assert(v[0].name == "Ada");
```

### `stable_sort_by_key`

```cpp
template<class T, class K> constexpr void stable_sort_by_key([T; dyn]^ s, K key) safe;
```

As `sort_by_key`, but elements with equal keys stay in the order they had.

- **Rust:** `sort_by_key`

```cpp
vector<int> v = {21, 10, 20, 11};
stable_sort_by_key(mut v.slice(), [](const int^ x) safe { return *x / 10; });
assert((v == vector<int>{10, 11, 21, 20}));
```

### `partial_sort`

```cpp
template<class T> constexpr void partial_sort([T; dyn]^ s, std::size_t count) safe;
template<class T, class F>
constexpr void partial_sort([T; dyn]^ s, std::size_t count, F less) safe;
```

Puts the `count` smallest elements at the start, in order. The others follow in any
order. It is quicker than `sort` when only the first few are wanted.

- **Panics:** if `count` is more than the length
- **Rust:** none

```cpp
vector<int> v = {5, 3, 1, 4, 2};
partial_sort(mut v.slice(), 2);
assert(v[0] == 1 && v[1] == 2);
```

### `nth_element`

```cpp
template<class T> constexpr void nth_element([T; dyn]^ s, std::size_t nth) safe;
template<class T, class F>
constexpr void nth_element([T; dyn]^ s, std::size_t nth, F less) safe;
```

Puts at position `nth` the element that `sort` would put there. None before it is
greater, and none after it is smaller. Use it to find a median without sorting.

- **Panics:** if `nth` is out of bounds
- **Rust:** `select_nth_unstable`, `select_nth_unstable_by`

```cpp
vector<int> v = {5, 3, 1, 4, 2};
nth_element(mut v.slice(), 2);
assert(v[2] == 3);  // the median
```

### `try_partial_sort`, `try_nth_element`

```cpp
template<class T> [[nodiscard]] constexpr bool try_partial_sort([T; dyn]^ s, std::size_t count) safe;
template<class T, class F>
[[nodiscard]] constexpr bool try_partial_sort([T; dyn]^ s, std::size_t count, F less) safe;
template<class T> [[nodiscard]] constexpr bool try_nth_element([T; dyn]^ s, std::size_t nth) safe;
template<class T, class F>
[[nodiscard]] constexpr bool try_nth_element([T; dyn]^ s, std::size_t nth, F less) safe;
```

Do what `partial_sort` and `nth_element` do, and return true. Where those panic, the
slice is left as it was and the result is false.

- **Rust:** none

```cpp
vector<int> v = {5, 3, 1, 4, 2};
assert(!try_partial_sort(mut v.slice(), 6));  // only 5 elements
assert(!try_nth_element(mut v.slice(), 5));
assert((v == vector<int>{5, 3, 1, 4, 2}));    // unchanged
assert(try_partial_sort(mut v.slice(), 2));
assert(v[0] == 1 && v[1] == 2);
assert(try_nth_element(mut v.slice(), 2));
assert(v[2] == 3);
```

### `is_sorted`

```cpp
template<class T> constexpr bool is_sorted(const [T; dyn]^ s) safe;
template<class T, class F> constexpr bool is_sorted(const [T; dyn]^ s, F less) safe;
```

Returns whether the elements are in order. Equal neighbours are in order.

- **Rust:** `is_sorted`, `is_sorted_by`

```cpp
vector<int> v = {1, 2, 2};
assert(is_sorted(v.slice()));
assert(!is_sorted(v.slice(), [](const int^ a, const int^ b) safe {
  return *a > *b;
}));
```

### `merge`

```cpp
template<class T>
constexpr vector<T> merge(const [T; dyn]^ a, const [T; dyn]^ b) safe requires(is_clone_v<T>);
template<class T, class F>
constexpr vector<T> merge(const [T; dyn]^ a, const [T; dyn]^ b, F less) safe;
```

Copies the elements of two sorted slices into one sorted vector. Of equal elements,
those of `a` come first. Needs a `T` that can be copied.

- **Rust:** none

```cpp
vector<int> a = {1, 3};
vector<int> b = {2, 3, 4};
assert((merge(a.slice(), b.slice()) == vector<int>{1, 2, 3, 3, 4}));
```

## Rearranging

### `reverse`

```cpp
template<class T> constexpr void reverse([T; dyn]^ s) noexcept safe;
```

Turns the order around.

- **Rust:** `reverse`

```cpp
vector<int> v = {1, 2, 3};
reverse(mut v.slice());
assert((v == vector<int>{3, 2, 1}));
```

### `rotate`

```cpp
template<class T> constexpr void rotate([T; dyn]^ s, std::size_t mid) noexcept safe;
```

Moves the elements before `mid` to the end, so that element `mid` comes first.

- **Panics:** if `mid` is more than the length
- **Rust:** `rotate_left`

```cpp
vector<int> v = {1, 2, 3, 4};
rotate(mut v.slice(), 1);
assert((v == vector<int>{2, 3, 4, 1}));
```

### `try_rotate`

```cpp
template<class T> [[nodiscard]] constexpr bool try_rotate([T; dyn]^ s, std::size_t mid) noexcept safe;
```

Does what `rotate` does, and returns true. If `mid` is more than the length, the slice
is left as it was and the result is false.

- **Rust:** none

```cpp
vector<int> v = {1, 2, 3, 4};
assert(!try_rotate(mut v.slice(), 5));
assert((v == vector<int>{1, 2, 3, 4}));  // unchanged
assert(try_rotate(mut v.slice(), 1));
assert((v == vector<int>{2, 3, 4, 1}));
```

### `partition`

```cpp
template<class T, class F> constexpr std::size_t partition([T; dyn]^ s, F pred) safe;
```

Moves the elements for which `pred` returns true to the start, and returns how many
there are. The order within the two groups can change. `pred` is given a `const T^`.

- **Rust:** `iter_mut().partition_in_place`

```cpp
vector<int> v = {1, 2, 3, 4};
auto even = [](const int^ x) safe { return *x % 2 == 0; };
std::size_t n = partition(mut v.slice(), even);
assert(n == 2);
assert(v[0] % 2 == 0 && v[1] % 2 == 0);
```

### `stable_partition`

```cpp
template<class T, class F> std::size_t stable_partition([T; dyn]^ s, F pred) safe;
```

As `partition`, but keeps the order within each group. It allocates memory for the
positions of the elements.

- **Rust:** none

```cpp
vector<int> v = {1, 2, 3, 4};
auto even = [](const int^ x) safe { return *x % 2 == 0; };
std::size_t n = stable_partition(mut v.slice(), even);
assert(n == 2);
assert((v == vector<int>{2, 4, 1, 3}));
```

### `swap_ranges`

```cpp
template<class T> constexpr void swap_ranges([T; dyn]^ a, [T; dyn]^ b) noexcept safe;
```

Exchanges the elements of two slices, position by position.

- **Panics:** if the lengths differ
- **Rust:** `swap_with_slice`

```cpp
vector<int> a = {1, 2};
vector<int> b = {3, 4};
swap_ranges(mut a.slice(), mut b.slice());
assert((a == vector<int>{3, 4}) && (b == vector<int>{1, 2}));
```

### `try_swap_ranges`

```cpp
template<class T> [[nodiscard]] constexpr bool try_swap_ranges([T; dyn]^ a, [T; dyn]^ b) noexcept safe;
```

Does what `swap_ranges` does, and returns true. If the lengths differ, nothing is
exchanged and the result is false.

- **Rust:** none

```cpp
vector<int> a = {1, 2};
vector<int> b = {3, 4};
vector<int> longer = {5, 6, 7};
assert(!try_swap_ranges(mut a.slice(), mut longer.slice()));
assert((a == vector<int>{1, 2}));  // unchanged
assert(try_swap_ranges(mut a.slice(), mut b.slice()));
assert((a == vector<int>{3, 4}) && (b == vector<int>{1, 2}));
```

### `shuffle`

```cpp
template<class T> void shuffle([T; dyn]^ s, random_engine^ random) safe;
```

Puts the elements in a random order. Every order is as likely as the others.

- **Rust:** `shuffle` of the `rand` crate

```cpp
vector<int> v = {1, 2, 3};
random_engine random(1);  // a fixed seed gives the same order every time
shuffle(mut v.slice(), ^random);
sort(mut v.slice());
assert((v == vector<int>{1, 2, 3}));  // the same elements
```

## Filling and copying

### `fill`

```cpp
template<class T>
constexpr void fill([T; dyn]^ s, const T^ value) safe requires(is_clone_v<T>);
```

Sets every element to a copy of `value`. Needs a `T` that can be copied.

- **Rust:** `fill`

```cpp
vector<int> v = {1, 2, 3};
fill(mut v.slice(), 7);
assert((v == vector<int>{7, 7, 7}));
```

### `copy`

```cpp
template<class T> constexpr void copy(const [T; dyn]^ src, [T; dyn]^ dst) safe;
```

Copies each element of `src` over the one at the same position in `dst`. Use `subslice`
to copy into a part. Needs a `T` that can be copied.

- **Panics:** if the lengths differ
- **Rust:** `clone_from_slice`

```cpp
vector<int> from = {1, 2};
vector<int> to = {0, 0, 0};
copy(from.slice(), subslice(mut to.slice(), 1, 3));
assert((to == vector<int>{0, 1, 2}));
```

### `try_copy`

```cpp
template<class T> [[nodiscard]] constexpr bool try_copy(const [T; dyn]^ src, [T; dyn]^ dst) safe;
```

Does what `copy` does, and returns true. If the lengths differ, nothing is copied and
the result is false.

- **Rust:** none

```cpp
vector<int> from = {1, 2};
vector<int> to = {0, 0, 0};
assert(!try_copy(from.slice(), mut to.slice()));  // 2 elements into 3
assert((to == vector<int>{0, 0, 0}));             // unchanged
assert(try_copy(from.slice(), subslice(mut to.slice(), 1, 3)));
assert((to == vector<int>{0, 1, 2}));
```

## Searching and comparing

### `contains`

```cpp
template<class T> constexpr bool contains(const [T; dyn]^ s, const T^ value) safe;
```

Returns whether an element equals `value`. It looks at each element in turn.

- **Rust:** `contains`

```cpp
vector<int> v = {1, 2, 3};
assert(contains(v.slice(), 2));
assert(!contains(subslice(v.slice(), 0, 1), 2));
```

### `find`

```cpp
template<class T>
constexpr optional<std::size_t> find(const [T; dyn]^ s, const T^ value) safe;
```

Returns the position of the first element that equals `value`, or `.none`.

- **Rust:** `iter().position(|x| x == value)`

```cpp
vector<int> v = {5, 6, 6};
assert(find(v.slice(), 6).or_panic() == 1);
assert(find(v.slice(), 7).is_none());
```

### `search`

```cpp
template<class T>
constexpr optional<std::size_t> search(const [T; dyn]^ s, const [T; dyn]^ part) safe;
```

Returns the first position at which all the elements of `part` follow each other in `s`,
or `.none`. An empty `part` is found at 0.

- **Rust:** `windows(part.len()).position(|w| w == part)`

```cpp
vector<int> v = {1, 2, 3, 4};
vector<int> part = {2, 3};
assert(search(v.slice(), part.slice()).or_panic() == 1);
```

### `equal_elements`

```cpp
template<class T> constexpr bool equal_elements(const [T; dyn]^ a, const [T; dyn]^ b) safe;
```

Returns whether both slices have the same length and equal elements. `==` doesn't work
on slices.

- **Rust:** `a == b`

```cpp
vector<int> v = {1, 2, 1, 2};
auto [low, high] = split_at(v.slice(), 2);
assert(equal_elements(low, high));
```

### `starts_with`

```cpp
template<class T> constexpr bool starts_with(const [T; dyn]^ s, const [T; dyn]^ part) safe;
```

Returns whether the first elements of `s` equal those of `part`.

- **Rust:** `starts_with`

```cpp
vector<int> v = {1, 2, 3};
vector<int> part = {1, 2};
assert(starts_with(v.slice(), part.slice()));
```

### `ends_with`

```cpp
template<class T> constexpr bool ends_with(const [T; dyn]^ s, const [T; dyn]^ part) safe;
```

Returns whether the last elements of `s` equal those of `part`.

- **Rust:** `ends_with`

```cpp
vector<int> v = {1, 2, 3};
vector<int> part = {2, 3};
assert(ends_with(v.slice(), part.slice()));
```

### `mismatch`

```cpp
template<class T>
constexpr optional<std::size_t> mismatch(const [T; dyn]^ a, const [T; dyn]^ b) safe;
```

Returns the first position at which two slices differ, or `.none` if they are equal. If
one is the start of the other, that is the length of the shorter one.

- **Rust:** `zip(a, b).position(|(x, y)| x != y)`

```cpp
vector<int> a = {1, 2, 3};
vector<int> b = {1, 9, 3};
assert(mismatch(a.slice(), b.slice()).or_panic() == 1);
assert(mismatch(a.slice(), a.slice()).is_none());
```

### `min_element`

```cpp
template<class T> constexpr optional<std::size_t> min_element(const [T; dyn]^ s) safe;
```

Returns the position of the smallest element, or `.none` if there are no elements. If
several are smallest, it is the first of them.

- **Rust:** `iter().enumerate().min_by_key(|(_, x)| x)`

```cpp
vector<int> v = {3, 1, 2, 1};
assert(min_element(v.slice()).or_panic() == 1);
```

### `max_element`

```cpp
template<class T> constexpr optional<std::size_t> max_element(const [T; dyn]^ s) safe;
```

Returns the position of the largest element, or `.none` if there are no elements. If
several are largest, it is the first of them, where Rust's `max` gives the last.

- **Rust:** `iter().enumerate().max_by_key(|(_, x)| x)`

```cpp
vector<int> v = {1, 3, 2, 3};
assert(max_element(v.slice()).or_panic() == 1);
```

### `choose`

```cpp
template<class T>
auto choose/(a)([T; dyn]^/a s, random_engine^ random) safe -> optional<T^/a>;
```

Borrows a random element, each as likely as the others. Returns `.none` if there are no
elements.

- **Rust:** `choose`, `choose_mut` of the `rand` crate

```cpp
vector<int> v = {1, 2, 3};
random_engine random(1);
int chosen = *choose(v.slice(), ^random).or_panic();
assert(v.contains(chosen));
```

## Searching in sorted slices

These halve the slice at each step, so they are quick on long slices. The slice has to
be sorted, by `less` for the forms that take it. If it isn't, the result is some
position in the slice or its length, but not a useful one.

### `lower_bound`

```cpp
template<class T>
constexpr std::size_t lower_bound(const [T; dyn]^ s, const T^ value) safe;
template<class T, class F>
constexpr std::size_t lower_bound(const [T; dyn]^ s, const T^ value, F less) safe;
```

Returns the position of the first element that isn't less than `value`, or the length if
all are. That is the first place where `value` can be inserted.

- **Rust:** `partition_point(|x| x < value)`

```cpp
vector<int> v = {1, 3, 3, 5};
assert(lower_bound(v.slice(), 3) == 1);
assert(lower_bound(v.slice(), 4) == 3);  // where 4 would go
```

### `upper_bound`

```cpp
template<class T>
constexpr std::size_t upper_bound(const [T; dyn]^ s, const T^ value) safe;
template<class T, class F>
constexpr std::size_t upper_bound(const [T; dyn]^ s, const T^ value, F less) safe;
```

Returns the position of the first element that is greater than `value`, or the length if
none is. That is the last place where `value` can be inserted.

- **Rust:** `partition_point(|x| x <= value)`

```cpp
vector<int> v = {1, 3, 3, 5};
assert(upper_bound(v.slice(), 3) == 3);
```

### `binary_search`

```cpp
template<class T>
constexpr bool binary_search(const [T; dyn]^ s, const T^ value) safe;
template<class T, class F>
constexpr bool binary_search(const [T; dyn]^ s, const T^ value, F less) safe;
```

Returns whether `value` is in the slice. `lower_bound` is the one that says where.

- **Rust:** `binary_search(value).is_ok()`, `binary_search_by`

```cpp
vector<int> v = {1, 3, 5};
assert(binary_search(v.slice(), 3));
assert(!binary_search(v.slice(), 4));
```

### `equal_range`

```cpp
template<class T>
constexpr pair<std::size_t, std::size_t>
equal_range(const [T; dyn]^ s, const T^ value) safe;
template<class T, class F>
constexpr pair<std::size_t, std::size_t>
equal_range(const [T; dyn]^ s, const T^ value, F less) safe;
```

Returns where the elements equal to `value` start and where they end: `lower_bound` as
`first` and `upper_bound` as `second`. The two are the same if there are none.

- **Rust:** two calls of `partition_point`

```cpp
vector<int> v = {1, 3, 3, 5};
auto range = equal_range(v.slice(), 3);
assert(range.first == 1 && range.second == 3);
```

### `lower_bound_by_key`

```cpp
template<class T, class V, class K>
constexpr std::size_t lower_bound_by_key(const [T; dyn]^ s, const V^ value, K key) safe;
```

As `lower_bound`, in a slice sorted by what `key` returns for each element. `value` is
compared with the keys, so you don't need a whole element to search for. `key` returns
a `V` or a borrow of one.

- **Rust:** `partition_point(|x| key(x) < value)`

```cpp
vector<int> v = {10, 21, 20, 30};  // sorted by the tens
auto tens = [](const int^ x) safe { return *x / 10; };
assert(lower_bound_by_key(v.slice(), 2, tens) == 1);
```

### `upper_bound_by_key`

```cpp
template<class T, class V, class K>
constexpr std::size_t upper_bound_by_key(const [T; dyn]^ s, const V^ value, K key) safe;
```

As `upper_bound`, in a slice sorted by what `key` returns for each element.

- **Rust:** `partition_point(|x| key(x) <= value)`

```cpp
vector<int> v = {10, 21, 20, 30};
auto tens = [](const int^ x) safe { return *x / 10; };
assert(upper_bound_by_key(v.slice(), 2, tens) == 3);
```

### `partition_point`

```cpp
template<class T, class P>
constexpr std::size_t partition_point(const [T; dyn]^ s, P pred) safe;
```

In a slice where the elements for which `pred` returns true all come first, returns how
many there are. The other searches are special cases of it.

- **Rust:** `partition_point`

```cpp
vector<int> v = {2, 4, 6, 1, 3};
auto even = [](const int^ x) safe { return *x % 2 == 0; };
assert(partition_point(v.slice(), even) == 3);
```
