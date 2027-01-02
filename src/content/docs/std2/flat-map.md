---
title: 'flat_map'
description: 'An ordered map that keeps its entries sorted in one block of memory.'
---

An ordered map that keeps its entries sorted in one block of memory.

```cpp
template<class K+, class V+, class Less = less<K>> class flat_map;
```

Use `flat_map` for a map that is filled once, best in key order, and then
searched. A lookup is a binary search over one block of memory, and all the
entries can be had as a slice. But **adding or removing an entry moves every
later one**, so filling a large map in random order is slow. If the map keeps
changing, use `map`. It is `std::flat_map<K, V>`. Rust has none in its
library; `BTreeMap<K, V>` is the nearest.

It has nearly all the functions of `map`. These are different:

- `entries` gives the entries as a slice.
- `lower_bound` and `upper_bound` return positions in that slice, where those
  of `map` return iterators.
- There is no `range`, `pop_first` or `pop_last`.

As with `map`, `m[key]` panics if the key is absent, `insert` replaces the
value of a key that is already there, and keys can never be changed in place. A
key needs an `ordered` impl or `<`, and a floating-point type can't be a key in
the default order.

The entries are `map_entry<K, V>` objects, with the members `key` and `value`.
The page of `map` describes them. The examples use `format("{}", m)`, which
gives the entries as text, to show what a map holds.

## Making a map

### `flat_map`

```cpp
constexpr flat_map() safe;
explicit flat_map(Less order) safe;
flat_map(initializer_list<map_entry<K, V>> ilist) safe;
flat_map(const flat_map^ rhs) safe;
```

Makes an empty map, an empty map with an order of your own, one with the
entries of a braced list, such as `{{1, "one"s2}, {2, "two"s2}}`, or a copy of
another map. If a key is twice in the list, the last value stays. An empty map
allocates nothing. A copy is written `cpy m` and
copies each key and value, so it needs a `K`, `V` and `Less` that can be
copied.

- **Rust:** `BTreeMap::new()`, `BTreeMap::from([(1, "one")])`, `m.clone()`

```cpp
flat_map<string, int> ages;
mut ages.insert(string("Grace"), 85);
mut ages.insert(string("Ada"), 36);
flat_map<string, int> copy = cpy ages;
mut copy.clear();
assert(copy.empty());
assert(format("{}", ages) == "{\"Ada\": 36, \"Grace\": 85}");

flat_map<int, string> digits = {{1, string("one")}, {2, string("two")}};
assert(digits[2] == "two");
```

For another order, give a type of your own as `Less`. It is called with two
`const K^` and says whether the first comes before the second. Two keys are the
same key if neither comes before the other. The call has to be `safe`, and
can't change the object. If the order needs a value that is known only when the
program runs, pass an object that holds it to the constructor.

