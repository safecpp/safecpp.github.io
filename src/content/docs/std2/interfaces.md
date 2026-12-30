---
title: 'Core interfaces'
description: 'Seven interfaces for what many types can do: be copied, compared, ordered, hashed, shown as text, made from nothing, and describe an error.'
---

Seven interfaces for what many types can do: be copied, compared, ordered,
hashed, shown as text, made from nothing, and describe an error.

```cpp
interface cloneable;
interface equal;
interface ordered;
interface hashable;
interface display;
interface default_value;
interface error;
```

An interface is a list of functions. A type implements it with an `impl`, which
is written outside the type and gives those functions. The containers, the
algorithms and `format` are written against these interfaces, so a type that
implements them works with all of these. They are Rust's `Clone`, `PartialEq`,
`Ord`, `Hash`, `Display`, `Default` and `Error`.

Implement for a type of your own only what you need:

| To do this with your type | Implement |
|---|---|
| Copy it in generic code, or clone a container of it | `cloneable` |
| Use `contains` and `dedup`, or compare containers of it | `equal` |
| Sort it, or use it as a key of `map` or `set` | `ordered` |
| Use it as a key of `unordered_map` or `unordered_set` | `equal` and `hashable` |
| Print it with `format` and `println` | `display` |
| Let generic code make a first value | `default_value` |
| Return it as an error of any kind | `error` |

A type with `==` and `<` needs no `equal` and `ordered` for the containers and
algorithms: they use the operators if there is no impl.

Most types of std2 implement the interfaces that make sense for them:

| Type | `cloneable` | `equal` | `ordered` | `hashable` | `display` | `default_value` |
|---|---|---|---|---|---|---|
| integers, `bool`, characters | yes | yes | yes | yes | yes | yes |
| floating-point types | yes | yes | no | no | yes | yes |
| enumerations | yes | yes | yes | yes | no | yes |
| `const T^` | yes | as `T` | as `T` | as `T` | as `T` | no |
| `T^` | no | no | no | no | no | no |
| `[T; N]` | as `T` | as `T` | as `T` | as `T` | as `T` | no |
| `string` | yes | yes | yes | yes | yes | yes |
| `string_view` | yes | yes | yes | yes | yes | no |
| `optional<T>`, `box<T>` | as `T` | as `T` | as `T` | as `T` | as `T` | `optional`: yes; `box`: as `T` |
| `rc<T>`, `arc<T>` | yes | as `T` | as `T` | as `T` | as `T` | no |
| `pair` | as both | as both | as both | as both | as both | as both |
| tuples `(T, U)` | as all | as all | as all | as all | as all | no |
| `vector`, `set`, `flat_set` | as the elements | as the elements | as the elements | as the elements | as the elements | yes |
| `deque`, the maps, `unordered_set` | as the elements | as the elements | no | no | as the elements | yes |

"As `T`" means that the type implements the interface if `T` does. Floating-point
types have no order and no hash because of NaN, which isn't equal to itself.

A wrong impl can't make a program unsafe. If `eq` or `cmp` contradicts itself,
a container may not find a key and a sort may give the wrong order, but no
memory is misused.

## Calling and implementing

### Calling a function of an interface

```cpp
x.cloneable::clone()               // x of a known type
impl<T, cloneable>::clone(x)       // T a template parameter or a built-in type
```

The name of the interface is part of the call, so two interfaces can have
functions with the same name. The second form works for every type, including
`int`, which has no members.

- **Rust:** `x.clone()`, `T::clone(&x)`

```cpp
string a("text");
string b = a.cloneable::clone();
assert(a.equal::eq(b));

int n = 5;
assert((impl<int, cloneable>::clone(n) == 5));
```

### Requiring an interface in a template

```cpp
template<ordered T> const T^ largest/(a)(const [T; dyn]^/a s) safe;
```

The name of an interface in place of `class` says that the template takes only
types that implement it. `impl<T, ordered>` is also a constant that says
whether `T` implements `ordered`.

- **Rust:** `fn largest<T: Ord>(s: &[T]) -> &T`

