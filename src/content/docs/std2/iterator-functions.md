---
title: 'Iterator functions'
description: 'Functions that go through an iterator and compute one result from its items.'
---

Functions that go through an iterator and compute one result from its items.

```cpp
int total = std2::sum(v.iter());
```

Each function takes the [iterator](/std2/iterator/) by value and steps it. Some
stop early, as soon as the result is known. To use the rest of the items after
that, pass `views::by_ref(^it)` instead of the iterator.

The functions take an iterator, not a container, so write `v.iter()` for the
elements of `v`. To change or choose items on the way, put
[views](/std2/views/) in between.

They have the names of `std::ranges` where it has them. In Rust they are methods
of `Iterator`.

In the declarations, `item_type` stands for
`typename impl<I, iterator>::item_type`, the type of the items. The functions
given to them must be callable from safe code, so a lambda is marked `safe`.

## Combining items

### `fold_left`

```cpp
template<iterator I, class T, class F>
constexpr T fold_left(I it, T init, F f) safe;
```

Combines all items into one value. It starts with `init`, replaces it by
`f(value, item)` for each item in turn, and returns the last value. With no
items, that is `init`.

- **Rust:** `fold`

```cpp
vector<int> digits = {1, 2, 3};
auto add_digit = [](int n, const int^ d) safe { return n * 10 + *d; };
int number = fold_left(digits.iter(), 0, add_digit);
assert(number == 123);
```

### `count`

```cpp
template<iterator I>
constexpr std::size_t count(I it) safe;
```

Returns how many items there are. It has to step through all of them.

- **Rust:** `count`

```cpp
assert(count(string_view("one two three").split_whitespace()) == 3);
```

### `sum`

```cpp
template<iterator I>
number sum(I it) safe;  // number: the item type, without a borrow
```

Adds up the items, which must be numbers or borrows of numbers. `bool` and the
character types don't count as numbers here. With no items, the sum is 0.

The result has the type of the items, so a sum of many small integers can be too
large for it. Convert the items to a larger type first, with `views::transform`.

- **Panics:** if the sum of integers doesn't fit in their type
- **Rust:** `sum`

```cpp
vector<int> v = {1, 2, 3};
assert(sum(v.iter()) == 6);
assert(sum(views::empty<double>()) == 0.0);
```

### `product`

```cpp
template<iterator I>
number product(I it) safe;  // number: the item type, without a borrow
```

Multiplies the items, which must be as for `sum`. With no items, the product
is 1.

- **Panics:** if the product of integers doesn't fit in their type
- **Rust:** `product`

```cpp
assert(product(views::iota(1, 6)) == 120);
```

### `checked_sum`, `checked_product`

```cpp
template<iterator I>
[[nodiscard]] constexpr optional<number> checked_sum(I it) safe;
template<iterator I>
[[nodiscard]] constexpr optional<number> checked_product(I it) safe;
```

Add up or multiply the items as `sum` and `product` do, and return `.none` where
those panic: if the result of integers doesn't fit in their type. Use them when
the numbers come from outside the program.

- **Rust:** `try_fold` with `checked_add` or `checked_mul`

```cpp
vector<int> v = {1, 2, 3};
assert(checked_sum(v.iter()).or_panic() == 6);
assert(checked_product(views::iota(1, 6)).or_panic() == 120);
vector<int> large = {2000000000, 2000000000};
assert(checked_sum(large.iter()).is_none());      // more than an int holds
assert(checked_product(large.iter()).is_none());
```

## Testing items

### `any_of`

```cpp
template<iterator I, class P>
constexpr bool any_of(I it, P pred) safe;
```

Returns whether `pred` is true for at least one item. It stops at the first such
item. With no items the result is false.

- **Rust:** `any`

```cpp
vector<int> v = {1, 2, 3};
assert(any_of(v.iter(), [](const int^ x) safe { return *x == 2; }));
assert(!any_of(views::empty<int>(), [](int) safe { return true; }));
```

### `all_of`

```cpp
template<iterator I, class P>
constexpr bool all_of(I it, P pred) safe;
```

Returns whether `pred` is true for every item. It stops at the first one for
which it is false. With no items the result is true.

- **Rust:** `all`

```cpp
vector<int> v = {1, 2, 3};
assert(all_of(v.iter(), [](const int^ x) safe { return *x > 0; }));
assert(all_of(views::empty<int>(), [](int) safe { return false; }));
```

### `none_of`

```cpp
template<iterator I, class P>
constexpr bool none_of(I it, P pred) safe;
```

Returns whether `pred` is false for every item. It stops at the first one for
which it is true. With no items the result is true.

- **Rust:** `!it.any(pred)`

```cpp
vector<int> v = {1, 2, 3};
assert(none_of(v.iter(), [](const int^ x) safe { return *x > 5; }));
```

## Finding an item

### `find_if`

```cpp
template<iterator I, class P>
constexpr optional<item_type> find_if(I it, P pred) safe;
```

Returns the first item for which `pred` is true, or `.none`.

