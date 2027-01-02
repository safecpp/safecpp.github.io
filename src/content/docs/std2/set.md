---
title: 'set and flat_set'
description: 'Ordered sets: each key is there once, and the keys are kept in order.'
---

Ordered sets: each key is there once, and the keys are kept in order.

```cpp
template<class K+, class Less = less<K>> class set;
template<class K+, class Less = less<K>> class flat_set;
```

Use `set` when the order of the keys matters: to go through them in order, or
to find the keys between two others. If it doesn't, `unordered_set` is faster.
It is Rust's `BTreeSet<K>` and `std::set<K>`.

`flat_set` keeps its keys sorted in one block of memory. All the keys can be
had as a slice, but adding or removing a key moves every later one. Use it for
a set that is filled once and then searched. It is `std::flat_set<K>`.

The two have the same functions, except those whose heading below names one of
them. Differences from `std::set` that matter in safe code:

- `insert` returns whether it added the key, not an iterator.
- `set::lower_bound` and `set::upper_bound` give all the keys from there on.
- While a borrow of a key is in use, the set can't be changed.
- Keys can never be changed in place, so the order can't be broken.

A key needs an order: an `ordered` impl or `<`. A floating-point type can't be
a key in the default order, because a NaN has no place in it.

The examples use `format("{}", s)`, which gives the keys as text, to show what
a set holds.

## Making a set

### `set`

```cpp
constexpr set() safe;
explicit set(Less order) safe;
set(initializer_list<K> ilist) safe;
set(const set^ rhs) safe;
```

Makes an empty set, an empty set with an order of your own, one with the keys
of a braced list, or a copy of another set. A copy is written `cpy s` and copies each key, so it needs a `K`
and a `Less` that can be copied.

`to<set<K>>(it)` makes a set of the items that an iterator gives.

- **Rust:** `BTreeSet::new()`, `BTreeSet::from([1, 2])`, `s.clone()`

```cpp
set<string> names;
mut names.insert(string("Grace"));
mut names.insert(string("Ada"));
set<string> copy = cpy names;
mut copy.clear();
assert(copy.empty());
assert(format("{}", names) == "{\"Ada\", \"Grace\"}");

set<int> squares = {9, 1, 4};
assert(format("{}", squares) == "{1, 4, 9}");
```

For another order, give a type of your own as `Less`. It is called with two
`const K^` and says whether the first comes before the second. Two keys are the
same key if neither comes before the other. The call has to be `safe`, and
can't change the object. If the order needs a value that is known only when the
program runs, pass an object that holds it to the constructor.

- **Rust:** a wrapper for the key such as `Reverse`

```cpp
struct by_last_digits {
  int base;  // 10 for the last digit, 100 for the last two

  bool operator()(const self^, const int^ a, const int^ b) safe {
    return *a % self->base < *b % self->base;
  }
};
```

```cpp
set<int, by_last_digits> s(by_last_digits{10});
assert(mut s.insert(19));
assert(mut s.insert(21));
assert(!mut s.insert(39));  // the same key as 19 in this order
assert(format("{}", s) == "{21, 19}");
```

### `flat_set`

```cpp
constexpr flat_set() safe;
explicit flat_set(Less order) safe;
flat_set(initializer_list<K> ilist) safe;
flat_set(const flat_set^ rhs) safe;
```

Makes a `flat_set` in the same four ways. The example uses the order
`by_last_digits` from above.

```cpp
flat_set<int> s = {2, 1};
flat_set<int> copy = cpy s;
mut copy.insert(3);
assert(format("{}", s) == "{1, 2}" && copy.size() == 3);

flat_set<int, by_last_digits> digits(by_last_digits{10});
mut digits.insert(19);
mut digits.insert(21);
assert(format("{}", digits) == "{21, 19}");
```

## Size and lookup

The functions that search take the key as a borrow. Each has a second overload
that takes a `key_view_type`. In a set of `string`s that is a `string_view`, so
`s.contains("Ada")` works without making a `string`. See `key_view` on the page
of `map`.

### `size`

```cpp
size_type size(const self^) noexcept safe;
```

