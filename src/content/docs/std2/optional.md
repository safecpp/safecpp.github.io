---
title: 'optional'
description: 'A value that may be absent.'
---

A value that may be absent.

```cpp
template<class T+> choice optional {
  default none,
  some(T);
};
```

An `optional<T>` holds a `T`, written `.some(x)`, or nothing, written `.none`.
Functions return one when there may be no answer: `pop_back` of an empty
vector gives `.none`. It is Rust's `Option<T>` and `std::optional<T>`.

Three differences from `std::optional` matter in safe code:

- There is no `*o` or `o->`. The value is reached with `match`, or with a
  member that says what happens when there is none, so an absent value can't be
  read by mistake.
- Most members use up the optional, because they move the value out of it. If
  the value isn't trivially copyable, write `(rel o).or_panic()`; `o` can't be
  used after that.
- To look at the value and leave it where it is, call `as_ref` or `as_mut`
  first: `o.as_ref().map(f)`.

`clone(o)` copies an optional whose value has to be cloned, such as an
`optional<string>`.

## Making and reading an optional

### `some` and `none`

```cpp
default none
some(T)
```

The two alternatives. Where the type is known, `.some(x)` and `.none` are
enough to make one; otherwise write `optional<int>(.some(5))`. An optional that
is given no value is `.none`. `match` handles both cases and gives the value a
name, and the compiler reports a case that is missing.

- **Rust:** `Some(x)`, `None`

```cpp
optional<int> nothing;  // the same as .none
optional<int> five = .some(5);
int n = match (five) -> int {
  .some(x) => x;
  .none => 0;
};
assert(n == 5 && nothing.is_none());
```

### `return?`

```cpp
return? o
```

Gives the value of `o`, or, if `o` is `.none`, returns `.none` from the function
it is written in. That function has to return an optional too, of any type.
Use it when a function has nothing to give unless each step has. In a loop,
`break? o` and `continue? o` leave the loop or go on with the next turn instead.
These are part of the language, not members.

- **Rust:** `o?`

```cpp
optional<int> add(optional<int> a, optional<int> b) safe {
  int x = return? a;  // returns .none from 'add' if 'a' is .none
  int y = return? b;
  return .some(x + y);
}
```

```cpp
assert(add(.some(1), .some(2)) == optional<int>(.some(3)));
assert(add(.some(1), .none).is_none());
```

## Asking what it holds

### `is_some`

```cpp
constexpr bool is_some(const self^) noexcept safe;
```

Returns whether there is a value.

- **Rust:** `is_some`

```cpp
optional<int> o = .some(5);
assert(o.is_some());
```

### `is_none`

```cpp
constexpr bool is_none(const self^) noexcept safe;
```

Returns whether there is no value.

- **Rust:** `is_none`

```cpp
optional<int> o = .none;
assert(o.is_none());
```

### `operator==`

```cpp
constexpr bool operator==(const self^, const optional^ rhs) safe;
```

Returns whether both are `.none` or both hold equal values.

- **Rust:** `==`

```cpp
optional<int> a = .some(1);
optional<int> b = .some(1);
optional<int> c = .none;
assert(a == b && a != c);
```

## Taking the value

### `or_panic`

```cpp
constexpr T or_panic(self) noexcept safe;
```

Returns the value. Use it where the value can only be missing if the program
has a mistake in it.

- **Panics:** if it is `.none`
- **Rust:** `unwrap`

```cpp
optional<string> o = .some(string("text"));
string s = (rel o).or_panic();  // 'o' can't be used after this
assert(s == "text");
```

### `expect`

```cpp
constexpr T expect(self, str msg) noexcept safe;
```

As `or_panic`, with your own message for the panic. The message should say why
there has to be a value.

- **Panics:** with `msg`, if it is `.none`
- **Rust:** `expect`

```cpp
vector<int> v = {1, 2};
int last = (mut v.pop_back()).expect("the list is never empty");
assert(last == 2);
```

### `unwrap`

```cpp
constexpr [[deprecated("use or_panic()")]] T unwrap(self) noexcept safe;
```

The old name of `or_panic`. The compiler warns when it is used.

- **Panics:** if it is `.none`
- **Rust:** `unwrap`

```cpp
optional<int> o = .some(5);
assert(o.unwrap() == 5);  // warning: use or_panic()
```

### `unwrap_or`

