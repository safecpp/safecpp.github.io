---
title: 'map'
description: 'An ordered map: each key has one value, and the entries are kept in the order of their keys.'
---

An ordered map: each key has one value, and the entries are kept in the order
of their keys.

```cpp
template<class K+, class V+, class Less = less<K>> class map;
```

Use `map` when the order of the keys matters: to go through them in order, or
to find the entries between two keys. If it doesn't, `unordered_map` is
faster. If the map is filled once and then only searched, `flat_map` keeps
the entries in one block of memory and gives them as a slice. It is Rust's
`BTreeMap<K, V>` and `std::map<K, V>`.

The time of a lookup, an insertion or a removal grows with the logarithm of
the size.

Four differences from `std::map` matter in safe code:

- `m[key]` never adds an entry. It panics if the key is absent. To add one if
  it is missing, use `get_or_insert`.
- `insert` replaces the value of a key that is already there, and returns the
  old value.
- While a borrow of a key or value is in use, the map can't be changed.
- Keys can never be changed in place, so the order can't be broken.

A key needs an order: an `ordered` impl or `<`. A floating-point type can't be
a key in the default order, because a NaN has no place in it.

The examples use `format("{}", m)`, which gives the entries as text, to show
what a map holds.

## Entries

### `map_entry`

```cpp
template<class K+, class V+>
struct map_entry {
  K key;
  V value;

  map_entry(K k, V v) safe;
  map_entry(const map_entry^ rhs) safe;
};
```

One key and its value. The iterators of the maps, `first` and `last` give
borrows of these, and `into_iter` and `pop_first` give them by value. A copy is
written `cpy e` and needs a `K` and a `V` that can be copied.

- **Rust:** the tuples `(&K, &V)` and `(K, V)`

```cpp
map_entry<int, string> e(1, string("one"));
map_entry<int, string> copy = cpy e;
mut copy.value.append("!");
assert(e.key == 1 && e.value == "one");
assert(copy.value == "one!");
```

## Making a map

### `map`

```cpp
constexpr map() safe;
explicit map(Less order) safe;
map(initializer_list<map_entry<K, V>> ilist) safe;
map(const map^ rhs) safe;
```

Makes an empty map, an empty map with an order of your own, one with the
entries of a braced list, such as `{{1, "one"s2}, {2, "two"s2}}`, or a copy of
another map. If a key is twice in the list, the last value stays. An empty map
allocates nothing. A copy is written `cpy m` and
copies each key and value, so it needs a `K`, `V` and `Less` that can be
copied.

- **Rust:** `BTreeMap::new()`, `BTreeMap::from([(1, "one")])`, `m.clone()`

```cpp
map<string, int> ages;
mut ages.insert(string("Grace"), 85);
mut ages.insert(string("Ada"), 36);
map<string, int> copy = cpy ages;
mut copy.clear();
assert(copy.empty());
assert(format("{}", ages) == "{\"Ada\": 36, \"Grace\": 85}");

map<int, string> digits = {{1, string("one")}, {2, string("two")}};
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
map<int, int, by_last_digits> m(by_last_digits{10});
mut m.insert(19, 1);
mut m.insert(21, 2);
mut m.insert(39, 3);  // the same key as 19 in this order
assert(format("{}", m) == "{21: 2, 19: 3}");
```

## Size and lookup

The functions that search take the key as a borrow. Each has a second overload
that takes a `key_view_type`. In a map with `string` keys that is a
`string_view`, so `m.get("Ada")` works without making a `string`. See
`key_view` below.

### `size`

```cpp
size_type size(const self^) noexcept safe;
```

Returns the number of entries.

- **Rust:** `len`

```cpp
map<int, int> m;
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
map<int, int> m;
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
map<string, int> ages;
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
map<string, int> ages;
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
map<string, int> ages;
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
map<int, string> names;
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
map<int, string> names;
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
map<int, string> names;
mut names.insert(2, string("two"));
mut names.insert(1, string("one"));
assert(names.last().or_panic()->value == "two");
```

### `lower_bound`

```cpp
map_iterator<K, V> lower_bound(const self^, const K^ key) safe;
map_iterator<K, V> lower_bound(const self^, key_view_type key) safe;
```