Returns the number of keys.

- **Rust:** `len`

```cpp
set<int> s;
mut s.insert(5);
mut s.insert(5);
assert(s.size() == 1);
```

### `empty`

```cpp
[[nodiscard]] bool empty(const self^) noexcept safe;
```

Returns whether there are no keys.

- **Rust:** `is_empty`

```cpp
set<int> s;
assert(s.empty());
mut s.insert(5);
assert(!s.empty());
```

### `contains`

```cpp
bool contains(const self^, const K^ key) safe;
bool contains(const self^, key_view_type key) safe;
```

Returns whether the key is in the set.

- **Rust:** `contains`

```cpp
set<string> names;
mut names.insert(string("Ada"));
assert(names.contains("Ada"));
assert(!names.contains("Grace"));
```

### `first`

```cpp
optional<const K^> first(const self^) noexcept safe;
```

Borrows the smallest key, or returns `.none` if the set is empty.

- **Rust:** `first`

```cpp
set<int> s;
assert(s.first().is_none());
mut s.insert(5);
mut s.insert(3);
assert(*s.first().or_panic() == 3);
```

### `last`

```cpp
optional<const K^> last(const self^) noexcept safe;
```

Borrows the largest key, or returns `.none` if the set is empty.

- **Rust:** `last`

```cpp
set<int> s;
mut s.insert(5);
mut s.insert(3);
assert(*s.last().or_panic() == 5);
```

### `key_comp`

```cpp
const Less^ key_comp(const self^) noexcept safe;
```

Borrows the order of the set, to compare keys as the set does.

```cpp
set<int> s;
const less<int>^ before = s.key_comp();
assert((*before)(1, 2));
```

### `set::lower_bound`

```cpp
map_keys_iterator<K, present> lower_bound(const self^, const K^ key) safe;
map_keys_iterator<K, present> lower_bound(const self^, key_view_type key) safe;
```

Gives the keys from `key` on, in order. If `key` isn't in the set, they start
at the next larger one. The result is an iterator that gives a `const K^` for
each; `present` is an empty type private to the set.

- **Rust:** `range(key..)`

```cpp
set<int> s = to<set<int>>(vector<int>{10, 20, 30, 40}.into_iter());
int sum = 0;
for (const int^ k : s.lower_bound(30))
  sum += *k;
assert(sum == 30 + 40);
```

### `set::upper_bound`

```cpp
map_keys_iterator<K, present> upper_bound(const self^, const K^ key) safe;
map_keys_iterator<K, present> upper_bound(const self^, key_view_type key) safe;
```

Gives the keys after `key`, in order, without `key` itself.

- **Rust:** `range((Excluded(key), Unbounded))`

```cpp
set<int> s = to<set<int>>(vector<int>{10, 20, 30, 40}.into_iter());
int sum = 0;
for (const int^ k : s.upper_bound(30))
  sum += *k;
assert(sum == 40);
```

### `set::range`

```cpp
auto range/(a)(const self^/a, const K^ low, const K^ high) safe
    -> map_keys_iterator<K, present>/a;
auto range/(a)(const self^/a, key_view_type low, key_view_type high) safe
    -> map_keys_iterator<K, present>/a;
```

Gives the keys from `low` up to, but not including, `high`. If `high` isn't
after `low`, there are none. Rust panics if `low` is after `high`.

The lifetime `/a` says that the iterator borrows the set, and not `low` or
`high`.

- **Rust:** `range(low..high)`

```cpp
set<int> s = to<set<int>>(vector<int>{10, 20, 30, 40}.into_iter());
int sum = 0;
for (const int^ k : s.range(20, 40))
  sum += *k;
assert(sum == 20 + 30);
```

### `flat_set::slice`

```cpp
const [K; dyn]^ slice(const self^) noexcept safe;
```

Borrows all the keys as a slice, in order. Use it to read keys by position, or
to give them to a function that takes a slice.

```cpp
flat_set<int> s = to<flat_set<int>>(vector<int>{30, 10, 20}.into_iter());
const [int; dyn]^ keys = s.slice();
assert((*keys)~length == 3);
assert(keys[0] == 10 && keys[2] == 30);
```

