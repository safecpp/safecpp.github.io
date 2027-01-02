---
title: 'Utilities'
description: 'Small tools for values: exchanging, pairing, converting, ordering and hashing them.'
---

Small tools for values: exchanging, pairing, converting, ordering and hashing them.

## Exchanging values

These put a new value where another one is, without copying either. In safe code
you can't move a value out of something you only have a borrow of, because that
would leave a hole. `replace` and `swap` leave another value there.

The values are moved as bytes, so no constructor, destructor or assignment runs.
A type that can't be moved that way is an error at compile time. For a class with
virtual functions that isn't `final` they aren't `safe`, because the borrow may
be of a derived object.

### `swap`

```cpp
template<class T+>
constexpr void swap(T^ x, T^ y) noexcept safe(!T~is_polymorphic || T~is_final);
```

Exchanges two values.

- **Rust:** `std::mem::swap`

```cpp
string a("left");
string b("right");
swap(^a, ^b);
assert(a == "right" && b == "left");
```

### `replace`

```cpp
template<class T+>
constexpr T replace/(a)(T^/a dst, T src) safe(!T~is_polymorphic || T~is_final);
```

Puts `src` in `*dst` and returns the value that was there. To take a value and
leave an empty one, write `replace(^x, T())`, which is Rust's `mem::take`.

- **Rust:** `std::mem::replace`

```cpp
string s("first");
string old = replace(^s, string("second"));
assert(old == "first" && s == "second");
```

### `exchange`

```cpp
template<class T+>
constexpr T exchange(T^ object, T value) safe(!T~is_polymorphic || T~is_final);
```

The same as `replace`, under the name that `std` has for it.

- **Rust:** `std::mem::replace`

```cpp
int next_id = 7;
int id = exchange(^next_id, 8);
assert(id == 7 && next_id == 8);
```

## Leaving out a destructor

### `manually_drop`

```cpp
template<class T+> class manually_drop;

constexpr explicit manually_drop(T t) noexcept safe;
```

Holds a value whose destructor doesn't run when the `manually_drop` is
destroyed. It is for code that ends the value in another way, such as handing it
to a C library.

- **Rust:** `ManuallyDrop::new`

The examples use a class that counts how often its destructor runs:

```cpp
struct noisy/(a) {
  int^/a drops;
  explicit noisy(int^/a d) safe : drops(d) { }
  ~noisy() safe { *drops += 1; }
};
```

```cpp
int drops = 0;
{ noisy n(^drops); }
assert(drops == 1);
{ manually_drop<noisy> m{noisy(^drops)}; }
assert(drops == 1);  // the destructor of the second one didn't run
```

### `get`

```cpp
constexpr const T^ get(const self^) noexcept safe;
```

Borrows the value in a `manually_drop`.

- **Rust:** `*m`

```cpp
manually_drop<int> m(5);
assert(*m.get() == 5);
```

### `destroy`

```cpp
constexpr void destroy(self^) noexcept;
```

Runs the destructor of the value in a `manually_drop`. It isn't `safe`: the
program has to call it at most once and not use the value afterwards.

- **Rust:** `ManuallyDrop::drop`

```cpp
int drops = 0;
{
  manually_drop<noisy> m{noisy(^drops)};
  unsafe { mut m.destroy(); }  // once, and 'm' isn't used after it
}
assert(drops == 1);
```

### `forget`

```cpp
template<class T+> constexpr void forget(T t) noexcept safe;
```

Takes a value and never runs its destructor. This can leak memory or leave a
lock held, but it is safe: nothing in std2 relies on a destructor to keep
memory valid.

- **Rust:** `std::mem::forget`

```cpp
int drops = 0;
forget(noisy(^drops));
assert(drops == 0);
```

## Pairs

### `pair`

```cpp
template<class T1+, class T2+> struct pair {
  T1 first;
  T2 second;
};

constexpr pair(T1 a, T2 b) safe;
constexpr pair(const pair^ rhs) safe requires(is_clone_v<T1> && is_clone_v<T2>);
```

Two values of any types. A copy is written `cpy p` and copies both, so it needs
types that can be copied. For your own functions, a small struct with named
members is often easier to read.

- **Rust:** `(a, b)`, `p.clone()`