Gives the entries from `key` on, in key order. If the map doesn't have `key`,
they start at the next larger key. Unlike the iterator of `std::map`, the
result knows where the map ends, so it can be the range of a `for`.

- **Rust:** `range(key..)`

```cpp
map<int, int> m;
for (int i = 1; i <= 4; ++i)
  mut m.insert(i * 10, i);
int sum = 0;
for (const map_entry<int, int>^ e : m.lower_bound(30))
  sum += e->key;
assert(sum == 30 + 40);
```

### `upper_bound`

```cpp
map_iterator<K, V> upper_bound(const self^, const K^ key) safe;
map_iterator<K, V> upper_bound(const self^, key_view_type key) safe;
```

Gives the entries after `key`, in key order, without `key` itself.

- **Rust:** `range((Excluded(key), Unbounded))`

```cpp
map<int, int> m;
for (int i = 1; i <= 4; ++i)
  mut m.insert(i * 10, i);
int sum = 0;
for (const map_entry<int, int>^ e : m.upper_bound(30))
  sum += e->key;
assert(sum == 40);
```

### `range`

```cpp
map_iterator<K, V> range(const self^, const K^ low, const K^ high) safe;
map_iterator<K, V> range(const self^, key_view_type low, key_view_type high) safe;
```

Gives the entries with a key from `low` up to, but not including, `high`. If
`high` isn't after `low`, there are none. Rust panics if `low` is after `high`.

- **Rust:** `range(low..high)`

```cpp
map<int, int> m;
for (int i = 1; i <= 4; ++i)
  mut m.insert(i * 10, i);
int sum = 0;
for (const map_entry<int, int>^ e : m.range(20, 40))
  sum += e->key;
assert(sum == 20 + 30);
```

### `key_comp`

```cpp
const Less^ key_comp(const self^) noexcept safe;
```

Borrows the order of the map, to compare keys as the map does.

```cpp
map<int, int> m;
const less<int>^ before = m.key_comp();
assert((*before)(1, 2));
assert(!(*before)(2, 1));
```

### `operator==`

```cpp
bool operator==(const self^, const map^ rhs) safe;
```

Returns whether both have equal keys with equal values. `!=` works too.

- **Rust:** `==`, `!=`

```cpp
map<int, int> a = {{1, 10}, {2, 20}};
map<int, int> b = {{2, 20}, {1, 10}};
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
map<string, int> ages;
assert((mut ages.insert(string("Ada"), 36)).is_none());
assert(mut ages.insert(string("Ada"), 37) == optional<int>(.some(36)));
assert(ages.size() == 1 && ages["Ada"] == 37);
```

### `try_insert`

```cpp
[[nodiscard]] expected<optional<V>, map_entry<K, V>> try_insert(self^, K key, V value) safe;
```

Inserts as `insert` does, with what `insert` returns in `.ok`. If memory runs
out, the map keeps the entries it had and `.err` gives the key and the value
back; `insert` panics there.

- **Rust:** none

```cpp
map<string, int> ages;
match (mut ages.try_insert(string("Ada"), 36)) {
  .ok(old)    => assert(old.is_none() && ages.size() == 1);
  .err(entry) => assert(entry.key == "Ada" && ages.empty());  // no memory
};
```

### `try_get_or_insert`, `try_clone`

```cpp
[[nodiscard]] expected<V^, map_entry<K, V>> try_get_or_insert(self^, K key, V value) safe;
[[nodiscard]] optional<map> try_clone(const self^) safe;
```

`try_get_or_insert` borrows the key's value as `get_or_insert` does. If memory
runs out, the map keeps the entries it had and `.err` gives the key and the
value back. `try_clone` returns a copy as `cpy` makes, or `.none` if memory runs
out. `get_or_insert` and `cpy` panic there.

- **Rust:** none

```cpp
map<char, int> counts;
for (char c : string_view("abca").slice()) {
  match (mut counts.try_get_or_insert(c, 0)) -> void {
    .ok(count)  => *count += 1;
    .err(entry) => assert(entry.key == c);  // no memory: nothing was added
  };
}
assert(counts['a'] == 2);
assert(counts.try_clone().or_panic() == counts);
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
map<char, int> counts;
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
map<string, int> ages;
mut ages.insert(string("Ada"), 36);
assert(mut ages.remove("Ada") == optional<int>(.some(36)));
assert((mut ages.remove("Ada")).is_none());
```