```cpp
constexpr T unwrap_or(self, T fallback) noexcept safe;
```

Returns the value, or `fallback` if there is none.

- **Rust:** `unwrap_or`

```cpp
optional<int> width = .none;
assert(width.unwrap_or(80) == 80);
```

### `unwrap_or_else`

```cpp
template<class F> constexpr T unwrap_or_else(self, F f) safe;
```

Returns the value, or what `f()` returns if there is none. `f` is only called
when it is needed, so use this if the fallback takes work to make.

- **Rust:** `unwrap_or_else`

```cpp
optional<string> name = .none;
string s = (rel name).unwrap_or_else([]() safe { return string("unnamed"); });
assert(s == "unnamed");
```

## Turning it into an `expected`

### `ok_or`

```cpp
template<class E> constexpr expected<T, E> ok_or(self, E e) noexcept safe;
```

Returns `.ok` with the value, or `.err(e)` if there is none. Use it to say why
a value is missing.

- **Rust:** `ok_or`

```cpp
optional<int> port = .none;
expected<int, string> r = port.ok_or(string("no port given"));
string e = (rel r).err_or_panic();
assert(e == "no port given");
```

### `ok_or_else`

```cpp
template<class F> constexpr auto ok_or_else(self, F f) safe -> expected<T, decltype(f())>;
```

As `ok_or`, but the error is what `f()` returns, and `f` is only called if there
is no value.

- **Rust:** `ok_or_else`

```cpp
optional<int> port = .some(80);
auto r = port.ok_or_else([]() safe { return string("no port given"); });
int n = (rel r).or_panic();
assert(n == 80);
```

## Working on the value

These use up the optional and return another one.

### `map`

```cpp
template<class F>
constexpr auto map(self, F f) safe -> optional<decltype(f(std::declval<T>()))>;
```

Passes the value through `f`. `.none` stays `.none`, and `f` isn't called. The
result can hold another type.

- **Rust:** `map`

```cpp
optional<int> o = .some(4);
optional<double> half = o.map([](int x) safe { return x / 8.0; });
assert(half.or_panic() == 0.5);
```

### `and_then`

```cpp
template<class F>
constexpr auto and_then(self, F f) safe -> decltype(f(std::declval<T>()));
```

As `map`, for an `f` that returns an optional itself. It joins steps that may
each have no result; the first `.none` ends the chain.

- **Rust:** `and_then`

```cpp
auto half = [](int x) safe -> optional<int> {
  if (x % 2 != 0) return .none;
  return .some(x / 2);
};
optional<int> six = .some(6);
assert(six.and_then(half) == optional<int>(.some(3)));
assert(six.and_then(half).and_then(half).is_none());  // 3 is odd
```

### `filter`

```cpp
template<class F> constexpr optional<T> filter(self, F keep) safe;
```

Keeps the value if `keep` returns true for it, and otherwise drops it and
returns `.none`. `keep` is given the value itself, not a borrow, so if `T` can't
be copied trivially, `keep` has to take a `const T^`.

- **Rust:** `filter`

```cpp
auto positive = [](int x) safe { return x > 0; };
optional<int> a = .some(3);
optional<int> b = .some(-3);
assert(a.filter(positive).is_some());
assert(b.filter(positive).is_none());
```

### `and_`

```cpp
template<class U> constexpr optional<U> and_(self, optional<U> other) safe;
```

Returns `other` if this optional holds a value, and `.none` otherwise. The value
of this one is dropped. The name ends in an underscore because `and` is a
keyword.

- **Rust:** `and`

```cpp
optional<int> user = .some(7);
optional<string> name = .some(string("Ada"));
string s = user.and_(rel name).or_panic();
assert(s == "Ada");
```

### `or_`

```cpp
constexpr optional<T> or_(self, optional<T> other) safe;
```

Returns this optional if it holds a value, and `other` otherwise. The name ends
in an underscore because `or` is a keyword.

- **Rust:** `or`

```cpp
optional<int> from_user = .none;
optional<int> from_file = .some(2);
assert(from_user.or_(from_file).or_panic() == 2);
```

### `or_else`

```cpp
template<class F> constexpr optional<T> or_else(self, F f) safe;
```

As `or_`, but the other optional is what `f()` returns, and `f` is only called if
there is no value.

- **Rust:** `or_else`