### `flat_set::lower_bound`

```cpp
size_type lower_bound(const self^, const K^ key) safe;
size_type lower_bound(const self^, key_view_type key) safe;
```

Returns the position in `slice()` of `key`, or of the next larger key if it
isn't in the set. If there is none, that is `size()`.

- **Rust:** `partition_point(|k| k < key)` on a sorted slice

```cpp
flat_set<int> s = to<flat_set<int>>(vector<int>{10, 20, 30}.into_iter());
assert(s.lower_bound(20) == 1);  // the position of 20
assert(s.lower_bound(15) == 1);  // the next larger key is 20
assert(s.lower_bound(99) == s.size());
```

### `flat_set::upper_bound`

```cpp
size_type upper_bound(const self^, const K^ key) safe;
size_type upper_bound(const self^, key_view_type key) safe;
```

Returns the position in `slice()` of the first key after `key`. If there is
none, that is `size()`.

- **Rust:** `partition_point(|k| k <= key)` on a sorted slice

```cpp
flat_set<int> s = to<flat_set<int>>(vector<int>{10, 20, 30, 40}.into_iter());
// How many keys there are from 20 to 30.
assert(s.upper_bound(30) - s.lower_bound(20) == 2);
```

## Adding and removing keys

### `insert`

```cpp
bool insert(self^, K key) safe;
```

Adds a key and returns true. If the key is already there, keeps the old one,
drops `key` and returns false.

- **Rust:** `insert`

```cpp
set<string> names;
assert(mut names.insert(string("Ada")));
assert(!mut names.insert(string("Ada")));
assert(names.size() == 1);
```

### `try_insert`

```cpp
[[nodiscard]] expected<bool, K> try_insert(self^, K key) safe;
```

Adds the key as `insert` does, with what `insert` returns in `.ok`. If memory
runs out, the set keeps the keys it had and `.err` gives the key back;
`insert` panics there.

- **Rust:** none

```cpp
set<string> names;
match (mut names.try_insert(string("Ada"))) {
  .ok(added) => assert(added && names.size() == 1);
  .err(name) => assert(name == "Ada" && names.empty());  // no memory
};
flat_set<int> ids;
assert((mut ids.try_insert(7)).or_panic());
assert(!(mut ids.try_insert(7)).or_panic());  // already there
```

### `try_clone`

```cpp
optional<set> try_clone(const self^) safe;   // flat_set returns a flat_set
```

Returns a copy of the set, as `cpy` makes, or `.none` if memory runs out; `cpy`
panics there.

- **Rust:** none

```cpp
set<int> ids = {3, 1, 2};
match (ids.try_clone()) {
  .some(copy) => assert(copy.size() == 3 && copy.contains(2));
  .none       => assert(ids.size() == 3);  // no memory: ids is untouched
};
flat_set<int> flat = {3, 1, 2};
assert(flat.try_clone().or_panic().size() == 3);
```

### `remove`

```cpp
bool remove(self^, const K^ key) safe;
bool remove(self^, key_view_type key) safe;
```

Drops a key and returns true, or returns false if it was absent.

- **Rust:** `remove`

```cpp
set<string> names;
mut names.insert(string("Ada"));
assert(mut names.remove("Ada"));
assert(!mut names.remove("Ada"));
```

### `set::pop_first`

```cpp
optional<K> pop_first(self^) safe;
```

Takes out the smallest key and returns it, or returns `.none` if the set is
empty.

- **Rust:** `pop_first`

```cpp
set<int> s;
mut s.insert(5);
mut s.insert(3);
assert(mut s.pop_first() == optional<int>(.some(3)));
assert(s.size() == 1);
```

### `set::pop_last`

```cpp
optional<K> pop_last(self^) safe;
```

Takes out the largest key and returns it, or returns `.none` if the set is
empty.

- **Rust:** `pop_last`

```cpp
set<int> s;
mut s.insert(5);
mut s.insert(3);
assert(mut s.pop_last() == optional<int>(.some(5)));
assert(s.size() == 1);
```

### `clear`