### `pop_first`

```cpp
optional<map_entry<K, V>> pop_first(self^) safe;
```

Takes out the entry with the smallest key and returns it, or returns `.none` if
the map is empty.

- **Rust:** `pop_first`

```cpp
map<int, string> names;
mut names.insert(2, string("two"));
mut names.insert(1, string("one"));
map_entry<int, string> e = (mut names.pop_first()).or_panic();
assert(e.key == 1 && e.value == "one");
assert(names.size() == 1);
```

### `pop_last`

```cpp
optional<map_entry<K, V>> pop_last(self^) safe;
```

Takes out the entry with the largest key and returns it, or returns `.none` if
the map is empty.

- **Rust:** `pop_last`

```cpp
map<int, string> names;
mut names.insert(2, string("two"));
mut names.insert(1, string("one"));
map_entry<int, string> e = (mut names.pop_last()).or_panic();
assert(e.key == 2 && e.value == "two");
```

### `clear`

```cpp
void clear(self^) safe;
```

Drops every entry.

- **Rust:** `clear`

```cpp
map<int, int> m;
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
map<int, int> m;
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
map_iterator<K, V> iter(const self^) noexcept safe;
```

Gives a borrow of each entry, in key order. `views::reverse` turns the order
round.

- **Rust:** `iter`

```cpp
map<int, string> names;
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
map_keys_iterator<K, V> keys(const self^) noexcept safe;
```

Gives a borrow of each key, in order.

- **Rust:** `keys`

```cpp
map<int, string> names;
mut names.insert(2, string("two"));
mut names.insert(1, string("one"));
int digits = 0;
for (const int^ k : names.keys())
  digits = digits * 10 + *k;
assert(digits == 12);
```

### `values`

```cpp
map_values_iterator<K, V> values(const self^) noexcept safe;
```

Gives a borrow of each value, in the order of the keys.

- **Rust:** `values`

```cpp
map<string, int> ages;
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
map<int, int> m;
mut m.insert(1, 10);
mut m.insert(2, 20);
mut m.for_each([](const int^ key, int^ value) safe { *value += *key; });
assert(format("{}", m) == "{1: 11, 2: 22}");
```

### `into_iter`

```cpp
map_into_iterator<K, V> into_iter(self) noexcept safe;
```

Uses up the map and gives each entry by value, in key order. Entries that
haven't been given out are dropped with the iterator.

- **Rust:** `into_iter`

```cpp
map<int, string> names;
mut names.insert(2, string("two"));
mut names.insert(1, string("one"));
vector<string> values;
for (map_entry<int, string> e : (rel names).into_iter())
  mut values.push_back(rel e.value);
assert(values[0] == "one" && values[1] == "two");
```

## Searching without making a key

### `key_view`

```cpp
template<class K> struct key_view;

template<class CharT>
struct key_view<basic_string<CharT>> {
  using type = basic_string_view<CharT>;
  static type of(const basic_string<CharT>^ key) noexcept safe;
};
```

Says which type can stand for a key of type `K` in a search. All the maps and
sets use it: their `key_view_type` is `key_view<K>::type`. For a `string` it is
a `string_view`, so a search for a literal doesn't allocate a `string`.

- **Rust:** `Borrow`

```cpp
map<string, int> ages;
mut ages.insert(string("Ada"), 36);
string_view name = "Ada";
assert(ages[name] == 36);   // no string is made
assert(ages["Ada"] == 36);  // nor here
```

You can specialize it for a key type of your own. Give the `type`, and a
function `of` that makes one from a key. The view has to order, compare and
hash as the key does, or the map may not find keys that it has. If the map has
an order of its own, that has to take two views as well as two keys.

```cpp
struct user {
  int id;
  string name;

  bool operator<(const self^, const user^ rhs) safe { return self->id < rhs->id; }
};

template<>
struct std2::key_view<user> {
  using type = int;
  static int of(const user^ u) noexcept safe { return u->id; }
};
```

```cpp
map<user, string> rooms;
mut rooms.insert(user{7, string("Ada")}, string("B12"));
assert(rooms[7] == "B12");
assert(rooms.get(8).is_none());
```
