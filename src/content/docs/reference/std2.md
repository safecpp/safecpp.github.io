---
title: 'std2 library'
description: 'The specification of std2, the standard library that ships with the compiler.'
---


# About this document

This is the specification of `std2`, the standard library that ships with the
Safe C++ fork of Clang. It is a companion to the language specification,
[draft.md](/reference/spec/), which defines the language itself and refers here for
the library.

std2 began as the library of the Safe C++ proposal (D3390, by Sean Baxter and
Christian Mazakas, <https://github.com/cppalliance/safe-cpp>). The fork's
std2 is derived from it and has grown well beyond it. This document describes
the fork's std2; it is not a specification of the original.

Status: **draft**. Clauses 2 to 16 are complete.

The document has two kinds of content:

- **Language support (clause 3)** is the part of std2 the compiler itself
  relies on: string literals, braced lists, range-based `for`, thread-safety
  traits, unchecked subscripts and panics. It is normative for the language:
  a conforming std2 must provide it exactly as described, and changing it
  changes the language.
- **The rest of the library** is ordinary code written in Safe C++. The
  compiler knows nothing about it, and it can change without changing the
  language.

# 1 Scope

This document specifies the names std2 declares in namespace `std2`, the
headers that declare them, and what each one does: its signature, effects,
result, the panics it can raise and the safety it guarantees. For each
component it names the Rust equivalent, where there is one, and the `std`
component it corresponds to.

It does not specify how std2 is implemented, nor its performance beyond the
complexity requirements stated in each clause.

# 2 Conventions

## 2.1 Headers

| Header | Contents | Standard headers it includes |
|---|---|---|
| `<std2/core.h>` | Language support, values, strings, slices, containers, smart pointers (not `arc`), cells, interfaces, iteration and views, time, files | None of `<string>`, `<memory>`, `<vector>`, `<chrono>`, `<format>` |
| `<std2/sync.h>` | `atomic`, `atomic_flag`, `arc`, `mutex`, `shared_mutex`, `condition_variable`, `once_flag`, `latch`, `thread` | `<atomic>`, `<condition_variable>`, `<mutex>`, `<shared_mutex>`, `<thread>`, `<vector>` |
| `<std2/format.h>` | `format`, and `print` / `println` with a format string | `<format>`, `<string>`, `<string_view>` |
| `<std2/interop.h>` | Conversions between std2 types and `std` types | `<span>`, `<string>`, `<string_view>`, `<utility>`, `<vector>` |
| `<std2/generator.h>` | `generator` (12.6) | `<coroutine>`, `<exception>` |
| `<std2.h>` | All of the above | |
| `<std2/filesystem.h>` | Files and directories by name (13.7) | `<chrono>`, `<filesystem>`, `<string>`, `<system_error>` |

`<std2/core.h>` must compile without the standard headers listed in its row,
so that a translation unit that needs only the core pays nothing for the
rest. `<std2/filesystem.h>` isn't part of `<std2.h>`, because `<filesystem>` is
expensive to include and few files of a program need it. Every header turns on `#feature on safety` for its own contents; a
translation unit that includes one still needs its own `#feature on safety`
to use the dialect.

The module `std2` exports every declaration of `<std2.h>` and
`<std2/filesystem.h>`, and none of the standard headers' declarations. The entities it exports are attached to the
global module, so they are the ones the headers declare: a program may use
the module in some translation units and the headers in others. `import std2;`
takes the place of the `#include`, not of `#feature on safety`. A translation
unit that includes a std2 header and also imports the module does so in that
order.

## 2.2 How entries are written

Each component is introduced by a synopsis in Safe C++, followed by entries
of this form:

> *Effects:* what the function does.
> *Returns:* its result.
> *Panics:* the conditions under which it panics, if any.
> *Rust:* the equivalent Rust item.
> *std:* the corresponding `std` item, if there is one.

An entry with no *Panics* line doesn't panic.

## 2.3 Safety

Every function in std2 is declared `safe` unless its entry says otherwise. A
function that is not `safe` can break memory safety if its preconditions are
not met; each such function states its preconditions, and safe code can call
it only inside an `unsafe` block.

A class's thread-safety is given by `send` and `sync` (3.4). Where a class
states them explicitly, the synopsis shows the attribute, for example
`class [[unsafe::send(T~is_send), unsafe::sync(T~is_sync)]] vector`.

## 2.4 Ownership

Member functions follow the language's receiver forms:

| Receiver | Meaning | Rust |
|---|---|---|
| `const self^` | Reads the object | `&self` |
| `self^` | May change the object; called with `mut` | `&mut self` |
| `self` | Consumes the object, which is relocated into the call | `self` |

A parameter of class type taken by value is relocated into the function. A
caller keeps its own copy by passing `cpy x`.

Copying a std2 container (`box`, `vector`, `map` and the others) copies its
elements. It requires `std2::is_clone_v<T>` (2.5), Rust's `T: Clone`.

## 2.5 Copying: `is_clone`

```cpp
template<class T> struct is_clone;
template<class T> inline constexpr bool is_clone_v = is_clone<T>::value;
```

`is_clone_v<T>` says whether a `T` may be copied out from behind a shared
borrow, which is what a container copy does with its elements. It is false
for a mutable borrow `U^` (as Rust's `&mut T` is not `Clone`) and true for a
shared borrow `const U^`. std2's containers specialize it to be true exactly
when it is true of their element types. Other types are true by default; a
type whose copy constructor is deleted is still rejected, by that
constructor, when a copy is attempted. Container copy constructors are
constrained on `is_clone_v`.

## 2.6 Panics

A panic ends the program: it writes the source location and a message to
standard error and calls `abort()`. A panic can't be caught, and destructors
don't run. Clause 3.6 specifies the panic functions.

Running out of memory panics. Many members that allocate have a form that
reports it instead, leaving its object with the contents it had:

- `try_new` and `try_clone` on `box`; `try_new` and `try_make_mut` on `rc`
  and `arc`.
- `try_reserve`, `try_push_back`, `try_insert`, `try_resize`,
  `try_shrink_to_fit` and `try_clone` on `vector` and `deque`, and
  `try_push_front` on `deque`.
- `try_with_capacity`, `try_append`, `try_extend`, `try_insert_range`,
  `try_append_range` and `try_split_off` on `vector`.
- `try_reserve`, `try_append`, `try_assign`, `try_insert`, `try_replace`,
  `try_push`, `try_push_back`, `try_resize`, `try_shrink_to_fit`,
  `try_to_upper`, `try_to_lower` and `try_clone` on `basic_string`.
- `try_push` on `stack`, `queue` and `priority_queue`, and `try_clone` on
  `stack` and `queue`.
- `try_insert` and `try_clone` on `map`, `flat_map`, `unordered_map`, `set`,
  `flat_set` and `unordered_set`; `try_get_or_insert` on the three maps;
  `try_reserve` on `unordered_map` and `unordered_set`.
- `try_channel`, `try_format` and `try_to_string`.

Every function whose name begins with `try_` or `checked_` is
`[[nodiscard]]`, and so is `empty()`: a call that drops the result is a
warning, because the code after it would go on as if the call had succeeded.
A result that really isn't wanted is discarded with a cast to `void`.

The type `expected` is `[[nodiscard]]` too, so an error can't be dropped by
accident whatever function returned it (*Rust:* `Result` is `#[must_use]`).
`optional` is not: dropping what `pop_back` or a map's `insert` returns is
ordinary. Also `[[nodiscard]]` are `file::flush`; the functions that return
a guard, which would release at once (`lock`, `lock_shared`, `borrow`,
`borrow_mut`); and the string functions that return new text and leave the
string as it is (`to_upper`, `to_lower`, `trim`, `trim_start`, `trim_end`,
`substr`, `replace_all`).

Once `try_reserve(n)` returns true, adding elements up to `n` doesn't
allocate. A form that copies elements (`try_clone`, `try_append_range`,
`try_insert_range`, `try_resize`) reports the failure of its own
allocation; copying an element still panics if the element's copy runs out
of memory. `try_format` (15.1) and `try_to_string` (9.5) do the same for
text, and `display` has `try_fmt` beside `fmt` (11), which `try_format`
calls; a type that doesn't override `try_fmt` still panics. `try_extend`
stops at the first item there is no room for and gives it back; the items
before it stay.

These have no such form, and panic: copies made with `cpy` and
constructors, including one from a braced list; functions that return a new
container or string (`to_vector`, `to<C>`, `merge`, `replace_all`,
`operator+`, the adaptors that collect); `function` and `generator`;
starting a thread, the synchronization objects and a channel's queue as
values are sent. The functions that read a file or a directory need no such
form: they return an `expected` with an `errno` value, and running out of
memory is `ENOMEM` there (13.4, 13.7).

Panics are grouped into categories by `panic_code` (3.6). The compiler flag
`-fsafecxx-no-panic` removes the run-time checks the compiler inserts itself
(array bounds, division by zero); library panics stay.

## 2.7 Names

std2 uses the C++ spelling of a name where `std` has one (`push_back`,
`unordered_map`) and Rust's where it doesn't (`or_panic`, `take_if`). A name
that collides with a C++ token takes a trailing underscore: `and_`, `or_`.
Interfaces are named as adjectives (`cloneable`, `ordered`), because an
interface can't share a name with its method.

## 2.8 Constants at namespace scope

Safe code can name a `const` variable at namespace scope when its initializer
is a constant expression, its type is `sync` and, for a `thread_local` one,
its type has nothing to destroy; see the language draft, "Variables with
static storage duration". These initializers are constant expressions:

- the default constructor of `string` and of every container (clause 10);
- a `string_view` or `string_constant` from a literal;
- `cell(x)`, `pair(a, b)`, `atomic(x)`, `mutex(x)`, `shared_mutex(x)` and
  `optional`'s `.some(x)`, when `x` is a constant of a literal type;
- `.none` of an `optional`, unless the payload is a type such as `box` that
  lends its own bytes to say so;
- `mutex()` and `shared_mutex()`, when `T()` is one, which is how to declare a
  static lock of a container;
- `atomic_flag()`, `condition_variable()`, `once_flag()`, `once_lock()`,
  `lazy_lock(f)` and `local_key(f)`;
- durations and time points, and arithmetic on durations.

Everything else, such as a `string` with text in it, goes in a `lazy_lock`
(14.11) or in a `static const` variable of a function. No `const` variable with
static storage duration that is declared where the feature is on is destroyed.

# 3 Language support

This clause is the interface between the compiler and the library. The
compiler looks up each name here in namespace `std2`, and only there.

## 3.1 String literals: `string_constant`

```cpp
template<class CharT>
class string_constant {
public:
  const [CharT; dyn]^/static text(self) noexcept safe;
};
```

Where the safety feature is on, a string literal whose characters are of
type `C` converts to `std2::string_constant<C>`. The conversion is a standard
conversion of Exact Match rank, and it is better than any other conversion
of the same literal, so overloads taking a `string_constant` are chosen for
literals. No constructor is involved: only the compiler can make a
`string_constant`, and its text always has static storage.

The literal's code units must be well-formed UTF (9.1): UTF-8 for `char` and
`char8_t`, UTF-16 for `char16_t`, UTF-32 for `char32_t`, and UTF-16 or
UTF-32 for `wchar_t` according to its size. A literal that isn't, which only
escapes such as `"\xff"` or `u"\xd800"` can produce, makes the conversion
ill-formed, and the compiler reports the first code unit that breaks the
text. The same literal stays valid for every other use, such as initializing
a `const char*` or an array. *Rust:* `"\xff"` is likewise not a valid `&str`;
arbitrary bytes are a byte string, `b"\xff"`.

*Returns (`text`):* the literal's characters, not including the terminator,
as a slice that lives for the whole program.
*Rust:* `&'static str`.

## 3.2 Braced lists: `initializer_list`

```cpp
template<class T>
class initializer_list/(a) {
public:
  initializer_list() noexcept safe;
  initializer_list(const initializer_list&) = delete;
  void operator=(const initializer_list&) = delete;
  ~initializer_list() safe;

  [T; dyn]^ slice(self^) noexcept safe;
  const [T; dyn]^ slice(const self^) noexcept safe;
  optional<T> next(self^) noexcept safe;
  std::size_t size(const self^) noexcept safe;

  T* data(self^) noexcept safe;
  const T* data(const self^) noexcept safe;
  void advance(self^, std::size_t n) noexcept;   // not safe
};
```

Where the safety feature is on, a braced list that initializes a parameter
or variable of type `std2::initializer_list<T>` creates a temporary array of
`T` (not `const T`, unlike `std::initializer_list`) and gives the
`initializer_list` ownership of its elements. Elements can be relocated out
of it, so a container can take ownership of a list of move-only values.

- *`next`:* relocates the next remaining element out and returns it, or
  returns `.none` when none remain.
- *`slice`:* the remaining elements.
- *`size`:* the number of remaining elements.
- *Destructor:* destroys the remaining elements.
- *`advance`:* not safe. Marks the first `n` remaining elements as gone
  without destroying them. *Preconditions:* `n <= size()`, and the caller has
  relocated those elements out through `data()`.

The list borrows the array for `/a`, so it can't be used, or destroyed if its
elements have destructors, once the array is gone. The array lasts until the end
of the full-expression that created it, or as long as the variable that the
braced list initializes.

A list can't be copied, but it can be given a new value: `l = rel m` and
`l = {a, b}` destroy the elements that `l` has left and relocate the new list
into it. The array of `{a, b}` ends with that statement, so `l` can't be used
after it.

*Rust:* an array by value, `[T; N]`, consumed with `into_iter()`.
*std:* `std::initializer_list<T>`, whose elements are const and can only be
copied.

## 3.3 Range-based `for`: `iterator` and `make_iter`

```cpp
interface iterator {
  typename item_type;
  optional<item_type> next(self^) safe;
};

interface make_iter {
  typename iter_type;
  typename iter_mut_type;
  typename into_iter_type;

  iter_type      iter(const self^) safe;
  iter_mut_type  iter(self^) safe;
  into_iter_type iter(self) safe;
};
```

Where the safety feature is on, `for (D : r)` uses these interfaces when the
type `X` of `r` (or what it borrows, if `r` is a borrow) implements
`make_iter`. The loop behaves as:

```cpp
{
  auto __iter = impl<X, std2::make_iter>::iter(ARG);
  for (auto __next = impl<I, std2::iterator>::next(^__iter);
       /* __next holds its unwrap alternative */;
       __next = impl<I, std2::iterator>::next(^__iter)) {
    D = /* the payload of __next, as an xvalue */;
    // loop body
  }
}
```

where `I` is the type of `__iter`, and `ARG` selects the overload of `iter`:

| The range `r` is | `ARG` | Overload chosen |
|---|---|---|
| a borrow | `r` | the one matching the borrow's constness |
| an lvalue | `^const r` | `iter(const self^)` |
| a class prvalue | `r`, relocated from a by-value temporary | `iter(self)` |
| any other rvalue | `r` as an xvalue | `iter(self)` |

`next` must return a choice with a `[[safety::unwrap]]` alternative (3.7);
the loop runs while the result holds it, and binds the loop variable to its
payload. The range stays borrowed, or owned, for the whole loop, so the body
can't change it.

*Rust:* `Iterator` and `IntoIterator`, with `iter`, `iter_mut` and
`into_iter` as the three overloads of `iter`.

## 3.4 Thread safety: `send` and `sync`

```cpp
interface send {};
interface sync {};
```

`send` and `sync` are marker interfaces with no members. A type implements
`send` when a value of it can be relocated to another thread, and `sync`
when a shared borrow of it can be used from several threads at once. The
compiler derives both for every type, by the rules in the language
specification ("`send` and `sync`"); a class overrides the derivation with
`[[unsafe::send(e)]]` and `[[unsafe::sync(e)]]`, which assert something the
compiler can't check and so are an `unsafe` claim by the class's author.

The suffix traits `T~is_send` and `T~is_sync`, and `impl<T, std2::send>`,
test them. `std2::thread`'s constructor requires `send` of the function and
its arguments.

*Rust:* `Send` and `Sync`.

## 3.5 Unchecked subscripts: `no_runtime_check`

```cpp
struct no_runtime_check { };
```

`a[i; unsafe]` on a built-in array or slice indexes without a bounds check.
On a class, it calls `a.operator[](i, std2::no_runtime_check{})`: a class
opts in by declaring that overload, which is expected to skip its check. The
word `unsafe` in the brackets is where the program takes responsibility for the
index, so the expression needs no `unsafe` block.

*Rust:* `get_unchecked`.

## 3.6 Panics

```cpp
enum class panic_code { generic, bounds, divide_by_zero, lifetime };

class source_location {
public:
  static constexpr source_location current(/* the caller's location */) noexcept safe;
  static consteval source_location current(const char* file_name,
                                           const char* function_name,
                                           uint32_t line,
                                           uint32_t column) noexcept safe;
  constexpr const char* file_name(const self^) noexcept safe;
  constexpr const char* function_name(const self^) noexcept safe;
  constexpr uint32_t line(const self^) noexcept safe;
  constexpr uint32_t column(const self^) noexcept safe;
};

[[noreturn, safety::panic(panic_code::generic)]]
void panic(str msg, source_location loc = source_location::current()) noexcept safe;

[[noreturn, safety::panic(panic_code::bounds)]]
void panic_bounds(str msg, source_location loc = source_location::current()) noexcept safe;
```

*Effects (`panic`, `panic_bounds`):* write `loc`'s file, line and column, its
function name and `msg` to standard error, each on its own line, then call
`abort()`.

`[[safety::panic(code)]]` marks a function as a panic of category `code`.
The values of `panic_code` are shared with the compiler, which uses them for
the checks it inserts itself.

`source_location::current()` with no arguments returns the location of the
call that its default argument belongs to, so a panic reports its caller.
The four-argument form is evaluated at compile time and requires
null-terminated strings with static storage; a pointer that is not a
constant, or text without a terminator, is a compile-time error. The names
are therefore always safe to print.

*Rust:* `panic!`, `core::panic::Location` (with `#[track_caller]`).

## 3.7 The unwrap protocol

The language operators `return? e`, `break? e` and `continue? e`, and the
range-based `for` of 3.3, work on any choice that marks one alternative with
`[[safety::unwrap]]`; nothing in them names a std2 type. std2's two such
choices are `optional` (its `some` alternative) and `expected` (its `ok`
alternative), specified in clause 4.

# 4 Values: `optional` and `expected`

## 4.1 `optional`

```cpp
template<class T+>
choice optional {
  default none,
  [[safety::unwrap]] some(T);
  /* members below */
};

template<class T> using unique_ptr = optional<box<T>>;
```

An `optional<T>` holds either a `T` (`.some(x)`) or nothing (`.none`, the
default). *Rust:* `Option<T>`. *std:* `std::optional<T>`.

Taking the value:

| Member | Returns | Panics | Rust |
|---|---|---|---|
| `T or_panic(self)` | The value | If `.none` | `unwrap` |
| `T expect(self, str msg)` | The value | With `msg`, if `.none` | `expect` |
| `T unwrap_or(self, T fallback)` | The value, or `fallback` | | `unwrap_or` |
| `template<class E> expected<T, E> ok_or(self, E e)` | `.ok(value)`, or `.err(e)` | | `ok_or` |
| `template<class F> T unwrap_or_else(self, F f)` | The value, or `f()` | | `unwrap_or_else` |
| `template<class F> auto ok_or_else(self, F f)` | `.ok(value)`, or `.err(f())` | | `ok_or_else` |
| `T unwrap(self)` | Deprecated name of `or_panic` | If `.none` | `unwrap` |

Testing:

| Member | Returns | Rust |
|---|---|---|
| `bool is_some(const self^)` | Whether it holds a value | `is_some` |
| `bool is_none(const self^)` | Whether it is `.none` | `is_none` |
| `bool operator==(const self^, const optional^ rhs)` | Both `.none`, or both hold equal values | `==` |

Transforming (each consumes the optional):

| Member | Returns | Rust |
|---|---|---|
| `template<class F> auto map(self, F f)` | `.some(f(value))`, or `.none` | `map` |
| `template<class F> auto and_then(self, F f)` | `f(value)`, an optional, or `.none` | `and_then` |
| `template<class F> optional<T> filter(self, F keep)` | The value if `keep(value)`, otherwise `.none` | `filter` |
| `template<class U> optional<U> and_(self, optional<U> other)` | `other` if this holds a value, otherwise `.none` | `and` |
| `optional<T> or_(self, optional<T> other)` | This optional if it holds a value, otherwise `other` | `or` |
| `template<class F> optional<T> or_else(self, F f)` | This optional if it holds a value, otherwise `f()` | `or_else` |
| `template<class U> optional<pair<T, U>> zip(self, optional<U> other)` | Both values as a pair, if both hold one | `zip` |

Borrowing the value, which stays in the optional:

| Member | Returns | Rust |
|---|---|---|
| `optional<const T^> as_ref(const self^)` | A shared borrow of the value, or `.none` | `as_ref` |
| `optional<T^> as_mut(self^)` | The value for writing, or `.none` | `as_mut` |

The members that consume an optional can then be used on the result:
`o.as_ref().map(f)` calls `f` with a borrow and leaves `o` as it was.

Changing in place:

| Member | Effects and result | Rust |
|---|---|---|
| `optional<T> take(self^)` | Leaves `.none`; returns what was there | `take` |
| `template<class P> optional<T> take_if(self^, P p)` | If it holds a value and `p(^value)` is true, as for `take`; otherwise `.none` and no change. `p` may change the value. | `take_if` |
| `optional<T> replace(self^, T value)` | Stores `.some(value)`; returns what was there | `replace` |
| `T^ insert(self^, T value)` | Stores `.some(value)`, dropping what was there; returns the new value for writing | `insert` |
| `T^ get_or_insert(self^, T value)` | Stores `.some(value)` only if it was `.none` (otherwise `value` is dropped); returns the value for writing | `get_or_insert` |

The value of an optional is also taken with `match`, and propagated with
`return? o`.

## 4.2 `expected`

```cpp
template<class T+, class E+>
choice expected {
  [[safety::unwrap]] ok(T),
  err(E);
  /* members below */
};
```

An `expected<T, E>` holds either a value (`.ok(v)`) or an error (`.err(e)`).
It has no default alternative. *Rust:* `Result<T, E>`. *std:*
`std::expected<T, E>`.

| Member | Returns | Panics | Rust |
|---|---|---|---|
| `T or_panic(self)` | The value | If `.err` | `unwrap` |
| `T expect(self, str msg)` | The value | With `msg`, if `.err` | `expect` |
| `T unwrap_or(self, T fallback)` | The value, or `fallback` | | `unwrap_or` |
| `E err_or_panic(self)` | The error | If `.ok` | `unwrap_err` |
| `bool is_ok(const self^)` | Whether it holds a value | | `is_ok` |
| `bool is_err(const self^)` | Whether it holds an error | | `is_err` |
| `template<class F> auto map(self, F f)` | `.ok(f(value))`, or the error | | `map` |
| `template<class F> auto map_err(self, F f)` | The value, or `.err(f(error))` | | `map_err` |
| `template<class F> auto and_then(self, F f)` | `f(value)`, an expected with error type `E`, or the error | | `and_then` |
| `template<class F> auto or_else(self, F f)` | The value, or `f(error)`, an expected with value type `T` | | `or_else` |
| `template<class F> T unwrap_or_else(self, F f)` | The value, or `f(error)` | | `unwrap_or_else` |
| `optional<T> ok_(self)` | `.some(value)`, or `.none` | | `ok` |
| `optional<E> err_(self)` | `.some(error)`, or `.none` | | `err` |
| `expected<const T^, const E^> as_ref(const self^)` | A shared borrow of the value or of the error, which stay where they are | | `as_ref` |
| `expected<T^, E^> as_mut(self^)` | The same, for writing | | `as_mut` |
| `bool operator==(const self^, const expected^ rhs)` | Both values equal, or both errors equal | | `==` |
| `T unwrap(self)`, `E unwrap_err(self)` | Deprecated names of `or_panic` and `err_or_panic` | As those | |

`ok_` and `err_` end in an underscore because `ok` and `err` are the names of
the alternatives.

`return? r` gives the value of `r`, or returns `.err(error)` from the
enclosing function, whose return type must be an `expected` that a `.err`
of `E` initializes. There is no conversion of the error type.

# 5 Utilities

## 5.1 Exchanging values: `swap`, `replace`, `exchange`

```cpp
template<class T+> void swap(T^ x, T^ y) noexcept safe(see below);
template<class T+> T replace(T^ dst, T src) safe(see below);
template<class T+> T exchange(T^ object, T value) safe(see below);
```

| Function | Effects and result | Rust | std |
|---|---|---|---|
| `swap(x, y)` | Exchanges `*x` and `*y` | `mem::swap` | `std::swap` |
| `replace(dst, src)` | Puts `src` in `*dst` and returns the value that was there | `mem::replace` | `std::exchange` |
| `exchange(object, value)` | The same as `replace`, under the `std` name | `mem::replace` | `std::exchange` |

All three relocate: the values are exchanged as bytes, without running a
constructor, assignment operator or destructor. The two arguments of `swap`
are mutable borrows, so the borrow checker guarantees they are distinct
objects. None of them can leave a value half-written, because none of them
runs user code.

They refuse, at compile time, a type that `rel` refuses (a pinned type, or a
class defined without the safety feature that isn't trivially copyable) and
a type whose relocation runs a user-defined relocation constructor (draft.md,
"Relocation object model"). For such a type, write the exchange with its own
operations.

They are `safe` unless `T` has virtual functions and is not `final`. A borrow
of such a class may denote the base of an object of a derived class, which
would get the wrong vtable pointer. For any other class, members of a derived
class are left unchanged.

Rust's `mem::take` is not provided; write `replace(^x, T())`.

## 5.2 Ending a value without its destructor: `manually_drop` and `forget`

```cpp
template<class T+> class manually_drop;
template<class T+> void forget(T t) noexcept safe;
```

A `manually_drop<T>` holds a `T` whose destructor doesn't run when the
`manually_drop` is destroyed. *Rust:* `ManuallyDrop<T>`.

| Member | Effects and result | Rust |
|---|---|---|
| `explicit manually_drop(T t)` | Relocates `t` into the wrapper | `ManuallyDrop::new` |
| `const T^ get(const self^)` | The value, for reading | `*md` |
| `void destroy(self^)` | Not `safe`. Runs the value's destructor. *Preconditions:* it has not run already, and the value is not used afterwards. | `ManuallyDrop::drop` |

`forget(t)` relocates `t` into a `manually_drop` that is then discarded, so
`t`'s destructor never runs. *Rust:* `mem::forget`.

`forget` is safe. Not running a destructor can leak memory, or leave a lock
held or a count raised, but it can't make a later access invalid: as in
Rust, std2's types are written so that a value whose destructor never runs
leaves everything else safe to use. For example, a forgotten `ref_cell::ref`
(6.3) leaves its cell's shared count raised, so a later `borrow_mut`
panics; it never succeeds beside the forgotten borrow.

## 5.3 `pair`

```cpp
template<class T1+, class T2+>
struct pair {
  T1 first;
  T2 second;
  constexpr pair(T1 a, T2 b) safe;
  pair(pair const^ rhs) safe requires(is_clone_v<T1> && is_clone_v<T2>);
  bool operator==(self const^, pair const^ rhs) safe;
  bool operator<(self const^, pair const^ rhs) safe;   // also >, <=, >=
};
template<class T1, class T2> pair<T1, T2> make_pair(T1 a, T2 b) safe;
```

Two values, as `std::pair`, with public members that can be relocated out
(`rel p.first`). `==` compares both members, and `<` orders by `first`, then
by `second`. `is_clone_v<pair<T1, T2>>` holds when it holds for both
members, and `pair` implements each interface of clause 11 that both members do. *Rust:*
`(T1, T2)`. *std:* `std::pair`.

## 5.4 `tuple`

```cpp
template<typename... Ts+>
struct tuple {
  [[circle::no_unique_address_any]] Ts ...m;

  tuple clone(const self^) safe;
  bool eq(const self^, const tuple^ rhs) safe;
  ordering cmp(const self^, const tuple^ rhs) safe;
  size_t hash(const self^) safe;
};
```

The language has tuple types of its own: `(int, double)`, whose first member
is `t.0` (draft.md, "Tuples, arrays and slices"). `tuple<int, double>` is
another type, a class with the same members. Members of an empty type take no
space in either.

Both kinds implement `cloneable`, `equal`, `ordered` and `hashable` (clause
11) when every member type does, so `(int, string)` can be the key of a `map`
or an `unordered_map`; a language tuple also implements `display`. Order is
lexicographic: the first members that differ decide. *Rust:* tuples. *std:*
`std::tuple`.

Two language tuples of the same type can be compared with `==` and `!=` when
their members can be compared for equality, and with `<`, `>`, `<=` and `>=`
when they can be ordered. The members may use the interface or the operator, so
`(1, 2.5) < (1, 3.5)` is true; with a NaN in the deciding members all four are
false. std2 declares these operators, and the compiler looks for a tuple's
operators there; the program must include `<std2/core.h>` to use them.

## 5.5 Conversions: `from` and `into`

```cpp
template<class T>
interface from {
  static self_type from(T value) safe;
};

template<class To, class From>
requires(impl<To, from<From>>)
To into(From x) safe;
```

A type `To` that can be made from a `T` implements `from<T>`, once for each
type it converts from:

```cpp
impl celsius : std2::from<fahrenheit> {
  static celsius from(fahrenheit f) safe override { /* ... */ }
};
```

`into<To>(x)` converts `x` through that impl, and is the spelling generic
code uses.
*Rust:* `From<T>` and `Into<U>`; Rust derives `Into` from `From`, and here
`into` is a function that does the same.

std2 provides these conversions:

| To | From | Conversion |
|---|---|---|
| An arithmetic type | Another arithmetic type whose every value it holds exactly | `static_cast` |
| `basic_string<CharT>` | `basic_string_view<CharT>` | A copy of the text |
| `optional<T>` | `T` | `.some(value)` |
| `box<T>`, `rc<T>`, `arc<T>` | `T` | A new allocation holding the value |

The arithmetic conversions are those Rust has as `From`: an integer to one of
the same signedness that is as wide or wider (`long` and `long long` convert
both ways), an unsigned integer to a wider signed one,
and an integer or narrower floating-point type to a floating-point type
whose significand holds every value (`int` to `double`, not `int` to
`float`). `bool` is not a target. A conversion that can lose information is
not a `from`; write it with `static_cast`.

## 5.6 `less` and `hash`

```cpp
template<class T> struct less {
  bool operator()(self const^, const T^ a, const T^ b) safe;
};
template<class K> struct hash;
```

`less<T>` orders by the rule of 10.1: `T`'s `ordered` impl if it has one,
`<` otherwise. It is the default ordering of `priority_queue` (10.4).
*std:* `std::less`.

`hash<K>` gives the hash of a key of the unordered containers. Clause 10.7
specifies it.

## 5.7 Arithmetic on integers

Each function is a template over one integer type `T` other than `bool`; the
two arguments have the same type. The built-in operators wrap around when a
signed result doesn't fit, or panic with `-fsafecxx-overflow-panic`, and panic
for a division by zero.

| Function | Result | Rust |
|---|---|---|
| `optional<T> checked_add(T a, T b)`, `checked_sub`, `checked_mul`, `checked_div`, `checked_rem`, `checked_neg(T a)` | The result, or `.none` if it doesn't fit in `T` or the divisor is zero | `checked_add`, ... |
| `T wrapping_add(T a, T b)`, `wrapping_sub`, `wrapping_mul`, `wrapping_neg(T a)` | The result modulo 2 to the width of `T` | `wrapping_add`, ... |
| `T saturating_add(T a, T b)`, `saturating_sub`, `saturating_mul` | The result, or the nearest value of `T` | `saturating_add`, ... |
| `(T, bool) overflowing_add(T a, T b)`, `overflowing_sub`, `overflowing_mul`, `overflowing_neg(T a)`, `overflowing_abs(T a)` | The result modulo 2 to the width of `T`, and whether the exact result doesn't fit in `T` | `overflowing_add`, ... |
| `T pow(T base, unsigned exp)`, `T pow(T base, int exp)`, `T pow(T base, E exp)` | `base` to the power `exp`, an integer of any type; panics if it doesn't fit in `T` or `exp` is negative. Anything to the power 0 is 1. The overload for `int` makes `pow(2, 10)` this function where the `pow` of `<cmath>` is also found | `pow` |
| `optional<T> checked_pow(T base, unsigned exp)`, `T wrapping_pow`, `T saturating_pow`, `(T, bool) overflowing_pow` | The power as the functions of the same prefix give a product | `checked_pow`, ... |
| `T signum(T a)` | 1, 0 or -1: the sign of `a` | `signum` |
| `T abs(T a)` | The absolute value; panics for the lowest value of a signed type. Also for floating-point `T` | `abs` |
| `optional<T> checked_abs(T a)`, `make_unsigned_t<T> unsigned_abs(T a)` | The absolute value, or `.none` if it doesn't fit; the absolute value, which always fits | `checked_abs`, `unsigned_abs` |
| `make_unsigned_t<T> gcd(T a, T b)` | The greatest common divisor of the magnitudes, 0 if both are 0 | |
| `optional<T> lcm(T a, T b)` | The least common multiple, or `.none` if it doesn't fit. Unsigned `T` only. | |
| `T midpoint(T a, T b)` | Half-way between `a` and `b`, rounded toward `a`. Also for floating-point `T`, where it is rounded once and doesn't overflow | `midpoint`, which rounds integers toward zero |

These take an unsigned type and work on its bits:

| Function | Result | Rust |
|---|---|---|
| `int popcount(T x)`, `countl_zero`, `countr_zero` | The number of one bits, of leading zeros, of trailing zeros | `count_ones`, `leading_zeros`, `trailing_zeros` |
| `T rotl(T x, int count)`, `rotr` | `x` with its bits rotated, for signed `T` as well | `rotate_left`, `rotate_right` |
| `bool has_single_bit(T x)` | Whether `x` is a power of two | `is_power_of_two` |
| `T bit_floor(T x)` | The largest power of two not above `x`; 0 for 0 | |
| `optional<T> bit_ceil(T x)` | The smallest power of two not below `x`, or `.none` if it doesn't fit | `checked_next_power_of_two` |
| `T byteswap(T x)` | `x` with its bytes in the opposite order | `swap_bytes` |

## 5.8 Comparing and converting integers

The two types can be any integer types other than `bool`, and don't have to
be the same.

| Function | Result | Rust | std |
|---|---|---|---|
| `bool cmp_equal(T a, U b)`, `cmp_not_equal`, `cmp_less`, `cmp_greater`, `cmp_less_equal`, `cmp_greater_equal` | Compares the values. The built-in operators convert a negative number to a large unsigned one first, so `-1 < 1u` is false; `cmp_less(-1, 1u)` is true. | | `cmp_less`, ... |
| `bool in_range<To>(From x)` | Whether `To` can hold the value of `x` | | `in_range` |
| `optional<To> checked_cast<To>(From x)` | `x` as a `To`, or `.none` if `To` can't hold its value | `To::try_from(x).ok()` | |
| `To saturating_cast<To>(From x)` | `x` as a `To`, or the nearest value of `To` | | `saturating_cast` |

`static_cast<To>(x)` between integers is safe too, and keeps the low bits, as
Rust's `as`.

## 5.9 Numbers as bits and bytes

| Function | Result | Rust |
|---|---|---|
| `uint32_t to_bits(float x)`, `uint64_t to_bits(double x)` | The bits of the number | `to_bits` |
| `float from_bits<float>(uint32_t bits)`, `double from_bits<double>(uint64_t bits)` | The number with those bits. Every pattern is a number, an infinity or a NaN. | `from_bits` |
| `[unsigned char; sizeof(T)] to_le_bytes(T x)`, `to_be_bytes`, `to_ne_bytes` | The bytes of an integer, with the least significant first, with the most significant first, or in the machine's order | `to_le_bytes`, ... |
| `T from_le_bytes<T>([unsigned char; sizeof(T)] bytes)`, `from_be_bytes`, `from_ne_bytes` | The integer with those bytes | `from_le_bytes`, ... |

To read a number from a buffer, take its bytes with `to_array` (8.2):

```cpp
optional<uint32_t> read_u32(const [unsigned char; dyn]^ buffer) safe {
  if ((*buffer)~length < 4) return .none;
  return to_array<4>(subslice(buffer, 0, 4))
      .map([]([unsigned char; 4] b) safe { return from_be_bytes<uint32_t>(b); });
}
```

## 5.10 The program and its surroundings

```cpp
vector<string_view/static> args() safe;

enum class env_error { not_present, not_utf8 };
expected<string, env_error> env_var(string_view name) safe;

[[noreturn]] void exit(int status) noexcept safe;
```

*`args`:* the program's arguments, the first of which is by convention its
name. *Panics:* if one isn't UTF-8. It is declared with the C libraries that
give a program's arguments to its startup functions, glibc and Apple's.
*Rust:* `std::env::args`.

*`env_var`:* a copy of the value of an environment variable. `env_error`
implements `error`. Changing the environment stays unsafe, because it can
invalidate what another thread is reading. *Rust:* `std::env::var`.

*`exit`:* ends the program as `std::exit` does: output is flushed and objects
with static storage are destroyed, but the callers' local objects aren't.
A `const` one that is declared where the feature is on is never destroyed.
C leaves a second call undefined. Here another thread that calls it waits for
the program to end. *Panics:* if a destructor or function that `exit` runs calls
it. *Rust:* `std::process::exit`.

`assert`, `std::abort`, `std::terminate` and the mathematical functions of
`<cmath>` can be called from safe code as they are: see the language draft's
list of standard library functions.

## 5.11 Random numbers: `random_engine`

```cpp
class random_engine {
public:
  random_engine() safe;
  explicit random_engine(uint64_t seed) safe;
  random_engine(const random_engine^) = delete;

  uint64_t next(self^) noexcept safe;
  template<class T> T uniform(self^, T low, T high) safe;
  double uniform(self^) safe;
  bool chance(self^, double p) safe;
  void fill_bytes(self^, [unsigned char; dyn]^ out) safe;
};
```

A generator of random numbers. Without an argument it is seeded by the
operating system and gives different numbers in every run. With a seed it
gives the same numbers in every run and on every machine, for tests and
simulations. It can't be copied, because the copy would repeat its numbers.

| Member | Effects and result | Panics |
|---|---|---|
| `next()` | Sixty-four random bits | |
| `uniform(low, high)` for integers | An integer from `low` to `high`, both included, each as likely as the others | If `high < low` |
| `uniform(low, high)` for floating point | A number from `low` up to but not including `high` | Unless `low < high` and `high - low` is finite |
| `uniform()` | A `double` from 0 up to but not including 1 | |
| `chance(p)` | `true` with probability `p` | Unless `p` is from 0 to 1 |
| `fill_bytes(out)` | Sets every byte of `out` to a random one | |

The integer types are those of any width up to 64 bits other than `bool`
and the character types. The bounds follow
`std::uniform_int_distribution` and `std::uniform_real_distribution`.
`shuffle` and `choose` (8.4) take a `random_engine`.

The generator is the ChaCha stream cipher with 12 rounds, keyed by the seed,
so its numbers can't be predicted from earlier ones when the operating system
seeded it. Two limits: a process made by `fork` repeats its parent's numbers,
and memory that held the generator isn't cleared, so make long-lived keys with
a cryptographic library. *Panics:* the constructor without a seed, if the
operating system has no random numbers to give. *Rust:* none in the standard
library; `StdRng` in the `rand` crate.

## 5.12 Stored callables: `function` and `send_function`

```cpp
template<class R, class... Args> class function<R(Args...)>/(b = static);
template<class R, class... Args> class function<R(Args...) const>/(b = static);
template<class R, class... Args> class send_function<R(Args...)>/(b = static);
template<class R, class... Args> class send_function<R(Args...) const>/(b = static);
```

A `function` owns a callable of any type that can be called with `Args...` and
gives an `R`: a lambda with captures, a class with an `operator()`, or a
pointer to a function. Callables of different types can so be kept in one
`vector`, or in a member. The callable is stored on the heap.

```cpp
std2::vector<std2::function<int(int) const>> steps{};
mut steps.push_back([by = 3](int x) safe { return x + by; });
mut steps.push_back([](int x) safe { return x * 2; });
int n = 1;
for (const std2::function<int(int) const>^ step : steps) n = (*step)(n);   // 8
```

| Type | Called through | Accepts | Rust |
|---|---|---|---|
| `function<R(Args...)>` | `self^`, `mut f(x)` | A callable that may change what it captured | `Box<dyn FnMut(Args) -> R>` |
| `function<R(Args...) const>` | `const self^`, `f(x)` | One that doesn't | `Box<dyn Fn(Args) -> R>` |
| `send_function<R(Args...)>` | `self^` | As the first, if it is `send` | `Box<dyn FnMut(Args) -> R + Send>` |
| `send_function<R(Args...) const>` | `const self^` | As the second, if it is `send` and `sync` | `Box<dyn Fn(Args) -> R + Send + Sync>` |

- **It always holds a callable.** There is no default constructor and no empty
  state; `optional<function<...>>` is a function that may be absent.
- **It can be relocated, not copied**, since the callable's type, and so how to
  copy it, is no longer known.
- **What the callable captured outlives the function's lifetime**, its one lifetime
  parameter: `function<int()>/a` may borrow anything that lives for `/a`. Where
  no lifetime is written, that of a data member or a return type is `/static`, a
  parameter takes a function with any lifetime, and that of a local variable is
  inferred. *Rust:* `Box<dyn Fn() -> i32 + 'a>`.
- **A borrow in `Args` is for the length of the call.** A callable that keeps
  one doesn't compile. `R` can't be a borrow or hold one.
- The call must be safe, and its result must convert to `R`. When `R` is
  `void` the result is dropped.
- `send_function` is `send` and `sync`, and `function` is neither. A `thread`
  can be given a `send_function`.

*Panics:* the constructor, if memory runs out. *std:* `std::move_only_function`.

# 6 Cells

A shared borrow, `const T^`, normally means the value can't change while the
borrow lives. A cell is the exception: its value can be changed through a
shared borrow of the cell. Each kind of cell keeps that sound in its own
way, by handing out only copies (`cell`), by counting borrows at run time
(`ref_cell`), or by leaving it to the caller's unsafe code (`unsafe_cell`).
*Rust:* `std::cell`.

Two rules hold for every cell:

- **Not `sync`.** A cell can't be shared between threads, because its
  value changes without synchronization. A cell is `send` when its value
  is. The thread-safe forms are `atomic` and `mutex` (clause 14).
- **Invariant.** The lifetimes in a cell's type are invariant: a
  `const cell<const int^/a>^` can't be passed where a
  `const cell<const int^/b>^` with a shorter `/b` is expected. Otherwise
  the receiver could store a borrow that lives only for `/b`, and the
  caller would later read it as one for `/a`. The language's rule makes
  every class with a `mutable` member invariant in that member's lifetimes
  (draft.md, "Interior mutability"), and `unsafe_cell` holds its value in one, so
  every cell built on it is invariant too. This matches Rust, where
  `UnsafeCell<T>` is invariant in `T`.

## 6.1 `unsafe_cell`

```cpp
template<class T+>
class [[unsafe::sync(false)]] unsafe_cell {
public:
  unsafe_cell() = default;
  explicit unsafe_cell(T t) noexcept safe;
  T* get(const self^) noexcept safe;
};
```

The building block of the other cells, for code that implements its own.
`get` returns a pointer to the value from a shared borrow of the cell. The
pointer can be made in safe code, but reading or writing through it is
unsafe, and the unsafe code that does so must make sure no borrow of the
value is live when it writes, and no mutable borrow is live when it reads.
Copying an `unsafe_cell` copies its value. *Rust:* `UnsafeCell<T>`.

## 6.2 `cell`

```cpp
template<class T+>
class [[unsafe::sync(false)]] cell;
```

A `cell<T>` holds a value that is copied in and out whole; it never lends a
borrow of it, so nothing can observe a change half-made. *Rust:* `Cell<T>`.

| Member | Effects and result | Rust |
|---|---|---|
| `explicit cell(T t)` | Requires `T` to be trivially copyable and trivially destructible, and `is_clone_v<T>` | `Cell::new` |
| `T get(const self^)` | A copy of the value | `get` |
| `void set(const self^, T t)` | Replaces the value | `set` |
| `T replace(const self^, T t)` | Replaces the value and returns the old one | `replace` |

The requirements on `T` stand for Rust's `T: Copy`. `is_clone_v<T>` rules
out a mutable borrow `U^`, which is trivially copyable but unique: a
`cell<U^>` would hand out any number of `U^` to the same object. A shared
borrow `const U^` is allowed. `cpy c` copies the cell.

## 6.3 `ref_cell`

```cpp
template<class T+>
class ref_cell {
public:
  class ref/(a);
  class ref_mut/(a);
  /* members below */
};
```

A `ref_cell<T>` lends its value through a shared borrow of the cell, and
checks at run time the rule the borrow checker checks at compile time: any
number of readers, or one writer. Borrowing the wrong way panics, or with
`try_` returns `.none`. *Rust:* `RefCell<T>`.

| Member | Effects and result | Panics | Rust |
|---|---|---|---|
| `explicit ref_cell(T t)` | A cell holding `t`, with no borrows | | `RefCell::new` |
| `ref borrow(const self^)` | A shared borrow of the value, counted until the `ref` is dropped | If a `ref_mut` is live, or the shared count would pass `INT_MAX` | `borrow` |
| `optional<ref> try_borrow(const self^)` | As `borrow`, or `.none` if a `ref_mut` is live | If the shared count would pass `INT_MAX` | `try_borrow` |
| `ref_mut borrow_mut(const self^)` | The only borrow of the value, until the `ref_mut` is dropped | If any `ref` or `ref_mut` is live | `borrow_mut` |
| `optional<ref_mut> try_borrow_mut(const self^)` | As `borrow_mut`, or `.none` if any borrow is live | | `try_borrow_mut` |
| `T^ get_mut(self^)` | The value, through a mutable borrow of the cell, with no run-time check: a mutable borrow of the cell already excludes every other borrow | | `get_mut` |

A `ref_cell` can't be copied.

`ref` gives `const T^` through `*r`; `cpy r` is another counted shared
borrow, as Rust's `Ref::clone`. `ref_mut` gives `const T^` through `*m` and
`T^` through `*mut m`, and can't be copied: two copies would be two
writers. Both hold a borrow of the cell, so the borrow checker keeps the
cell alive and in place while either exists. Neither is `send`.

A `ref` or `ref_mut` that is forgotten (5.2) is never returned, so its cell
stays borrowed, and later borrows that conflict with it panic. That is safe, as in
Rust. The shared count is checked before it passes `INT_MAX`, so forgetting
`ref`s in a loop can't wrap it around to look unborrowed.

`T` may carry lifetimes: `ref_cell<const int^>` and `ref_cell<string_view>`
work. `ref` and `ref_mut` have the lifetimes of `T` as well as their own
borrow of the cell (draft.md, "Lifetimes and templates"), so `**c.borrow()`
has the lifetime of the borrow the cell holds.

# 7 Smart pointers

`arc`, the thread-safe `rc`, is in clause 14.

## 7.1 `box`

```cpp
template<class T+>
class [[safety::niche_zero, unsafe::send(T^~is_send), unsafe::sync(T^~is_sync)]] box;
```

A `box<T>` owns one `T` on the heap. It is **never null**: there is no empty
box and no moved-from state, because a box is relocated, not moved. It is
`send` and `sync` when `T` is, except for a `T` that may be a base (below).
*Rust:* `Box<T>`. *std:* `std::unique_ptr<T>`, without its null state; the
nullable form is `unique_ptr` (7.2).

Construction and ownership:

| Member | Effects and result | Panics | Rust |
|---|---|---|---|
| `explicit box(T t)` | Allocates and relocates `t` into the allocation | If memory runs out | `Box::new` |
| `box(const box^ rhs)` | A new box holding a copy of `*rhs`; used by `cpy`. Requires `is_clone_v<T>`. | If memory runs out | `clone` |
| `static box make_default()` | A box holding `T()`. Requires `T()` to be safe. | If memory runs out | `Box::default` |
| `static expected<box, T> try_new(T t)` | A box holding `t`, or `.err(t)` if memory runs out | | `Box::try_new` |
| `optional<box> try_clone()` | A new box holding a copy of the value, as `cpy` makes; `.none` if memory runs out. Requires `is_clone_v<T>`. | | |
| `T into_inner(self)` | Consumes the box and returns its value, freeing the allocation. `T` can't be a class with its own `operator new`, since the box couldn't free its storage. | | `*b` |
| `T* leak(self)` | Consumes the box without freeing it and returns the pointer, which lives until the program ends unless it is given back to `box(T*)` | | `Box::leak`, `into_raw` |
| `box(T* p)` | Not `safe`. Takes ownership of `*p`. *Preconditions:* `p` is not null and came from a `new` expression for one `T`, and nothing else owns it. | | `Box::from_raw` |

Access:

| Member | Returns | Rust |
|---|---|---|
| `T^ borrow(self^)`, `const T^ borrow(const self^)` | The value, for writing or for reading | `as_mut`, `as_ref` |
| `operator*`, `operator->` | As `borrow`, with the same two overloads | `*b`, `b.field` |
| `T* get(const self^)` | The address of the value. Using the pointer is unsafe. | `as_ptr` |

The mutable overloads take `self^`, so changing the value is written in the
mutable context: `*mut b += 1;` or `mut b->x = 1;`.

`box<T>` implements `cloneable`, `equal`, `ordered`, `hashable`, `display`
and `default_value` when `T` does, each acting on the value, and
`from<T>`. `is_clone_v<box<T>>` is `is_clone_v<T>`.

A box of a class `T` with a virtual destructor can own an object of a class
`U` publicly derived from `T`. `T` can be abstract. *std:*
`std::unique_ptr<Base>`. *Rust:* the nearest is `Box<dyn I>`.

| Member | Effects and result |
|---|---|
| `box(box<U> b)` | Implicit. Takes over the object of `b`. |
| `explicit box(U t)` | Allocates an object of class `U` and relocates `t` into it |

`T` doesn't show what the object borrows, so a borrow in `U` must be
`/static`, and `T` can't have lifetimes of its own. When `T` is polymorphic and
not `final`, the object may be of a derived class whichever way the box was
made. The box then has no `into_inner`, copying it is an error, and it is `send`
or `sync` only when `T` is declared `[[unsafe::send(true)]]` or
`[[unsafe::sync(true)]]`.

`box<dyn I>` owns an object of any type with an impl of the interface `I`
(draft.md, "Using an interface dynamically"). It is two pointers in size, and
`send` or `sync` when written as `box<dyn I + send>` or `box<dyn I + sync>`.
*Rust:* `Box<dyn I>`. *std:* `std::unique_ptr<Base>` with a virtual destructor.

| Member | Effects and result | Rust |
|---|---|---|
| `box(box<U> b)` | Implicit. Takes over the object of `b`. `U` implements `I`, is `send` and `sync` where the type says so, and isn't a class with its own `operator new` or `operator delete`. `U` can't be a polymorphic class that isn't `final`: `b` may own an object of a derived class, which the impl for `U` doesn't describe. `U` can also be a `dyn I` with more promises. | the unsizing coercion |
| `explicit box(U t)` | Allocates and relocates `t` into the allocation, with the same requirements on `U` | `Box::new` and the coercion |
| `borrow`, `*`, `->`, `get`, `leak`, `box(T* p)` | As for any box. The pointer given to `box(T* p)` came from `leak`, or from a `new` expression. | |

It has no `into_inner`, can't be copied, and implements of the interfaces above
only `I` itself, when that is one of them: a `box<dyn display>` can be
formatted. Destroying it may read what the object borrows, so a borrow the
object holds lasts until the box is dropped.

## 7.2 `unique_ptr`

```cpp
template<class T+> using unique_ptr = optional<box<T>>;
```

A box that may be absent: `.none` where `std::unique_ptr` would be null.
Because `box` is declared `niche_zero`, the null pointer value stands for
`.none` and a `unique_ptr<T>` is the size of a pointer. Its value is reached
only through the members of `optional` (4.1) or `match`, so a null
`unique_ptr` can't be dereferenced. *Rust:* `Option<Box<T>>`. *std:*
`std::unique_ptr<T>`.

## 7.3 `rc` and `rc<T>::weak`

```cpp
template<class T+>
class [[unsafe::send(false)]] rc {
public:
  class [[unsafe::send(false), unsafe::sync(false)]] weak;
  /* members below */
};
```

An `rc<T>` is one owner of a `T` shared by reference counting on one thread.
The value is destroyed when the last `rc` to it is dropped, and its
allocation freed when the last `weak` is dropped too. The counts are not
atomic, so `rc` and `weak` are neither `send` nor `sync`; `arc` is the
thread-safe form. *Rust:* `Rc<T>` and `rc::Weak<T>`. *std:*
`std::shared_ptr<T>` and `std::weak_ptr<T>`, which count atomically.

| Member | Effects and result | Panics | Rust |
|---|---|---|---|
| `explicit rc(T t)` | Allocates a shared value with one owner | If memory runs out | `Rc::new` |
| `static expected<rc, T> try_new(T t)` | The same, or `.err(t)` if memory runs out | | `Rc::try_new` |
| `rc(const rc^ rhs)` | Another owner of the same value; used by `cpy`. Constant time, whatever `T` is. | | `clone` |
| `const T^ operator*(const self^)`, `operator->` | The value, for reading only | | `*r` |
| `optional<T^> get_mut(self^)` | The value for writing, if this is the only `rc` and there is no `weak`; otherwise `.none` | | `get_mut` |
| `bool ptr_eq(const self^, const rc^ other)` | Whether both refer to the same value in memory | | `ptr_eq` |
| `expected<T, rc> try_unwrap(self)` | The value, if this is the only `rc`; otherwise `.err` with this `rc`, unchanged. `weak`s don't prevent it: their `upgrade` gives `.none` from then on. | | `try_unwrap` |
| `T^ make_mut(self^)` | The value for writing. If other `rc`s share it, this one first becomes the owner of a copy; if there are only `weak`s, the value moves to a new allocation and they are left without one. Requires `is_clone_v<T>`. | If memory runs out | `make_mut` |
| `optional<T^> try_make_mut(self^)` | As `make_mut`; `.none`, with nothing changed, if memory runs out | | |
| `weak downgrade(const self^)` | A weak reference to the value | | `downgrade` |
| `size_t strong_count(const self^)`, `weak_count(const self^)` | How many `rc`s and `weak`s refer to the value | | `strong_count`, `weak_count` |

A shared value can't be changed through an `rc`, because other owners can
see it. Put a `cell` or `ref_cell` (clause 6) inside to change it in place.

`rc<T>::weak` refers to the value without keeping it alive. `cpy w` makes
another weak reference, and `optional<rc<T>> upgrade(const self^)` gives a
new owner, or `.none` once the value has been destroyed. *Rust:* `upgrade`.

Owners that refer to each other in a cycle are never freed, as in Rust: a
cycle leaks memory but is not unsafe. Make one direction of the cycle
`weak` to avoid the leak.

`rc<T>` implements `cloneable` (another owner, for any `T`), and `equal`,
`ordered`, `hashable` and `display` when `T` does, acting on the value; and
`from<T>`.

`rc<dyn I>` shares an object used only through the interface `I`. An `rc<U>`
converts to it implicitly, with the requirements on `U` that `box<dyn I>` has
(7.1), except that `U` can have its own `operator new`. The object isn't moved:
the other `rc<U>`s and `weak`s still refer to it, and the counts include all of
them. `explicit rc(U t)` makes one from a value. It has the members of `rc`
except `try_unwrap` and `make_mut`, which need the size of the object, and its
own `weak`; an `rc<U>::weak` doesn't convert. *Rust:* `Rc<dyn I>`.

# 8 Slices

## 8.1 The slice type

The slice type `[T; dyn]` belongs to the language (draft.md, "Tuples,
arrays and slices"): a run of `T` whose length is known only at run time.
It is reached through a borrow, `[T; dyn]^` or `const [T; dyn]^`, that holds
a pointer and a length. *Rust:* `&mut [T]` and `&[T]`.

What the language provides:

- `s[i]` is element `i`, after a bounds check that panics with
  `panic_code::bounds` (removed by `-fsafecxx-no-panic`). `s[i; unsafe]`
  skips the check, for which the program takes responsibility (3.5).
- `(*s)~length` is the number of elements, and `(*s)~as_pointer` the address
  of the first.
- A built-in array `T[N]` and an array `[T; N]` convert to a slice of the
  same element type: `const [int; dyn]^ s = arr;` for reading, `^arr` for
  writing.

What std2 provides is in this clause: making and dividing slices (8.2), iterating them
(8.3) and the algorithms over them (8.4). Every std2 container whose
elements are contiguous gives its elements as a slice: `vector::slice`,
`flat_set::slice`, `flat_map::entries`, `basic_string::slice` and `basic_string_view::slice`.

## 8.2 Making and dividing slices

```cpp
template<class T> auto subslice/(a)([T; dyn]^/a s, size_t begin, size_t end) noexcept safe -> [T; dyn]^/a;

template<class T> auto checked_subslice/(a)([T; dyn]^/a s, size_t begin, size_t end) noexcept safe -> optional<[T; dyn]^/a>;

template<class T> auto split_at/(a)([T; dyn]^/a s, size_t mid) noexcept safe -> pair<[T; dyn]^/a, [T; dyn]^/a>;
template<class T> auto checked_split_at/(a)([T; dyn]^/a s, size_t mid) noexcept safe -> optional<pair<[T; dyn]^/a, [T; dyn]^/a>>;
template<class T> auto get/(a)([T; dyn]^/a s, size_t i) noexcept safe -> optional<T^/a>;
template<class T> auto first/(a)([T; dyn]^/a s) noexcept safe -> optional<T^/a>;
template<class T> auto last/(a)([T; dyn]^/a s) noexcept safe -> optional<T^/a>;
template<class T> auto chunks/(a)([T; dyn]^/a s, size_t size) noexcept safe -> chunks_iterator<T>/a;
template<class T> auto windows/(a)(const [T; dyn]^/a s, size_t size) noexcept safe -> windows_iterator<T>/a;
template<class T, class F> auto split/(a)([T; dyn]^/a s, F at) safe -> split_iterator<T, F>/a;
template<size_t N, class T> auto to_array(const [T; dyn]^ s) safe -> optional<[T; N]>;

template<class T> auto slice_from_raw_parts/(a)(const T* p, size_t n) -> const [T; dyn]^/a;
template<class T> auto slice_from_raw_parts/(a)(T* p, size_t n) -> [T; dyn]^/a;
```

*`subslice`:* the elements `[begin, end)` of `s`, borrowed for as long as
`s` is; `T` is `const` for a shared slice. *Panics:* if `begin > end` or
`end > (*s)~length`. *Rust:* `&s[begin..end]`, `&mut s[begin..end]`.

*`split_at`:* the elements before `mid` and those from `mid` on, as `first`
and `second` of a pair. Both halves of a mutable slice can be used at the same
time, which two calls of `subslice` don't allow. *Panics:* if
`mid > (*s)~length`. *Rust:* `split_at`, `split_at_mut`.

*`checked_subslice`, `checked_split_at`:* what `subslice` and `split_at`
return, or `.none` where they panic. `checked_subslice`, like `subslice`,
also takes a borrow of an array. *Rust:* `get(begin..end)`,
`get_mut(begin..end)`, `split_at_checked`, `split_at_mut_checked`.

*`get`, `first`, `last`:* a borrow of element `i`, of the first element and of
the last one, or `.none` where there is no such element. *Rust:* `get`,
`first`, `last` and their `_mut` forms.

*`chunks`:* an iterator over the pieces of `size` elements, in order; the last
one is shorter if they don't divide evenly. The pieces don't overlap, so those
of a mutable slice can be written at the same time, also by different threads.
Like a `slice_iterator`, a `chunks_iterator` over mutable elements can't be
copied. *Panics:* if `size` is zero. *Rust:* `chunks`, `chunks_mut`.

*`windows`:* an iterator over every run of `size` neighbouring elements, for
reading; it yields nothing if the slice is shorter. *Panics:* if `size` is
zero. *Rust:* `windows`.

*`split`:* an iterator over the pieces between the elements for which
`at(element)` holds. Those elements are in no piece, two of them side by side
have an empty piece between them, and a slice without one, or without any
element, is a single piece. `at` takes a `const T^` and must be callable in a
safe context. The pieces don't overlap, so those of a mutable slice can be
written at the same time. The iterator is relocated into a loop, and can't be
iterated through a borrow, because `at` may keep state. *Rust:* `split`,
`split_mut`.

*`to_array`:* a copy of the elements as an array, or `.none` if the slice
doesn't have exactly `N`. `N` must not be zero. Requires `is_clone_v<T>`.
*Rust:* `<[T; N]>::try_from`.

```cpp
vector<int> v { 1, 2, 3, 4 };
auto [low, high] = split_at(mut v.slice(), 2);
thread::scope([low]() safe { fill(low, 1); }, [high]() safe { fill(high, 2); });
```

*`slice_from_raw_parts`:* not `safe`. A slice of the `n` objects starting at
`p`. *Preconditions:* the objects are initialized and live for the whole of
`/a`; for the mutable form, nothing else reads or writes them during `/a`.
*Rust:* `slice::from_raw_parts`, `from_raw_parts_mut`.

## 8.3 `slice_iterator`

```cpp
template<class T>
class slice_iterator/(a) {
public:
  slice_iterator([T; dyn]^/a s) noexcept safe;
  slice_iterator(T* p, T* end) noexcept;                 // not safe
  optional<T^/a> next(self^) noexcept safe;
  auto take_rest(self^) noexcept safe -> slice_iterator<T>/a;
};
```

The elements of a slice in order, as borrows that live for the slice's
lifetime `/a`. `slice_iterator<const T>` yields `const T^` and can be
copied. `slice_iterator<T>` yields `T^` and **can't be copied**, because two
copies would hand out the same element for writing twice.

- *`next`:* the next element, or `.none` at the end.
- *`take_rest`:* an iterator over the elements not yet yielded; this one is
  left at the end. *Rust:* `mem::take` of a slice iterator.
- *`slice_iterator(T* p, T* end)`:* not `safe`. *Preconditions:* as
  `slice_from_raw_parts` for `[p, end)`, and no other iterator yields the
  same elements for writing.

It implements `iterator` and `make_iter` (3.3), so it can be the range of a
range-based `for`. A mutable `slice_iterator` can't be iterated through a
shared borrow; that is a compile-time error. Elements of size zero, which a
GNU extension allows, can't be iterated either. *Rust:* `slice::Iter`,
`slice::IterMut`.

The slice type implements `make_iter` too, so a slice borrow is the range
of a range-based `for` directly: a shared slice yields `const T^`, a mutable
one `T^`. A slice can't be held by value, so it has no consuming loop.

```cpp
[int; dyn]^ s = mut v.slice();
for (int^ e : s) { *e += 1; }
for (const int^ e : subslice(v.slice(), 1, 3)) { }
```

An array `[T; N]` implements `make_iter` in all three forms. Through a
shared borrow it yields `const T^`, and through a mutable borrow `T^`, both
with a `slice_iterator`. By value it yields the elements themselves,
relocated out in order by an `array_into_iterator<T, N>`. That iterator
holds the array inline, allocates nothing, and drops the elements it hasn't
yielded if the loop stops early. An array whose elements are trivially
copyable is copied into the loop and stays usable; otherwise write
`rel a`, after which `a` can't be used. *Rust:* `IntoIterator` for
`[T; N]`, `&[T; N]` and `&mut [T; N]`; `array::IntoIter`.

```cpp
[int; 3] a { 1, 2, 3 };
for (int^ x : ^a) { *x *= 10; }
for (int x : a) { }                 // a copy; a is still usable
[string; 2] names { string("x"), string("y") };
for (string n : rel names) { }      // names is relocated into the loop
```

## 8.4 Algorithms

These are free functions over slices, called as `sort(mut v.slice())`.
Where they compare elements or keys they use the rule of 10.1: the element type's
`equal` or `ordered` impl if it has one, `==` or `<` otherwise. A
comparison or predicate passed in must be callable in a safe context with
shared borrows of the elements. Elements are only ever exchanged whole, and
never while user code runs, so a comparison sees each element exactly once
whatever it does. The borrows it is given end with the call: one that keeps
them is an error, since the element may be moved afterwards.

| Function | Effects and result | Panics | Rust |
|---|---|---|---|
| `void reverse([T; dyn]^ s)` | Reverses the order | | `reverse` |
| `void rotate([T; dyn]^ s, size_t mid)` | Rotates left so that element `mid` comes first | If `mid > (*s)~length` | `rotate_left` |
| `void sort([T; dyn]^ s)`, `sort(s, less)` | Sorts in ascending order, or so that `less(a, b)` holds for no `b` placed before `a`. Not stable; O(n log n) comparisons in every case, no allocation. | | `sort_unstable`, `sort_unstable_by` |
| `void stable_sort([T; dyn]^ s)`, `stable_sort(s, less)` | As `sort`, keeping equal elements in their original order. Allocates two arrays of positions. | | `sort`, `sort_by` |
| `size_t partition([T; dyn]^ s, F pred)` | Moves the elements for which `pred` holds before the others and returns how many there are. Not stable. | | `partition_in_place` |
| `size_t stable_partition([T; dyn]^ s, F pred)` | As `partition`, keeping the order within each group. Allocates two arrays of positions. | | |
| `void sort_by_key([T; dyn]^ s, K key)`, `stable_sort_by_key` | As `sort` and `stable_sort`, comparing `key(element)`, which may borrow from the element. `key` is called again for every comparison. | | `sort_unstable_by_key`, `sort_by_key` |
| `void partial_sort([T; dyn]^ s, size_t count)`, `partial_sort(s, count, less)` | Puts the `count` least elements first, in order; the others follow in no particular order | If `count > (*s)~length` | |
| `void nth_element([T; dyn]^ s, size_t nth)`, `nth_element(s, nth, less)` | Puts at `nth` the element that sorting would put there, with no greater one before it and no lesser one after it. Linear on average. | If `nth >= (*s)~length` | `select_nth_unstable` |
| `bool is_sorted(const [T; dyn]^ s)`, `is_sorted(s, less)` | Whether no element orders before the one in front of it | | `is_sorted`, `is_sorted_by` |
| `void swap_ranges([T; dyn]^ a, [T; dyn]^ b)` | Exchanges the elements of `a` and `b`, position by position | If the lengths differ | `swap_with_slice` |
| `bool try_rotate(s, mid)`, `try_partial_sort(s, count)`, `try_partial_sort(s, count, less)`, `try_nth_element(s, nth)`, `try_nth_element(s, nth, less)`, `try_swap_ranges(a, b)`, `try_copy(src, dst)` | What the function without `try_` does, and `true`; where that function panics, nothing is changed and the result is `false` | | |
| `vector<T> merge(const [T; dyn]^ a, const [T; dyn]^ b)`, `merge(a, b, less)` | The elements of two sorted slices copied into one sorted vector; of equal elements, those of `a` first. Requires `is_clone_v<T>`. | | |
| `void shuffle([T; dyn]^ s, random_engine^ random)` | Puts the elements in a random order (5.11) | | `shuffle` of the `rand` crate |
| `optional<T^/a> choose/(a)([T; dyn]^/a s, random_engine^ random)` | A borrow of one element, each as likely as the others; `.none` if empty | | `choose`, `choose_mut` of the `rand` crate |
| `void fill([T; dyn]^ s, const T^ value)` | Sets every element to a copy of `value`. Requires `is_clone_v<T>`. | | `fill` |
| `void copy(const [T; dyn]^ src, [T; dyn]^ dst)` | Copies each element of `src` over the element of `dst` at the same position. Requires `is_clone_v<T>` and that `cpy` of an element is allowed, which it isn't when the element holds a mutable borrow. | If the lengths differ | `clone_from_slice` |
| `bool contains(const [T; dyn]^ s, const T^ value)` | Whether an element is equal to `value` | | `contains` |
| `optional<size_t> find(const [T; dyn]^ s, const T^ value)` | The position of the first element equal to `value` | | `iter().position` |
| `bool equal_elements(const [T; dyn]^ a, const [T; dyn]^ b)` | Whether the slices have the same length and equal elements. `==` can't be used on slices. | | `a == b` |
| `bool starts_with(const [T; dyn]^ s, const [T; dyn]^ part)`, `ends_with` | Whether `s` begins, or ends, with the elements of `part` | | `starts_with`, `ends_with` |
| `optional<size_t> search(const [T; dyn]^ s, const [T; dyn]^ part)` | The position of the first run in `s` of elements equal to `part`; 0 for an empty `part` | | |
| `optional<size_t> mismatch(const [T; dyn]^ a, const [T; dyn]^ b)` | The first position where they differ, which is the shorter length if one begins with the other; `.none` if they are equal | | |
| `optional<size_t> min_element(const [T; dyn]^ s)`, `max_element` | The position of the first smallest, or the first largest, element; `.none` if empty | | `iter().enumerate().min_by_key` |
| `size_t lower_bound(const [T; dyn]^ s, const T^ value)` | In a sorted slice, the position of the first element not less than `value` | | `partition_point(\|x\| x < value)` |
| `size_t upper_bound(const [T; dyn]^ s, const T^ value)` | In a sorted slice, the position of the first element greater than `value` | | `partition_point(\|x\| x <= value)` |
| `bool binary_search(const [T; dyn]^ s, const T^ value)` | In a sorted slice, whether an element is equivalent to `value` | | `binary_search(..).is_ok()` |
| `pair<size_t, size_t> equal_range(const [T; dyn]^ s, const T^ value)` | In a sorted slice, `lower_bound` and `upper_bound` together | | |
| `lower_bound(s, value, less)`, `upper_bound`, `binary_search`, `equal_range` | The same in a slice sorted by `less` | | `binary_search_by` |
| `size_t lower_bound_by_key(const [T; dyn]^ s, const V^ value, K key)`, `upper_bound_by_key` | In a slice sorted by `key(element)`, the position of the first element whose key is not less than `value`, or is greater. `key` gives a `V` or a borrow of one. | | `partition_point` |
| `size_t partition_point(const [T; dyn]^ s, P pred)` | Where the elements for which `pred` holds all come first, how many there are | | `partition_point` |

`max_element` returns the *first* largest element, as `std::max_element`
does; Rust's `Iterator::max` returns the last.

A search in a slice that isn't sorted, or a comparison that contradicts
itself, gives an unspecified position or order, but never leaves the slice.

# 9 Strings

## 9.1 The text model

```cpp
template<class CharT> class basic_string_view/(a);
template<class CharT> class basic_string;

using string_view = basic_string_view<char>;      using str = string_view;
using u8string_view = basic_string_view<char8_t>;  using u8str = u8string_view;
using u16string_view = basic_string_view<char16_t>; using u16str = u16string_view;
using u32string_view = basic_string_view<char32_t>; using u32str = u32string_view;
using wstring_view = basic_string_view<wchar_t>;   using wstr = wstring_view;

using string = basic_string<char>;    // also u8string, u16string, u32string, wstring
```

A std2 string or view holds a sequence of *code units* of type `CharT`, which
is always **well-formed UTF**: UTF-8 for `char` and `char8_t`, UTF-16 for
`char16_t`, UTF-32 for `char32_t`, and UTF-16 or UTF-32 for `wchar_t`
according to its size. Well-formed means no truncated or overlong sequences,
no surrogate code points in UTF-8 or UTF-32, no unpaired surrogates in UTF-16,
and nothing above U+10FFFF. Every safe operation keeps this invariant: text
from a literal is checked by the compiler (3.1), text from code units is
checked when a view is made of it (9.2), and every operation that changes a
string adds only whole characters. Only the `unsafe` `no_utf_check`
constructor skips the check. *Rust:*
`str` and `String`, which are always UTF-8.

Sizes and positions are counted in code units, as in `std`, not in
characters. An operation that takes a position panics if the position is past
the end or falls inside a character, so a view never starts or ends in the
middle of one (Rust's `str` slicing). The position `npos`, `size_t(-1)`,
means "not found" in results and "to the end" in arguments.

Searches compare code units, so a search for well-formed text finds only
whole characters. No operation normalizes text or compares it by locale.

## 9.2 `basic_string_view`

A `basic_string_view<CharT>/a` is a shared borrow of text: a pointer and a
length, valid for the lifetime `/a`. It is copied freely, its members take
`self` by value, and its views and pieces borrow the same text for the same
`/a`. *Rust:* `&'a str`. *std:* `std::basic_string_view`.

Construction:

| Constructor | Effects | Panics |
|---|---|---|
| `basic_string_view(string_constant<CharT> sc)` | Views a literal, for the whole program (3.1). | |
| `basic_string_view(const [CharT; dyn]^/a units)` | Views `units`. | If they aren't well-formed UTF: "invalid utf detected" |
| `basic_string_view(const [CharT; dyn]^/a units, no_utf_check)` | Views `units` without checking. Not `safe`. *Precondition:* the units are well-formed UTF. | |
| `basic_string_view()` | Deleted: there is no empty view without text to borrow. | |

`static bool is_valid_utf(const [CharT; dyn]^ units)` says whether `units`
would be accepted by the checking constructor (Rust's `str::from_utf8`).

Access and comparison:

| Member | Returns | Rust |
|---|---|---|
| `size_type size(self)`, `bool empty(self)` | The length in code units; whether it is zero | `len`, `is_empty` |
| `const [CharT; dyn]^/a slice(self)` | The code units | `as_bytes` |
| `const CharT* data(self)` | A pointer to the first code unit; null for an empty `string`'s view | `as_ptr` |
| `bool operator==(self, basic_string_view rhs)` | Whether the code units are equal | `==` |
| `int compare(self, basic_string_view rhs)` | Negative, zero or positive: the lexicographic order of the code units compared as unsigned values | `cmp` |
| `bool operator<(self, basic_string_view rhs)`, and `>`, `<=`, `>=` | `compare(rhs) < 0`, and so on | `<`, `>`, `<=`, `>=` |
| `bool is_char_boundary(self, size_type i)` | Whether a character starts at `i`, or `i == size()` | `is_char_boundary` |

`!=` comes from the language's rewriting of `==`: std2 declares no `operator!=`, so that C++20 can reverse `==` and compare a
string on either side with a view.

Searching (each returns a position, or `npos`):

| Member | Returns | Rust |
|---|---|---|
| `find(self, basic_string_view needle, size_type pos = 0)` | The first occurrence of `needle` starting at or after `pos` | `find` |
| `find(self, CharT c, size_type pos = 0)` | The first code unit equal to `c` at or after `pos` | `find` |
| `rfind(self, basic_string_view needle)` | The last occurrence of `needle` | `rfind` |
| `find_first_of(self, basic_string_view set, size_type pos = 0)` | The first code unit at or after `pos` that is one of the code units of `set` | `find(\|c\| ...)` |
| `find_last_of(self, basic_string_view set)` | The last such code unit | `rfind(\|c\| ...)` |
| `find_first_not_of(self, basic_string_view set, size_type pos = 0)`, `find_last_not_of(self, set)` | The first code unit at or after `pos`, and the last, that is none of the code units of `set` | `find(\|c\| ...)`, `rfind(\|c\| ...)` |

These four that take a `set` match code units, not characters, and are
meant for sets of ASCII characters. `bool contains(self, needle)`,
`starts_with(self, prefix)` and `ends_with(self, suffix)` test for a view;
*Rust:* `contains`, `starts_with`, `ends_with`. `bool is_ascii(self)` is whether
every character is ASCII; *Rust:* `is_ascii`.

Views of part of the text, each borrowing it for `/a`:

| Member | Returns | Panics | Rust |
|---|---|---|---|
| `substr(self, size_type pos, size_type n = npos)` | The code units `[pos, pos + n)`, with `n` clipped to the end | If `pos > size()`, or either end splits a character | `&s[pos..pos + n]` |
| `optional<basic_string_view> checked_substr(self, size_type pos, size_type n = npos)` | The same view, or `.none` where `substr` panics | | `s.get(pos..pos + n)` |
| `trim(self)`, `trim_start(self)`, `trim_end(self)` | The text without leading and trailing, leading, or trailing ASCII white space (space, `\t`, `\n`, `\v`, `\f`, `\r`) | | `trim_ascii`, `trim_ascii_start`, `trim_ascii_end` |
| `optional<basic_string_view> strip_prefix(self, prefix)`, `strip_suffix(self, suffix)` | The text after `prefix` or before `suffix`, or `.none` if it doesn't start or end with it | | `strip_prefix`, `strip_suffix` |
| `optional<pair<basic_string_view, basic_string_view>> split_once(self, separator)`, `rsplit_once` | The text before and after the first, or the last, occurrence of `separator`; `.none` if there is none | If `separator` is empty | `split_once`, `rsplit_once` |

Two members change the view itself, and take `self^`. Both panic if `n` is
more than `size()` or if the view would start or end inside a character:

| Member | Effects | Rust |
|---|---|---|
| `void remove_prefix(self^, size_type n)` | The view starts `n` code units later | `s = &s[n..]` |
| `void remove_suffix(self^, size_type n)` | The view ends `n` code units earlier | `s = &s[..s.len() - n]` |

`basic_string<CharT> replace_all(self, from, to)` returns a copy of the text with
every occurrence of `from`, found from the start without overlap, replaced by
`to`. *Panics:* if `from` is empty. *Rust:* `replace`.

## 9.3 Pieces: `split`, `split_whitespace`, `lines`, `chars`

```cpp
basic_string_split<CharT>/a split(self, basic_string_view/a separator);
basic_string_words<CharT>/a split_whitespace(self) noexcept;
basic_string_lines<CharT>/a lines(self) noexcept;
basic_string_chars<CharT>/a chars(self) noexcept;
```

Each returns an iterator (3.3) over the view's text, usable with `next()` or
in a range-based `for`:

- *`split`:* the pieces between occurrences of `separator`, in order. `"a,,b"`
  split at `","` gives `"a"`, `""` and `"b"`; text without the separator
  gives itself once. *Panics:* if `separator` is empty. *Rust:* `split`.
- *`split_whitespace`:* the words: the pieces between runs of the ASCII white
  space that `trim` removes. None is empty. *Rust:*
  `split_ascii_whitespace`.
- *`lines`:* the pieces between line feeds, each without its line feed and
  without a carriage return just before it. Text that ends with a line feed
  has no empty last line, and empty text has no lines. *Rust:* `lines`.
- *`chars`:* the characters, as `char32_t` Unicode scalar values.
  `position()` gives the code-unit position of the character `next()` will
  return. *Rust:* `chars` and `char_indices`.

The items of `split`, `split_whitespace` and `lines` are
`basic_string_view<CharT>/a`; the items of `chars` are `char32_t`.

```cpp
template<iterator I> string join(I it, string_view separator);
```

*`join`:* the texts that `it` gives, `string_view`s or borrows of `string`s,
with `separator` between each two: `join(words.iter(), ", ")`. *Rust:* `join` on
a slice.

## 9.4 `basic_string`

```cpp
template<class CharT>
class [[unsafe::send, unsafe::sync]] basic_string;
```

A `basic_string<CharT>` owns a heap buffer of well-formed UTF text. It is
always `send` and `sync`. Its capacity at least doubles when it grows, so a
sequence of appends takes amortized constant time per code unit. *Rust:*
`String`. *std:* `std::basic_string`.

Construction:

| Constructor | Effects | Panics |
|---|---|---|
| `basic_string()` | Empty, with no allocation | |
| `explicit basic_string(string_constant<CharT> sc)` | Copies a literal | |
| `explicit basic_string(basic_string_view<CharT> sv)` | Copies the text of `sv` | |
| `explicit basic_string(const [CharT; dyn]^ units)` | Copies `units` | If they aren't well-formed UTF |
| `basic_string(const basic_string^ rhs)` | Copies `rhs`; used by `cpy` | |

The converting constructors are explicit because each allocates: `string s =
"x";` is an error, `string s("x");` is not.

Viewing and comparing:

| Member | Returns | Rust |
|---|---|---|
| `basic_string_view<CharT> str(const self^)`, and the conversion to `basic_string_view<CharT>` | A view of the text, borrowing the string | `as_str`, `Deref` |
| `const [CharT; dyn]^ slice(const self^)` | The code units | `as_bytes` |
| `const CharT* data(const self^)` | A pointer to the text; null when nothing has been allocated | `as_ptr` |
| `size(const self^)`, `capacity(const self^)`, `empty(const self^)` | Length and capacity in code units; whether the length is zero | `len`, `capacity`, `is_empty` |
| `operator==`, `operator<`, `operator>`, `operator<=`, `operator>=`, `compare` with `const basic_string^` | As for the views of both | `==`, `<`, `>`, `<=`, `>=`, `cmp` |
| `operator==` with `basic_string_view<CharT>` | Whether the text is the same as that of a view, or of a literal: `s == "ab"` | `==` |

The searches and views of 9.2 are also members of `basic_string`, with a
`const self^` receiver: `find` (both forms), `rfind`, `find_first_of`,
`find_last_of`, `find_first_not_of`, `find_last_not_of`, `contains`,
`starts_with`, `ends_with`, `is_ascii`, `replace_all`, `substr`,
`checked_substr`, `trim`,
`trim_start` and `trim_end`. The views they return borrow the string. For
the others, such as `split`, `split_once` and `chars`, call them on `str()`.

Changing the text (each takes `self^`, so it is called with `mut`):

| Member | Effects | Panics | Rust |
|---|---|---|---|
| `void append(basic_string_view<CharT> text)`, `operator+=` | Appends `text` | | `push_str`, `+=` |
| `void push(char32_t c)` | Appends `c` encoded as UTF-8. Only for one-byte `CharT`. | If `c` isn't a Unicode scalar value | `push` |
| `void push_back(CharT c)` | Appends one code unit. Only for one-byte `CharT`. | If `c >= 0x80`, which is part of a longer character | `push` |
| `optional<char32_t> pop_back()` | Removes and returns the last character, or `.none` if empty | | `pop` |
| `void insert(size_type pos, basic_string_view<CharT> text)` | Inserts `text` before position `pos` | If `pos` is past the end or splits a character | `insert_str` |
| `void erase(size_type pos, size_type n = npos)` | Removes `[pos, pos + n)`, `n` clipped to the end | If `pos > size()` or either end splits a character | `replace_range(.., "")` |
| `void replace(size_type pos, size_type n, basic_string_view<CharT> text)` | Replaces `[pos, pos + n)` with `text` | As `erase`; nothing changes | `replace_range` |
| `void assign(basic_string_view<CharT> text)`, `mut s = text` | Replaces all the text, keeping the capacity. `text` can't be part of the string itself, which is borrowed. | | `clear` and `push_str` |
| `void resize(size_type n, CharT c = CharT())` | Removes the code units past `n`, or appends copies of `c` up to `n` | If `n` splits a character, or `c` is part of a longer one; nothing changes | `truncate`; `extend(repeat(c))` |
| `void clear()` | Removes all the text, keeping the capacity | | `clear` |
| `void reserve(size_type n)` | Makes the capacity at least `n` | | `reserve` |
| `void shrink_to_fit()` | Gives back the capacity that isn't used | If memory runs out | `shrink_to_fit` |
| `bool try_reserve(size_type n)` | As `reserve`, and `true`; if the memory can't be had, nothing changes and the result is `false` | | `try_reserve_exact` |
| `bool try_append(basic_string_view<CharT> text)` | As `append`, and `true`; if the string can't grow to hold `text`, nothing changes and the result is `false` | | `try_reserve` and `push_str` |
| `bool try_insert(size_type pos, basic_string_view<CharT> text)`, `try_push(char32_t c)`, `try_push_back(CharT c)`, `try_resize(size_type n, CharT c = CharT())` | As `insert`, `push`, `push_back` and `resize`, and `true`; where those panic, and if memory runs out, nothing changes and the result is `false` | | |
| `optional<basic_string> try_clone()` | A copy, as `cpy` makes; `.none` if memory runs out | | |
| `bool try_assign(basic_string_view<CharT> text)`, `try_replace(size_type pos, size_type n, basic_string_view<CharT> text)` | As `assign` and `replace`, and `true`; where `replace` panics, and if memory runs out, nothing changes and the result is `false` | | |
| `bool try_shrink_to_fit()` | As `shrink_to_fit`, and `true`; if memory runs out, the capacity stays and the result is `false` | | |
| `optional<basic_string> try_to_upper()`, `try_to_lower()` | As `to_upper` and `to_lower`; `.none` if memory runs out | | |

Making new strings (each takes `const self^`):

| Member | Returns | Rust |
|---|---|---|
| `basic_string operator+(basic_string_view<CharT> rhs)` | A copy with `rhs` appended | `s.clone() + rhs` |
| `basic_string to_upper()`, `to_lower()` | A copy with ASCII letters changed to upper or lower case; every other character kept | `to_ascii_uppercase`, `to_ascii_lowercase` |

Reading a line from standard input, and a whole file, as a `string` are in
clause 13 (`read_line`, `file::read_to_string`).

## 9.5 Numbers and text

```cpp
template<class T> string to_string(T value);     // integers, floating point, bool
template<class T> optional<string> try_to_string(T value) noexcept;   // the same types

enum class parse_error { empty, invalid, overflow };
template<class T> expected<T, parse_error> parse(string_view s);
template<class T> expected<T, parse_error> parse(string_view s, int base);  // integers
```

*`to_string`:* the text Rust's `Display` writes. For an integer type other
than `char` and `bool`, its decimal digits with a `-` if negative. For a
floating-point number, the shortest digits that read back as the same value,
in fixed notation (never with an exponent), with zeros for the places after
them in a large whole number (`1e23` gives a 1 and 23 zeros), or `NaN`, `inf`
or `-inf`. For
`bool`, `true` or `false`. The `bool` overload is chosen only for `bool`; a
character or pointer doesn't convert to it. *Rust:* `to_string()`.

*`try_to_string`:* the same text, or `.none` if memory runs out for it;
`to_string` panics there.

*`parse<T>`:* the number of arithmetic type `T` (other than `bool` and `char`)
spelled by the **whole** of `s`, with no surrounding white space. An integer
is an optional `+` or `-` and decimal digits; a floating-point number may
also have a fraction and an exponent, or be `inf`, `infinity` or `nan` in any
case. *Returns:* `.err(parse_error::empty)` for empty text,
`.err(parse_error::invalid)` for text that isn't a number of `T`, and
`.err(parse_error::overflow)` for an integer outside `T`'s range.
Floating-point text outside the range rounds to infinity or zero. Text that
isn't a number is `invalid` whatever the size of the number it starts with, and
the locale has no effect. *Rust:* `str::parse::<T>()`, with `IntErrorKind` and `ParseFloatError`.

With a `base`, the integer is spelled in that base, with the letters `a` to `z`
in either case as the digits above 9 and no prefix such as `0x`. *Panics:* if
`base` isn't from 2 to 36. *Rust:* `from_str_radix`.

Tests of one character `c` of any character type, in namespace `std2`. They
are false for every character outside ASCII and don't depend on the locale:

| Function | Result | Rust |
|---|---|---|
| `is_ascii_digit(c)`, `is_ascii_hexdigit`, `is_ascii_alphabetic`, `is_ascii_alphanumeric`, `is_ascii_uppercase`, `is_ascii_lowercase`, `is_ascii_punctuation` | Whether `c` is in the class | the same names |
| `is_ascii_whitespace(c)` | Whether `trim` removes `c`; unlike Rust's, this includes `\v` | `is_ascii_whitespace` |
| `to_ascii_uppercase(c)`, `to_ascii_lowercase(c)` | The letter in the other case, or `c` | the same names |
| `optional<unsigned> to_digit(c, unsigned base = 10)` | The value of the digit `c` in `base`, or `.none`; panics if `base` isn't from 2 to 36 | `to_digit` |

Text from code units that may be ill-formed, such as bytes read from a file
or a socket:

```cpp
template<class CharT>
auto checked_string_view/(a)(const [CharT; dyn]^/a units) -> optional<basic_string_view<CharT>/a>;

template<class CharT> requires(sizeof(CharT) == 1)
basic_string<CharT> string_from_utf8_lossy(const [CharT; dyn]^ units);
```

*`checked_string_view`:* a view of `units` if they are well-formed UTF of
`CharT`'s encoding, otherwise `.none`. It doesn't copy. *Rust:*
`str::from_utf8`.

*`string_from_utf8_lossy`:* the units as UTF-8 text, with each maximal
subpart of an ill-formed sequence replaced by U+FFFD, the Unicode standard's
recommended practice. A sequence cut short (`E2 82`) is one replacement. A
byte that can't start a sequence, or that doesn't fit where it is (a
surrogate's `ED A0 80`, an overlong `C0 80`), is one replacement each. The
result is the same as Rust's for every input. *Rust:*
`String::from_utf8_lossy`.

## 9.6 Literals

```cpp
namespace std2 {
inline namespace literals {
inline namespace string_literals {
  string_view/static operator""sv2(const char* p, size_t n) noexcept safe;  // and for each CharT
  string             operator""s2(const char* p, size_t n) noexcept safe;   // and for each CharT
}
}
}
```

`"text"sv2` is a view of the literal for the whole program; `"text"s2` is a
new `basic_string` holding it. A plain literal already converts to
`string_constant` and from there to a view (3.1), so `sv2` is needed only
where a view type must be named by the literal itself, for example to deduce
a template argument. The namespaces are inline, so `using namespace std2;`,
`using namespace std2::literals;` and `using namespace
std2::literals::string_literals;` each bring in both.

## 9.7 Interfaces

| Interface (clause 11) | `basic_string_view` | `basic_string` |
|---|---|---|
| `cloneable` | Yes, a copy of the view | Yes, a copy of the text |
| `equal`, `ordered`, `hashable` | Yes | Yes |
| `display` | `char` only | `char` only |
| `default_value` | No: there is no empty view to make | Yes, empty |
| `from<basic_string_view<CharT>>` | | Yes |

`hash<basic_string<CharT>>` and `hash<basic_string_view<CharT>>` (10.7) hash
the code units, so a string and a view of the same text hash equally.

# 10 Containers

## 10.1 Common requirements

The containers own their elements. When a container is dropped it drops its
elements; `clear` and `truncate` drop them from first to last.

**Element types.** An element type may be any type that relocates as bytes,
including borrows such as `const T^`; a container of borrows is limited to
the borrows' lifetime, as in Rust. `vector` and `deque` check
`relocates_as_bytes_v<T>` when they move their buffer.

**Copying.** A container is copied with `cpy`, which copies every element
and is available only when `is_clone_v` holds of the element types (2.5).
Without `cpy`, a container is relocated, never copied. `priority_queue`
cannot be copied.

**Comparisons.** Where a container compares elements (`==`, `<`, `contains`,
`dedup`, the ordered and hash containers), it uses the element type's
`equal` or `ordered` impl (clause 11) if there is one, and `==` or `<`
otherwise. A type can provide either the operator or the impl.

**Lookup by a view.** `map`, `set`, `flat_map`, `flat_set`, `unordered_map` and
`unordered_set` can be searched with a value that stands for a key, so that no
key has to be made for the search. `key_view<K>` says what stands for a `K`:

```cpp
template<class K>
struct key_view;       // using type = ...;  static type of(const K^ key) safe;
```

It is specialized for `basic_string`, whose view is a `basic_string_view`:
`m.get("name")` searches a `map<string, V>` without allocating a `string`. A
program can specialize it for a key type of its own. The view must compare,
order and hash as the key does; if it doesn't, a key that is present may not
be found, but nothing worse happens. In the tables below, every member that
takes `const K^ key` and only searches also takes `key_view<K>::type`. With an
order or a hash of the program's own (10.5, 10.7), it does so only if that
order or hash can be called with the view as well as with the key. *Rust:*
`Borrow`.

**Panics.** Indexing and `front`/`back`/`top` on an empty container panic
with `panic_code::bounds`; a missing key in `map::operator[]` or
`unordered_map::operator[]` panics with `panic_code::generic`. Operations
that return `optional` don't panic for a missing element.

**Thread safety.** `vector` and `deque` are `send` when `T` is and `sync`
when `T` is. The other containers are built from `vector` and `deque` and
derive the same from their members.

**Iteration.** Every container implements `make_iter` and is the range of a
range-based `for` directly, in the forms of 3.3:

| Container | Shared (`c`) yields | Mutable (`^c`) yields | Consumed (`rel c`) yields |
|---|---|---|---|
| `vector`, `deque` | `const T^` | `T^` | `T` |
| `map`, `flat_map` | `const map_entry<K, V>^`, in key order | compile-time error | `map_entry<K, V>`, in key order |
| `set`, `flat_set` | `const K^`, in order | compile-time error | `K`, in order |
| `unordered_map` | `const map_entry<K, V>^` | compile-time error | `map_entry<K, V>` |
| `unordered_set` | `const K^` | compile-time error | `K` |

```cpp
for (const int^ x : v) { }                          // shared
for (int^ x : ^v) { *x += 1; }                      // mutable
for (int x : rel v) { }                             // consumed
for (const map_entry<K, V>^ e : m) { }              // in key order
for (map_entry<K, V> e : rel m) { }                 // taking each entry
```

The ordered and hash containers have no mutable loop, because a key changed
in place would break the order or sit in the wrong bucket; the error says
so, and `get_mut` or `for_each` changes values. A consuming loop relocates
each element out once; if it stops early, the rest are dropped with the
iterator. Each container's `into_iter(self)` returns the consuming iterator
directly (Rust's `into_iter`). The adaptors `stack`, `queue` and
`priority_queue` aren't iterated, as in `std`.

Iterating a container borrows it for the whole loop, so the body cannot
change it (Rust's rule; `std`'s iterator invalidation cannot happen).

**Interfaces** (clause 11):

| Container | `cloneable` | `equal` | `ordered` | `hashable` | `default_value` |
|---|---|---|---|---|---|
| `vector` | when `T` is | when `T` is | when `T` is | when `T` is | Yes |
| `deque` | when `T` is | when `T` is | | | Yes |
| `map`, `flat_map` | when `K` and `V` are | when `K` and `V` are | | | Yes |
| `set`, `flat_set` | when `K` is | when `K` is | when `K` is | when `K` is | Yes |
| `unordered_map` | when `K` and `V` are | when `V` is | | | Yes |
| `unordered_set` | when `K` is | Yes | | | Yes |
| `stack`, `queue` | when `is_clone_v<T>` | | | | Yes |

A copy of an ordered or hash container also copies its order or hash, which
must be copyable (`is_clone_v`); the default value needs an order or hash that
can be made without arguments.

A container can be destroyed in safe code only if its elements can: their
destructor must be `safe`, and if it is virtual it must be declared so. The
same holds for every other type that owns a `T`, such as `box`, `rc`, `arc`,
`optional` and the ends of a channel. For a legacy element type, qualify it:
`vector<unsafe std::string>`.

## 10.2 `vector`

```cpp
template<class T+>
class [[unsafe::send(T~is_send), unsafe::sync(T~is_sync)]] vector;
```

A contiguous, growable array. Its capacity doubles (starting at 1) when it
fills, so `push_back` takes amortized constant time. *Rust:* `Vec<T>`.
*std:* `std::vector<T>`.

Construction:

| Member | Effects |
|---|---|
| `vector()` | Empty, with no allocation |
| `vector(initializer_list<T> ilist)` | Takes the list's elements, relocating them (3.2) |
| `vector(const vector^ rhs)` | A copy of each element. Requires `is_clone_v<T>`. |
| `static vector with_capacity(size_type n)` | Empty, with room for `n` elements |

Size and access (each also has a `self^` overload returning `T^` where the
table shows `const T^`):

| Member | Returns | Panics | Rust |
|---|---|---|---|
| `size()`, `capacity()`, `empty()` | | | `len`, `capacity`, `is_empty` |
| `const T^ operator[](size_type i)` | Element `i` | If `i >= size()` | `v[i]` |
| `const T^ operator[](size_type i, no_runtime_check)` | Element `i`, unchecked; reached by `v[i; unsafe]` (3.5). Not `safe`. | | `get_unchecked` |
| `const T^ front()`, `const T^ back()` | The first or last element | If empty | `v[0]`, `last().unwrap()` |
| `optional<const T^> get(size_type i)`, `optional<T^> get_mut(size_type i)` | Element `i`, or `.none` if `i >= size()`. These two are separate names, not overloads. | | `get`, `get_mut` |
| `optional<const T^> first()`, `last()`, `optional<T^> first_mut()`, `last_mut()` | The first or last element, or `.none` if empty | | `first`, `last`, `first_mut`, `last_mut` |
| `const [T; dyn]^ slice()` | The elements as a slice (clause 8) | | `as_slice` |
| `const T* data()` | A pointer to the first element; null with no allocation | | `as_ptr` |
| `bool contains(const T^ value)` | Whether an element equals `value` | | `contains` |
| `bool operator==(const vector^ rhs)` | Same length and equal elements | | `==` |
| `bool operator<(const vector^ rhs)`, and `>`, `<=`, `>=` | Lexicographic order: the first differing element decides, and a prefix orders first. With an element that isn't ordered, as NaN, deciding, all four are false | | `<`, `>`, `<=`, `>=` |

Adding elements (each takes `self^`):

| Member | Effects | Panics | Rust |
|---|---|---|---|
| `void push_back(T t)` | Appends `t` | | `push` |
| `void insert(size_type i, T t)` | Inserts `t` before position `i`, shifting later elements up | If `i > size()` | `insert` |
| `void append(vector other)` | Appends `other`'s elements in order, taking them | | `append` |
| `void append_range(const [T; dyn]^ s)` | Appends a copy of each element of `s`. Requires `is_clone_v<T>`. | | `extend_from_slice` |
| `void insert_range(size_type i, const [T; dyn]^ s)` | Inserts copies of `s` before position `i`. Requires `is_clone_v<T>`. | If `i > size()` | `splice(i..i, ...)` |
| `template<iterator I> void extend(I it)` | Appends each item of `it`, whose item type must be `T` | | `extend` |
| `void resize(size_type n, T value)` | Truncates to `n`, or appends copies of `value` up to `n`. Requires `is_clone_v<T>`. | | `resize` |
| `void reserve(size_type n)` | Makes the capacity at least `n` | | `reserve` |
| `bool try_reserve(size_type n)` | As `reserve`, and `true`; if the memory can't be had, nothing changes and the result is `false` | | `try_reserve_exact` |
| `expected<(), T> try_push_back(T t)` | As `push_back`; if the vector is full and can't grow, nothing changes and `.err(t)` gives `t` back | | `try_reserve` and `push` |

Removing elements (each takes `self^`):

| Member | Effects and result | Panics | Rust |
|---|---|---|---|
| `optional<T> pop_back()` | Removes and returns the last element, or `.none` | | `pop` |
| `T remove(size_type i)` | Removes and returns element `i`, shifting later elements down | If `i >= size()` | `remove` |
| `T swap_remove(size_type i)` | Removes and returns element `i`, moving the last element into its place; constant time | If `i >= size()` | `swap_remove` |
| `void erase(size_type first, size_type last)` | Drops `[first, last)` in order and shifts later elements down | Unless `first <= last <= size()` | `drain(first..last)` |
| `vector split_off(size_type i)` | Removes the elements from `i` on and returns them in a vector of their own | If `i > size()` | `split_off` |
| `expected<(), T> try_insert(size_type i, T t)` | As `insert`; if `i > size()` or memory runs out, nothing changes and `.err(t)` gives `t` back | | |
| `bool try_insert_range(size_type i, const [T; dyn]^ s)` | As `insert_range`, and `true`; if `i > size()` or memory runs out, nothing changes and the result is `false` | | |
| `bool try_append_range(const [T; dyn]^ s)`, `try_resize(size_type n, T value)` | As `append_range` and `resize`, and `true`; if memory runs out, nothing changes and the result is `false` | | |
| `optional<vector> try_clone()` | A copy, as `cpy` makes; `.none` if memory runs out. Requires `is_clone_v<T>`. | | |
| `static optional<vector> try_with_capacity(size_type n)` | As `with_capacity`; `.none` if the memory can't be had | | `Vec::try_with_capacity` |
| `expected<(), vector> try_append(vector other)` | As `append`; if memory runs out, nothing changes and `.err(other)` gives `other` back | | |
| `template<iterator I> expected<(), T> try_extend(I it)` | As `extend`, but it stops when memory runs out: the items appended so far stay, and `.err` gives back the item there was no room for. The rest are still in the iterator, which `views::by_ref` (12.3) keeps. | | |
| `bool try_shrink_to_fit()` | As `shrink_to_fit`, and `true`; if memory runs out, the capacity stays and the result is `false` | | |
| `optional<T> try_remove(size_type i)`, `try_swap_remove(size_type i)` | As `remove` and `swap_remove`; `.none` if `i >= size()` | | |
| `bool try_erase(size_type first, size_type last)` | As `erase`, and `true`; unless `first <= last <= size()`, nothing changes and the result is `false` | | |
| `optional<vector> try_split_off(size_type i)` | As `split_off`; `.none`, with nothing changed, if `i > size()` or memory runs out | | |
| `bool try_swap(size_type i, size_type j)` | As `swap`, and `true`; if either is out of bounds, nothing changes and the result is `false` | | |
| `void truncate(size_type n)` | Drops the elements from `n` on; nothing if `n >= size()` | | `truncate` |
| `void clear()` | Drops every element, keeping the capacity | | `clear` |
| `template<class F> void retain(F keep)` | Keeps, in order, the elements for which `keep(const T^)` is true. `keep` must be callable in a safe context. | | `retain` |
| `void dedup()` | Drops each element equal to the one before it | | `dedup` |
| `void shrink_to_fit()` | Makes the capacity equal the size | | `shrink_to_fit` |

`void swap(size_type i, size_type j)` exchanges two elements, and panics if
either is out of bounds (Rust's `slice::swap`). Sorting, searching and the
other algorithms over a vector's elements take its `slice()` (clauses 8 and
12).

While `retain`, `dedup`, `erase` and `clear` run a destructor, `keep` or
`==`, the vector's size excludes the elements being processed, so no element
is reachable twice whatever that code does.

Iteration:

| Member | Returns | Rust |
|---|---|---|
| `slice_iterator<const T> iter(const self^)` | The elements as shared borrows | `iter` |
| `slice_iterator<T> iter(self^)` | The elements as mutable borrows | `iter_mut` |
| `into_iterator<T> into_iter(self)` | Consumes the vector and yields its elements by value; elements not yet yielded are dropped with the iterator | `into_iter` |

An `into_iterator` can't be copied and can be the range of a `for` only by
value.

## 10.3 `deque`

```cpp
template<class T+>
class [[unsafe::send(T~is_send), unsafe::sync(T~is_sync)]] deque;
```

A double-ended queue in one ring buffer, indexed from the front. Adding and
removing at either end takes amortized constant time; the buffer doubles
(starting at 4) when full. *Rust:* `VecDeque<T>`. *std:* `std::deque<T>`
(whose elements, unlike these, don't move when it grows).

| Member | Effects and result | Panics | Rust |
|---|---|---|---|
| `deque()`, `deque(initializer_list<T>)`, `deque(const deque^)` | Empty; the list's elements, taken out of it; a copy (requires `is_clone_v<T>`) | | `new`, `from`, `clone` |
| `bool operator==(const deque^ rhs)` | Same length and equal elements | | `==` |
| `size()`, `empty()` | | | `len`, `is_empty` |
| `void push_back(T)`, `void push_front(T)` | Adds at the back or front | | `push_back`, `push_front` |
| `optional<T> pop_back()`, `optional<T> pop_front()` | Removes and returns the last or first element, or `.none` | | `pop_back`, `pop_front` |
| `front()`, `back()` | The first or last element (shared and mutable overloads) | If empty | `front`, `back` with `unwrap` |
| `operator[](size_type i)` | Element `i` from the front (shared and mutable overloads) | If `i >= size()` | `d[i]` |
| `optional<const T^> get(size_type i)`, `optional<T^> get_mut(size_type i)` | Element `i` from the front, or `.none` if `i >= size()` | | `get`, `get_mut` |
| `optional<const T^> first()`, `last()`, `optional<T^> first_mut()`, `last_mut()` | The first or last element, or `.none` if empty | | `front`, `back`, `front_mut`, `back_mut` |
| `void swap(size_type i, size_type j)` | Exchanges two elements | If either is out of bounds | `swap` |
| `void insert(size_type i, T t)` | Inserts `t` before position `i`, moving the elements on the shorter side of it | If `i > size()` | `insert` |
| `T remove(size_type i)` | Removes and returns element `i`, moving the elements on the shorter side of it | If `i >= size()` | `remove(i).unwrap()` |
| `bool try_swap(size_type i, size_type j)` | As `swap`, and `true`; if either is out of bounds, nothing changes and the result is `false` | | |
| `expected<(), T> try_insert(size_type i, T t)` | As `insert`; if `i > size()` or memory runs out, nothing changes and `.err(t)` gives `t` back | | |
| `optional<T> try_remove(size_type i)` | As `remove`; `.none` if `i >= size()` | | `remove` |
| `void truncate(size_type n)` | Drops the elements from position `n` on, last to first | | `truncate` |
| `void resize(size_type n, T value)` | Drops the elements past `n`, or adds copies of `value` up to `n`. Requires `is_clone_v<T>`. | | `resize` |
| `template<class F> void retain(F keep)` | Keeps the elements for which `keep(const T^)` returns true, in order, and drops the others | | `retain` |
| `template<class F> void retain_mut(F keep)` | The same with `keep(T^)`, which can change the elements | | `retain_mut` |
| `size_type capacity()`, `void reserve(size_type n)`, `void shrink_to_fit()` | How many elements fit without allocating; makes that at least `n`; gives back what isn't used | If memory runs out | `capacity`, `reserve`, `shrink_to_fit` |
| `bool try_reserve(size_type n)` | As `reserve`, and `true`; if the memory can't be had, nothing changes and the result is `false` | | `try_reserve_exact` |
| `expected<(), T> try_push_back(T t)`, `try_push_front(T t)` | As `push_back` and `push_front`; if the deque is full and can't grow, nothing changes and `.err(t)` gives `t` back | | `try_reserve` and `push_back`, `push_front` |
| `bool try_resize(size_type n, T value)`, `try_shrink_to_fit()` | As `resize` and `shrink_to_fit`, and `true`; if memory runs out, nothing changes and the result is `false` | | |
| `optional<deque> try_clone()` | A copy, as `cpy` makes; `.none` if memory runs out. Requires `is_clone_v<T>`. | | |
| `void clear()` | Drops every element, front to back | | `clear` |
| `deque_iterator<T> iter(const self^)` | The elements front to back, as shared borrows | | `iter` |
| `deque_iterator_mut<T> iter(self^)` | The elements front to back, as mutable borrows | | `iter_mut` |
| `deque_into_iterator<T> into_iter(self)` | Consumes the deque and yields its elements front to back | | `into_iter` |

## 10.4 Adaptors: `stack`, `queue`, `priority_queue`

```cpp
template<class T+> class stack;                                  // over a vector
template<class T+> class queue;                                  // over a deque
template<class T+, class Less = less<T>> class priority_queue;   // a binary heap in a vector
template<class T+> using binary_heap = priority_queue<T>;
```

| Member | `stack` | `queue` | `priority_queue` |
|---|---|---|---|
| `size()`, `empty()`, `clear()` | Yes | Yes | Yes |
| `void push(T)` | Pushes on top | Adds at the back | Adds; logarithmic time |
| `optional<T> pop()` | Removes the top, or `.none` | Removes the front, or `.none` | Removes the greatest, or `.none`; logarithmic time |
| Peek (panics if empty) | `top()`, shared and mutable | `front()`, `back()`, shared | `top()`, shared only |
| Peek (`.none` if empty) | `optional<const T^> peek()`, `optional<T^> peek_mut()` | `optional<const T^> peek()` for the front, `peek_back()` for the back | `optional<const T^> peek()` |
| Copy | requires `is_clone_v<T>` | requires `is_clone_v<T>` | none |
| `expected<(), T> try_push(T)` | As `push`; if memory runs out, nothing changes and `.err` gives the value back | The same | The same |
| `try_clone()` | `optional<stack>`: a copy, or `.none` if memory runs out | `optional<queue>`, likewise | none |

`priority_queue` removes the greatest element: one that no other orders
after under `Less`. Among equal elements the order of removal is
unspecified. `Less` is called with two `const T^`, may change its own state, and
must be callable in a safe context; the default, `less<T>`, uses the comparison of 10.1. A
`priority_queue` constructed with `explicit priority_queue(Less less)` uses
that comparison object. *Rust:* `Vec<T>` used as a stack, `VecDeque<T>`,
`BinaryHeap<T>`. *std:* `std::stack`, `std::queue`, `std::priority_queue`,
whose `pop` returns nothing; std2's returns the element, so it can't be
called on an empty container by mistake.

## 10.5 `map`, `flat_map` and `map_entry`

```cpp
template<class K+, class V+>
struct map_entry {
  K key;
  V value;
  map_entry(K k, V v);
  map_entry(const map_entry^ rhs) requires(is_clone_v<K> && is_clone_v<V>);
};

template<class K+, class V+, class Less = less<K>> class map;
template<class K+, class V+, class Less = less<K>> class flat_map;
```

An ordered map with unique keys, ordered by `Less`, which is the comparison
of 10.1 by default; iteration visits the entries in key order. *Rust:*
`BTreeMap<K, V>`. *std:* `std::map<K, V>` and `std::flat_map<K, V>`.

`map` keeps the entries in sorted chunks of at most 128, and the chunks in one
vector. Lookup is a binary search, logarithmic in the size. An insertion or
removal moves entries within one chunk; now and then a chunk is split or two
are joined, which moves the later chunks but not their entries. The cost of
that grows with the size divided by the square of a chunk's, so it stays small
up to many millions of entries.

`flat_map` keeps the entries sorted in one vector, which `entries()` exposes
as a slice. Lookup is a little faster and there is no other overhead, but
**insertion and removal are linear**, because later entries move. It suits a
map that is filled once, best in key order, and then searched.

**The order.** `Less` is called as `less(a, b)` through a shared borrow of it,
with two `const K^`, and says whether `a` comes before `b`; it must be callable
in a safe context. Two keys are the same key when neither comes before the
other. An order that contradicts itself gives a map in an unspecified order
that may not find its keys, but nothing worse. *std:* the `Compare` parameter.
Rust's maps take their order from the key type, with a wrapper such as
`Reverse` for another.

The key can't be a floating-point type in the default order: NaN is unordered
with every number, so the entries would have no order to be kept in. A `Less`
that gives NaN a place makes it possible. *Rust:* `f64` isn't `Ord`.

| Member | Effects and result | Panics | Rust |
|---|---|---|---|
| `map()`, `map(Less order)`, `map(initializer_list<map_entry<K, V>>)`, `map(const map^)` | Empty; empty with that order; the list's entries, of which the last with a key stays; a copy (requires `is_clone_v` of `K`, `V` and `Less`) | | `new`, `from`, `clone` |
| `bool operator==(const map^ rhs)` | Whether both hold equal keys with equal values | | `==` |
| `size()`, `empty()`, `clear()` | | | `len`, `is_empty`, `clear` |
| `const Less^ key_comp()` | The order | | |
| `optional<V> insert(K key, V value)` | Inserts. If the key was present, replaces its value, keeps the stored key and returns the old value. | | `insert` |
| `expected<optional<V>, map_entry<K, V>> try_insert(K key, V value)` | As `insert`, with its result in `.ok`. If memory runs out, the map keeps the entries it had and `.err` gives the key and the value back; `insert` panics there. | | |
| `V^ get_or_insert(K key, V value)` | The key's value, after inserting `value` if the key was absent; `key` and `value` are dropped if it was present | | `entry(key).or_insert(value)` |
| `expected<V^, map_entry<K, V>> try_get_or_insert(K key, V value)` | As `get_or_insert`, with its result in `.ok`. If memory runs out, the map keeps the entries it had and `.err` gives the key and the value back. | | |
| `optional<map> try_clone()` | A copy, as `cpy` makes; `.none` if memory runs out. Requires what the copy constructor requires. `flat_map` and `unordered_map` return their own type. | | |
| `optional<V> remove(const K^ key)` | Removes the key and returns its value, or `.none` | | `remove` |
| `bool contains_key(const K^ key)` | | | `contains_key` |
| `optional<const V^> get(const K^ key)` | The key's value, or `.none` | | `get` |
| `optional<V^> get_mut(const K^ key)` | The key's value for writing, or `.none` | | `get_mut` |
| `const V^ operator[](const K^ key)` | The key's value; shared only | If the key is absent | `map[&key]` |
| `template<class F> void retain(F keep)` | Keeps the entries for which `keep(const K^, V^)` returns true and drops the others. `keep` can change the values. | | `retain` |
| `optional<const map_entry<K, V>^> first()`, `last()` | The entry with the smallest or largest key | | `first_key_value`, `last_key_value` |
| `iter()` | The entries in key order, as `const map_entry<K, V>^` | | `iter` |
| `keys()`, `values()` | The keys, or the values in key order, as shared borrows | | `keys`, `values` |
| `template<class F> void for_each(F f)` | Calls `f(const K^, V^)` for each entry in key order, so values can be changed. `f` must be callable in a safe context. | | `iter_mut().for_each(...)` |

Only `map` has:

| Member | Effects and result | Rust |
|---|---|---|
| `map_iterator<K, V> lower_bound(const K^ key)`, `upper_bound(const K^ key)` | The entries from the first whose key is not before, or is after, `key`, to the last | `range(key..)`, `range((Excluded(key), Unbounded))` |
| `map_iterator<K, V> range(const K^ low, const K^ high)` | The entries with a key from `low` up to, not including, `high`; none if `high` isn't after `low` | `range(low..high)`, which panics if `low` is after `high` |
| `optional<map_entry<K, V>> pop_first()`, `pop_last()` | Removes and returns the entry with the smallest or largest key | `pop_first`, `pop_last` |

Only `flat_map` has:

| Member | Returns |
|---|---|
| `const [map_entry<K, V>; dyn]^ entries()` | All entries in key order |
| `size_type lower_bound(const K^ key)`, `upper_bound(const K^ key)` | The position in `entries()` of the first entry whose key is not before, or is after, `key` |

`into_iter(self)` consumes the map and yields its entries in key order (Rust's
`into_iter`); the `into_iter` of `set` and of the hash containers does the
same for their keys or entries. The iterators of both maps and both sets,
consuming ones too, can be taken from the back with `next_back` and reversed
with `views::reverse`.

There is no mutable iterator over a map, and no general entry API;
`get_mut`, `get_or_insert` and `for_each` cover their uses. The keys are
never available for writing, so the order can't be broken.

## 10.6 `set` and `flat_set`

```cpp
template<class K+, class Less = less<K>> class set;
template<class K+, class Less = less<K>> class flat_set;
```

An ordered set of unique keys. `set` keeps them as `map` keeps its entries and
`flat_set` as `flat_map` does, with the same complexity and the same
requirements on `Less` (10.5). *Rust:* `BTreeSet<K>`. *std:* `std::set<K>` and
`std::flat_set<K>`.

| Member | Effects and result | Rust |
|---|---|---|
| `set()`, `set(Less order)`, `set(initializer_list<K>)`, `set(const set^)` | Empty; empty with that order; the list's keys; a copy (requires `is_clone_v` of `K` and `Less`) | `new`, `from`, `clone` |
| `size()`, `empty()`, `clear()` | | `len`, `is_empty`, `clear` |
| `const Less^ key_comp()` | The order | |
| `bool insert(K key)` | Adds the key; if an equivalent key was present, drops `key` and returns false | `insert` |
| `expected<bool, K> try_insert(K key)` | As `insert`, with its result in `.ok`. If memory runs out, the set keeps the keys it had and `.err` gives `key` back. | |
| `optional<set> try_clone()` | A copy, as `cpy` makes; `.none` if memory runs out. `flat_set` returns its own type. | |
| `bool remove(const K^ key)` | Removes the key; false if it was absent | `remove` |
| `bool contains(const K^ key)` | | `contains` |
| `optional<const K^> first()`, `last()` | The smallest or largest key | `first`, `last` |
| `lower_bound(const K^ key)`, `upper_bound(const K^ key)`, `range(const K^ low, const K^ high)` | `set` only: iterators over the keys, as `map`'s are over the entries | `range` |
| `optional<K> pop_first()`, `pop_last()` | `set` only: removes and returns the smallest or largest key | `pop_first`, `pop_last` |
| `const [K; dyn]^ slice()` | `flat_set` only: the keys in order | |
| `size_type lower_bound(const K^ key)`, `upper_bound(const K^ key)` | `flat_set` only: the position in `slice()` of the first key that is not before, or is after, `key` | |
| `template<class F> void retain(F keep)` | Keeps the keys for which `keep(const K^)` returns true | `retain` |
| `bool is_subset(const set^ other)`, `is_superset`, `is_disjoint` | Whether every key is in `other`, the other way round, and whether they have no key in common | same |
| `iter()` | The keys in order, as `const K^` | `iter` |
| `bool operator==(const set^ rhs)` | Whether they hold equal keys | `==` |

Four functions make a new set from two, copying the keys (which requires
`is_clone_v<K>`), for `set`, `flat_set` and `unordered_set`. The result has a
copy of `a`'s order or hash:

| Function | Keys of the result | Rust |
|---|---|---|
| `set_union(const S^ a, const S^ b)` | in either | `&a \| &b` |
| `set_intersection(a, b)` | in both | `&a & &b` |
| `set_difference(a, b)` | in `a` and not in `b` | `&a - &b` |
| `set_symmetric_difference(a, b)` | in exactly one | `&a ^ &b` |

## 10.7 `unordered_map`, `unordered_set` and `hash`

```cpp
template<class K> struct hash;     // size_t operator()(self, const K^ key)
template<class K+, class V+, class Hash = hash<K>> class unordered_map;
template<class K+, class Hash = hash<K>> class unordered_set;
```

Hash containers with unique keys, compared by the comparison of 10.1 and
placed by `Hash`. Lookup, insertion and removal take constant time on
average. The number of buckets starts at 8 when the first key is inserted
and doubles when the number of entries reaches it. Iteration order is
unspecified, and may change when the container grows. *Rust:* `HashMap<K, V>`,
`HashSet<K>`. *std:* `std::unordered_map`, `std::unordered_set`.

`Hash` is called as `hash(key)` through a shared borrow of it, with a
`const K^`, and must be callable in a safe context. A container takes a `Hash`
object that has state in its constructor, and `hash_function()` gives it back.
Keys that compare equal must hash equally, or a key that is present may not be
found. *std:* the `Hash` parameter. *Rust:* the `S: BuildHasher` parameter.

`hash<K>` is specialized for integer and enumeration types (including `bool`
and the character types), and for `basic_string` and `basic_string_view`. For
any other `K` it uses `K`'s `hashable` impl (clause 11); a specialization of
`hash<K>` also works. The hashes
are deterministic and **not randomized**, so they give no protection against
keys chosen to collide; Rust's default hasher does. A program that takes keys
from outside can give its own `Hash` that is seeded at run time, from
`random_engine` (5.11).

`unordered_map` has the same members as `map` (10.5) for `insert`,
`try_insert`, `get_or_insert`, `try_get_or_insert`, `try_clone`, `remove`,
`contains_key`, `get`, `get_mut` and
`operator[]`, with the same results and panics, and:

| Member | Effects and result | Rust |
|---|---|---|
| `unordered_map()`, `unordered_map(Hash hash)`, `unordered_map(initializer_list<map_entry<K, V>>)`, `unordered_map(const unordered_map^)` | Empty, with no buckets; the same with that hash; the list's entries, of which the last with a key stays; a copy (requires `is_clone_v` of `K`, `V` and `Hash`) | `new`, `with_hasher`, `from`, `clone` |
| `bool operator==(const unordered_map^ rhs)` | Whether each has the other's keys with equal values, in any order | `==` |
| `const Hash^ hash_function()` | The hash | `hasher` |
| `size()`, `empty()` | | `len`, `is_empty` |
| `void clear()` | Drops every entry, keeping the buckets | `clear` |
| `void reserve(size_type n)` | Makes at least `n` buckets, so `n` entries fit without growing | `reserve` |
| `bool try_reserve(size_type n)` | As `reserve`, and `true`; if memory runs out, nothing changes and the result is `false` | `try_reserve` |
| `size_type bucket_count()` | | |
| `iter()` | The entries, as `const map_entry<K, V>^` | `iter` |
| `keys()`, `values()` | The keys, as `const K^`; the values in the same order, as `const V^` | `keys`, `values` |
| `template<class F> void for_each(F f)` | Calls `f(const K^, V^)` for each entry, so values can be changed. `f` must be callable in a safe context. | `iter_mut().for_each(...)` |
| `template<class F> void retain(F keep)` | Keeps the entries for which `keep(const K^, V^)` returns true and drops the others | `retain` |

`unordered_set` has the same constructors (its list holds keys),
`hash_function`, `size`, `empty`, `clear`, `reserve`, `bucket_count`, `==`, and:

| Member | Effects and result | Rust |
|---|---|---|
| `bool insert(K key)` | Adds the key; if an equal key was present, drops `key` and returns false | `insert` |
| `expected<bool, K> try_insert(K key)` | As `insert`, with its result in `.ok`. If memory runs out, the set keeps the keys it had and `.err` gives `key` back. | |
| `optional<unordered_set> try_clone()`, `bool try_reserve(size_type n)` | As `cpy` and `reserve`; `.none` or `false`, with nothing changed, if memory runs out | |
| `bool remove(const K^ key)` | Removes the key; false if it was absent | `remove` |
| `bool contains(const K^ key)` | | `contains` |
| `retain`, `is_subset`, `is_superset`, `is_disjoint` | As `set`'s (10.6) | same |
| `iter()` | The keys, as `const K^` | `iter` |

Two `unordered_set`s are equal when they hold the same keys, in any order.

# 11 Core interfaces

Seven interfaces give the operations generic code needs from a type: copy
it, compare it, order it, hash it, show it, make a default one, and
describe it as an error. They are std2's counterparts of Rust's derivable
traits, and the containers and algorithms are written against them.

```cpp
interface cloneable     { self_type clone(const self^) safe; };
interface equal         { bool eq(const self^, const self_type^ rhs) safe;
                          bool ne(const self^, const self_type^ rhs) safe; };
interface ordered       { ordering cmp(const self^, const self_type^ rhs) safe;
                          bool lt(...), le(...), gt(...), ge(...); };
interface hashable      { size_t hash(const self^) safe; };
interface display       { void fmt(const self^, string^ out) safe;
                          bool try_fmt(const self^, string^ out) safe; };  // has a default
interface default_value { static self_type make() safe; };
interface error         { string message(const self^) safe; };

enum class ordering : signed char { less = -1, equal = 0, greater = 1 };
```

`ne`, `lt`, `le`, `gt` and `ge` have default bodies in terms of `eq` and
`cmp`; an impl gives `eq` or `cmp` and may override the others.

| Interface | Meaning | Rust |
|---|---|---|
| `cloneable` | `clone` makes an independent copy: changing one doesn't change the other | `Clone` |
| `equal` | `eq` is an equivalence, except that a floating-point NaN is unequal to itself | `PartialEq` (`Eq` when there is no NaN) |
| `ordered` | `cmp` is a total order, consistent with `equal` where the type has both | `Ord` |
| `hashable` | equal values hash equally | `Hash` |
| `display` | `fmt` appends the text a person reads for the value to `out` | `Display` |
| `default_value` | `make` returns the value the type has when none is given: zero, empty or none | `Default` |
| `error` | `message` describes the error | `Error` |

## 11.1 Using the interfaces

A method is called on a value of a known type as `x.cloneable::clone()`,
and on a template parameter as `impl<T, cloneable>::clone(^const x)`; the
second form also works when `T` is a built-in type. A template is
constrained by naming the interface as a concept: `template<ordered T>`.
`impl<T, I>` is a constant expression that is true when `T` implements
`I`.

```cpp
template<class T> T clone(const T^ x);                    // requires cloneable T
template<class T> ordering compare(const T^ a, const T^ b); // requires ordered T
template<class T> string display_string(const T^ x);      // requires display T
template<class T> optional<string> try_display_string(const T^ x);  // requires display T
template<class K> struct hash;                            // operator() is hashable's hash
```

`display_string` is Rust's `to_string`; formatting (clause 15) uses
`display` for `{}`.

`display` has two methods. `fmt` appends the text to `out` and panics if
memory runs out. `try_fmt` appends the same text and returns true, or
returns false if memory ran out; `out` may then hold part of the text. An
implementation must define `fmt`. `try_fmt` has a default, which calls `fmt`
and returns true, so it reports nothing and panics as `fmt` does. A type
that is to report the failure overrides `try_fmt`, writes with the
non-panicking members of `string` (`try_append`, `try_push`) and with the
`try_fmt` of what it holds, and returns false as soon as one of them does.
Every std2 type that implements `display` does so, and its `fmt` is its
`try_fmt` with a panic for false. `try_display_string` is `display_string`
through `try_fmt`: `.none` if that returns false. *Rust:* `fmt`'s
`fmt::Result`.

**Operators and impls.** The containers and algorithms compare elements
through `equal` and `ordered` when the type implements them, and with `==`
and `<` otherwise, so a type may give either. `hash<K>` uses `hashable`
for a key type it has no specialization for.

**Inconsistent impls are memory-safe.** An impl can break its laws: an
`ordered` that isn't a total order, a `hashable` that disagrees with
`equal`, or one that reads a `cell` in the value and answers differently
each time. The containers and `sort` then give wrong answers, such as a
missing key, a key found twice, or an order that isn't sorted, but never
read, write or free memory they shouldn't. Every element is still dropped
exactly once. This is Rust's promise for `BTreeMap`, `HashMap` and
`sort`. The ordered containers keep their elements in a sorted `vector`,
and `sort` is a heap sort whose indices don't depend on what `less`
returns.

## 11.2 Which types implement them

| Type | `cloneable` | `equal` | `ordered` | `hashable` | `display` | `default_value` |
|---|---|---|---|---|---|---|
| integers, `bool`, `char`, `char8_t`, `char16_t`, `char32_t`, `wchar_t` | yes | yes | yes | yes | yes | yes |
| floating-point types | yes | yes | no | no | yes | yes |
| enumerations | yes | yes | yes | yes | no | yes |
| raw pointers `T*` | yes | | | | | |
| `const T^` | yes | as `T` | as `T` | as `T` | as `T` | |
| `T^` | no | | | | | |
| `[T; N]` | as `T` | as `T` | as `T` | as `T` | as `T` | |
| `[T; dyn]` | no | as `T` | as `T` | as `T` | | |
| `basic_string_view` (9.7) | yes | yes | yes | yes | `char` | |
| `basic_string` (9.7) | yes | yes | yes | yes | `char` | yes |
| `optional<T>`, `box<T>` | as `T` | as `T` | as `T` | as `T` | as `T` | `optional`: `.none`; `box`: as `T` |
| `rc<T>`, `arc<T>` | yes | as `T` | as `T` | as `T` | as `T` | |
| `expected<T, E>` | as both | as both | | | as both | |
| `pair`, `(T, U)` | as all | as all | as all | as all | as all | `pair`: as both |
| `tuple<Ts...>` | as all | as all | as all | as all | | |
| `vector<T>`, `set<K>`, `flat_set<K>` | as `T` | as `T` | as `T` | as `T` | as `T` | yes, empty |
| `deque`, `map`, `flat_map`, `unordered_map`, `unordered_set` | as the elements | as the elements | | | as the elements | yes, empty |
| `stack`, `queue` | as the elements | | | | | yes, empty |
| `cell<T>` | yes | | | | | |
| `chrono::duration`, `chrono::time_point` | yes | yes | yes | | `duration`, and points of `system_clock` | |
| `chrono::date_time`, `chrono::weekday` | | | | | yes | |
| `parse_error`, `io_error` | | | | | yes | |

"As `T`" means the type implements the interface when `T` does, acting on
the value: an `rc` compares the values it shares, not the pointers. Rust
compares `Rc` the same way.

Notes on each entry:

- **Floating-point types** are `equal` with `==`, under which a NaN is
  unequal to itself, and are neither `ordered` nor `hashable`, since a NaN
  has no place in a total order. Like Rust's `f64`, they can't be the key of
  an ordered or hash container.
- **Characters.** `char` displays as the character with that code (a single
  byte, so a code unit of a longer UTF-8 sequence displays as a Latin-1
  character, as Rust's `b as char`). `char32_t` displays as the character,
  or as U+FFFD for a value that isn't a Unicode scalar value. `char8_t`,
  `char16_t` and `wchar_t` are code units and display as numbers, as
  Rust's `u8` and `u16`.
- **Borrows.** A shared borrow `const T^` is cloned by copying it; the copy
  borrows the same value. A mutable borrow `T^` is unique and isn't
  `cloneable`, so no container or generic function can duplicate one.
  `const T^` compares, orders, hashes and displays as the value it borrows,
  as Rust's impls for `&T`, so `vector<const int^>` compares values and a
  borrow can be a key. `==` isn't defined between two borrows.
- **Arrays** clone, compare, order and hash element by element; order is
  lexicographic.
- **`optional`** orders `.none` before every `.some`, as Rust's `Option`.
- **`rc<T>` and `arc<T>`** clone by adding an owner, whatever `T` is
  (Rust's `Rc::clone`); use `clone(^const *r)` for a copy of the value.
- **`cell<T>`** clones by copying the value out; the two cells are
  independent afterwards (Rust's `Clone` for `Cell<T: Copy>`).
- **Containers** compare element by element, `vector` and `set` order
  lexicographically, and hash containers compare as sets of entries,
  whatever their internal order.
- **`display` of a value that holds others** is in the notation `std::format`
  uses for ranges and tuples, for people to read:

  | Value | Text |
  |---|---|
  | `vector`, `deque`, `[T; N]` | `[1, 2]` |
  | `set`, `unordered_set` | `{1, 2}` |
  | `map`, `unordered_map` | `{"key": 1}` |
  | `pair`, a tuple | `(1, "text")`, `(1,)`, `()` |
  | `optional` | `some(1)`, `none` |
  | `expected` | `ok(1)`, `err("text")` |

  Text and characters inside another value are quoted, with `\n`, `\r`, `\t`,
  `\\`, the quote and other control characters (`\u{1b}`) escaped, so
  `["a, b"]` and `["a", "b"]` differ. On their own they are written as they
  are.

## 11.3 Implementing them

A class implements an interface with an `impl` (the language
specification, "Interfaces"):

```cpp
struct point { int x; int y; };

impl point : equal {
  bool eq(const self^, const point^ rhs) safe override {
    return self->x == rhs->x && self->y == rhs->y;
  }
};

impl point : hashable {
  size_t hash(const self^) safe override {
    return impl<int, hashable>::hash(^const self->x) * 31 +
           impl<int, hashable>::hash(^const self->y);
  }
};
```

An impl for a class template is a template:
`template<equal T> impl box<T> : equal { ... };`. Rust's `#[derive]` has no
counterpart yet: each impl is written out.

## 11.4 Differences from Rust

- There is no `Copy` interface. `is_clone_v<T>` (2.5) answers whether
  `cpy` copies a value bitwise and independently, which is what Rust's
  `Copy` means.
- `equal` combines `PartialEq` and `Eq`, and there is no `PartialOrd`: a
  type with a partial order, such as a floating-point type, isn't
  `ordered`, and is compared with `<`.
- There is no `Debug`; `display` is the only text form, and containers and
  `optional` implement it, which in Rust have only `Debug`.
- `error` has `message` only: there is no `source` chain.

# 12 Iteration and views

An iterator is any type that implements `iterator` (3.3): a `next` that
returns the next item, or `.none` when there are no more. The containers,
slices, arrays and string pieces give iterators (clauses 8 to 10). This
clause specifies what is built on top of them: how to write an iterator,
the adaptors in `std2::views` that make one iterator from another, and the
functions that consume one. *Rust:* `Iterator` and its adaptor methods.

```cpp
std2::vector<int> v = /* ... */;
for (int x : views::transform(views::filter(v.iter(), is_even), twice)) { }
int total = std2::fold_left(v.iter(), 0, add);
```

## 12.1 Writing an iterator

A class becomes an iterator by implementing `iterator`, and the range of a
range-based `for` by implementing `make_iter` too (3.3). The borrow
checker sees an iterator's items through `item_type`, so the lifetimes in
it say what the items borrow:

- An iterator over borrowed elements has a lifetime parameter for them,
  and its items carry it: `slice_iterator/(a)` yields `T^/a`. An item can
  then outlive the iterator, as long as the source lives, and the source is
  borrowed for as long as any item is in use.
- An adaptor that holds another iterator `I` names its item type through
  `I`, as `typename impl<I, iterator>::item_type` or as the type of a call
  on an item; its items then have `I`'s lifetimes. That holds also when the
  adaptor has lifetime parameters of its own (`by_ref_iterator/(a)` below).
- An iterator that yields mutable borrows must not be copyable, or two
  copies would yield the same element twice. `slice_iterator<T>` holds a
  `T^/a` member, which makes its copy constructor deleted; an adaptor that
  holds one is not copyable either.

`make_iter`'s three forms are chosen by how the range is written (3.3). An
iterator that is a range of its own conventionally implements them as:

| Form | For a copyable iterator | For one that yields mutable borrows |
|---|---|---|
| `iter(const self^)` (a named range) | a copy, which starts where this one is | a compile-time error |
| `iter(self^)` (a borrow, `^it`) | a copy | the items not yet yielded, leaving this one at its end (`slice_iterator::take_rest`) or a compile-time error |
| `iter(self)` (`rel it`, a temporary) | itself | itself |

## 12.2 Adaptors

```cpp
namespace views {
template<iterator I, class F> transform_iterator<I, F> transform(I it, F f);
template<iterator I, class P> filter_iterator<I, P> filter(I it, P pred);
template<iterator I> enumerate_iterator<I> enumerate(I it);
template<iterator I> take_iterator<I> take(I it, size_t n);
template<iterator I> drop_iterator<I> drop(I it, size_t n);
template<iterator A, iterator B> zip_iterator<A, B> zip(A a, B b);
template<iterator A, iterator B, iterator C> zip3_iterator<A, B, C> zip(A a, B b, C c);
template<iterator I> concat_iterator<I, 2> concat(I a, I b);          // also of three and of four
template<iterator I> chunk_iterator<I> chunk(I it, size_t n);
template<iterator I> slide_iterator<I> slide(I it, size_t n);         // items for which is_clone_v
template<iterator I> by_ref_iterator<I> by_ref(I^ it);
template<iterator I> reverse_iterator<I> reverse(I it);               // I is double-ended
template<iterator I, class P> take_while_iterator<I, P> take_while(I it, P pred);
template<iterator I, class P> drop_while_iterator<I, P> drop_while(I it, P pred);
template<iterator I> stride_iterator<I> stride(I it, size_t step);
template<iterator I> join_iterator<I> join(I it);                     // I's items are iterators
template<iterator I, class F> join_iterator<transform_iterator<I, F>> flat_map(I it, F f);
template<iterator I> peekable_iterator<I> peekable(I it);
template<iterator I, class S, class F> scan_iterator<I, S, F> scan(I it, S state, F f);
}
```

Each adaptor takes its source iterators by value, relocating them, and is
an iterator itself, so adaptors chain. Nothing is computed until the result
is stepped. Each implements `iterator` and `make_iter` (12.1).

| Adaptor | Items | Rust |
|---|---|---|
| `transform(it, f)` | `f(x)` for each item `x`, called as `mut f(rel x)`; the item type is the type of that call | `map` |
| `filter(it, pred)` | the items `x` for which `pred(^const x)` is true; `pred` takes a shared borrow of the item (for items of type `X`, a `const X^`) | `filter` |
| `enumerate(it)` | `pair<size_t, X>` of each item's position, counted from zero, and the item | `enumerate` |
| `take(it, n)` | at most the first `n` items | `take` |
| `drop(it, n)` | the items after the first `n` | `skip` |
| `zip(a, b)` | `pair<A's item, B's item>`, ending when either source ends | `zip` |
| `zip(a, b, c)` | the tuple `(A's item, B's item, C's item)`, ending when any source ends | |
| `chunk(it, n)` | `vector`s of the next `n` items, the last holding what is left; panics if `n` is 0. `chunks` divides a slice without copying | `chunks` on a slice |
| `slide(it, n)` | a `vector` for every run of `n` neighboring items, holding copies of them (2.5); panics if `n` is 0. `windows` does so for a slice without copying | `windows` on a slice |
| `concat(a, b)`, `concat(a, b, c)`, `concat(a, b, c, d)` | the items of `a`, then those of `b`, and so on | `chain` |
| `by_ref(^it)` | the items of `it`, which stays where it is (12.3) | `by_ref` |
| `reverse(it)` | the items from the last to the first; `it` must be double-ended | `rev` |
| `take_while(it, pred)` | the items up to, not including, the first for which `pred(^const x)` is false | `take_while` |
| `drop_while(it, pred)` | the items from the first for which `pred(^const x)` is false on | `skip_while` |
| `stride(it, n)` | the first item and then every `n`th; a step of zero panics | `step_by` |
| `join(it)` | the items of each item in turn, when the items are iterators | `flatten` |
| `flat_map(it, f)` | `join(transform(it, f))`: the items of each iterator `f` returns | `flat_map` |
| `peekable(it)` | the items of `it`, with `peek` and `next_if` (12.4) | `peekable` |
| `scan(it, state, f)` | the `x` of each `.some(x)` that `f(^state, item)` returns, ending at the first `.none` | `scan` |

`f` and `pred` are any function, function object or lambda that can be
called that way in a safe context, and are called in order, once per item
stepped past. `take` doesn't step its source after the `n`th item, and
`drop` steps past the first `n` when it is first stepped.

`transform`'s function may return a borrow of its item: the result has
the source's lifetimes, as Rust's elision gives `map`'s closure, so
`views::transform(points.iter(), [](const point^ p) safe { return ^const p->y; })`
yields `const int^` that borrow `points`.

`take_while` stops stepping its source at the first item that fails,
which is dropped, and gives nothing more after it, as Rust's does.
`drop_while` calls `pred` only until it is first false. `stride(it, n)`
steps its source `n` times for each item after the first.

**Double-ended iterators.** An iterator is double-ended when it also has
`next_back(self^)`, which takes the last item not yet taken from either
end. Slice iterators (`iter`, `iter_mut`), the by-value iterator of a
`vector`, and the iterators of `map`, `flat_map`, `set`, `flat_set`,
`slice::chunks` and `slice::windows` are; `transform` and `filter` are when their source is, and
`reverse` is, with `next` and `next_back` swapped. `reverse` of an
iterator that isn't double-ended is a compile-time error.

`concat` takes two, three or four sources of the same type, so that their items
share a lifetime: with sources of different types, or a parameter pack, each
would have lifetimes of its own, and no signature could say how the item's
relate to them. `zip` keeps each source's lifetimes separate: an item taken from
the first source doesn't keep the second one borrowed.

**Copying a view.** A view over shared borrows, or over values, is copied
when it is named as a range, so each loop over it starts from where it is.
A view over mutable borrows can't be copied; naming one as the range of a
`for` is an error that says to write `rel v`, which consumes it, or
`views::by_ref(^v)`, which leaves the items not yet taken in it.

**Sources.** These make an iterator from values rather than from another
iterator:

```cpp
namespace views {
template<integral T> iota_iterator<T> iota(T first, type_identity_t<T> last);
template<integral T> iota_from_iterator<T> iota(T first);
template<class T> requires(is_clone_v<T>) repeat_iterator<T> repeat(T value);
template<class T> requires(is_clone_v<T>) repeat_iterator<T> repeat(T value, size_t n);
template<class T> single_iterator<T> single(T value);
template<class T> single_iterator<T> empty();
}
```

| Source | Items | Rust |
|---|---|---|
| `iota(first, last)` | the integers from `first` up to, not including, `last`; none if `last` isn't greater. Double-ended | `first..last` |
| `iota(first)` | the integers from `first` on; stepping past the largest value of `T` panics | `first..` |
| `repeat(v)`, `repeat(v, n)` | copies of `v` (2.5), without end or `n` of them | `iter::repeat`, `iter::repeat_n` |
| `single(v)` | `v`, relocated. Double-ended | `iter::once` |
| `empty<T>()` | nothing | `iter::empty` |

## 12.3 `by_ref`

```cpp
template<class I>
class by_ref_iterator/(a) {
public:
  explicit by_ref_iterator(I^/a it);
  optional<item_type> next(self^);
};
```

`by_ref(^it)` steps `it` through a mutable borrow: the items it takes are
gone from `it`, which can be stepped further once the borrow ends. Its
items have `it`'s lifetimes, not the borrow's, so they can outlive the
`by_ref_iterator`. It can be the range of a `for` by value only.
*Rust:* `Iterator::by_ref`, `&mut I: Iterator`.

```cpp
auto it = v.iter();
for (const int^ x : views::by_ref(^it)) { if (*x == 0) break; }
for (const int^ x : rel it) { }   // the items after the first zero
```

## 12.4 `peekable`

```cpp
template<class I>
class peekable_iterator {
public:
  optional<item_type> next(self^);
  optional<const item_type^> peek(self^);
  template<class P> optional<item_type> next_if(self^, P pred);
};
```

`peek` gives a shared borrow of the item `next` would give, stepping the
source for it if it hasn't been yet, and `.none` at the end; the item
stays where it is. `next_if(pred)` gives the next item if `pred`, given a
shared borrow of it, is true, and otherwise `.none`, leaving the item to
be taken. *Rust:* `Peekable::peek`, `next_if`.

```cpp
auto it = views::peekable(text.chars());   // text is a string_view
while ((mut it.next_if([](const char32_t^ c) safe { return *c == U' '; })).is_some()) { }
```

## 12.5 Consuming an iterator

```cpp
template<iterator I, class T, class F> T fold_left(I it, T init, F f);
template<iterator I> size_t count(I it);
template<iterator I, class P> bool any_of(I it, P pred);
template<iterator I, class P> bool all_of(I it, P pred);
template<iterator I, class P> bool none_of(I it, P pred);
template<iterator I, class P> optional<item_type> find_if(I it, P pred);
template<iterator I, class P> optional<size_t> position(I it, P pred);
template<iterator I> optional<item_type> min(I it);
template<iterator I> optional<item_type> max(I it);
template<iterator I, class K> optional<item_type> min_by_key(I it, K key);
template<iterator I, class K> optional<item_type> max_by_key(I it, K key);
template<iterator I> number sum(I it);
template<iterator I> number product(I it);
template<iterator I> vector<item_type> to_vector(I it);
template<class C, iterator I> C to(I it);
template<template<class...> class C, iterator I> C<item_type> to(I it);
```

Each takes the iterator by value and steps it.

| Function | Effects and result | Rust |
|---|---|---|
| `fold_left(it, init, f)` | `init` combined with each item in turn by `acc = f(rel acc, rel x)`; the last `acc` | `fold` |
| `count(it)` | how many items there are | `count` |
| `any_of(it, pred)` | whether `pred(rel x)` is true for some item; stops at the first that is | `any` |
| `all_of(it, pred)` | whether it is true for every item; stops at the first that isn't | `all` |
| `none_of(it, pred)` | `!any_of(it, pred)` | |
| `find_if(it, pred)` | the first item for which `pred(^const x)` is true, or `.none` | `find` |
| `position(it, pred)` | the position, counted from zero, of the first item for which `pred(rel x)` is true, or `.none` | `position` |
| `min(it)` | the least item, the first of equal least ones; `.none` when there are no items | `min` |
| `max(it)` | the greatest item, the last of equal greatest ones | `max` |
| `min_by_key(it, key)`, `max_by_key(it, key)` | the item for which `key(^const x)` is least, the first of several, or greatest, the last of several. `key` is called twice for each comparison | `min_by_key`, `max_by_key` |
| `sum(it)` | the items added up, starting from zero | `sum` |
| `product(it)` | the items multiplied, starting from one | `product` |
| `checked_sum(it)`, `checked_product(it)` | the same in an `optional`: `.none` where `sum` and `product` panic, if a total of integers overflows | `try_fold` with `checked_add`, `checked_mul` |
| `to_vector(it)` | a `vector` of the items in order | `collect::<Vec<_>>()` |
| `to<C>(it)` | a container `C` of the items | `collect::<C>()` |

`find_if`'s predicate takes a shared borrow of the item, as `filter`'s
does, so that the item it finds can be returned; `position`'s, like
`any_of`'s, `all_of`'s and `none_of`'s, takes the item itself. To keep the
iterator for later, pass `views::by_ref(^it)`.

`min` and `max` compare items as the containers do (11.2), so an item that
is a borrow compares as what it borrows. `sum` and `product` take items
that are numbers, or borrows of numbers, and give a number; `bool` and the
character types aren't numbers here. Integer overflow panics, as in
Rust's debug builds.

**Collecting.** `to<C>(it)` makes a `vector`, `deque`, `set`, `flat_set` or
`unordered_set` of the items, a `map`, `flat_map` or `unordered_map` from items that
are `pair`s of key and value, or a `string` from items that are `char32_t`
or `string_view`. Another `C` is a compile-time error that lists these.
When the items are borrows, naming the element type would mean naming
their lifetimes, so the template alone is named and the element type is
the item type: `to<std2::vector>(v.iter())` is a `vector<const int^>`,
`to<std2::map>(pairs)` a `map<K, V>`, and `to<std2::basic_string>(chars)`
a `string`. A later pair with the same key replaces the value, as
`insert` does, so the last value wins, as in Rust.

## 12.6 `generator`

```cpp
template<class T>
class generator/(a) {
public:
  class promise_type;                       // for the compiler
  generator(const generator^) = delete;
  ~generator() safe;
  optional<T> next(self^) safe;
};
```

What a coroutine that yields values of type `T` returns, as `std::generator`
in C++23. It is an iterator over them, and `for` takes it by value. Rust has
no stable equivalent; `gen` blocks are the unstable one.

```cpp
std2::generator<int>/static count(int from, int to) safe {
  for (; from != to; ++from) co_yield from;
}

std2::generator<string_view> long_words(const string^ text) safe;
```

- The coroutine is suspended before its first statement. Each `next` runs it
  to its next `co_yield` and returns the value, or returns `.none` once the
  coroutine has ended, and from then on.
- `co_yield x` takes a `T` by value: a value that isn't copied is given with
  `co_yield rel x`. `co_await` in a generator is a compile-time error, and
  `co_return` takes no value.
- Destroying a generator destroys the coroutine where it is suspended, with
  its variables and parameters.
- `/a` is the lifetime of what the coroutine borrows. A parameter that holds a
  borrow must outlive it or a lifetime of `T`. With one lifetime among the
  parameters, elision gives it to the return type; a coroutine that borrows
  nothing returns `generator<T>/static`.
- An item can hold a borrow of what the parameters refer to. It can't hold one
  of a variable or parameter of the coroutine, which can be destroyed while
  the caller still has the item.
- A generator is not `send`: the borrow checker doesn't see from its type what
  the coroutine holds.
- An exception that leaves the coroutine's body ends the program. So does a
  failed allocation of its frame, by a panic.

## 12.7 What is not provided

A `concat` of sources of different iterator types; `reverse` of an iterator
that isn't double-ended, as of `filter` over `chars()`; collecting into a
`box<[T; dyn]>` or a `string` from `char`. Slices have `find`, `sort`,
`reverse` and the other algorithms of 8.4.

# 13 Time and files

`<std2/core.h>` measures time and reads and writes files and the standard
streams without `<chrono>`, `<fstream>` or `<iostream>`, and
`<std2/filesystem.h>` adds files and directories by name. The clocks are read with POSIX `clock_gettime` and files go through the C library's
`std::FILE`, so this clause needs a POSIX system.

```cpp
auto start = std2::chrono::steady_clock::now();
std2::file f = std2::file::open("notes.txt", "r").or_panic();
std2::string text = mut f.read_to_string().or_panic();
std2::chrono::duration took = std2::chrono::steady_clock::now() - start;
std2::println(took.to_milliseconds());
```

## 13.1 `chrono::duration`

```cpp
namespace chrono {
  class duration {
  public:
    constexpr duration() noexcept safe;                   // zero
    constexpr explicit duration(std::int64_t nanoseconds) noexcept safe;

    std::int64_t count(self) noexcept safe;         // nanoseconds
    std::int64_t to_microseconds(self) noexcept safe;
    std::int64_t to_milliseconds(self) noexcept safe;
    std::int64_t to_seconds(self) noexcept safe;
    double to_seconds_double(self) noexcept safe;

    duration operator+(self, duration rhs) noexcept safe;
    duration operator-(self, duration rhs) noexcept safe;
    duration operator*(self, std::int64_t n) noexcept safe;
    duration operator/(self, std::int64_t n) noexcept safe;
    optional<duration> checked_add(self, duration rhs) noexcept safe;
    optional<duration> checked_sub(self, duration rhs) noexcept safe;
    optional<duration> checked_mul(self, std::int64_t n) noexcept safe;
    optional<duration> checked_div(self, std::int64_t n) noexcept safe;
    // ==, !=, <, <=, >, >=
  };

  duration nanoseconds(std::int64_t n) noexcept safe;
  duration microseconds(std::int64_t n) noexcept safe;
  duration milliseconds(std::int64_t n) noexcept safe;
  duration seconds(std::int64_t n) noexcept safe;
  duration minutes(std::int64_t n) noexcept safe;
  duration hours(std::int64_t n) noexcept safe;
}
```

A `duration` is a signed span of time, held as a 64-bit count of
nanoseconds: about 292 years either way. It is the one duration type, in
place of `std::chrono::duration`'s family of representations and periods;
the unit functions make one from a count of a larger unit. It is `cpy` and
`send`, and implements `cloneable`, `equal` and `ordered` (11).

The conversions `to_microseconds`, `to_milliseconds` and `to_seconds` give
the whole units in the span, rounded toward zero, for negative spans too
(-2.5 seconds is -2). `to_seconds_double` gives the seconds with their
fraction.

Division rounds toward zero.

A `duration` displays as a number of the largest unit it is at least one of,
exactly: `1.5s`, `20ms`, `1.5µs`, `100ns`, `-2s`. Zero is `0ns`. *Rust:*
`Duration`'s `Debug`.

*Panics:* when the result of `+`, `-`, `*`, `/` or a unit function is
outside the 64-bit range (including `nanoseconds(INT64_MIN) / -1`), with
"chrono duration arithmetic overflowed"; when dividing by zero, with
"chrono duration divided by zero". Every value in the range can be
reached, so the only failure is leaving it.

`checked_add`, `checked_sub`, `checked_mul` and `checked_div` compute what
`+`, `-`, `*` and `/` do, and return `.none` where the operator panics.
*Rust:* `checked_add`, `checked_sub`, `checked_mul`, `checked_div`.

## 13.2 `chrono::time_point`

```cpp
namespace chrono {
  template<class Clock>
  class time_point {
  public:
    constexpr time_point() noexcept safe;                 // the clock's epoch
    constexpr explicit time_point(duration since_epoch) noexcept safe;

    duration time_since_epoch(self) noexcept safe;
    duration operator-(self, time_point rhs) noexcept safe;
    time_point operator+(self, duration d) noexcept safe;
    time_point operator-(self, duration d) noexcept safe;
    // ==, !=, <, <=, >, >=
  };
}
```

A point in time on `Clock`, held as the `duration` since the clock's epoch.
Points of different clocks are different types, so a steady reading can't
be subtracted from, or compared with, a wall-clock reading. Any type can be
the clock, including one of the program's own for tests.

The difference of two points is a `duration`, negative when `rhs` is the
later. The arithmetic is `duration`'s and panics as it does.

## 13.3 `steady_clock` and `system_clock`

```cpp
namespace chrono {
  struct steady_clock {
    static time_point<steady_clock> now() noexcept safe;
  };
  struct system_clock {
    static time_point<system_clock> now() noexcept safe;
  };
}
```

| Clock | Reads | Epoch | Use | Rust |
|---|---|---|---|---|
| `steady_clock` | `CLOCK_MONOTONIC` | unspecified, usually the boot | Measuring intervals; it never goes backwards | `Instant` |
| `system_clock` | `CLOCK_REALTIME` | 1970-01-01 00:00 UTC | The date and time; it can be set, so a later reading can be earlier | `SystemTime` |

*Panics:* if the reading is outside `duration`'s range: a wall clock set
after the year 2262 or before 1678, with "clock reading out of the range of
chrono::duration".

Waiting for a duration is `this_thread::sleep_for` (14.1), and waiting with
a timeout is `condition_variable::wait_for` (14.6).

## 13.4 `file`

```cpp
class file {
public:
  file(const file^) = delete;
  ~file() safe;

  static expected<file, int> open(string_view path, string_view mode) safe;

  expected<std::size_t, int> read(self^, [unsigned char; dyn]^ buffer) safe;
  expected<std::size_t, int> write(self^, const [unsigned char; dyn]^ data) safe;
  expected<std::size_t, int> write_text(self^, string_view text) safe;
  expected<vector<unsigned char>, int> read_to_end(self^) safe;
  expected<string, int> read_to_string(self^) safe;
  expected<std::uint64_t, int> seek(self^, std::int64_t offset, seek_from from = seek_from::start) safe;
  expected<std::uint64_t, int> position(self^) safe;
  bool flush(self^) noexcept safe;
};
```

A `file` owns one open file, a C `std::FILE*`, and closes it when it is
dropped. It can be relocated but not copied, and there is no `file` that
isn't open: the only way to get one is `open`. A relocated or dropped file
can't be used again, and one that is borrowed can't be dropped, so a closed
`FILE*` is never used. It is `send`, so a thread can be given one. Every
operation takes it as `self^`, so it is used from one place at a time.

Operations that can fail return an `expected` whose error is the C
library's `errno` value (`ENOENT`, `EACCES`, `EISDIR` and so on), or `EIO`
when the C library failed without setting one. Running out of memory is the
error `ENOMEM`, not a panic: in `open`, for the path, and in `read_to_end`,
`read_to_string` and `read_line` (13.5), for what is read.

```cpp
struct io_error {
  int code;
  constexpr explicit io_error(int value) noexcept safe;
  // ==, !=
};
```

`io_error(value)` describes such a value: it implements `display` and `error`
(11) with the operating system's text, such as "No such file or directory".
*Rust:* `io::Error`.

### `open`

`open(path, mode)` opens the file at `path`. `mode` is one of `fopen`'s:

| `mode` | Reads | Writes | If the file is missing | If it exists | Writes go |
|---|---|---|---|---|---|
| `"r"` | yes | | `ENOENT` | kept | |
| `"w"` | | yes | created | emptied | at the position |
| `"a"` | | yes | created | kept | at the end |
| `"r+"` | yes | yes | `ENOENT` | kept | at the position |
| `"w+"` | yes | yes | created | emptied | at the position |
| `"a+"` | yes | yes | created | kept | at the end; reading starts at the beginning |

Each may be followed by `b`, which makes no difference on POSIX systems.
A mode outside the table (including `"rb+"`, `"x"`, and an empty mode), an
empty path, or a path with a zero byte in it gives `EINVAL` without the
operating system being asked. Otherwise the error is `fopen`'s.

The path is text, so a file whose name isn't well-formed UTF-8 can't be
named.

### Reading and writing

| Member | Effects and result |
|---|---|
| `read(buffer)` | Reads up to `buffer`'s length into its start; returns how many bytes were read. Fewer than the length means the end of the file; an empty buffer reads nothing |
| `write(data)` | Writes all of `data`; returns its length |
| `write_text(text)` | Writes the code units of `text`; returns how many there were |
| `read_to_end()` | Reads from the position to the end of the file |
| `read_to_string()` | As `read_to_end`, as text; bytes that aren't well-formed UTF-8 (9.1) give `EILSEQ` and nothing |
| `seek(offset, from)` | Moves the position to `offset` bytes from the start, or from the current position or the end (`seek_from::current`, `seek_from::end`); returns the new position from the start |
| `position()` | The position, in bytes from the start |
| `flush()` | Passes buffered output to the operating system; `false` if that failed. After anything but a write it has nothing to do and returns `true` |

Reading a file that wasn't opened for reading, or writing one that wasn't
opened for writing, is an error (`EBADF`), not undefined. A read that hit
the end of the file doesn't stop later reads: if the file has grown, they
get the new bytes.

A position may be past the end of the file; writing there fills the gap with
zeros. One before the start gives `EINVAL`, and a file without positions, such
as a pipe, gives `ESPIPE`. A file opened with `"a"` writes at its end wherever
the position is.

Writes are buffered, as `std::FILE` buffers them; dropping the file writes
what is buffered and closes it. An error at that point is lost, so a
program that must know its output arrived calls `flush` first.

On a file opened for update (`+`), reads and writes may follow each other
in any order, and each acts at the position the one before left. The C
standard makes a read straight after a write, or a write straight after a
read that didn't reach the end of the file, undefined unless a flush or a
seek comes between them (C17 7.21.5.3); `file` remembers which it did last
and makes that call itself. On a stream that can't seek, such as a terminal
or a pipe opened `"r+"`, the seek fails, and a write straight after a read
gives `ESPIPE`.

## 13.5 The standard streams

```cpp
void print(string_view text) noexcept safe;
void println(string_view text) noexcept safe;
void eprint(string_view text) noexcept safe;
void eprintln(string_view text) noexcept safe;
// and of string_constant<char>, bool, every integer type but the
// character types, and float, double and long double

expected<optional<string>, int> read_line() safe;
```

`print` writes to standard output and `eprint` to standard error; the `ln`
forms add a line feed. Text is written as its code units. A `bool` is
written as `true` or `false`, and an integer in decimal. A floating-point
number is written as `printf`'s `%f` writes it, with six decimals
(`1.500000`), however long that is.

The character types (`char`, `wchar_t`, `char8_t`, `char16_t`, `char32_t`)
are rejected: as integers they would print as numbers, so that
`println('a')` wrote `97`. The format forms (15.1) print them as text:
`println("{}", c)`. Writing the number is `println(int(c))`.

Output errors are ignored, and standard output is buffered as `stdout` is.
These functions write through the same streams as `printf`, so their
output and the C library's appear in the order the calls were made.
`std::string` has its own `println` in `<std2/interop.h>` (16).

`read_line()` reads the next line of standard input and returns it without
its ending, which is a line feed with an optional carriage return before
it. The last line of the input needs no ending. The result is:

- the line, which may be empty;
- `.none` at the end of the input, and at every call after it;
- the error `EILSEQ` for a line that isn't well-formed UTF-8, after which
  reading goes on with the next line;
- the C library's `errno` when reading fails, even part way through a line,
  whose part already read is lost;
- the error `ENOMEM` if memory runs out. The characters read before that are
  lost, and the next call goes on with the rest of the line.

## 13.6 Differences from Rust

- **`duration` is signed.** Rust's `Duration` can't be negative, and
  `Instant` subtraction saturates at zero. In std2 a negative span is a
  value like any other: subtracting the later point gives one, and
  `sleep_for` of a negative span returns at once.
- **The wall clock's differences aren't `Result`s.** Rust's
  `SystemTime::duration_since` fails when the clock went backwards; std2
  gives the negative span.
- **`file` is buffered.** Rust's `File` writes straight to the operating
  system and needs a `BufWriter` for buffering; a std2 `file` is both, so
  output may wait until `flush` or the drop.
- **Errors are `errno` values**, not `io::Error`s; `io_error(value)` gives the
  description. And `EILSEQ` stands for
  `ErrorKind::InvalidData`.
- **`read_line` removes the line ending** and returns a new string; Rust's
  `read_line` appends to a buffer and keeps it.
- **Paths are `string_view`s.** Rust's `Path` can hold a name that isn't
  UTF-8.
- **The print forms ignore output errors.** Rust's `println!` panics when
  standard output can't be written.
- **Not provided:** `OpenOptions`, permissions, links and free space, which
  `std::filesystem` has for unsafe code, and time zones.

## 13.7 Files and directories: `std2::filesystem`

```cpp
#include <std2/filesystem.h>
namespace fs = std2::filesystem;

for (fs::directory_entry e : fs::read_directory("notes").or_panic())
  if (e.type == fs::file_type::regular) std2::println(e.name());
```

A path is UTF-8 text, a `string_view`; there is no path type. An operation that
can fail returns an `expected` whose error is an `errno` value, as `file`'s do.
An empty path, or one with a zero byte in it, gives `EINVAL`, and a name from
the operating system that isn't UTF-8 gives `EILSEQ`. Running out of memory
gives `ENOMEM` in every function that returns such an `expected`. The
functions that return text with no `expected` (`join` and the others that
work on a path as text) panic, as other functions that return a string do.

Another program can change the file system between any two calls, so what one
call found may not hold at the next. That can make an operation fail or act on
another file, but is never undefined behavior.

**Paths as text.** These look only at the text. The views are parts of the
argument, and empty when it has no such part.

| Function | Result | Rust |
|---|---|---|
| `string join(string_view directory, string_view name)` | The two with a separator between them; `name` alone if it is absolute | `Path::join` |
| `string_view file_name(string_view path)` | `b.txt` of `a/b.txt` | `file_name` |
| `string_view parent_path(string_view path)` | `a` of `a/b.txt` | `parent` |
| `string_view extension(string_view path)` | `.txt` of `a/b.txt`, with the dot | `extension`, without it |
| `string_view stem(string_view path)` | `b` of `a/b.txt` | `file_stem` |
| `bool is_absolute(string_view path)` | | `is_absolute` |
| `string normalized(string_view path)` | Without `.` parts, and each `..` taken with the name before it. If that name is a symbolic link the result can name another file. | |

**Questions.** `exists`, `is_file` and `is_directory` follow symbolic links;
`is_symlink` doesn't. All four return `bool`, false when the operating system
can't tell.

| Function | Result | Rust |
|---|---|---|
| `expected<std::uint64_t, int> file_size(string_view path)` | The size of an ordinary file in bytes | `metadata(p)?.len()` |
| `expected<chrono::time_point<chrono::system_clock>, int> last_write_time(string_view path)` | When it was last written; `EOVERFLOW` outside the range of `duration` | `modified` |

**Changes.**

| Function | Effects and result | Rust |
|---|---|---|
| `expected<bool, int> remove(string_view path)` | Removes a file, a symbolic link or an empty directory; false if there was none | `remove_file`, `remove_dir` |
| `expected<std::uint64_t, int> remove_all(string_view path)` | Removes a file, or a directory with all it holds; returns how many were removed. Symbolic links are removed, not followed. | `remove_dir_all` |
| `expected<(), int> rename(string_view from, string_view to)` | Renames, replacing a file called `to` | `rename` |
| `expected<(), int> copy_file(string_view from, string_view to, bool overwrite = false)` | Copies contents and permissions; `EEXIST` if `to` exists, unless `overwrite` is true | `copy`, which overwrites |
| `expected<bool, int> create_directory(string_view path)` | False if it exists already | `create_dir` |
| `expected<bool, int> create_directories(string_view path)` | Also makes the parents that are missing | `create_dir_all` |

**Paths the file system knows.** `current_path()`, `temp_directory_path()`,
`absolute(path)`, whose file need not exist, and `canonical(path)`, which has no
symbolic link, `.` or `..` in it and whose file must exist. Each returns
`expected<string, int>`.

**Directories.**

```cpp
enum class file_type : unsigned char { regular, directory, symlink, other };

struct directory_entry {
  string path;        // the directory joined with the name
  file_type type;     // a symbolic link isn't followed
  bool is_utf8;       // whether path is the name exactly
  string_view name(const self^) safe;
};

expected<vector<directory_entry>, int> read_directory(string_view path) safe;
expected<vector<directory_entry>, int> read_directory_recursive(string_view path) safe;
```

`read_directory` lists what a directory holds, without `.` and `..`, in no
particular order. The recursive form also lists what each directory in it
holds, a directory before its contents, and doesn't follow symbolic links. In a
name that isn't UTF-8, U+FFFD stands for each ill-formed part and `is_utf8` is
false; that text doesn't find the file. *Rust:* `read_dir`.

**Whole files.**

| Function | Effects and result | Rust |
|---|---|---|
| `expected<vector<unsigned char>, int> read(string_view path)` | The contents | `fs::read` |
| `expected<string, int> read_to_string(string_view path)` | As text; `EILSEQ` if it isn't UTF-8 | `fs::read_to_string` |
| `expected<(), int> write(string_view path, data)` | Makes a file that holds `data`, a `string_view` or a `const [unsigned char; dyn]^`, replacing one that exists | `fs::write` |

## 13.8 Calendar dates

```cpp
namespace chrono {
  enum class weekday : unsigned char { sunday, monday, /* ... */ saturday };

  struct date_time {
    std::int32_t year;
    std::int32_t month = 1, day = 1;                  // from 1
    std::int32_t hour = 0, minute = 0, second = 0, nanosecond = 0;

    static constexpr bool is_leap_year(std::int32_t year) noexcept safe;
    static constexpr std::int32_t days_in_month(std::int32_t year, std::int32_t month) noexcept safe;
    constexpr bool is_valid(self) noexcept safe;
    // ==, !=, <, <=, >, >=
  };

  date_time to_utc(time_point<system_clock> t) noexcept safe;
  optional<time_point<system_clock>> from_utc(date_time d) noexcept safe;
  weekday weekday_of(date_time d) noexcept safe;
  optional<time_point<system_clock>> parse_utc(string_view text) safe;
}
```

A `date_time` is a date and a time of day in UTC, in the Gregorian calendar,
which is also used for the years before it was introduced. Its members can be
set to anything; `is_valid` says whether they name a time. There are no leap
seconds, since the system's clock has none, and no time zones.

| Function | Result |
|---|---|
| `to_utc(t)` | The date and time of `t` |
| `from_utc(d)` | The point in time; `.none` if `d` isn't valid or is outside what a `time_point` holds, 1677-09-21 to 2262-04-11 |
| `weekday_of(d)` | The day of the week, for a valid date |
| `parse_utc(text)` | The point that an RFC 3339 text names: `2026-12-24T10:30:00Z`, with an optional fraction of a second, of which nine digits count, and `Z` or an offset such as `+01:00`. The letters may be small, and a space may stand for the `T`. `.none` for anything else. |

A `date_time` and a point of `system_clock` display as RFC 3339 writes them,
`2026-12-24T10:30:00.25Z`, with as many digits of a fraction as they need. A
`weekday` displays as its English name. Rust leaves calendar dates to packages.

# 14 Concurrency

`<std2/sync.h>` holds the types that let threads share data. Safe code can
only share what the type system says may be shared: a value given to a
thread must be `send`, and a value two threads borrow at once must be
`sync` (3.4). The types in this clause are where those claims are made, so
each one states its rule and the reason for it.

| Type | `send` when | `sync` when | Rust |
|---|---|---|---|
| `thread` | always | always | `JoinHandle<()>` |
| `join_handle<R>` | always, since `R` is `send` | always | `JoinHandle<R>` |
| `atomic<T>` | `T` is `send` | `T` is `send` | `AtomicI32` and the others |
| `atomic_flag` | always | always | `AtomicBool` |
| `arc<T>`, `arc<T>::weak` | `T` is `send` and `sync` | `T` is `send` and `sync` | `Arc<T>`, `sync::Weak<T>` |
| `mutex<T>` | `T` is `send` | `T` is `send` | `Mutex<T>` |
| `mutex<T>::lock_guard` | never | `T` is `sync` | `MutexGuard<T>` |
| `shared_mutex<T>` | `T` is `send` | `T` is `send` and `sync` | `RwLock<T>` |
| `shared_mutex<T>::lock_guard`, `shared_lock_guard` | never | `T` is `sync` | `RwLockWriteGuard<T>`, `RwLockReadGuard<T>` |
| `condition_variable`, `once_flag`, `latch`, `semaphore`, `barrier` | always | always | `Condvar`, `Once`, `Barrier` |
| `once_lock<T>` | `T` is `send` | `T` is `send` and `sync` | `OnceLock<T>` |
| `lazy_lock<T, F>` | `T` and `F` are `send` | `T` is `send` and `sync`, and `F` is `send` | `LazyLock<T, F>` |
| `sender<T>` | `T` is `send` | `T` is `send` | `mpsc::Sender<T>` |
| `receiver<T>` | `T` is `send` | never | `mpsc::Receiver<T>` |
| `local_key<T>` | `T` is `send` | never | `LocalKey<T>` |

The rules match Rust's. A lock makes a value that is only `send`, such as
a `cell`, usable from several threads, because one thread at a time has it;
a read lock doesn't, because several readers have it at once. A
`once_lock` hands every thread a shared borrow of its one value, so the
value must be `sync` as well; a channel moves each value to the one
receiver, so `send` is enough, and the receiver, which isn't locked, is
not `sync`. A guard is
never `send`, because the thread that locked a mutex must be the one that
unlocks it.

The types that hold an operating-system object (`mutex`, `shared_mutex`,
`condition_variable`, `once_flag`, `latch`, `semaphore`, `barrier`,
`once_lock`, a channel) keep it in a heap allocation, so
that relocating the std2 object doesn't move it. None of the types in this
clause can be copied, except `sender`; `arc`, `thread`, `join_handle` and
the channel ends can be relocated.

**Panics.** A panic ends the program (2.6), so a thread that panics ends
all of them. Unlike Rust, there is no poisoning: no lock is left held by a
thread that has gone, and `join` has no error to return.

Memory orders are `std::memory_order`, with `std::memory_order_seq_cst` as
the default everywhere one is taken.

## 14.1 `thread` and `this_thread`

```cpp
class thread {
public:
  template<class F+, class... Args+>
  thread/(where F: static, Args...: static)(F f, Args... args) safe
    requires(F~is_send && (Args~is_send && ...) && safe(mut f(rel args...)));
  thread(const thread^) = delete;
  ~thread() safe;
  void join(self) safe;
  static unsigned hardware_concurrency() noexcept safe;

  template<class F+, class... Args+>
  static join_handle<R> spawn/(where F: static, Args...: static)(F f, Args... args) safe
    requires(/* as the constructor, and */ R~is_send && !is_void_v<R>);
};

template<class R+>
class join_handle {
public:
  R join(self) safe;
};

namespace this_thread {
  void sleep_for(chrono::duration d) noexcept safe;
  void yield() noexcept safe;
}
```

The constructor relocates `f` and `args` into a new thread and calls
`f(rel args...)` there; whatever they own is dropped by that thread. `f` is
a function, a function object or a lambda, and the call must be valid in a
safe context. The requirements are Rust's `F: Send + 'static`: `f` and the
arguments must be `send` and must not borrow anything that could go away
while the thread runs, so a borrow given to a thread is `/static`. A lambda
is `send` when its captures are.

| Member | Effects and result | Rust |
|---|---|---|
| `join(self)` | Consumes the `thread` and blocks until the thread has returned | `JoinHandle::join` |
| `thread(f, args...)` | Starts a thread that calls `f(args...)`. *Panics:* if the system can't start one, where `std::thread` throws | `thread::spawn` |
| `~thread()` | Detaches the thread, which runs on | dropping a `JoinHandle` |
| `thread::spawn(f, args...)` | Starts a thread as the constructor does; the handle gives what `f` returned, of type `R` | `thread::spawn` |
| `join_handle<R>::join(self)` | Consumes the handle, blocks until the thread has returned and gives its result | `JoinHandle::join` |
| `thread::hardware_concurrency()` | How many threads the machine can run at once; 1 if that isn't known | `available_parallelism` |
| `this_thread::sleep_for(d)` | Blocks the calling thread for at least `d`; returns at once if `d` isn't positive | `thread::sleep` |
| `this_thread::yield()` | Lets other threads run | `thread::yield_now` |

```cpp
auto h = std2::thread::spawn([](std2::string s) safe { return s.size(); },
                             std2::string("text"));
size_t n = (rel h).join();
```

If a handle is dropped, the thread runs on and its result is dropped when it
ends. A failure is a result like any other: return an `expected`. The result
of a function without one is only that it has ended, for which `thread` is
enough, so `spawn` doesn't accept it.

## 14.2 `atomic` and `atomic_flag`

```cpp
template<class T>
class [[unsafe::send(T~is_send), unsafe::sync(T~is_send)]] atomic {
public:
  constexpr atomic(T t = T()) safe requires(is_clone_v<T>);
  atomic(const atomic^) = delete;
  /* members below */
};

class atomic_flag;
```

An `atomic<T>` is a `T` that threads read and write through shared borrows,
each operation indivisible, as `std::atomic<T>`, which holds it. `T` must be
a type `std::atomic` accepts (trivially copyable) and `is_clone_v<T>`: the
loads hand out copies, so a mutable borrow `U^`, whose copies would alias,
is ruled out. A shared borrow `const U^` is allowed, which makes
`atomic<const U^>` a safe form of Rust's `AtomicPtr`. For the same reason
an `atomic<T>` is `sync` only when `T` is `send`: every thread that shares
it can take a `T` out.

The lifetimes in `T` are invariant, as for a cell (clause 6), because an
`atomic` can be written through a shared borrow.

Every member takes `const self^` and a memory order last, by default
`std::memory_order_seq_cst`.

*Panics:* when a load (`load`, `test`) is given `release` or `acq_rel`, or a
store (`store`, `clear`) `consume`, `acquire` or `acq_rel`, which
`std::atomic` leaves undefined; and when any member is given a value that is
none of the memory orders. *Rust:* the same, for `load` and `store`.

| Member | Effects and result | Rust |
|---|---|---|
| `T load(...)` | The value | `load` |
| `void store(..., T op)` | Replaces the value | `store` |
| `T exchange(..., T op)` | Replaces the value and returns the old one | `swap` |
| `bool compare_exchange_strong(..., T^ expected, T desired)` | If the value equals `*expected`, stores `desired` and returns `true`; otherwise writes the value to `*expected` and returns `false` | `compare_exchange` |
| `bool compare_exchange_weak(...)` | As the strong form, but may fail when the values are equal, so it goes in a loop | `compare_exchange_weak` |
| both, with two memory orders | The first is for a success and the second for a failure, which only loads; it panics if a load can't have the second | `compare_exchange`, `compare_exchange_weak` |
| `T fetch_add(..., T op)`, `fetch_sub`, `fetch_and`, `fetch_or`, `fetch_xor` | Applies the operation and returns the value before it | `fetch_add` and the others |
| `T fetch_max(..., T op)`, `fetch_min` | Stores the greater, or the lesser, of the value and `op`, and returns the value before it | `fetch_max`, `fetch_min` |
| `T add_fetch(..., T op)`, `sub_fetch` | Applies the operation and returns the value after it | |
| `++a`, `a++`, `--a`, `a--` | `add_fetch(1)`, `fetch_add(1)`, `sub_fetch(1)`, `fetch_sub(1)` | |
| `void wait(..., T old)` | Blocks until the value isn't `old`; returns at once if it already isn't. Panics like a load. | |
| `void notify_one()`, `void notify_all()` | Wakes one, or every, thread that waits for the value to change. They take no memory order. | |

The arithmetic members exist when `std::atomic<T>` has them: integers for
all of them, floating-point types for `fetch_add` and `fetch_sub`. Integers
wrap around, also with `-fsafecxx-overflow-panic`. `fetch_max` and `fetch_min`
are for every arithmetic type.

`atomic_flag` is a `bool` with three operations, starting clear:
`bool test_and_set(...)` sets it and returns whether it was already set,
`void clear(...)` clears it and `bool test(...)` reads it.

## 14.3 `arc` and `arc<T>::weak`

```cpp
template<class T+>
class [[unsafe::send(T~is_send && T~is_sync),
        unsafe::sync(T~is_send && T~is_sync)]] arc {
public:
  class weak;
  /* members below */
};
```

`arc` is `rc` (7.3) with atomic counts, so the owners of a value can be on
different threads. It is `send` and `sync` only when `T` is both: a thread
with an `arc` reads the value through a shared borrow, which needs `sync`,
and the last owner, on whichever thread, drops it, which needs `send`. So
`arc<cell<int>>` can't go to another thread; `arc<mutex<int>>` and
`arc<atomic<int>>` can. *Rust:* `Arc<T>` and `sync::Weak<T>`.

| Member | Effects and result | Panics | Rust |
|---|---|---|---|
| `explicit arc(T t)` | Allocates a shared value with one owner | If memory runs out | `Arc::new` |
| `static expected<arc, T> try_new(T t)` | The same, or `.err(t)` if memory runs out | | `Arc::try_new` |
| `arc(const arc^ rhs)` | Another owner of the same value; used by `cpy` | | `clone` |
| `const T^ operator*(const self^)`, `operator->` | The value, for reading only | | `*a` |
| `optional<T^> get_mut(self^)` | The value for writing, if this is the only `arc` and there is no `weak`; otherwise `.none` | | `get_mut` |
| `bool ptr_eq(const self^, const arc^ other)` | Whether both refer to the same value in memory | | `ptr_eq` |
| `expected<T, arc> try_unwrap(self)` | The value, if this is the only `arc`; otherwise `.err` with this `arc`, unchanged. `weak`s don't prevent it: their `upgrade` gives `.none` from then on. | | `try_unwrap` |
| `T^ make_mut(self^)` | The value for writing. If other `arc`s share it, this one first becomes the owner of a copy; if there are only `weak`s, the value moves to a new allocation and they are left without one. Requires `is_clone_v<T>`. | If memory runs out | `make_mut` |
| `optional<T^> try_make_mut(self^)` | As `make_mut`; `.none`, with nothing changed, if memory runs out | | |
| `weak downgrade(const self^)` | A weak reference to the value | | `downgrade` |
| `size_t strong_count(const self^)`, `weak_count(const self^)` | How many `arc`s and `weak`s there are; other threads may change the counts at any moment | | `strong_count`, `weak_count` |

`arc<T>::weak` works as `rc<T>::weak`: `cpy w` makes another, and
`optional<arc<T>> upgrade(const self^)` gives a new owner, or `.none` once
the value has been destroyed. An `upgrade` racing with the drop of the last
`arc` never hands out a value whose destruction has begun.

`arc<T>` implements `cloneable`, `from<T>`, and `equal`, `ordered`,
`hashable` and `display` when `T` does, acting on the value.

`arc<dyn I>` is to `arc` what `rc<dyn I>` is to `rc` (7.3). It is `send` and
`sync` when written as `arc<dyn I + send + sync>`, which requires an object
that is both. *Rust:* `Arc<dyn I + Send + Sync>`.

## 14.4 `mutex`

```cpp
template<class T+>
class [[unsafe::send(T~is_send), unsafe::sync(T~is_send)]] mutex {
public:
  class [[unsafe::send(false), unsafe::sync(T~is_sync)]] lock_guard/(a);
  constexpr mutex() safe requires requires { requires safe(T()); };
  constexpr explicit mutex(T data) noexcept safe;
  mutex(const mutex^) = delete;
  lock_guard lock(const self^) safe;
  optional<lock_guard> try_lock(const self^) safe;
};
```

A `mutex<T>` owns a `T` that is reached only through a guard, and at most
one guard exists at a time. `mutex()` holds `T()`. *Rust:* `Mutex<T>`,
`Mutex::default`.

| Member | Effects and result | Panics | Rust |
|---|---|---|---|
| `lock(const self^)` | Blocks until the mutex is free and returns its guard | If the calling thread already holds the mutex | `lock` |
| `try_lock(const self^)` | The guard if the mutex is free, `.none` otherwise, including when the calling thread holds it | | `try_lock` |

The guard borrows the mutex, so the mutex can't be dropped or relocated
while it is locked, and dropping the guard unlocks it.

| `lock_guard` member | Effects and result | Rust |
|---|---|---|
| `T^ operator*(self^)`, `T^ borrow(self^)` | The value, for writing, for as long as the guard is borrowed | `*g` |
| `const T^ operator*(const self^)`, `const T^ borrow(const self^)` | The value, for reading | `*g` |
| `void wait(self^, const condition_variable^ cv)` | 14.6 | `Condvar::wait` |
| `bool wait_for(self^, const condition_variable^ cv, chrono::duration timeout)` | 14.6 | `Condvar::wait_timeout` |

A guard can't be copied, since each would unlock. A borrow taken from the
guard ends before the guard does, so nothing reads the value after it is
unlocked.

**Locking twice.** `std::mutex` has undefined behavior when a thread locks
one it already holds; Rust leaves it unspecified whether that deadlocks or
panics. std2 records the locks each thread holds and panics, so the mistake
is reported where it happens. `try_lock` returns `.none` instead.

**A forgotten guard.** `forget(m.lock())` leaves the mutex locked for good.
Destroying a locked `std::mutex` is undefined, so destroying the `mutex<T>` then
drops the value but leaves the operating system's lock allocated. A
`shared_mutex` does the same. *Rust:* the same.

## 14.5 `shared_mutex`

```cpp
template<class T+>
class [[unsafe::send(T~is_send), unsafe::sync(T~is_send && T~is_sync)]] shared_mutex {
public:
  class [[unsafe::send(false), unsafe::sync(T~is_sync)]] lock_guard/(a);
  class [[unsafe::send(false), unsafe::sync(T~is_sync)]] shared_lock_guard/(a);
  /* members below */
};
```

A lock with two modes: one writer, or any number of readers. *Rust:*
`RwLock<T>`.

| Member | Effects and result | Panics | Rust |
|---|---|---|---|
| `constexpr shared_mutex()` | A lock holding `T()`, unlocked. Requires that `T()` is safe. | | `RwLock::default` |
| `constexpr explicit shared_mutex(T data)` | A lock holding `data`, unlocked | | `RwLock::new` |
| `lock_guard lock(const self^)` | Blocks until no guard holds the lock and returns the exclusive guard | If the calling thread holds a guard of this lock | `write` |
| `shared_lock_guard lock_shared(const self^)` | Blocks until no exclusive guard holds the lock and returns a shared guard | If the calling thread holds a guard of this lock | `read` |
| `optional<lock_guard> try_lock(const self^)` | The exclusive guard, or `.none` | | `try_write` |
| `optional<shared_lock_guard> try_lock_shared(const self^)` | A shared guard, or `.none` | | `try_read` |

`lock_guard` gives `T^` and `const T^` as `mutex<T>::lock_guard` does;
`shared_lock_guard` gives only `const T^`. A thread holds at most one guard
of a `shared_mutex`, in either mode, because a second could wait for the
first forever. The `try_` forms return `.none` when it would hold two.

## 14.6 `condition_variable`

```cpp
class [[unsafe::send, unsafe::sync]] condition_variable {
public:
  constexpr condition_variable() safe;
  condition_variable(const condition_variable^) = delete;
  void notify_one(const self^) noexcept safe;
  void notify_all(const self^) noexcept safe;
};
```

Threads wait on a condition variable for a condition on data that a `mutex`
protects. A thread waits through the mutex's guard:
`mut guard.wait(cv)` unlocks the mutex, blocks until `cv` is notified, and
locks it again before returning. `wait_for` does the same but gives up
after the timeout, returning `false` if it timed out. A wait can return
without a notification, so it goes in a loop that tests the condition.
`notify_one` wakes one waiting thread and `notify_all` all of them.
*Rust:* `Condvar`.

The wait takes the guard by mutable borrow, so no borrow of the data from
the guard can be held across it, when another thread may change the data.

*Panics:* if one `condition_variable` is waited on with two different
mutexes, as Rust's `Condvar`. Waiting through a `shared_mutex` isn't
provided.

## 14.7 `once_flag` and `call_once`

```cpp
class [[unsafe::send, unsafe::sync]] once_flag {
public:
  constexpr once_flag() safe;
  bool done(const self^) noexcept safe;
};

template<class F>
void call_once(const once_flag^ flag, F f) safe
  requires requires(F g) { requires safe(g()); };
```

`call_once(flag, f)` calls `f()` unless a `call_once` on `flag` has
completed. Threads that call it meanwhile wait for the running call and
then don't call theirs. `f` runs on the calling thread, so it need not be
`send` and may borrow locals. `done` reports whether a call has completed.
*Rust:* `Once::call_once`, `Once::is_completed`.

*Panics:* if `f` calls `call_once` on the same flag, which would otherwise
wait for itself.

## 14.8 `latch`

```cpp
class [[unsafe::send, unsafe::sync]] latch {
public:
  explicit latch(size_t count) safe;
  void count_down(const self^, size_t n = 1) noexcept safe;
  bool try_wait(const self^) noexcept safe;
  void wait(const self^) noexcept safe;
};
```

A counter that threads wait on until it reaches zero, as `std::latch`. It
only counts down. `count_down` lowers the count by `n` and wakes the waiting
threads when it reaches zero; `try_wait` returns whether the count is zero;
`wait` blocks until it is. *Rust:* none; `Barrier` is the nearest.

*Panics:* `count_down`, if `n` is more than the count.

## 14.9 Scoped threads

```cpp
class thread {
public:
  template<class... F+>
  static void scope(F... fs) safe
    requires((F~is_send && ...) && (safe(mut fs()) && ...));
  template<iterator I, class F>
  static void scope_each(I it, F f) safe
    requires(item_type~is_send && F~is_sync &&
             requires(const F g, item_type x) { requires safe(g(rel x)); });
};
```

`thread::scope(f1, f2, ...)` calls each function on a thread of its own and
returns when all of them have returned. Because no thread outlives the
call, the functions may borrow locals: they need not be `/static`, only
`send`. The borrow checker sees them as arguments of one call, so two can
share a borrow only of something that is `sync`, and one that borrows
mutably has its borrow to itself.

```cpp
std2::vector<int> left = /* ... */, right = /* ... */;
int a = 0, b = 0;
std2::thread::scope(
  [l = ^const left, r = ^mut a]() mutable safe { *r = std2::sum(l->iter()); },
  [l = ^const right, r = ^mut b]() mutable safe { *r = std2::sum(l->iter()); });
```

`thread::scope_each(it, f)` calls `f(rel x)` for each item `x` of `it`,
each on a thread of its own, and returns when all have returned. The items
move to their threads, so they must be `send`; `f` is shared by all of
them, so it must be `sync` and callable through a shared borrow. An item
may be a borrow, as from `iter_mut()`, which gives each thread one element.

*Rust:* `thread::scope` with a `spawn` for each function. The scope is a
call, not an object, because an object can be leaked with `forget`, which
would let the threads outlive what they borrow. A scoped thread gives its
result by writing through a borrow it was given.

*Panics:* if a thread can't be started, after the threads that did start
have returned.

## 14.10 Channels

```cpp
template<class T> (sender<T>, receiver<T>) channel() safe;
template<class T> (sender<T>, receiver<T>) channel(size_t capacity) safe;
template<class T> optional<(sender<T>, receiver<T>)> try_channel(size_t capacity) safe;

template<class T>
choice try_send_error {
  full(T),
  closed(T);
};

template<class T>
class sender {
public:
  sender(const sender^) safe;
  expected<(), T> send(const self^, T value) safe;
  expected<(), try_send_error<T>> try_send(const self^, T value) safe;
};

template<class T>
class receiver {
public:
  optional<T> recv(const self^) noexcept safe;
  optional<T> try_recv(const self^) noexcept safe;
  optional<T> recv_for(const self^, chrono::duration timeout) noexcept safe;
  optional<T> next(self^) noexcept safe;
};
```

`try_channel<T>(capacity)` is `channel<T>(capacity)` in an `optional`:
`.none` where that panics, if `capacity` is zero or memory runs out.

`channel<T>()` makes a queue of `T` with a sending and a receiving end.
The sender can be copied, and each copy given to another thread; the
receiver is one. The queue grows without limit; `channel<T>(capacity)` makes
one that holds at most `capacity` values, so that senders that are faster than
the receiver wait for it. *Rust:* `mpsc::channel`, `mpsc::sync_channel`,
`Sender` and `SyncSender`, `Receiver`.

*Panics:* if `capacity` is zero. Rust's `sync_channel(0)`, where a sender
waits for the receiver to take its value, isn't provided.

| Member | Effects and result | Rust |
|---|---|---|
| `send(value)` | Puts `value` at the back of the queue, first waiting for room if the channel has a capacity; if the receiver has been dropped, before or during the wait, gives `value` back as the error | `send` |
| `try_send(value)` | As `send` without waiting: gives `value` back as `.full` if there is no room and as `.closed` if the receiver has been dropped | `try_send` |
| `recv()` | The value at the front, waiting for one; `.none` once every sender is gone and the queue is empty | `recv` |
| `try_recv()` | The value at the front if there is one now | `try_recv` |
| `recv_for(d)` | As `recv`, giving up with `.none` after `d` | `recv_timeout` |
| `next()` | `recv()`, so that the receiver is an iterator | `iter`, `into_iter` |

The receiver implements `iterator` and `make_iter` by value, so
`for (T x : rel rx)` receives until every sender is gone. Values still in
the queue when the receiver is dropped are dropped with it.

```cpp
auto ch = std2::channel<int>();
std2::sender<int> tx = rel ch.0;
std2::receiver<int> rx = rel ch.1;
std2::thread t([t = cpy tx]() safe { t.send(1).or_panic(); });
drp tx;
for (int x : rel rx) { }   // ends once the thread's sender is gone
(rel t).join();
```

## 14.11 `once_lock` and `lazy_lock`

```cpp
template<class T+>
class once_lock {
public:
  constexpr once_lock() safe;
  optional<const T^> get(const self^) noexcept safe;
  expected<(), T> set(const self^, T value) safe;
  template<class F> const T^ get_or_init(const self^, F f) safe
    requires requires(F g) { requires safe(g()); };
  optional<T^> get_mut(self^) noexcept safe;
  optional<T> take(self^) noexcept safe;
};

template<class T+, class F+ = T (*)() safe>
class lazy_lock {
public:
  constexpr explicit lazy_lock(F f) safe;
  const T^ get(const self^) safe;
  const T^ operator*(const self^) safe;
};
```

A `once_lock` holds a value that is set at most once, by whichever thread
gets there first, and read by any thread after that; it is never changed
while shared. `get` gives the value if it is set. `set` sets it if it
isn't, and otherwise gives `value` back as the error. `get_or_init` gives
the value, setting it first to `f()` if it isn't set; threads that call it
meanwhile wait for that call and don't call theirs. `get_mut` and `take`
need a mutable borrow, which no other thread can hold. *Rust:* `OnceLock`.

A `lazy_lock` computes its value with `f` the first time `get` or `*` is
used, as `get_or_init(f)`. The class template argument is deduced from
`f`: `lazy_lock config([]() safe { return load(); });`, then
`config.get()->n`. *Rust:* `LazyLock`.

*Panics:* `get_or_init`, if `f` calls `get_or_init` on the same lock, and a
`lazy_lock` whose function uses the same `lazy_lock`, which would wait for
themselves.

## 14.12 `barrier`

```cpp
class [[unsafe::send, unsafe::sync]] barrier {
public:
  explicit barrier(size_t n) safe;
  bool wait(const self^) noexcept safe;
};
```

Threads wait at a barrier until `n` of them have arrived, and then go on
together; it can then be used again. `wait` returns `true` in one of each
group, the leader, which is the last to arrive. With `n` of zero or one,
every call returns at once as the leader. *Rust:* `Barrier`;
`std::barrier` without a completion function.

## 14.13 `semaphore`

```cpp
class [[unsafe::send, unsafe::sync]] semaphore {
public:
  explicit semaphore(size_t permits) safe;
  void acquire(const self^) noexcept safe;
  bool try_acquire(const self^) noexcept safe;
  bool try_acquire_for(const self^, chrono::duration timeout) noexcept safe;
  void release(const self^, size_t n = 1) noexcept safe;
};
```

A count of permits that threads take and give back, to limit how many do
something at once, as `std::counting_semaphore`. `acquire` takes a permit,
waiting for one; `try_acquire` takes one if there is one now, and
`try_acquire_for` gives up after the timeout, both returning whether they took
one. `release` adds `n` permits; the thread that adds them need not have taken
any. *Rust:* none in the standard library.

*Panics:* `release`, if the count would pass the largest `size_t`.

## 14.14 `local_key`

```cpp
template<class T+>
class local_key {
public:
  constexpr explicit local_key(T (*make)() safe) noexcept safe;
  local_key(const local_key^) = delete;
  template<class F> auto with(const self^, F f) safe
    requires requires(F g, const T^ x) { requires safe(mut g(x)); };
};
```

A value that each thread has its own of. The key is declared `thread_local`
and `const`, with a function without captures that makes the value:

```cpp
thread_local const std2::local_key<std2::cell<int>> depth(
    []() safe { return std2::cell<int>(0); });

int deeper() safe {
  return depth.with([](const std2::cell<int>^ d) safe {
    d->set(d->get() + 1);
    return d->get();
  });
}
```

`with(f)` calls `f` with a shared borrow of this thread's value and gives what
`f` returns; the first time in each thread it makes the value. The borrow ends
with the call, so it can't reach another thread. To change the value, make it
a `cell` or `ref_cell`. The value is destroyed when its thread ends. *Rust:*
`thread_local!`, `LocalKey::with`.

*Panics:* if the function that makes the value uses the key, and if the value
has been destroyed, which a destructor of another `thread_local` object can
find. Safe code can't name a `thread_local` variable of a type with a
destructor directly; a type without one, such as `cell<int>`, needs no
`local_key` when its initializer is a constant.

## 14.15 What is not provided

- **`JoinHandle::join`'s `Result`**, since a panic ends the program.
- **`select`** over several receivers, and a receiver that several threads
  share.
- **`future` and `promise`.** A `join_handle` or a channel does their job.

# 15 Formatting

`<std2/format.h>` formats with `std::format`'s syntax and engine behind a
safe interface: Rust's `format!` and `println!`, with C++'s `{:>8.2f}`
specifications.

```cpp
std2::string s = std2::format("{} of {:>5.2f}", count, ratio);
std2::println("{}: {}", name, value);
```

## 15.1 `format` and the print forms

```cpp
template<class... Args>
string format(format_string<std::type_identity_t<Args>...> fmt, const Args^... args) safe;
template<class... Args>
optional<string> try_format(format_string<std::type_identity_t<Args>...> fmt, const Args^... args) safe;

template<class First, class... Rest>
void print(format_string<std::type_identity_t<First>, std::type_identity_t<Rest>...> fmt,
           const First^ first, const Rest^... rest) safe;
// println, eprint and eprintln likewise
```

`format` returns the text `fmt` describes, with each replacement field
(`{}`, `{0}`, `{:x}`) replaced by an argument formatted as its specification
says; `{{` and `}}` are literal braces. The arguments are borrowed, never
moved or copied: an argument written as a value is borrowed shared, as for
any `const T^` parameter.

`try_format` returns the same text in an `optional`, and `.none` where
`format` panics: if memory runs out for the text, or for a bad width or
precision from an argument. The text of an argument that implements
`display` comes from its `try_fmt` (11), so its running out of memory is
reported too. Two cases remain. A type that leaves `try_fmt` as the default
has nothing to report with, and panics as its `fmt` does. And `std::format`
reports running out of memory with an exception, so in a program compiled
without exceptions the standard library ends the program there, and a
`try_fmt` that returns false panics.

`print` writes `format`'s text to standard output and `eprint` to standard
error; the `ln` forms add a line feed. They take at least one argument, so
that `println("text")` with no arguments remains the `println` of a string
view, which writes the text as it is and doesn't treat braces as fields.

The result is text in UTF-8 (9.1). The bytes `std::format` writes are
decoded as `string_from_utf8_lossy` decodes them (9.5), so a part that
isn't well-formed UTF-8 becomes U+FFFD: a `char` above 0x7F given as an
argument, or the bytes of a `std::string` that aren't UTF-8.

*Panics:* if memory runs out; before C++26, if a width or precision taken
from an argument (`{:{}}`) isn't an integer (15.2). Formatting can't
otherwise fail: the format string was checked against the argument types
when the call was compiled.

## 15.2 `format_string`

```cpp
template<class... Args>
class format_string {
public:
  template<std::size_t N>
  consteval format_string(const char (&text)[N]) safe;
  const char* data(self) noexcept safe;
  std::size_t size(self) noexcept safe;
};
```

A format string checked against the argument types `Args`. The constructor
is `consteval`, so the format string must be a literal (or another
constant expression), and the call doesn't compile when the format string
is malformed, names an argument that doesn't exist, has fewer arguments
than fields, or gives an argument a specification its type doesn't take
(`{:d}` for a string). The check is `std::format_string`'s, over the types
of 15.3. A format string chosen at run time isn't supported, as in Rust.

The one property the check depends on the standard library for is the type
of an argument used as a width or precision (`{:{}}`, `{:.{}}`): from C++26
a non-integer one doesn't compile; before C++26 the standard library finds
it when formatting, and `format` panics.

## 15.3 Which arguments can be formatted

An argument's type is the type under any borrows: a `const int^`, or a
`const int^ const^`, formats as the `int` it borrows, with every
specification an `int` takes. The argument types are:

| Type | Formatted by | Specifications |
|---|---|---|
| Arithmetic types other than `char8_t`, `char16_t`, `char32_t` and `wchar_t`; `bool`; `char` | `std::format`, as it formats them | all of `std::format`'s for the type: `{:x}`, `{:08.3f}`, `{:c}` |
| `std::string` | `std::format` | a string's |
| `const void*`, `void*`, `std::nullptr_t` | `std::format`, as an address | a pointer's |
| Any other type that implements `display` | the text its `fmt` writes (11) | a string's: fill, alignment, width and precision |

This makes `char32_t` print as the character, encoded in UTF-8, and a
`char32_t` that isn't a Unicode scalar value print as U+FFFD; `char8_t`,
`char16_t` and `wchar_t` print as numbers, as their `display` does (11.2).
std2's strings and views, `box`, `rc` and `arc` of a displayable type, and
every class that implements `display` print through `display`, and so do
containers, `optional`, `expected`, pairs and tuples of what does (11.2).

Every other type is rejected when the call is compiled, with the message
"an argument of std2::format must be a number, bool, char, std::string or
pointer value, or implement std2::display". That includes:

- `std::string_view`, `std::span`, `const char*` and `char*`, and the
  other `std` views. `std::format` reads through the pointers in them, and
  safe code can hold one that dangles: `to_std_view` (16.1) makes a
  `std::string_view` that outlives the string it views. Converting to a
  std2 view (`from_std` on a `std::string` the caller owns) or printing a
  `std2::string_view` is the safe form.
- `std` containers and ranges, and types that have only a
  `std::formatter`. A legacy formatter is unchecked code and can't be
  called from safe code without an `unsafe` block; implementing `display`
  makes the type printable.

A pointer value prints as its address, which is safe because the pointer
isn't followed.

## 15.4 `std::format` of std2 types

```cpp
template<class T> requires(impl<T, std2::display> && !std::is_arithmetic_v<T>)
struct std::formatter<T, char>;
```

Ordinary C++ code that calls `std::format` directly can format a std2 type
that implements `display`, with a string's specification, as 15.3 does.

## 15.5 Differences from Rust

- Specifications are C++'s (`{:>8.2f}`, `{:#x}`), not Rust's; most are
  spelled the same.
- There is no `{:?}`, since there is no `Debug` (11.4): `{}` prints a
  container. There are no named
  arguments (`{name}`), which `std::format` doesn't have.
- A width or precision taken from an argument (`{:{}}`) is a positional
  argument that must be an integer, as in `std::format`, not Rust's `{:1$}`
  or `{:width$}`.
- `write!` into an existing string is `out.append(format(...).str())`.

# 16 Interoperation with `std`

`<std2/interop.h>` converts between std2 types and the `std` types that
existing code passes around. The conversions are free functions: `from_std`
into std2, `to_std` out of it.

A `std` object is a legacy object: its destructor isn't `safe`, so in safe
code it is declared inside an `unsafe` block, and calling its members is
unsafe. The conversions are the boundary. Code that is being migrated
converts once where a `std` value enters, works on the std2 value in safe
code, and converts back where a `std` value is needed.

The rule for safety follows from lifetimes. A `std` type with no lifetime
(`std::string_view`, `std::span`) can be **made** from a std2 value in safe
code, as a raw pointer can, because using it is unsafe. Converting one
**into** std2 isn't safe: nothing shows that what it points to still
exists, and a `std::string_view` made by `to_std_view` outlives the std2
string it views. A borrow of a `std` object that owns its contents
(`const std::string^`) is valid for as long as the borrow, so converting it
is safe.

## 16.1 Text

```cpp
template<class CharT>
optional<basic_string<CharT>> from_std(const std::basic_string<CharT>^ s);
template<class CharT>
optional<basic_string<CharT>> from_std(std::basic_string_view<CharT> s);       // not safe
template<class CharT> requires(sizeof(CharT) == 1)
basic_string<CharT> from_std_lossy(const std::basic_string<CharT>^ s);

template<class CharT>
std::basic_string<CharT> to_std(const basic_string<CharT>^ s);
template<class CharT>
std::basic_string<CharT> to_std(basic_string_view<CharT> s);
template<class CharT>
std::basic_string_view<CharT> to_std_view(basic_string_view<CharT> s);

void println(const std::string^ s);
```

A std2 string always holds well-formed UTF (9.1); a `std::basic_string`
holds any code units. So converting into std2 checks the text, and
converting out never fails.

| Function | Effects and result | Rust |
|---|---|---|
| `from_std(const std::basic_string<CharT>^ s)` | A copy of the text if it is well-formed UTF of `CharT`'s encoding, otherwise `.none` | `String::from_utf8(v.clone()).ok()` |
| `from_std(std::basic_string_view<CharT> s)` | The same, from a view. Not `safe`. *Precondition:* the viewed characters are alive and not being written. | `str::from_utf8(slice::from_raw_parts(..))` |
| `from_std_lossy(const std::basic_string<CharT>^ s)` | A copy with each ill-formed part replaced by U+FFFD, as `string_from_utf8_lossy` (9.5). UTF-8 only. | `String::from_utf8_lossy` |
| `to_std(const basic_string<CharT>^ s)`, `to_std(basic_string_view<CharT> s)` | A `std::basic_string` holding a copy of the text | `s.as_bytes().to_vec()` |
| `to_std_view(basic_string_view<CharT> s)` | A `std::basic_string_view` of the same characters. It must not be used after the text is changed or destroyed. | `str::as_ptr`, `len` |
| `println(const std::string^ s)` | Writes all of `s`'s bytes, including any null bytes, and a line feed | |

`CharT` is any of `char`, `char8_t`, `char16_t`, `char32_t` and `wchar_t`,
as for `basic_string` (9.4).

## 16.2 Vectors

```cpp
template<class T> vector<T> from_std(std::vector<T>^ v);
template<class T> std::vector<T> to_std(vector<T> v);
```

| Function | Effects and result | Rust |
|---|---|---|
| `from_std(std::vector<T>^ v)` | A std2 vector of `v`'s elements in order, moved with `T`'s move constructor. `v` is left empty, with its capacity. | `mem::take(v)` |
| `to_std(vector<T> v)` | Consumes `v` and returns a `std::vector` of its elements in order, moved with `T`'s move constructor | |

`std::vector` requires its elements to be move-constructible. A type that
only relocates, such as a std2 container or `box`, has no move constructor,
so it can't be the element type of a `std::vector`; convert the elements
one at a time instead. Both functions are `safe` only when the move constructor
of `T` is, or `T` is trivially copyable.

## 16.3 Spans

```cpp
template<class T> std::span<const T> to_std(const [T; dyn]^ s);
template<class T> std::span<T> to_std([T; dyn]^ s);

template<class T> auto from_std/(a)(std::span<const T> s) -> const [T; dyn]^/a;   // not safe
template<class T> auto from_std/(a)(std::span<T> s) -> [T; dyn]^/a;               // not safe
```

`to_std` gives a `std::span` of a slice's elements. It must not be used
after the elements are moved or destroyed, or while a mutable borrow of them
is in use elsewhere. `from_std` gives a slice of a span's elements, borrowed
for `/a`. It is not `safe`, for the reasons `slice_from_raw_parts` (8.2)
isn't, and has the same preconditions. *Rust:* `as_ptr`, `len` and
`slice::from_raw_parts`.

## 16.4 What is not converted

`std::unique_ptr<T>` and `box<T>` aren't converted, because both own a
single allocation but only `box` can't be null, and a `std::unique_ptr`
from a std2 program would be freed by `std`'s deleter. Move the value out
and construct the other. `std::optional`, `std::map` and the other
containers aren't converted yet; move their elements across one at a time.

# Annex A: Rust to std2

| Rust | std2 |
|---|---|
| `Option<T>` | `optional<T>` |
| `Result<T, E>` | `expected<T, E>` |
| `Box<T>` | `box<T>` |
| `Option<Box<T>>` | `unique_ptr<T>` |
| `Rc<T>`, `Weak<T>` | `rc<T>`, `rc<T>::weak` |
| `Arc<T>` | `arc<T>` |
| `Cell<T>`, `RefCell<T>`, `UnsafeCell<T>` | `cell<T>`, `ref_cell<T>`, `unsafe_cell<T>` |
| `Mutex<T>`, `RwLock<T>` | `mutex<T>`, `shared_mutex<T>` |
| `String`, `&str`, `&'static str` | `string`, `str` (`string_view`), `string_constant<char>` |
| `Vec<T>`, `VecDeque<T>` | `vector<T>`, `deque<T>` |
| `BTreeMap<K, V>`, `BTreeSet<T>` | `map<K, V>`, `set<T>` |
| `HashMap<K, V>`, `HashSet<T>` | `unordered_map<K, V>`, `unordered_set<T>` |
| `BinaryHeap<T>` | `priority_queue<T>` (`binary_heap<T>`) |
| `ManuallyDrop<T>`, `mem::forget` | `manually_drop<T>`, `forget` |
| `mem::swap`, `mem::replace` | `swap`, `replace` |
| `Clone`, `PartialEq`/`Eq`, `PartialOrd`/`Ord`, `Hash`, `Display`, `Default`, `Error` | `cloneable`, `equal`, `ordered`, `hashable`, `display`, `default_value`, `error` |
| `Iterator`, `IntoIterator` | `iterator`, `make_iter` |
| `DoubleEndedIterator::next_back`, `rev` | `next_back`, `views::reverse` |
| `it.map(f)`, `filter`, `flat_map`, `flatten`, `peekable`, `scan`, `step_by` | `views::transform(it, f)`, `filter`, `flat_map`, `join`, `peekable`, `scan`, `stride` |
| `take_while`, `skip_while` | `views::take_while`, `views::drop_while` |
| `find`, `position`, `min`, `max`, `min_by_key`, `sum`, `product` | `find_if`, `position`, `min`, `max`, `min_by_key`, `sum`, `product` |
| `collect::<C>()` | `to<C>(it)`, `to<std2::vector>(it)` |
| `Send`, `Sync` | `send`, `sync` |
| `thread::spawn`, `JoinHandle<()>` | `thread` |
| `thread::spawn`, `JoinHandle<T>` | `thread::spawn`, `join_handle<T>` |
| `thread_local!`, `LocalKey<T>` | `thread_local const local_key<T>` |
| `thread::scope` | `thread::scope`, `thread::scope_each` |
| `mpsc::channel`, `mpsc::sync_channel`, `Sender`, `Receiver` | `channel()`, `channel(capacity)`, `sender`, `receiver` |
| `OnceLock<T>`, `LazyLock<T>`, `Barrier` | `once_lock<T>`, `lazy_lock<T>`, `barrier` |
| `format!`, `println!` | `format`, `println` |
| `first..last`, `iter::repeat`, `iter::once`, `iter::empty` | `views::iota(first, last)`, `views::repeat`, `views::single`, `views::empty` |
| `env::args`, `env::var`, `process::exit` | `args`, `env_var`, `exit` |
| `Duration`, `Instant`, `SystemTime` | `chrono::duration`, `chrono::time_point<steady_clock>`, `chrono::time_point<system_clock>` |
| `fs::File`, `io::stdin().read_line` | `file`, `read_line` |
| `io::Error` | an `errno` value, and `io_error` to describe it |
| `std::fs`, `std::path` | `std2::filesystem`, with paths as `string_view` |
| `Box<dyn Fn(A) -> R>`, `Box<dyn FnMut(A) -> R>` | `function<R(A) const>`, `function<R(A)>`; `send_function` with `+ Send` |
| `Borrow<Q>`, for looking up a key | `key_view<K>` |
