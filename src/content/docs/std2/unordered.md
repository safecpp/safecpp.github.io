---
title: 'unordered_map and unordered_set'
description: 'A map and a set that find their keys by a hash, in no particular order.'
---

A map and a set that find their keys by a hash, in no particular order.

```cpp
template<class K+, class V+, class Hash = hash<K>> class unordered_map;
template<class K+, class Hash = hash<K>> class unordered_set;
```

Use these when the order of the keys doesn't matter. Finding, adding and
removing a key take the same short time on average, however many there are. If
the order matters, use `map` and `set`. They are Rust's `HashMap<K, V>` and
`HashSet<K>`, and `std::unordered_map` and `std::unordered_set`.

Four differences from `std::unordered_map` matter in safe code:

- `m[key]` never adds an entry. It panics if the key is absent. To add one if
  it is missing, use `get_or_insert`.
- `insert` replaces the value of a key that is already there, and returns the
  old value.
- While a borrow of a key or value is in use, the map can't be changed.
- Keys can never be changed in place.

A key needs two things: a hash, which is a `hashable` impl or a specialization
of `hash<K>`, and a comparison, which is an `equal` impl or `==`. Integers,
enumerations and strings have both. Keys that are equal must have equal
hashes, or the map may not find a key that it has.

The order in which the entries come out isn't specified, and can change when
the container grows.

The functions that search take the key as a borrow. Each has a second overload
that takes a `key_view_type`. In a map with `string` keys that is a
`string_view`, so `m.get("Ada")` works without making a `string`. See
`key_view` on the page of `map`.

## `unordered_map`

### `unordered_map`

```cpp
constexpr unordered_map() safe;
explicit unordered_map(Hash hash) safe;
unordered_map(initializer_list<map_entry<K, V>> ilist) safe;
unordered_map(const unordered_map^ rhs) safe;
```

Makes an empty map, an empty map with a hash object of your own (see
`hash_function`), one with the entries of a braced list, or a copy of another
map. If a key is twice in the list, the last value stays. An empty map allocates
nothing. A
copy is written `cpy m` and copies each key and value, so it needs a `K`, `V`
and `Hash` that can be copied.

- **Rust:** `HashMap::new()`, `HashMap::from([(1, "one")])`, `HashMap::with_hasher(h)`, `m.clone()`

```cpp
unordered_map<string, int> ages;
mut ages.insert(string("Ada"), 36);
unordered_map<string, int> copy = cpy ages;
mut copy.insert(string("Grace"), 85);
assert(ages.size() == 1 && copy.size() == 2);
```

### `unordered_map::size`

```cpp
size_type size(const self^) noexcept safe;
```

Returns the number of entries.

- **Rust:** `len`

```cpp
unordered_map<int, int> m;
mut m.insert(1, 10);
mut m.insert(2, 20);
assert(m.size() == 2);
```

### `unordered_map::empty`

```cpp
[[nodiscard]] bool empty(const self^) noexcept safe;
```

Returns whether there are no entries.

- **Rust:** `is_empty`

```cpp
unordered_map<int, int> m;
assert(m.empty());
mut m.insert(1, 10);
assert(!m.empty());
```

### `unordered_map::contains_key`

```cpp
bool contains_key(const self^, const K^ key) safe;
bool contains_key(const self^, key_view_type key) safe;
```

Returns whether the map has the key.

- **Rust:** `contains_key`

```cpp
unordered_map<string, int> ages;
mut ages.insert(string("Ada"), 36);
assert(ages.contains_key("Ada"));
assert(!ages.contains_key("Grace"));
```

### `unordered_map::get`

```cpp
optional<const V^> get(const self^, const K^ key) safe;
optional<const V^> get(const self^, key_view_type key) safe;
```

Borrows the value of a key, or returns `.none` if the key is absent.

- **Rust:** `get`

```cpp
unordered_map<string, int> ages;
mut ages.insert(string("Ada"), 36);
int age = match (ages.get("Ada")) -> int {
  .some(a) => *a;
  .none => 0;
};
assert(age == 36);
assert(ages.get("Grace").is_none());
```

### `unordered_map::get_mut`