An order that contradicts itself can make the map lose track of its keys, but
does nothing worse.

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
flat_map<int, int, by_last_digits> m(by_last_digits{10});
mut m.insert(19, 1);
mut m.insert(21, 2);
mut m.insert(39, 3);  // the same key as 19 in this order
assert(format("{}", m) == "{21: 2, 19: 3}");
```

## Size and lookup

The functions that search take the key as a borrow. Each has a second overload
that takes a `key_view_type`. In a map with `string` keys that is a
`string_view`, so `m.get("Ada")` works without making a `string`. See
`key_view` on the page of `map`.

### `size`

```cpp
size_type size(const self^) noexcept safe;
```

Returns the number of entries.

- **Rust:** `len`

```cpp
flat_map<int, int> m;
mut m.insert(1, 10);
mut m.insert(2, 20);
assert(m.size() == 2);
```

### `empty`

```cpp
[[nodiscard]] bool empty(const self^) noexcept safe;
```

Returns whether there are no entries.

- **Rust:** `is_empty`

```cpp
flat_map<int, int> m;
assert(m.empty());
mut m.insert(1, 10);
assert(!m.empty());
```

### `contains_key`

```cpp
bool contains_key(const self^, const K^ key) safe;
bool contains_key(const self^, key_view_type key) safe;
```

Returns whether the map has the key.

- **Rust:** `contains_key`

```cpp
flat_map<string, int> ages;
mut ages.insert(string("Ada"), 36);
assert(ages.contains_key("Ada"));
assert(!ages.contains_key("Grace"));
```

### `get`

```cpp
optional<const V^> get(const self^, const K^ key) safe;
optional<const V^> get(const self^, key_view_type key) safe;
```

Borrows the value of a key, or returns `.none` if the key is absent.

- **Rust:** `get`

```cpp
flat_map<string, int> ages;
mut ages.insert(string("Ada"), 36);
int age = match (ages.get("Ada")) -> int {
  .some(a) => *a;
  .none => 0;
};
assert(age == 36);
assert(ages.get("Grace").is_none());
```

### `get_mut`

```cpp
optional<V^> get_mut(self^, const K^ key) safe;
optional<V^> get_mut(self^, key_view_type key) safe;
```

Borrows the value of a key to change it, or returns `.none` if the key is
absent.

- **Rust:** `get_mut`

```cpp
flat_map<string, int> ages;
mut ages.insert(string("Ada"), 36);
*(mut ages.get_mut("Ada")).or_panic() += 1;
assert(ages["Ada"] == 37);
assert((mut ages.get_mut("Grace")).is_none());
```

### `operator[]`

```cpp
const V^ operator[](const self^, const K^ key) safe;
const V^ operator[](const self^, key_view_type key) safe;
```

Gives the value of a key that has to be there. It can only be read: to change
it, use `get_mut` or `insert`.

- **Panics:** if the key is absent
- **Rust:** `m[&key]`

```cpp
flat_map<int, string> names;
mut names.insert(1, string("one"));
assert(names[1] == "one");
```

### `first`

```cpp
optional<const map_entry<K, V>^> first(const self^) noexcept safe;
```

Borrows the entry with the smallest key, or returns `.none` if the map is
empty.

- **Rust:** `first_key_value`

```cpp
flat_map<int, string> names;
assert(names.first().is_none());
mut names.insert(2, string("two"));
mut names.insert(1, string("one"));
assert(names.first().or_panic()->key == 1);
```

### `last`

```cpp
optional<const map_entry<K, V>^> last(const self^) noexcept safe;
```

Borrows the entry with the largest key, or returns `.none` if the map is
empty.

- **Rust:** `last_key_value`

```cpp
flat_map<int, string> names;
mut names.insert(2, string("two"));
mut names.insert(1, string("one"));
assert(names.last().or_panic()->value == "two");
```

### `entries`

```cpp
const [map_entry<K, V>; dyn]^ entries(const self^) noexcept safe;
```

Borrows all the entries as a slice, in key order. Use it to read entries by
position, or to give them to a function that takes a slice.

```cpp
flat_map<int, string> names;
mut names.insert(2, string("two"));
mut names.insert(1, string("one"));
const [map_entry<int, string>; dyn]^ all = names.entries();
assert((*all)~length == 2);
assert(all[0].key == 1 && all[1].value == "two");
```

### `lower_bound`

```cpp
size_type lower_bound(const self^, const K^ key) safe;
size_type lower_bound(const self^, key_view_type key) safe;
```

Returns the position in `entries()` of `key`, or of the next larger key if the
map doesn't have it. If there is none, that is `size()`.

- **Rust:** `partition_point(|e| e.0 < key)` on a sorted slice

```cpp
flat_map<int, int> m;
for (int i = 1; i <= 4; ++i)
  mut m.insert(i * 10, i);
assert(m.lower_bound(30) == 2);  // the position of 30
assert(m.lower_bound(25) == 2);  // the next larger key is 30
assert(m.lower_bound(99) == m.size());
```

### `upper_bound`

```cpp
size_type upper_bound(const self^, const K^ key) safe;
size_type upper_bound(const self^, key_view_type key) safe;
```

Returns the position in `entries()` of the first key after `key`. If there is
none, that is `size()`. From `lower_bound(a)` up to `upper_bound(b)` are the
entries with the keys from `a` to `b`, both included.

- **Rust:** `partition_point(|e| e.0 <= key)` on a sorted slice

```cpp
flat_map<int, int> m;
for (int i = 1; i <= 4; ++i)
  mut m.insert(i * 10, i);