```cpp
pair<int, string> p(1, string("one"));
pair<int, string> q = cpy p;
string name = rel p.second;  // takes one member out of 'p'
assert(q.first == 1 && name == "one");
```

### `first` and `second`

```cpp
T1 first;
T2 second;
```

The two values. They are public, so they can be read, changed, borrowed, or
moved out with `rel p.first`.

- **Rust:** `p.0`, `p.1`

```cpp
pair<int, string> p(1, string("one"));
mut p.first = 2;
mut p.second.append("!");
assert(p.first == 2 && p.second == "one!");
```

### `make_pair`

```cpp
template<class T1, class T2> constexpr pair<T1, T2> make_pair(T1 a, T2 b) safe;
```

Makes a pair and finds the two types from the arguments.

- **Rust:** `(a, b)`

```cpp
auto p = make_pair(3, 4.5);  // a pair<int, double>
assert(p.first == 3 && p.second == 4.5);
```

### `operator==` of `pair`

```cpp
constexpr bool operator==(const self^, const pair^ rhs) safe;
```

Returns whether both members are equal.

- **Rust:** `==`

```cpp
assert(make_pair(1, 2) == make_pair(1, 2));
assert(make_pair(1, 2) != make_pair(1, 3));
```

### `operator<`, `>`, `<=`, `>=` of `pair`

```cpp
constexpr bool operator<(const self^, const pair^ rhs) safe;
constexpr bool operator>(const self^, const pair^ rhs) safe;
```

Orders by `first`, and by `second` if the first members are equal.

- **Rust:** `<`, `>`, `<=`, `>=`

```cpp
assert(make_pair(1, 9) < make_pair(2, 0));
assert(make_pair(1, 3) >= make_pair(1, 2));
```

## Tuples

### Language tuples

```cpp
(int, string) t = (1, string("one"));
```

A tuple is part of the language: its type is a list of types in parentheses, and
its members are `t.0`, `t.1` and so on. No header is needed for that. Use it to
return several values from a function. A tuple of one has a comma: `(int,)`.

- **Rust:** `(i32, String)`

```cpp
(int, string) t = (1, string("one"));
mut t.0 += 1;
assert(t.0 == 2 && t.1 == "one");
```

### Comparing language tuples

```cpp
template<class... Ts> constexpr bool operator==(const (Ts...,)^ a, const (Ts...,)^ b) safe;
template<class... Ts> constexpr bool operator<(const (Ts...,)^ a, const (Ts...,)^ b) safe;
template<class... Ts> constexpr bool operator>(const (Ts...,)^ a, const (Ts...,)^ b) safe;
template<class... Ts> constexpr bool operator<=(const (Ts...,)^ a, const (Ts...,)^ b) safe;
template<class... Ts> constexpr bool operator>=(const (Ts...,)^ a, const (Ts...,)^ b) safe;
```

std2 gives language tuples their comparisons; `!=` follows from `==`. The first
members that differ decide the order. The members have to have the comparison
themselves. If a NaN decides, the four order comparisons are all false. Tuples
whose members can be ordered or hashed can also be keys of a `map` or an
`unordered_map`.

- **Rust:** `==`, `<`, `>`, `<=`, `>=`

```cpp
assert((1, 2.5) == (1, 2.5));
assert((1, 2.5) < (1, 3.5));
assert((2, 0.0) >= (1, 3.5));
```

### `tuple`

```cpp
template<typename... Ts+> struct tuple {
  Ts ...m;
};
```

A class with one member of each type, for generic code that needs a class
template. It is made with braces. The members have no names of their own to
write, and there is no `==`, so prefer a language tuple. It implements
`cloneable`, `equal`, `ordered` and `hashable` if all its members do, so
`compare(a, b)` and `clone(a)` work on it.

- **Rust:** `(A, B)`

```cpp
tuple<int, int> a{1, 2};
tuple<int, int> b{1, 3};
assert(compare(a, b) == ordering::less);
```

### `clone`

```cpp
constexpr tuple clone(const self^) safe;
```

Returns a `tuple` with a copy of each member. The members have to be
`cloneable`.

- **Rust:** `clone`

```cpp
tuple<int, string> a{1, string("one")};
tuple<int, string> b = a.clone();
assert(a.eq(b));
```

