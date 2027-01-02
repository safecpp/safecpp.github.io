---
title: 'expected'
description: 'The result of something that can fail: a value or an error.'
---

The result of something that can fail: a value or an error.

```cpp
template<class T+, class E+> choice expected {
  ok(T),
  err(E);
};
```

An `expected<T, E>` holds a `T`, written `.ok(x)`, or an error of type `E`,
written `.err(e)`. Safe code can't throw exceptions, so a function that can fail
returns one. It is Rust's `Result<T, E>` and `std::expected<T, E>`.

Three differences from `std::expected` matter in safe code:

- There is no `*r` or `r->`. The value is reached with `match`, or with a member
  that says what happens when there is an error.
- An error is written `.err(e)`; there is no `unexpected`. There is no default
  either: an `expected` always starts as one or the other.
- Most members use up the `expected`, because they move the value or the error
  out of it. If it isn't trivially copyable, write `(rel r).or_panic()`; `r`
  can't be used after that. Call `as_ref` or `as_mut` first to leave it as it is.

`clone(r)` copies one whose value or error has to be cloned, such as a `string`.

## Making and reading an expected

### `ok` and `err`

```cpp
ok(T)
err(E)
```

The two alternatives. Where the type is known, as in a `return`, `.ok(x)` and
`.err(e)` are enough to make one. `match` handles both cases and gives the
value or the error a name.

- **Rust:** `Ok(x)`, `Err(e)`

```cpp
expected<int, string> divide(int a, int b) safe {
  if (b == 0) return .err(string("division by zero"));
  return .ok(a / b);
}
```

```cpp
string text = match (divide(1, 0)) -> string {
  .ok(n) => to_string(n);
  .err(message) => rel message;
};
assert(text == "division by zero");
```

### `return?`

```cpp
return? r
```

Gives the value of `r`, or, if `r` is an error, returns that error from the
function it is written in. That function has to return an `expected` with the
same error type; the error isn't converted. Use `map_err` first if the types
differ. This is part of the language, not a member. The example uses `divide`
from above.

- **Rust:** `r?`

```cpp
expected<int, string> average(int sum, int count) safe {
  int whole = return? divide(sum, count);  // returns the error from 'average'
  return .ok(whole);
}
```

```cpp
assert(average(10, 5).or_panic() == 2);
assert(average(10, 0).err_or_panic() == "division by zero");
```

## Asking what it holds

### `is_ok`

```cpp
constexpr bool is_ok(const self^) noexcept safe;
```

Returns whether it holds a value.

- **Rust:** `is_ok`

```cpp
expected<int, string> r = .ok(5);
assert(r.is_ok());
```

### `is_err`

```cpp
constexpr bool is_err(const self^) noexcept safe;
```

Returns whether it holds an error.

- **Rust:** `is_err`

```cpp
expected<int, string> r = .err(string("not found"));
assert(r.is_err());
```

### `operator==`

```cpp
constexpr bool operator==(const self^, const expected^ rhs) safe;
```

Returns whether both hold equal values or both hold equal errors. A value never
equals an error.

- **Rust:** `==`

```cpp
expected<int, int> a = .ok(1);
expected<int, int> b = .ok(1);
expected<int, int> c = .err(1);
assert(a == b && a != c);
```

## Taking the value or the error

### `or_panic`

```cpp
constexpr T or_panic(self) noexcept safe;
```

Returns the value. Use it where an error can only come from a mistake in the
program.

- **Panics:** if it holds an error. The message doesn't show the error.
- **Rust:** `unwrap`

```cpp
expected<int, string> r = .ok(5);
int n = (rel r).or_panic();  // 'r' can't be used after this
assert(n == 5);
```

### `expect`

```cpp
constexpr T expect(self, str msg) noexcept safe;
```

As `or_panic`, with your own message for the panic.

- **Panics:** with `msg`, if it holds an error
- **Rust:** `expect`

```cpp
expected<int, parse_error> r = parse<int>("42");
int n = (rel r).expect("the text is a number");
assert(n == 42);
```

### `err_or_panic`

```cpp
constexpr E err_or_panic(self) noexcept safe;
```

Returns the error. It is mostly of use in tests.

- **Panics:** if it holds a value
- **Rust:** `unwrap_err`

```cpp
expected<int, string> r = .err(string("not found"));
string e = (rel r).err_or_panic();
assert(e == "not found");
```

### `unwrap`

```cpp
constexpr [[deprecated("use or_panic()")]] T unwrap(self) noexcept safe;
```

The old name of `or_panic`. The compiler warns when it is used.

- **Panics:** if it holds an error
- **Rust:** `unwrap`

```cpp
expected<int, int> r = .ok(5);
assert(r.unwrap() == 5);  // warning: use or_panic()
```

### `unwrap_err`

```cpp
constexpr [[deprecated("use err_or_panic()")]] E unwrap_err(self) noexcept safe;
```