int sum = 0;  // of the keys from 20 to 30
for (std::size_t i = m.lower_bound(20); i < m.upper_bound(30); ++i)
  sum += m.entries()[i].key;
assert(sum == 20 + 30);
```

### `key_comp`

```cpp
const Less^ key_comp(const self^) noexcept safe;
```

Borrows the order of the map, to compare keys as the map does.

```cpp
flat_map<int, int> m;
const less<int>^ before = m.key_comp();
assert((*before)(1, 2));
assert(!(*before)(2, 1));
```

### `operator==`

```cpp
bool operator==(const self^, const flat_map^ rhs) safe;
```

Returns whether both have equal keys with equal values. `!=` works too.

- **Rust:** `==`, `!=`

```cpp
flat_map<int, int> a = {{1, 10}, {2, 20}};
flat_map<int, int> b = {{2, 20}, {1, 10}};
assert(a == b);
mut b.insert(1, 11);
assert(a != b);
```

## Adding entries

### `insert`

```cpp
optional<V> insert(self^, K key, V value) safe;
```

Adds a key with its value, and returns `.none`. If the key is already there,
gives it the new value and returns the old one. The map takes ownership of
both.

`std::map::insert` leaves the old value in place; this is its
`insert_or_assign`.

- **Rust:** `insert`

```cpp
flat_map<string, int> ages;
assert((mut ages.insert(string("Ada"), 36)).is_none());
assert(mut ages.insert(string("Ada"), 37) == optional<int>(.some(36)));
assert(ages.size() == 1 && ages["Ada"] == 37);
```

### `try_insert`

```cpp
[[nodiscard]] expected<optional<V>, map_entry<K, V>> try_insert(self^, K key, V value) safe;
```

Inserts as `insert` does, with what `insert` returns in `.ok`. If memory runs
out, the map is left as it was and `.err` gives the key and the value back;
`insert` panics there.

- **Rust:** none

```cpp
flat_map<int, int> squares;
assert((mut squares.try_insert(3, 9)).or_panic().is_none());
assert((mut squares.try_insert(3, 10)).or_panic().or_panic() == 9);  // the old value
assert(squares.size() == 1 && squares[3] == 10);
```

### `try_get_or_insert`, `try_clone`

```cpp
[[nodiscard]] expected<V^, map_entry<K, V>> try_get_or_insert(self^, K key, V value) safe;
[[nodiscard]] optional<flat_map> try_clone(const self^) safe;
```

`try_get_or_insert` borrows the key's value as `get_or_insert` does. If memory
runs out, the map is left as it was and `.err` gives the key and the value back.
`try_clone` returns a copy as `cpy` makes, or `.none` if memory runs out.
`get_or_insert` and `cpy` panic there.

- **Rust:** none

```cpp
flat_map<int, int> squares;
*(mut squares.try_get_or_insert(3, 0)).or_panic() = 9;
assert(*(mut squares.try_get_or_insert(3, 0)).or_panic() == 9);  // already there
assert(squares.try_clone().or_panic() == squares);
```

### `get_or_insert`

```cpp
V^ get_or_insert(self^, K key, V value) safe;
```

Borrows the value of a key to change it, after adding the key with `value` if
it was absent. If the key was there, the new `key` and `value` are dropped. This
is what `m[key]` does in `std::map`, with the first value given by the caller.

- **Rust:** `m.entry(key).or_insert(value)`

```cpp
flat_map<char, int> counts;
for (char c : [char; 4]{'d', 'a', 'd', 'a'})
  *mut counts.get_or_insert(c, 0) += 1;