```cpp
// The largest element of a slice, for any type with an order.
template<ordered T>
const T^ largest/(a)(const [T; dyn]^/a s) safe {
  std::size_t best = 0;
  for (std::size_t i = 1; i < (*s)~length; ++i)
    if (impl<T, ordered>::gt(^const s[i], ^const s[best]))
      best = i;
  return ^const s[best];
}
```

```cpp
vector<int> v = {3, 9, 4};
assert(*largest(v.slice()) == 9);
static_assert(impl<int, ordered>);
static_assert(!impl<double, ordered>);  // so largest doesn't take doubles
```

### Implementing an interface for a class template

```cpp
template<equal T> impl labelled<T> : equal { /* ... */ };
```

The impl is a template too. Its requirement says when the type implements the
interface: here, `labelled<T>` is `equal` if `T` is.

- **Rust:** `impl<T: PartialEq> PartialEq for Labelled<T>`

Rust can write such impls itself, with `#[derive]`. Here each one has to be
written out.

```cpp
template<class T>
struct labelled {
  string label;
  T value;
};

template<equal T>
impl labelled<T> : equal {
  bool eq(const self^, const labelled<T>^ rhs) safe override {
    return self->label == rhs->label &&
           impl<T, equal>::eq(^const self->value, ^const rhs->value);
  }
};
```

```cpp
labelled<int> a{string("width"), 3};
labelled<int> b{string("width"), 4};
assert(a.equal::ne(b));
static_assert(impl<labelled<int>, equal>);
```

## The interfaces

### `cloneable`

```cpp
interface cloneable {
  self_type clone(const self^) safe;
};
```

`clone` makes a copy that doesn't depend on the original: changing one doesn't
change the other. `cpy x` does the same for a type with a copy constructor;
`clone` is for generic code, and for types that `cpy` can't copy. The clone of
an `rc` or `arc` is another owner of the same value.

- **Rust:** `Clone`

```cpp
vector<string> names = {string("Ada"), string("Grace")};
vector<string> copy = names.cloneable::clone();
mut copy[0].append("!");
assert(names[0] == "Ada" && copy[0] == "Ada!");
```

To implement it, clone each member:

```cpp
struct document {
  string title;
  int pages;
};

impl document : cloneable {
  document clone(const self^) safe override {
    return document{self->title.cloneable::clone(), self->pages};
  }
};
```

```cpp
vector<document> all;
mut all.push_back(document{string("Report"), 12});
vector<document> copy = clone(all);  // calls document's clone
assert(copy[0].title == "Report" && copy[0].pages == 12);
```

### `equal`

```cpp
interface equal {
  bool eq(const self^, const self_type^ rhs) safe;
  bool ne(const self^, const self_type^ rhs) safe;
};
```

`eq` returns whether two values are equal, and `ne` whether they aren't. An
impl gives `eq`; `ne` is its opposite unless the impl gives that too.

- **Rust:** `PartialEq`, `Eq`

```cpp
optional<int> a = .some(3);
optional<int> b = .none;
assert(a.equal::eq(a));
assert(a.equal::ne(b));
```

To implement it, compare the members that make up the value. A `vector` can
then search for one:

```cpp
struct point {
  int x;
  int y;
};

impl point : equal {
  bool eq(const self^, const point^ rhs) safe override {
    return self->x == rhs->x && self->y == rhs->y;
  }
};
```

```cpp
vector<point> path = {point{1, 2}, point{3, 4}};
assert(path.contains(point{3, 4}));
assert(!path.contains(point{4, 3}));
```

### `ordered`

```cpp
interface ordered {
  ordering cmp(const self^, const self_type^ rhs) safe;
  bool lt(const self^, const self_type^ rhs) safe;
  bool le(const self^, const self_type^ rhs) safe;
  bool gt(const self^, const self_type^ rhs) safe;
  bool ge(const self^, const self_type^ rhs) safe;
};
```

`cmp` says how a value compares with another, as an `ordering`. `lt`, `le`,
`gt` and `ge` are `<`, `<=`, `>` and `>=`. An impl gives `cmp`, and the others
follow from it unless the impl gives them too.