```cpp
optional<V^> get_mut(self^, const K^ key) safe;
optional<V^> get_mut(self^, key_view_type key) safe;
```

Borrows the value of a key to change it, or returns `.none` if the key is
absent.

- **Rust:** `get_mut`

```cpp
unordered_map<string, int> ages;
mut ages.insert(string("Ada"), 36);
*(mut ages.get_mut("Ada")).or_panic() += 1;
assert(ages["Ada"] == 37);
assert((mut ages.get_mut("Grace")).is_none());
```

### `unordered_map::operator[]`

```cpp
const V^ operator[](const self^, const K^ key) safe;
const V^ operator[](const self^, key_view_type key) safe;
```

Gives the value of a key that has to be there. It can only be read: to change
it, use `get_mut` or `insert`.

- **Panics:** if the key is absent
- **Rust:** `m[&key]`

```cpp
unordered_map<int, string> names;
mut names.insert(1, string("one"));
assert(names[1] == "one");
```

### `unordered_map::operator==`

```cpp
bool operator==(const self^, const unordered_map^ rhs) safe;
```

Returns whether both have equal keys with equal values, in whatever order. `!=`
works too.

- **Rust:** `==`, `!=`

```cpp
unordered_map<int, int> a = {{1, 10}, {2, 20}};
unordered_map<int, int> b = {{2, 20}, {1, 10}};
assert(a == b);
mut b.insert(1, 11);
assert(a != b);
```

### `unordered_map::insert`

```cpp
optional<V> insert(self^, K key, V value) safe;
```

Adds a key with its value, and returns `.none`. If the key is already there,
gives it the new value and returns the old one. The map takes ownership of
both.

`std::unordered_map::insert` leaves the old value in place; this is its
`insert_or_assign`.

- **Rust:** `insert`

```cpp
unordered_map<string, int> ages;
assert((mut ages.insert(string("Ada"), 36)).is_none());
assert(mut ages.insert(string("Ada"), 37) == optional<int>(.some(36)));
assert(ages.size() == 1 && ages["Ada"] == 37);
```

### `unordered_map::try_insert`

```cpp
[[nodiscard]] expected<optional<V>, map_entry<K, V>> try_insert(self^, K key, V value) safe;
```

Inserts as `insert` does, with what `insert` returns in `.ok`. If memory runs
out, the map keeps the entries it had and `.err` gives the key and the value
back; `insert` panics there.

- **Rust:** none

```cpp
unordered_map<string, int> ages;
match (mut ages.try_insert(string("Ada"), 36)) {
  .ok(old)    => assert(old.is_none() && ages.size() == 1);
  .err(entry) => assert(entry.key == "Ada" && ages.empty());  // no memory
};
```

### `unordered_map::try_get_or_insert`, `try_clone`, `try_reserve`

```cpp
[[nodiscard]] expected<V^, map_entry<K, V>> try_get_or_insert(self^, K key, V value) safe;
[[nodiscard]] optional<unordered_map> try_clone(const self^) safe;
[[nodiscard]] bool try_reserve(self^, size_type n) safe;
```

Do what `get_or_insert`, `cpy` and `reserve` do, and report running out of
memory where those panic. `try_get_or_insert` gives the key and the value back
in `.err`, `try_clone` returns `.none` and `try_reserve` returns false; in each
case the map keeps the entries it had.

- **Rust:** `try_reserve`; none for the others

```cpp
unordered_map<char, int> counts;
if (mut counts.try_reserve(16)) assert(counts.bucket_count() >= 16);
for (char c : string_view("abca").slice()) {
  match (mut counts.try_get_or_insert(c, 0)) -> void {
    .ok(count)  => *count += 1;
    .err(entry) => assert(entry.key == c);  // no memory: nothing was added
  };
}
assert(counts['a'] == 2);
assert(counts.try_clone().or_panic() == counts);
```

### `unordered_map::get_or_insert`

```cpp
V^ get_or_insert(self^, K key, V value) safe;
```

Borrows the value of a key to change it, after adding the key with `value` if
it was absent. If the key was there, the new `key` and `value` are dropped.
This is what `m[key]` does in `std::unordered_map`, with the first value given
by the caller.