assert(counts['d'] == 2 && counts['a'] == 2);
```

## Removing entries

### `remove`

```cpp
optional<V> remove(self^, const K^ key) safe;
optional<V> remove(self^, key_view_type key) safe;
```

Takes out a key and returns its value, or returns `.none` if the key was
absent.

- **Rust:** `remove`

```cpp
flat_map<string, int> ages;
mut ages.insert(string("Ada"), 36);
assert(mut ages.remove("Ada") == optional<int>(.some(36)));
assert((mut ages.remove("Ada")).is_none());
```

### `clear`

```cpp
void clear(self^) safe;
```

Drops every entry.

- **Rust:** `clear`

```cpp
flat_map<int, int> m;
mut m.insert(1, 10);
mut m.clear();
assert(m.empty());
```

### `retain`

```cpp
template<class F> void retain(self^, F keep) safe;
```

Keeps the entries for which `keep` returns true, and drops the others. `keep`
is given the key as a `const K^` and the value as a `V^`, so it can change the
values it keeps.

- **Rust:** `retain`

```cpp
flat_map<int, int> m;
for (int i = 1; i <= 4; ++i)
  mut m.insert(i, i * 10);
mut m.retain([](const int^ key, int^ value) safe {
  *value += 1;
  return *key % 2 == 0;
});
assert(format("{}", m) == "{2: 21, 4: 41}");
```

## Going through the entries

A `for` over a map uses these: `for (const map_entry<K, V>^ e : m)` calls
`iter`. There is no `for` that changes the values; use `for_each`.

### `iter`

```cpp
slice_iterator<const map_entry<K, V>> iter(const self^) noexcept safe;
```

Gives a borrow of each entry, in key order. `views::reverse` turns the order
round.

- **Rust:** `iter`

```cpp
flat_map<int, string> names;
mut names.insert(2, string("two"));
mut names.insert(1, string("one"));
string all;
for (const map_entry<int, string>^ e : names.iter())
  mut all.append(e->value.str());
assert(all == "onetwo");

string backwards;
for (const map_entry<int, string>^ e : views::reverse(names.iter()))
  mut backwards.append(e->value.str());
assert(backwards == "twoone");
```

### `keys`

```cpp
flat_map_keys_iterator<K, V> keys(const self^) noexcept safe;
```

Gives a borrow of each key, in order.

- **Rust:** `keys`

```cpp
flat_map<int, string> names;
mut names.insert(2, string("two"));
mut names.insert(1, string("one"));
int digits = 0;
for (const int^ k : names.keys())
  digits = digits * 10 + *k;
assert(digits == 12);
```

### `values`

```cpp
flat_map_values_iterator<K, V> values(const self^) noexcept safe;
```

Gives a borrow of each value, in the order of the keys.

- **Rust:** `values`

```cpp
flat_map<string, int> ages;
mut ages.insert(string("Ada"), 36);
mut ages.insert(string("Grace"), 85);
int sum = 0;
for (const int^ age : ages.values())
  sum += *age;
assert(sum == 121);
```

### `for_each`

```cpp
template<class F> void for_each(self^, F f) safe;
```

Calls `f` for each entry, in key order, with the key as a `const K^` and the
value as a `V^`. This is the way to change every value.

- **Rust:** `for (key, value) in &mut m`

```cpp
flat_map<int, int> m;
mut m.insert(1, 10);
mut m.insert(2, 20);
mut m.for_each([](const int^ key, int^ value) safe { *value += *key; });
assert(format("{}", m) == "{1: 11, 2: 22}");
```

### `into_iter`

```cpp
into_iterator<map_entry<K, V>> into_iter(self) noexcept safe;
```

Uses up the map and gives each entry by value, in key order. Entries that
haven't been given out are dropped with the iterator.

- **Rust:** `into_iter`

```cpp
flat_map<int, string> names;
mut names.insert(2, string("two"));
mut names.insert(1, string("one"));
vector<string> values;
for (map_entry<int, string> e : (rel names).into_iter())
  mut values.push_back(rel e.value);
assert(values[0] == "one" && values[1] == "two");
```