`pred` gets a shared borrow of the item, since the item is still needed for the
result. When the items are borrows, as here, its parameter is a borrow of a
borrow. If the items are mutable borrows, the one that is found can be used to
change the element.

- **Rust:** `find`

```cpp
vector<int> v = {3, 8, 5};
auto above_4 = [](const int^ const^ x) safe { return **x > 4; };
int^ found = find_if(mut v.iter(), above_4).or_panic();
*found = 0;
assert((v == vector<int>{3, 0, 5}));
```

### `position`

```cpp
template<iterator I, class P>
constexpr optional<std::size_t> position(I it, P pred) safe;
```

Returns the position, counted from zero, of the first item for which `pred` is
true, or `.none`. `pred` gets the item itself, not a borrow of it.

- **Rust:** `position`

```cpp
vector<int> v = {3, 8, 5};
auto at = position(v.iter(), [](const int^ x) safe { return *x == 5; });
assert(at == optional<std::size_t>(.some(2)));
```

### `min`

```cpp
template<iterator I>
constexpr optional<item_type> min(I it) safe;
```

Returns the least item, or `.none` if there are no items. Of several equal ones,
it returns the first. Borrows are compared by what they borrow.

`min` of two values, `min(a, b)`, is a different function.

- **Rust:** `min`

```cpp
vector<int> v = {3, 8, 5};
assert(*min(v.iter()).or_panic() == 3);
assert(min(views::empty<int>()).is_none());
```

### `max`

```cpp
template<iterator I>
constexpr optional<item_type> max(I it) safe;
```

Returns the greatest item, or `.none` if there are no items. Of several equal
ones, it returns the last.

- **Rust:** `max`

```cpp
vector<string> names = {string("Ada"), string("Grace"), string("Alan")};
assert(*max(names.iter()).or_panic() == "Grace");
```

### `min_by_key`

```cpp
template<iterator I, class K>
constexpr optional<item_type> min_by_key(I it, K key) safe;
```

Returns the item for which `key` returns the least value, or `.none` if there are
no items. Of several, it returns the first. `key` gets a shared borrow of the
item. It is called twice for each comparison, so it should be quick.

- **Rust:** `min_by_key`

```cpp
vector<string> names = {string("Grace"), string("Ada"), string("Bob")};
auto length = [](const string^ const^ s) safe { return (**s).size(); };
const string^ shortest = min_by_key(names.iter(), length).or_panic();
assert(*shortest == "Ada");  // the first of the two
```

### `max_by_key`

```cpp
template<iterator I, class K>
constexpr optional<item_type> max_by_key(I it, K key) safe;
```

Returns the item for which `key` returns the greatest value, or `.none` if there
are no items. Of several, it returns the last. `key` is called as for
`min_by_key`.

- **Rust:** `max_by_key`

```cpp
vector<string> names = {string("Grace"), string("Ada"), string("Ellen")};
auto length = [](const string^ const^ s) safe { return (**s).size(); };
const string^ longest = max_by_key(names.iter(), length).or_panic();
assert(*longest == "Ellen");  // the last of the two
```

## Collecting items

### `to_vector`

```cpp
template<iterator I>
constexpr vector<item_type> to_vector(I it) safe;
```

Returns a vector of all items, in order. If the items are borrows, the vector
holds borrows, and what they borrow can't change while the vector is in use.

- **Rust:** `collect::<Vec<_>>()`

```cpp
auto words = to_vector(string_view("a b c").split_whitespace());
assert(words.size() == 3 && words[2] == "c");
```

### `to`

```cpp
template<class C, iterator I>
constexpr C to(I it) safe;
template<template<class...> class C, iterator I>
constexpr C<item_type> to(I it) safe;
```

Puts all items into a new container. What the items must be depends on the
container:

| Container | Items |
|---|---|
| `vector`, `deque` | its elements |
| `set`, `flat_set`, `unordered_set` | its keys; one that is there already is dropped |
| `map`, `flat_map`, `unordered_map` | a `pair` of key and value; the last value for a key is the one kept |
| `string` | `char32_t` characters, or `string_view`s |

Any other container is a compile-time error.

- **Rust:** `collect`

```cpp
auto s = to<set<int>>(views::iota(0, 3));
auto text = to<string>(views::repeat(U'z', 3));
auto m = to<map<std::size_t, char32_t>>(views::enumerate(string_view("ab").chars()));
std::size_t second = 1;
assert(s.size() == 3);
assert(text == "zzz");
assert(*m.get(^const second).or_panic() == U'b');
```

The second form takes only the name of the template, and works out the element
type from the items: `to<vector>(it)`, `to<map>(it)`. A container of borrows has
to be made this way, because the lifetimes of the borrows come from the items.
For a string, this form is `to<basic_string>(it)`.

```cpp
vector<int> v = {4, 9};
auto borrows = to<vector>(v.iter());  // holds borrows of the elements of 'v'
assert(*borrows[0] == 4 && *borrows[1] == 9);
```

To put texts together with a separator between them, use
[`join`](/std2/string-view/#join).