- **Rust:** `m.entry(key).or_insert(value)`

```cpp
unordered_map<char, int> counts;
for (char c : [char; 4]{'d', 'a', 'd', 'd'})
  *mut counts.get_or_insert(c, 0) += 1;
assert(counts['d'] == 3 && counts['a'] == 1);
```

### `unordered_map::reserve`

```cpp
void reserve(self^, size_type n) safe;
```

Makes room for `n` entries in total, so that the map doesn't have to grow until
it has more. Rust's `reserve` counts the entries to add.

- **Rust:** `reserve(n - len)`

```cpp
unordered_map<int, int> m;
mut m.reserve(100);
assert(m.empty() && m.bucket_count() >= 100);
```

### `unordered_map::remove`

```cpp
optional<V> remove(self^, const K^ key) safe;
optional<V> remove(self^, key_view_type key) safe;
```

Takes out a key and returns its value, or returns `.none` if the key was
absent.

- **Rust:** `remove`

```cpp
unordered_map<string, int> ages;
mut ages.insert(string("Ada"), 36);
assert(mut ages.remove("Ada") == optional<int>(.some(36)));
assert((mut ages.remove("Ada")).is_none());
```

### `unordered_map::clear`

```cpp
void clear(self^) safe;
```

Drops every entry and keeps the buckets, so that the map can be filled again
without growing.

- **Rust:** `clear`

```cpp
unordered_map<int, int> m;
mut m.insert(1, 10);
std::size_t buckets = m.bucket_count();
mut m.clear();
assert(m.empty() && m.bucket_count() == buckets);
```

### `unordered_map::retain`

```cpp
template<class F> void retain(self^, F keep) safe;
```

Keeps the entries for which `keep` returns true, and drops the others. `keep`
is given the key as a `const K^` and the value as a `V^`, so it can change the
values it keeps.

- **Rust:** `retain`

```cpp
unordered_map<int, int> m;
for (int i = 1; i <= 4; ++i)
  mut m.insert(i, i * 10);
mut m.retain([](const int^ key, int^ value) safe {
  *value += 1;
  return *key % 2 == 0;
});
assert(m.size() == 2 && m[2] == 21 && m[4] == 41);
```

### `unordered_map::iter`

```cpp
unordered_map_iterator<K, V> iter(const self^) noexcept safe;
```

Gives a borrow of each entry. `for (const map_entry<K, V>^ e : m)` calls this.
There is no `for` that changes the values; use `for_each`.

- **Rust:** `iter`

```cpp
unordered_map<int, int> m;
mut m.insert(1, 10);
mut m.insert(2, 20);
int keys = 0;
int values = 0;
for (const map_entry<int, int>^ e : m.iter()) {
  keys += e->key;
  values += e->value;
}
assert(keys == 3 && values == 30);
```

### `unordered_map::keys`

```cpp
unordered_keys_iterator<K, V> keys(const self^) noexcept safe;
```

Gives a borrow of each key.

- **Rust:** `keys`

```cpp
unordered_map<int, int> m;
mut m.insert(2, 20);
mut m.insert(1, 10);
set<int> sorted;
for (const int^ k : m.keys())
  mut sorted.insert(*k);
assert(format("{}", sorted) == "{1, 2}");
```

### `unordered_map::values`

```cpp
unordered_values_iterator<K, V> values(const self^) noexcept safe;
```

Gives a borrow of each value, in the same order as `keys` gives the keys.

- **Rust:** `values`

```cpp
unordered_map<string, int> ages;
mut ages.insert(string("Ada"), 36);
mut ages.insert(string("Grace"), 85);
int sum = 0;
for (const int^ age : ages.values())
  sum += *age;
assert(sum == 121);
```

### `unordered_map::for_each`

```cpp
template<class F> void for_each(self^, F f) safe;
```

Calls `f` for each entry, with the key as a `const K^` and the value as a `V^`.
This is the way to change every value.

- **Rust:** `for (key, value) in &mut m`