```cpp
void clear(self^) safe;
```

Drops every key.

- **Rust:** `clear`

```cpp
set<int> s;
mut s.insert(5);
mut s.clear();
assert(s.empty());
```

### `retain`

```cpp
template<class F> void retain(self^, F keep) safe;
```

Keeps the keys for which `keep` returns true, and drops the others. `keep` is
given a `const K^`.

- **Rust:** `retain`

```cpp
set<int> s = to<set<int>>(views::iota(1, 7));
mut s.retain([](const int^ k) safe { return *k % 2 == 0; });
assert(format("{}", s) == "{2, 4, 6}");
```

## Comparing sets

`is_subset`, `is_superset` and `is_disjoint` take another set of the same type.
The declarations show those of `set`; `flat_set` takes a `const flat_set^`.

### `operator==`

```cpp
bool operator==(const self^, const set^ rhs) safe;
```

Returns whether both have equal keys. The order in which they were added
doesn't matter.

- **Rust:** `==`

```cpp
set<int> a = to<set<int>>(vector<int>{1, 2}.into_iter());
set<int> b = to<set<int>>(vector<int>{2, 1}.into_iter());
assert(a == b);
mut b.insert(3);
assert(a != b);
```

### `ordered::cmp`

```cpp
template<ordered K, class Less> impl set<K, Less> : ordered;

constexpr ordering cmp(const self^, const set^ rhs) safe;
```

Compares two sets key by key, from the smallest: the first pair of keys that
differ decides, and a set that the other starts with comes first. It comes from
the interface `ordered`, whose name is part of the call, and which also gives
`lt`, `le`, `gt` and `ge`. Sets have no `<`. With `ordered`, and with
`hashable` if `K` has it, a set can itself be a key.

- **Rust:** `cmp`

```cpp
set<int> a = to<set<int>>(vector<int>{1, 2}.into_iter());
set<int> b = to<set<int>>(vector<int>{1, 3}.into_iter());
assert(a.ordered::cmp(b) == ordering::less);
assert(a.ordered::lt(b));
```

### `is_subset`

```cpp
bool is_subset(const self^, const set^ other) safe;
```

Returns whether every key of this set is in `other`.

- **Rust:** `is_subset`

```cpp
set<int> small = to<set<int>>(views::iota(1, 3));
set<int> large = to<set<int>>(views::iota(1, 6));
assert(small.is_subset(large));
assert(!large.is_subset(small));
```

### `is_superset`

```cpp
bool is_superset(const self^, const set^ other) safe;
```

Returns whether every key of `other` is in this set.

- **Rust:** `is_superset`

```cpp
set<int> small = to<set<int>>(views::iota(1, 3));
set<int> large = to<set<int>>(views::iota(1, 6));
assert(large.is_superset(small));
```

### `is_disjoint`

```cpp
bool is_disjoint(const self^, const set^ other) safe;
```

Returns whether the two sets have no key in common.

- **Rust:** `is_disjoint`

```cpp
set<int> low = to<set<int>>(views::iota(1, 4));
set<int> high = to<set<int>>(views::iota(4, 7));
assert(low.is_disjoint(high));
mut high.insert(3);
assert(!low.is_disjoint(high));
```

## Making a set from two

These four functions copy keys from two sets into a new one, so they need a `K`
that can be copied. The new set has a copy of `a`'s order. Each has an overload
for two `flat_set`s and one for two `unordered_set`s, which return a set of the
same type.

To change a set in place instead of making a new one, use `retain`.

### `set_union`

```cpp
template<class K, class Less>
set<K, Less> set_union(const set<K, Less>^ a, const set<K, Less>^ b) safe;
template<class K, class Less>
flat_set<K, Less> set_union(const flat_set<K, Less>^ a,
                            const flat_set<K, Less>^ b) safe;
template<class K, class Hash>
unordered_set<K, Hash> set_union(const unordered_set<K, Hash>^ a,
                                 const unordered_set<K, Hash>^ b) safe;
```

Makes a set of the keys that are in `a`, in `b` or in both.

- **Rust:** `&a | &b`