- **Rust:** `Ord`

```cpp
string a("ant");
string b("bee");
assert(a.ordered::cmp(b) == ordering::less);
assert(a.ordered::lt(b) && a.ordered::le(b));
assert(b.ordered::gt(a) && b.ordered::ge(a));
```

To implement it, compare the most important member first, and the next one only
if those are equal. If the type is also `equal`, `cmp` should return
`ordering::equal` for the same pairs of values.

```cpp
struct release {
  int year;
  int number;
};

impl release : ordered {
  ordering cmp(const self^, const release^ rhs) safe override {
    ordering by_year = compare(self->year, rhs->year);
    if (by_year != ordering::equal) return by_year;
    return compare(self->number, rhs->number);
  }
};
```

```cpp
vector<release> all = {release{2026, 2}, release{2025, 7}, release{2026, 1}};
sort(mut all.slice());
assert(all[0].year == 2025);
assert(all[1].number == 1 && all[2].number == 2);
```

### `ordering`

```cpp
enum class ordering : signed char { less = -1, equal = 0, greater = 1 };
```

The result of `cmp` and `compare`: whether the first value comes before the
second, is equal to it, or comes after it.

- **Rust:** `std::cmp::Ordering`

```cpp
assert(compare(1, 2) == ordering::less);
assert(compare(2, 2) == ordering::equal);
assert(compare(3, 2) == ordering::greater);
```

### `hashable`

```cpp
interface hashable {
  std::size_t hash(const self^) safe;
};
```

`hash` turns the value into a number. Equal values must give the same number,
and different ones should mostly give different numbers. The hash containers
use it through `hash<K>`.

- **Rust:** `Hash`

```cpp
vector<int> a = {1, 2};
vector<int> b = {1, 2};
assert(a.hashable::hash() == b.hashable::hash());
```

To implement it, hash a tuple of the members that `eq` compares. That mixes
their hashes well.

```cpp
struct square {
  char column;
  int row;
};

impl square : equal {
  bool eq(const self^, const square^ rhs) safe override {
    return self->column == rhs->column && self->row == rhs->row;
  }
};

impl square : hashable {
  std::size_t hash(const self^) safe override {
    return impl<(char, int), hashable>::hash((self->column, self->row));
  }
};
```

```cpp
unordered_map<square, string> pieces;
mut pieces.insert(square{'e', 1}, string("king"));
assert(pieces[square{'e', 1}] == "king");
assert(!pieces.contains_key(square{'e', 2}));
```

### `display`

```cpp
interface display {
  void fmt(const self^, string^ out) safe;
  bool try_fmt(const self^, string^ out) safe;  // has a default
};
```

`fmt` adds the text for the value to the end of `out`. It is what `format`,
`print` and `println` use for `{}`, so it is seldom called directly. The
containers show their elements in brackets, with text in quotes.

- **Panics:** `fmt`, if memory runs out
- **Rust:** `Display`

```cpp
vector<int> v = {1, 2, 3};
string out("v = ");
v.display::fmt(^out);
assert(out == "v = [1, 2, 3]");
assert(format("v = {}", v) == "v = [1, 2, 3]");
```

To implement it, append to `out`. `format` can make the text from the members.

```cpp
struct size_in_pixels {
  int width;
  int height;
};

impl size_in_pixels : display {
  void fmt(const self^, string^ out) safe override {
    out.append(format("{} x {}", self->width, self->height));
  }
};
```

```cpp
size_in_pixels s{640, 480};
assert(format("size: {}", s) == "size: 640 x 480");
```

`try_fmt` adds the same text and returns true, or returns false if memory ran
out; `out` may then hold part of the text. It is what `try_format` uses. You
don't have to write it: the default calls `fmt`, which panics when memory runs
out. Write it when the type must be usable where a panic isn't acceptable:
append with `try_append` and `try_push`, call the `try_fmt` of the members, and
return false as soon as one of them does. `fmt` can then call it.