```cpp
optional<int> cached = .none;
auto compute = []() safe -> optional<int> { return .some(42); };
assert(cached.or_else(compute).or_panic() == 42);
```

### `zip`

```cpp
template<class U> constexpr optional<pair<T, U>> zip(self, optional<U> other) safe;
```

Returns both values as a `pair` if both optionals hold one, and `.none`
otherwise.

- **Rust:** `zip`

```cpp
optional<int> width = .some(3);
optional<int> height = .some(4);
pair<int, int> size = width.zip(height).or_panic();
assert(size.first == 3 && size.second == 4);
```

## Borrowing the value

### `as_ref`

```cpp
constexpr optional<const T^> as_ref(const self^) noexcept safe;
```

Returns an optional that holds a borrow of the value, which stays where it is.
The members that use up an optional then use up the borrow only.

- **Rust:** `as_ref`

```cpp
optional<string> o = .some(string("text"));
auto size = o.as_ref().map([](const string^ s) safe { return s->size(); });
assert(size.or_panic() == 4);
assert(o.is_some());  // the string is still there
```

### `as_mut`

```cpp
constexpr optional<T^> as_mut(self^) noexcept safe;
```

As `as_ref`, with a borrow through which the value can be changed.

- **Rust:** `as_mut`

```cpp
optional<string> o = .some(string("text"));
mut (mut o.as_mut()).or_panic()->append("!");
string s = (rel o).or_panic();
assert(s == "text!");
```

## Changing it in place

### `take`

```cpp
constexpr optional<T> take(self^) noexcept safe;
```

Returns what the optional holds and leaves `.none` in it. This is how to move a
value out of an optional that you only have a borrow of, such as a member of a
class.

- **Rust:** `take`

```cpp
optional<string> o = .some(string("text"));
optional<string> taken = mut o.take();
assert(o.is_none());
string s = (rel taken).or_panic();
assert(s == "text");
```

### `take_if`

```cpp
template<class P> constexpr optional<T> take_if(self^, P p) safe
  requires FnMut<P, bool, T>;
```

As `take` if there is a value and `p` returns true for it. Otherwise it returns
`.none` and the value stays. `p` is given a `T^`, so it can change the value.

- **Rust:** `take_if`

```cpp
optional<int> o = .some(5);
assert((mut o.take_if([](int^ x) safe { return *x > 9; })).is_none());
assert(o.is_some());
assert((mut o.take_if([](int^ x) safe { return *x == 5; })).is_some());
assert(o.is_none());
```

### `replace`

```cpp
constexpr optional<T> replace(self^, T value) safe;
```

Stores `value` and returns what the optional held before.

- **Rust:** `replace`

```cpp
optional<int> o = .some(1);
optional<int> old = mut o.replace(2);
assert(old == optional<int>(.some(1)));
assert(o == optional<int>(.some(2)));
```

### `insert`

```cpp
constexpr T^ insert(self^, T value) safe;
```

Stores `value`, drops what was there, and returns a borrow of the new value.

- **Rust:** `insert`

```cpp
optional<int> o = .none;
int^ x = mut o.insert(1);
*x += 1;
assert(o == optional<int>(.some(2)));
```

### `get_or_insert`

```cpp
constexpr T^ get_or_insert(self^, T value) safe;
```

Returns a borrow of the value, after storing `value` if there was none. If
there was one, `value` is dropped.

- **Rust:** `get_or_insert`

```cpp
optional<int> count = .none;
*mut count.get_or_insert(0) += 1;  // stores 0 first
*mut count.get_or_insert(0) += 1;  // finds 1
assert(count == optional<int>(.some(2)));
```

## The requirement of `take_if`

### `FnMut`

```cpp
template<class F, class R, class... Args>
concept FnMut = requires(F f, Args... args) {
  requires safe(mut f(^args...));
  requires std::same_as<decltype(mut f(^args...)), R>;
};
```

A concept that is true if an `F` can be called in safe code with a mutable
borrow of each of the `Args` and returns an `R`.

- **Rust:** `F: FnMut(&mut T) -> R`

```cpp
template<class F>
requires FnMut<F, bool, int>
int count_if_accepted(int x, F accept) safe {
  return mut accept(^x) ? 1 : 0;
}
```

```cpp
assert(count_if_accepted(4, [](int^ x) safe { return *x > 3; }) == 1);
```