The old name of `err_or_panic`. The compiler warns when it is used.

- **Panics:** if it holds a value
- **Rust:** `unwrap_err`

```cpp
expected<int, int> r = .err(7);
assert(r.unwrap_err() == 7);  // warning: use err_or_panic()
```

### `unwrap_or`

```cpp
constexpr T unwrap_or(self, T fallback) noexcept safe;
```

Returns the value, or `fallback` if there is an error. The error is dropped.

- **Rust:** `unwrap_or`

```cpp
assert(parse<int>("many").unwrap_or(1) == 1);
```

### `unwrap_or_else`

```cpp
template<class F> constexpr T unwrap_or_else(self, F f) safe;
```

Returns the value, or what `f` returns when it is given the error.

- **Rust:** `unwrap_or_else`

```cpp
expected<int, string> r = .err(string("four"));
int n = (rel r).unwrap_or_else([](string e) safe { return int(e.size()); });
assert(n == 4);
```

### `ok_`

```cpp
constexpr optional<T> ok_(self) noexcept safe;
```

Returns the value as an `optional`, and `.none` for an error, which is dropped.
Use it when the reason for the failure doesn't matter. The name ends in an
underscore because `ok` is the name of the alternative.

- **Rust:** `ok`

```cpp
optional<int> n = parse<int>("42").ok_();
assert(n == optional<int>(.some(42)));
```

### `err_`

```cpp
constexpr optional<E> err_(self) noexcept safe;
```

Returns the error as an `optional`, and `.none` for a value, which is dropped.

- **Rust:** `err`

```cpp
expected<int, string> r = .err(string("not found"));
optional<string> e = (rel r).err_();
string message = (rel e).or_panic();
assert(message == "not found");
```

## Working on the value or the error

These use up the `expected` and return another one.

### `map`

```cpp
template<class F>
constexpr auto map(self, F f) safe -> expected<decltype(f(std::declval<T>())), E>;
```

Passes the value through `f`. An error stays as it is, and `f` isn't called.

- **Rust:** `map`

```cpp
expected<int, string> r = .ok(4);
double half = (rel r).map([](int x) safe { return x / 8.0; }).or_panic();
assert(half == 0.5);
```

### `map_err`

```cpp
template<class F>
constexpr auto map_err(self, F f) safe -> expected<T, decltype(f(std::declval<E>()))>;
```

Passes the error through `f`. A value stays as it is. Use it to turn the error
of one part of a program into the error type of another.

- **Rust:** `map_err`

```cpp
expected<int, int> r = .err(404);
string named = r.map_err([](int code) safe { return to_string(code); }).err_or_panic();
assert(named == "404");
```

### `and_then`

```cpp
template<class F>
constexpr auto and_then(self, F f) safe -> decltype(f(std::declval<T>()));
```

As `map`, for an `f` that can fail itself: it returns an `expected` with the
same error type. It joins steps that may each fail; the first error ends the
chain.

- **Rust:** `and_then`

```cpp
auto half = [](int x) safe -> expected<int, string> {
  if (x % 2 != 0) return .err(string("odd"));
  return .ok(x / 2);
};
expected<int, string> r = .ok(6);
string e = (rel r).and_then(half).and_then(half).err_or_panic();
assert(e == "odd");  // half of 6 is 3
```

### `or_else`

```cpp
template<class F>
constexpr auto or_else(self, F f) safe -> decltype(f(std::declval<E>()));
```

Calls `f` with the error, to make up for it or to return another error. `f`
returns an `expected` with the same value type; its error type can be another
one. A value stays as it is.

- **Rust:** `or_else`

```cpp
auto ignore_missing = [](int code) safe -> expected<int, int> {
  if (code == 404) return .ok(0);
  return .err(code);
};
expected<int, int> missing = .err(404);
expected<int, int> broken = .err(500);
assert(missing.or_else(ignore_missing).or_panic() == 0);
assert(broken.or_else(ignore_missing).err_or_panic() == 500);
```

## Borrowing the value or the error

### `as_ref`

```cpp
constexpr expected<const T^, const E^> as_ref(const self^) noexcept safe;
```

Returns an `expected` that holds a borrow of the value or of the error, which
stays where it is. The members that use up an `expected` then use up the borrow
only.

- **Rust:** `as_ref`

```cpp
expected<string, int> r = .ok(string("text"));
assert(r.as_ref().or_panic()->size() == 4);
assert(r.is_ok());  // the string is still there
```

### `as_mut`

```cpp
constexpr expected<T^, E^> as_mut(self^) noexcept safe;
```

As `as_ref`, with a borrow through which the value or the error can be changed.

- **Rust:** `as_mut`

```cpp
expected<string, int> r = .ok(string("text"));
mut (mut r.as_mut()).or_panic()->append("!");
string s = (rel r).or_panic();
assert(s == "text!");
```