```cpp
set<int> a = to<set<int>>(views::iota(1, 4));
set<int> b = to<set<int>>(views::iota(3, 6));
assert(format("{}", set_union(a, b)) == "{1, 2, 3, 4, 5}");
```

### `set_intersection`

```cpp
template<class K, class Less>
set<K, Less> set_intersection(const set<K, Less>^ a, const set<K, Less>^ b) safe;
template<class K, class Less>
flat_set<K, Less> set_intersection(const flat_set<K, Less>^ a,
                                   const flat_set<K, Less>^ b) safe;
template<class K, class Hash>
unordered_set<K, Hash> set_intersection(const unordered_set<K, Hash>^ a,
                                        const unordered_set<K, Hash>^ b) safe;
```

Makes a set of the keys that are in both `a` and `b`.

- **Rust:** `&a & &b`

```cpp
set<int> a = to<set<int>>(views::iota(1, 4));
set<int> b = to<set<int>>(views::iota(3, 6));
assert(format("{}", set_intersection(a, b)) == "{3}");
```

### `set_difference`

```cpp
template<class K, class Less>
set<K, Less> set_difference(const set<K, Less>^ a, const set<K, Less>^ b) safe;
template<class K, class Less>
flat_set<K, Less> set_difference(const flat_set<K, Less>^ a,
                                 const flat_set<K, Less>^ b) safe;
template<class K, class Hash>
unordered_set<K, Hash> set_difference(const unordered_set<K, Hash>^ a,
                                      const unordered_set<K, Hash>^ b) safe;
```

Makes a set of the keys that are in `a` but not in `b`.

- **Rust:** `&a - &b`

```cpp
set<int> a = to<set<int>>(views::iota(1, 4));
set<int> b = to<set<int>>(views::iota(3, 6));
assert(format("{}", set_difference(a, b)) == "{1, 2}");
```

### `set_symmetric_difference`

```cpp
template<class K, class Less>
set<K, Less> set_symmetric_difference(const set<K, Less>^ a,
                                      const set<K, Less>^ b) safe;
template<class K, class Less>
flat_set<K, Less> set_symmetric_difference(const flat_set<K, Less>^ a,
                                           const flat_set<K, Less>^ b) safe;
template<class K, class Hash>
unordered_set<K, Hash> set_symmetric_difference(const unordered_set<K, Hash>^ a,
                                                const unordered_set<K, Hash>^ b) safe;
```

Makes a set of the keys that are in one of the two but not in both.

- **Rust:** `&a ^ &b`

```cpp
set<int> a = to<set<int>>(views::iota(1, 4));
set<int> b = to<set<int>>(views::iota(3, 6));
assert(format("{}", set_symmetric_difference(a, b)) == "{1, 2, 4, 5}");
```

## Going through the keys

A `for` over a set uses these: `for (const K^ k : s)` calls `iter`.

### `iter`

```cpp
map_keys_iterator<K, present> iter(const self^) noexcept safe;  // set
slice_iterator<const K> iter(const self^) noexcept safe;        // flat_set
```

Gives a borrow of each key, in order. `views::reverse` turns the order round.

- **Rust:** `iter`

```cpp
set<int> s = to<set<int>>(vector<int>{3, 1, 2}.into_iter());
int digits = 0;
for (const int^ k : s.iter())
  digits = digits * 10 + *k;
assert(digits == 123);

int backwards = 0;
for (const int^ k : views::reverse(s.iter()))
  backwards = backwards * 10 + *k;
assert(backwards == 321);
```

### `into_iter`

```cpp
set_into_iterator<K> into_iter(self) noexcept safe;  // set
into_iterator<K> into_iter(self) noexcept safe;      // flat_set
```

Uses up the set and gives each key by value, in order. Keys that haven't been
given out are dropped with the iterator.

- **Rust:** `into_iter`

```cpp
set<string> names;
mut names.insert(string("Grace"));
mut names.insert(string("Ada"));
vector<string> sorted;
for (string name : (rel names).into_iter())
  mut sorted.push_back(rel name);
assert(sorted[0] == "Ada" && sorted[1] == "Grace");
```