### `eq`

```cpp
constexpr bool eq(const self^, const tuple^ rhs) safe;
```

Returns whether every member of a `tuple` equals its counterpart.

- **Rust:** `==`

```cpp
tuple<int, double> a{1, 2.5};
tuple<int, double> b{1, 2.5};
assert(a.eq(b));
```

### `cmp`

```cpp
constexpr ordering cmp(const self^, const tuple^ rhs) safe;
```

Returns how a `tuple` orders against another one: `ordering::less`,
`ordering::equal` or `ordering::greater`. The first members that differ decide.
The members have to be `ordered`, which floating-point numbers aren't.

- **Rust:** `cmp`

```cpp
tuple<int, int> a{1, 9};
tuple<int, int> b{2, 0};
assert(a.cmp(b) == ordering::less);  // the first members decide
```

### `hash` of `tuple`

```cpp
constexpr std::size_t hash(const self^) safe;
```

Returns a hash made from the hashes of the members, which have to be `hashable`.

- **Rust:** `Hash::hash`

```cpp
tuple<int, int> a{1, 2};
tuple<int, int> b{1, 2};
assert(a.hash() == b.hash());
```

## Conversions

### `from`

```cpp
template<class T> interface from {
  static self_type from(T value) safe;
};
```

An interface that a type implements to say that it can be made from a `T`. A
type can implement it several times, once for each type it is made from. Use it
for conversions that can't fail and lose nothing.

- **Rust:** `From<T>`

```cpp
struct fahrenheit { double degrees; };
struct celsius { double degrees; };

impl celsius : from<fahrenheit> {
  static celsius from(fahrenheit f) safe override {
    return celsius{(f.degrees - 32) * 5 / 9};
  }
};
```

```cpp
celsius c = into<celsius>(fahrenheit{212});
assert(c.degrees == 100);
```

### `into`

```cpp
template<class To, class From>
constexpr requires(impl<To, from<From>>)
To into(From x) safe;
```

Converts `x` to a `To`, for any `To` that implements `from<From>`. std2 has these
conversions:

| To | From | Result |
|---|---|---|
| A number type | Another number type, if it can hold every value of that exactly | The same number |
| `string` and the other string types | A view with the same characters | A copy of the text |
| `optional<T>` | `T` | `.some(value)` |
| `box<T>`, `rc<T>`, `arc<T>` | `T` | A new allocation that holds the value |

So `into<long>(5)` compiles, and `into<int>(5L)` doesn't. For a number that may
not fit, use `checked_cast`.

- **Rust:** `into`

```cpp
long n = into<long>(5);
string s = into<string>(string_view("text"));
box<int> b = into<box<int>>(7);
assert(n == 5 && s == "text" && *b == 7);
```

## Ordering and hashing

### `less`

```cpp
template<class T> struct less {
  bool operator()(const self^, const T^ a, const T^ b) safe;
};
```

An object that says whether `a` comes before `b`. It uses the `ordered` impl of
`T` if there is one, and `<` otherwise. The ordered containers and
`priority_queue` use it unless you give them another order.

- **Rust:** `a < b`

```cpp
less<int> before;
assert(before(1, 2) && !before(2, 1));
```

### `hash`

```cpp
template<class K> struct hash {
  std::size_t operator()(self, const K^ key) safe;
};
```

An object that gives the hash of a key. `unordered_map` and `unordered_set` use
it unless you give them another one. It works for integers, enumerations,
strings, and every type that implements `hashable`. A string and a view of the
same text have the same hash. The hashes are the same in every run, so they give
no protection against keys that someone chose to collide.

- **Rust:** `Hash`, `BuildHasher::hash_one`

```cpp
string s("key");
string_view view = "key";
assert(hash<string>()(s) == hash<string_view>()(view));
```

To use your own type as a key, implement `hashable`. Values that are equal must
have the same hash.

```cpp
struct point {
  int x;
  int y;
};

impl point : hashable {
  std::size_t hash(const self^) safe override {
    return std2::hash<(int, int)>()((self->x, self->y));
  }
};
```

```cpp
assert(hash<point>()(point{1, 2}) == hash<point>()(point{1, 2}));
```