```cpp
unordered_map<int, int> m;
mut m.insert(1, 10);
mut m.insert(2, 20);
mut m.for_each([](const int^ key, int^ value) safe { *value += *key; });
assert(m[1] == 11 && m[2] == 22);
```

### `unordered_map::into_iter`

```cpp
unordered_map_into_iterator<K, V> into_iter(self) noexcept safe;
```

Uses up the map and gives each entry by value. Entries that haven't been given
out are dropped with the iterator.

- **Rust:** `into_iter`

```cpp
unordered_map<string, int> ages;
mut ages.insert(string("Ada"), 36);
mut ages.insert(string("Grace"), 85);
vector<string> names;
for (map_entry<string, int> e : (rel ages).into_iter())
  mut names.push_back(rel e.key);
sort(mut names.slice());
assert(names[0] == "Ada" && names[1] == "Grace");
```

### `unordered_map::bucket_count`

```cpp
size_type bucket_count(const self^) noexcept safe;
```

Returns the number of buckets, the places that the hash chooses between. A map
has none until something is added to it. When there are as many entries as
buckets, the next insertion doubles the buckets.

- **Rust:** `capacity`, which is also the number of entries that fit without
  growing

```cpp
unordered_map<int, int> m;
assert(m.bucket_count() == 0);
for (int i = 0; i < 20; ++i)
  mut m.insert(i, i);
assert(m.bucket_count() >= 20);
```

### `unordered_map::hash_function`

```cpp
const Hash^ hash_function(const self^) noexcept safe;
```

Borrows the hash object of the map.

Give a type of your own as `Hash` to choose how keys are hashed. It is called
with a `const K^` and returns a `std::size_t`. The call has to be `safe`, and
can't change the object. An object that holds a value, like the seed in the
example, is passed to the constructor.

- **Rust:** `hasher`

```cpp
struct seeded {
  std::size_t seed;

  std::size_t operator()(const self^, const int^ key) safe {
    return hash<std::size_t>()(static_cast<std::size_t>(*key) ^ self->seed);
  }
};
```

```cpp
unordered_map<int, int, seeded> m(seeded{12345});
mut m.insert(1, 10);
assert(m[1] == 10);
assert(m.hash_function()->seed == 12345);
```

## `unordered_set`

### `unordered_set`

```cpp
constexpr unordered_set() safe;
explicit unordered_set(Hash hash) safe;
unordered_set(initializer_list<K> ilist) safe;
unordered_set(const unordered_set^ rhs) safe;
```

Makes an empty set, an empty set with a hash object of your own, one with the
keys of a braced list, or a copy of another set. A copy is written `cpy s` and copies each key, so it needs a `K`
and a `Hash` that can be copied. `to<unordered_set<K>>(it)` makes a set of the
items that an iterator gives.

- **Rust:** `HashSet::new()`, `HashSet::from([1, 2])`, `HashSet::with_hasher(h)`, `s.clone()`

```cpp
unordered_set<int> s;
mut s.insert(1);
unordered_set<int> copy = cpy s;
mut copy.insert(2);
assert(s.size() == 1 && copy.size() == 2);

unordered_set<int> five = to<unordered_set<int>>(views::iota(0, 5));
assert(five == unordered_set<int>{0, 1, 2, 3, 4});
```

### `unordered_set::size`

```cpp
size_type size(const self^) noexcept safe;
```

Returns the number of keys.

- **Rust:** `len`

```cpp
unordered_set<int> s;
mut s.insert(5);
mut s.insert(5);
assert(s.size() == 1);
```

### `unordered_set::empty`

```cpp
[[nodiscard]] bool empty(const self^) noexcept safe;
```

Returns whether there are no keys.

- **Rust:** `is_empty`

```cpp
unordered_set<int> s;
assert(s.empty());
mut s.insert(5);
assert(!s.empty());
```

### `unordered_set::contains`

```cpp
bool contains(const self^, const K^ key) safe;
bool contains(const self^, key_view_type key) safe;
```

Returns whether the key is in the set.

- **Rust:** `contains`

```cpp
unordered_set<string> names;
mut names.insert(string("Ada"));
assert(names.contains("Ada"));
assert(!names.contains("Grace"));
```

### `unordered_set::operator==`

