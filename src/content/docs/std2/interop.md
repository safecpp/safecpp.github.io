---
title: 'Conversions to and from std'
description: 'Functions that turn std2 strings, vectors and slices into those of std, and back.'
---

Functions that turn std2 strings, vectors and slices into those of `std`, and
back.

```cpp
#include <std2/interop.h>  // also part of <std2.h>
```

Use these where code that is written in Safe C++ meets code that isn't. Convert
a `std` value once where it comes in, work with the std2 value, and convert back
where the old code needs it.

Objects of `std` can be used in safe code only inside `unsafe` blocks, because
their functions and destructors aren't marked `safe`. That is why the examples
declare them there. A variable declared directly in an `unsafe` block stays in
scope after it.

The conversions copy the text or move the elements, except those that give a
`std::string_view` or a `std::span`. Those two only point to the original.
Nothing stops a program from using them after the original is gone, so using them
is unsafe, and converting them back to std2 is too.

There are no conversions for `std::unique_ptr`, `std::optional`, `std::map` and
the other containers. Move their contents across one at a time.

## From `std`

### `from_std`

```cpp
template<class CharT>
optional<basic_string<CharT>> from_std(const std::basic_string<CharT>^ s) safe;
template<class CharT>
optional<basic_string<CharT>> from_std(std::basic_string_view<CharT> s);  // not safe
template<class T>
vector<T> from_std(std::vector<T>^ v) safe(/* T's move constructor is safe */);
template<class T>
auto from_std/(a)(std::span<const T> s) -> const [T; dyn]^/a;             // not safe
template<class T>
auto from_std/(a)(std::span<T> s) -> [T; dyn]^/a;                         // not safe
```

Makes a std2 value from a `std` one. What happens depends on the type.

**From a `std::string`**, it returns a copy of the text. A std2 string always
holds valid Unicode and a `std::string` may not, so the result is an `optional`.
It is `.none` if the text isn't valid. `std::u8string`, `std::u16string`,
`std::u32string` and `std::wstring` work the same way.

- **Rust:** `String::from_utf8`

```cpp
unsafe {
  std::string good("caf\u00e9");
  std::string bad("\xff");
}
string text = from_std(^const good).or_panic();
assert(text == "caf\u00e9");
assert(from_std(^const bad).is_none());
```

**From a `std::string_view`**, it does the same, but it isn't `safe`. The program
has to know that the text still exists and that nothing is writing to it.

- **Rust:** `str::from_utf8(slice::from_raw_parts(p, n))`

```cpp
unsafe {
  std::string_view view = "abc";
  string text = from_std(view).or_panic();  // the literal is always there
}
assert(text == "abc");
```

**From a `std::vector`**, it moves the elements into a std2 vector. The
`std::vector` is given as a mutable borrow and is empty afterwards. If moving a
`T` isn't `safe`, neither is the call.

- **Rust:** `mem::take`

```cpp
unsafe { std::vector<int> old = {1, 2, 3}; }
vector<int> v = from_std(^old);
assert((v == vector<int>{1, 2, 3}));
unsafe { assert(old.empty()); }
```

**From a `std::span`**, it returns a slice of the same elements, without copying.
It isn't `safe`. The program has to know that the elements exist for as long as
the slice is used, and that nothing else writes to them. If the slice is mutable,
nothing else may read them either.

- **Rust:** `slice::from_raw_parts`

```cpp
vector<int> v = {1, 2, 3};
std::span<const int> view = to_std(v.slice());
unsafe { const [int; dyn]^ s = from_std(view); }  // 'v' is still there
assert((*s)~length == 3 && s[2] == 3);
```

### `from_std_lossy`

```cpp
template<class CharT>
  requires(sizeof(CharT) == 1)
basic_string<CharT> from_std_lossy(const std::basic_string<CharT>^ s) safe;
```

Returns a copy of the text, with the replacement character U+FFFD in place of
each part that isn't valid. It never fails, so it suits text that is only shown,
such as a message. It works for `std::string` and `std::u8string`.

- **Rust:** `String::from_utf8_lossy`

```cpp
unsafe { std::string bytes("a\xff" "b"); }
assert(from_std_lossy(^const bytes) == "a\ufffdb");
```

## To `std`

### `to_std`

```cpp
template<class CharT>
std::basic_string<CharT> to_std(const basic_string<CharT>^ s) safe;
template<class CharT>
std::basic_string<CharT> to_std(basic_string_view<CharT> s) safe;
template<class T>
std::vector<T> to_std(vector<T> v) safe(/* T's move constructor is safe */);
template<class T>
std::span<const T> to_std(const [T; dyn]^ s) safe;
template<class T>
std::span<T> to_std([T; dyn]^ s) safe;
```

Makes a `std` value from a std2 one.

**From a string or a string view**, it returns a `std::string` with a copy of the
text.

- **Rust:** `s.as_bytes().to_vec()`

```cpp
string name("Ada");
unsafe {
  std::string whole = to_std(^const name);
  std::string start = to_std(name.str().substr(0, 2));
  assert(whole == "Ada" && start == "Ad");
}
```

**From a vector**, it uses up the vector and moves its elements into a
`std::vector`. A `std::vector` needs elements with a move constructor. The
containers of std2 and `box` have none, so a vector of those can't be converted
as a whole.

```cpp
vector<int> v = {1, 2, 3};
unsafe {
  std::vector<int> old = to_std(rel v);
  assert(old.size() == 3 && old[2] == 3);
}
```

**From a slice**, it returns a `std::span` of the same elements, without copying.
The span must not be used after the elements are gone or have moved. While a
mutable borrow of them is in use elsewhere, it must not be used either.

- **Rust:** `as_ptr` and `len`

```cpp
vector<int> v = {1, 2, 3};
std::span<int> all = to_std(mut v.slice());
unsafe { all[0] = 10; }
assert(v[0] == 10);
```

### `to_std_view`

```cpp
template<class CharT>
std::basic_string_view<CharT> to_std_view(basic_string_view<CharT> s) safe;
```

Returns a `std::string_view` of the same text, without copying it. It must not be
used after the text is changed or destroyed. Use it to pass text to a function
that only reads it during the call.

- **Rust:** `as_ptr` and `len`

```cpp
string name("Ada");
std::string_view view = to_std_view(name.str());
unsafe { assert(view == "Ada"); }  // 'name' is still there
```

## Printing

### `println`

```cpp
void println(const std::string^ s) noexcept safe;
```

Prints a `std::string` and a line feed. It writes the bytes as they are, without
checking that they are valid text.

```cpp
unsafe { std::string line("from std"); }
println(^const line);  // prints "from std"
```