```cpp
struct size_in_points {
  int width;
  int height;
};

impl size_in_points : display {
  void fmt(const self^, string^ out) safe override {
    if (!impl<size_in_points, display>::try_fmt(self, out))
      panic("memory allocation failed");
  }
  bool try_fmt(const self^, string^ out) safe override {
    return impl<int, display>::try_fmt(^const self->width, ^*out) &&
           out.try_append(" x ") &&
           impl<int, display>::try_fmt(^const self->height, ^*out);
  }
};
```

```cpp
size_in_points s{640, 480};
assert(format("size: {}", s) == "size: 640 x 480");
match (try_format("size: {}", s)) {
  .some(text) => assert(text == "size: 640 x 480");
  .none       => assert(s.width == 640);  // no memory: reported, not a panic
};
```

### `try_display_string`

```cpp
template<display T> optional<string> try_display_string(const T^ x) safe;
```

Returns the text of `x`, made with its `try_fmt`, or `.none` if that reports
that memory ran out.

- **Rust:** none

```cpp
vector<int> v = {1, 2};
assert(try_display_string(^const v).or_panic() == "[1, 2]");
```

### `default_value`

```cpp
interface default_value {
  static self_type make() safe;
};
```

`make` returns the value that a type has when none is given: zero, an empty
string or container, or `.none`. It has no `self`, so it is called with the
type.

- **Rust:** `Default`

```cpp
assert((impl<int, default_value>::make() == 0));
assert((impl<string, default_value>::make().empty()));
assert((impl<optional<int>, default_value>::make().is_none()));
```

Implement it if generic code has to make a value of your type. In ordinary
code a default constructor does the same.

```cpp
struct settings {
  int columns;
  bool wrap;
};

impl settings : default_value {
  static settings make() safe override { return settings{80, true}; }
};

template<default_value T>
T value_or_default(optional<T> value) safe {
  return match (rel value) -> T {
    .some(v) => rel v;
    .none => impl<T, default_value>::make();
  };
}
```

```cpp
settings s = value_or_default<settings>(.none);
assert(s.columns == 80 && s.wrap);
```

### `error`

```cpp
interface error {
  string message(const self^) safe;
};
```

`message` describes what went wrong, for a person to read. `parse_error`,
`io_error` and `env_error` implement it.

- **Rust:** `Error`, whose text comes from `Display`

```cpp
parse_error e = parse<int>("99999999999").err_or_panic();
assert(e.error::message() == "number out of range");
```

Implement it for the error types of your own functions. A function that can
fail in several ways can then return a `box<dyn error>`, which holds any type
that implements `error`.

```cpp
struct bad_line {
  int line;
};

impl bad_line : error {
  string message(const self^) safe override {
    return format("line {} can't be read", self->line);
  }
};

expected<int, box<dyn error>> read_total(bool good) safe {
  if (!good) return .err(box<dyn error>(bad_line{7}));
  return .ok(100);
}
```

```cpp
assert(read_total(true).or_panic() == 100);
box<dyn error> e = read_total(false).err_or_panic();
assert(e->message() == "line 7 can't be read");
```

## Functions

These call the interfaces without naming them. They take built-in types too.

### `clone`

```cpp
template<cloneable T> T clone(const T^ x) safe;
```

Returns a copy of `x`, made with its `cloneable` impl.

- **Rust:** `x.clone()`

```cpp
vector<int> v = {1, 2};
vector<int> copy = clone(v);
mut copy.push_back(3);
assert(v.size() == 2 && copy.size() == 3);
```

### `compare`

```cpp
template<ordered T> ordering compare(const T^ a, const T^ b) safe;
```

Returns how `a` compares with `b`, by the type's `ordered` impl.

- **Rust:** `a.cmp(&b)`

```cpp
assert(compare(string("ant"), string("bee")) == ordering::less);
```

### `display_string`

```cpp
template<display T> string display_string(const T^ x) safe;
```

Returns the text of `x`, made with its `display` impl. It is the same text as
`format("{}", x)`.

- **Rust:** `x.to_string()`

```cpp
string s = display_string(42);
assert(s == "42");
```