```cpp
bool operator==(const self^, const unordered_set^ rhs) safe;
```

Returns whether both have the same keys, in whatever order. `!=` works too.

- **Rust:** `==`, `!=`

```cpp
unordered_set<int> a = {1, 2};
unordered_set<int> b = {2, 1};
assert(a == b);
mut b.insert(3);
assert(a != b);
```

### `unordered_set::is_subset`

```cpp
bool is_subset(const self^, const unordered_set^ other) safe;
```

Returns whether every key of this set is in `other`.

- **Rust:** `is_subset`

```cpp
unordered_set<int> small = to<unordered_set<int>>(views::iota(1, 3));
unordered_set<int> large = to<unordered_set<int>>(views::iota(1, 6));
assert(small.is_subset(large));
assert(!large.is_subset(small));
```

### `unordered_set::is_superset`

```cpp
bool is_superset(const self^, const unordered_set^ other) safe;
```

Returns whether every key of `other` is in this set.

- **Rust:** `is_superset`

```cpp
unordered_set<int> small = to<unordered_set<int>>(views::iota(1, 3));
unordered_set<int> large = to<unordered_set<int>>(views::iota(1, 6));
assert(large.is_superset(small));
```

### `unordered_set::is_disjoint`

```cpp
bool is_disjoint(const self^, const unordered_set^ other) safe;
```

Returns whether the two sets have no key in common.

The functions `set_union`, `set_intersection`, `set_difference` and
`set_symmetric_difference` make a new set from two. They are on the page of
`set`.

- **Rust:** `is_disjoint`

```cpp
unordered_set<int> low = to<unordered_set<int>>(views::iota(1, 4));
unordered_set<int> high = to<unordered_set<int>>(views::iota(4, 7));
assert(low.is_disjoint(high));
mut high.insert(3);
assert(!low.is_disjoint(high));
```

### `unordered_set::insert`

```cpp
bool insert(self^, K key) safe;
```

Adds a key and returns true. If the key is already there, keeps the old one,
drops `key` and returns false.

- **Rust:** `insert`

```cpp
unordered_set<string> names;
assert(mut names.insert(string("Ada")));
assert(!mut names.insert(string("Ada")));
assert(names.size() == 1);
```

### `unordered_set::try_insert`

```cpp
[[nodiscard]] expected<bool, K> try_insert(self^, K key) safe;
```

Adds the key as `insert` does, with what `insert` returns in `.ok`. If memory
runs out, the set keeps the keys it had and `.err` gives the key back;
`insert` panics there.

- **Rust:** none

```cpp
unordered_set<int> seen;
assert((mut seen.try_insert(7)).or_panic());
assert(!(mut seen.try_insert(7)).or_panic());  // already there
assert(seen.size() == 1);
```

### `unordered_set::try_clone`, `try_reserve`

```cpp
[[nodiscard]] optional<unordered_set> try_clone(const self^) safe;
[[nodiscard]] bool try_reserve(self^, size_type n) safe;
```

Do what `cpy` and `reserve` do. If memory runs out, `try_clone` returns `.none`
and `try_reserve` returns false, and the set keeps the keys it had.

- **Rust:** `try_reserve`; none for `try_clone`

```cpp
unordered_set<int> seen;
assert(mut seen.try_reserve(16));
mut seen.insert(7);
unordered_set<int> copy = seen.try_clone().or_panic();
assert(copy.contains(7) && copy.size() == 1);
```

### `unordered_set::reserve`

```cpp
void reserve(self^, size_type n) safe;
```

Makes room for `n` keys in total, so that the set doesn't have to grow until it
has more. Rust's `reserve` counts the keys to add.

- **Rust:** `reserve(n - len)`

```cpp
unordered_set<int> s;
mut s.reserve(100);  // the next 100 keys fit without growing
assert(s.empty());
```

### `unordered_set::remove`

```cpp
bool remove(self^, const K^ key) safe;
bool remove(self^, key_view_type key) safe;
```

Drops a key and returns true, or returns false if it was absent.

- **Rust:** `remove`

```cpp
unordered_set<string> names;
mut names.insert(string("Ada"));
assert(mut names.remove("Ada"));
assert(!mut names.remove("Ada"));
```

### `unordered_set::clear`

```cpp
void clear(self^) safe;
```

Drops every key and keeps the buckets.

- **Rust:** `clear`

```cpp
unordered_set<int> s;
mut s.insert(5);
mut s.clear();
assert(s.empty());
```

### `unordered_set::retain`

```cpp
template<class F> void retain(self^, F keep) safe;
```

Keeps the keys for which `keep` returns true, and drops the others. `keep` is
given a `const K^`.

- **Rust:** `retain`

```cpp
unordered_set<int> s = to<unordered_set<int>>(views::iota(1, 7));
mut s.retain([](const int^ k) safe { return *k % 2 == 0; });
assert(s.size() == 3 && s.contains(4) && !s.contains(5));
```

### `unordered_set::iter`

```cpp
unordered_keys_iterator<K, present> iter(const self^) noexcept safe;
```

Gives a borrow of each key. `for (const K^ k : s)` calls this. `present` is an
empty type private to the set.

- **Rust:** `iter`

```cpp
unordered_set<int> s = to<unordered_set<int>>(views::iota(1, 4));
int sum = 0;
for (const int^ k : s.iter())
  sum += *k;
assert(sum == 6);
```

### `unordered_set::into_iter`

```cpp
unordered_set_into_iterator<K> into_iter(self) noexcept safe;
```

Uses up the set and gives each key by value. Keys that haven't been given out
are dropped with the iterator.

- **Rust:** `into_iter`

```cpp
unordered_set<string> names;
mut names.insert(string("Ada"));
mut names.insert(string("Grace"));
std::size_t letters = 0;
for (string name : (rel names).into_iter())
  letters += name.size();
assert(letters == 8);
```

### `unordered_set::hash_function`

```cpp
const Hash^ hash_function(const self^) noexcept safe;
```

Borrows the hash object of the set. The example uses the type `seeded` from
`unordered_map::hash_function` above.

- **Rust:** `hasher`

```cpp
unordered_set<int, seeded> s(seeded{12345});
mut s.insert(1);
assert(s.contains(1));
assert(s.hash_function()->seed == 12345);
```

### `unordered_set::bucket_count`

```cpp
size_type bucket_count(const self^) noexcept safe;
```

Returns the number of buckets, as `unordered_map::bucket_count` does.

- **Rust:** `capacity`

```cpp
unordered_set<int> s;
assert(s.bucket_count() == 0);
mut s.insert(1);
assert(s.bucket_count() > 0);
```

## Hashes

### `hash`

```cpp
template<class K>
struct hash {
  std::size_t operator()(self, const K^ key) safe;
};
```

The default hash of the two containers. `hash<K>()(key)` returns the hash of a
key. It is there for integers, enumerations, `bool`, the character types,
`basic_string` and `basic_string_view`, and for every other type that
implements `hashable`. A `string` and a `string_view` with the same text have
the same hash.

The hashes are the same in every run of the program. Someone who can choose the
keys can therefore choose many that fall in one bucket, which makes the map
slow. Rust's default hash prevents that. If keys come from outside the program,
use a `Hash` with a seed from `random_engine`, as in
`unordered_map::hash_function`.

- **Rust:** `BuildHasher::hash_one`

```cpp
string a("key");
string_view b = "key";
assert(hash<string>()(a) == hash<string_view>()(b));
assert(hash<int>()(1) != hash<int>()(2));
```

To use a type of your own as a key, implement `hashable`, and `equal` or `==`.
Hash the same members that the comparison looks at. The simplest way is to hash
a tuple of them.

```cpp
struct point {
  int x;
  int y;

  bool operator==(const self^, const point^ rhs) safe {
    return self->x == rhs->x && self->y == rhs->y;
  }
};

impl point : hashable {
  std::size_t hash(const self^) safe override {
    return impl<(int, int), hashable>::hash((self->x, self->y));
  }
};
```

```cpp
unordered_set<point> seen;
mut seen.insert(point{1, 2});
assert(seen.contains(point{1, 2}));
assert(!seen.contains(point{2, 1}));
```
