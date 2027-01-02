---
title: 'string'
description: 'Text that owns its memory and can grow.'
---

Text that owns its memory and can grow.

```cpp
template<class CharT> class basic_string;

using string = basic_string<char>;
using wstring = basic_string<wchar_t>;
using u8string = basic_string<char8_t>;
using u16string = basic_string<char16_t>;
using u32string = basic_string<char32_t>;
```

Use a `string` to keep or build text, and a `string_view` to read it. Its capacity
at least doubles when it fills, so adding to the end is quick on average. It is
Rust's `String` and `std::string`.

Differences from `std::string`:

- The text is always well-formed UTF, which is UTF-8 in a `string`. An operation
  that would break that panics.
- Sizes and positions count code units, which are bytes in a `string`. Many
  characters have more than one.
- Making a string from a literal is explicit, because it allocates: write
  `string s("text")`, not `string s = "text"`.
- There is no `operator[]`, and no null character at the end.

In the declarations below, `value_type` is `CharT`, and `size_type` is
`std::size_t`.

## Making a string

### `basic_string`

```cpp
constexpr basic_string() safe;
explicit basic_string(string_constant<value_type> sc) safe;
explicit basic_string(basic_string_view<value_type> sv) safe;
explicit basic_string(const [value_type; dyn]^ init) safe;
basic_string(const basic_string^ rhs) safe;
```

Makes an empty string, or one with a copy of a literal, of a view, of a slice of code
units, or of another string. An empty string allocates nothing. A copy of a string
is written `cpy s`.

- **Panics:** if the code units of a slice aren't well-formed UTF
- **Rust:** `String::new()`, `String::from("text")`, `s.clone()`

```cpp
string empty;
string s("text");
string_view view = "a view";
string from_view(view);
vector<char> bytes = {'o', 'k'};
string from_bytes(bytes.slice());
string copy = cpy s;
mut copy.append("!");
assert(empty.empty() && from_view == "a view" && from_bytes == "ok");
assert(s == "text" && copy == "text!");
```

## Size and contents

### `str`

```cpp
basic_string_view<value_type> str(const self^) noexcept safe;
```

Gives a view of the text. The string can't be changed while the view is in use. A
view has some members that a string hasn't, such as `split`, `lines` and `chars`, so
call them as `s.str().split(",")`.

- **Rust:** `as_str`

```cpp
string s("one two");
string_view v = s.str();
assert(v.split_once(" ").or_panic().second == "two");
```

### `operator basic_string_view`

```cpp
operator basic_string_view<value_type>(const self^) noexcept safe;
```

Converts to a view without being asked, so that a string can be given to a function
that takes a `string_view`.

- **Rust:** `&s`

```cpp
std::size_t count_spaces(string_view text) safe {
  std::size_t n = 0;
  for (char c : *text.slice())
    if (c == ' ') ++n;
  return n;
}
```

```cpp
string s("a b c");
assert(count_spaces(s) == 2);
```

### `slice`

```cpp
const [value_type; dyn]^ slice(const self^) noexcept safe;
```

Gives the code units as a slice, for reading.

- **Rust:** `as_bytes`

```cpp
string s("abc");
assert(s.slice()[1] == 'b');
```

### `data`

```cpp
const value_type* data(const self^) noexcept safe;
```

Returns a pointer to the text, for calling C functions together with `size`. There is
no null character after the text. The pointer is null if the string has never
allocated. Using it is unsafe.

- **Rust:** `as_ptr`

```cpp
string s("abc");
const char* p = s.data();
unsafe { assert(p[2] == 'c'); }  // p[3] is out of bounds
```

### `size`

```cpp
size_type size(const self^) noexcept safe;
```

Returns the length in code units, not in characters.

- **Rust:** `len`

```cpp
assert(string("abc").size() == 3);
assert(string("é").size() == 2);  // one character, two bytes
```

### `capacity`

```cpp
size_type capacity(const self^) noexcept safe;
```

Returns how many code units the string can hold before it allocates again.

- **Rust:** `capacity`

```cpp
string s;
assert(s.capacity() == 0);
mut s.append("abc");
assert(s.capacity() >= 3);
```

### `empty`

```cpp
[[nodiscard]] bool empty(const self^) noexcept safe;
```

Returns whether there is no text.

- **Rust:** `is_empty`

```cpp
string s;
assert(s.empty());
mut s.append("a");
assert(!s.empty());
```

## Comparing

### `operator==`

```cpp
bool operator==(const self^, const basic_string^ rhs) noexcept safe;
bool operator==(const self^, basic_string_view<value_type> rhs) noexcept safe;
```

Returns whether both have the same text. `!=` works too. The other side can be a
string, a view or a literal.

- **Rust:** `==`

```cpp
string a("abc");
string b("abc");
assert(a == b);
assert(a == "abc");
assert(a != "abd");
```

### `operator<`, `>`, `<=`, `>=`

```cpp
bool operator<(const self^, const basic_string^ rhs) noexcept safe;
bool operator>(const self^, const basic_string^ rhs) noexcept safe;
```

Compares two strings in dictionary order by the numbers of the code units, so capitals
come before small letters. `compare` tells all three cases apart in one call.

- **Rust:** `<`, `>`, `<=`, `>=`

```cpp
string a("apple");
string b("pear");
assert(a < b && b >= a);
```

### `compare`

```cpp
int compare(const self^, const basic_string^ rhs) noexcept safe;
```

Compares in the same order, in one call. The result is negative if this string comes
first, zero if they are equal, and positive if `rhs` comes first.

- **Rust:** `cmp`

```cpp
string a("a");
string b("b");
assert(a.compare(b) < 0);
assert(a.compare(a) == 0);
assert(b.compare(a) > 0);
```

## Searching

These do the same as the members of `string_view` with these names. They return a
position, or `npos` if there is nothing to find. `pos` is where they start.

### `npos`

```cpp
static constexpr size_type npos = size_type(-1);
```

The result that means "not found".

- **Rust:** `None`

```cpp
string s("abc");
assert(s.find("x") == string::npos);
```

### `find`

```cpp
size_type find(const self^, basic_string_view<value_type> needle,
               size_type pos = 0) noexcept safe;
size_type find(const self^, value_type c, size_type pos = 0) noexcept safe;
```

Returns where `needle`, or the code unit `c`, first occurs at or after `pos`.

- **Rust:** `find`

```cpp
string s("one two one");
assert(s.find("one") == 0);
assert(s.find("one", 1) == 8);
assert(s.find('t') == 4);
```

### `rfind`

```cpp
size_type rfind(const self^, basic_string_view<value_type> needle) noexcept safe;
```

Returns where the last occurrence of `needle` starts.

- **Rust:** `rfind`

```cpp
string s("one two one");
assert(s.rfind("one") == 8);
```

### `contains`

```cpp
bool contains(const self^, basic_string_view<value_type> needle) noexcept safe;
```

Returns whether `needle` occurs in the text.

- **Rust:** `contains`

```cpp
string s("one two");
assert(s.contains("two"));
assert(!s.contains("three"));
```

### `starts_with`

```cpp
bool starts_with(const self^, basic_string_view<value_type> prefix) noexcept safe;
```

Returns whether the text starts with `prefix`.

- **Rust:** `starts_with`

```cpp
string s("https://example.com");
assert(s.starts_with("https://"));
```

### `ends_with`

```cpp
bool ends_with(const self^, basic_string_view<value_type> suffix) noexcept safe;
```

Returns whether the text ends with `suffix`.

- **Rust:** `ends_with`

```cpp
string s("notes.txt");
assert(s.ends_with(".txt"));
```

### `find_first_of`

```cpp
size_type find_first_of(const self^, basic_string_view<value_type> set,
                        size_type pos = 0) noexcept safe;
```

Returns where the first code unit that is one of those in `set` is. Use only ASCII
characters in `set`, here and in the next three: a longer character counts as
several separate code units.

- **Rust:** `find(|c| set.contains(c))`

```cpp
string s("a+b-c");
assert(s.find_first_of("+-") == 1);
assert(s.find_first_of("+-", 2) == 3);
```

### `find_last_of`

```cpp
size_type find_last_of(const self^, basic_string_view<value_type> set) noexcept safe;
```

Returns where the last code unit that is one of those in `set` is.

- **Rust:** `rfind(|c| set.contains(c))`

```cpp
string s("a+b-c");
assert(s.find_last_of("+-") == 3);
```

### `find_first_not_of`

```cpp
size_type find_first_not_of(const self^, basic_string_view<value_type> set,
                            size_type pos = 0) noexcept safe;
```

Returns where the first code unit that is none of those in `set` is.

- **Rust:** `find(|c| !set.contains(c))`

```cpp
string s("007");
assert(s.find_first_not_of("0") == 2);
```

### `find_last_not_of`

```cpp
size_type find_last_not_of(const self^, basic_string_view<value_type> set) noexcept safe;
```

Returns where the last code unit that is none of those in `set` is.

- **Rust:** `rfind(|c| !set.contains(c))`

```cpp
string s("1.500");
assert(s.find_last_not_of("0") == 2);
```

### `is_ascii`

```cpp
bool is_ascii(const self^) noexcept safe;
```

Returns whether every character is an ASCII one.

- **Rust:** `is_ascii`

```cpp
assert(string("cafe").is_ascii());
assert(!string("café").is_ascii());
```

## Taking a part

These return a view of the string's own text, so nothing is copied. Make a `string`
from the view to keep the part after the string changes.

### `substr`

```cpp
[[nodiscard]] basic_string_view<value_type> substr(const self^, size_type pos,
                                                   size_type n = size_type(-1)) safe;
```

Returns the `n` code units from `pos` on, or fewer if the text ends before that.

- **Panics:** if `pos > size()`, or if either end is inside a character
- **Rust:** `&s[pos..pos + n]`

```cpp
string s("one two");
assert(s.substr(4) == "two");
assert(s.substr(0, 3) == "one");
```

### `checked_substr`

```cpp
[[nodiscard]] optional<basic_string_view<value_type>> checked_substr(
    const self^, size_type pos, size_type n = size_type(-1)) noexcept safe;
```

Returns what `substr` returns, or `.none` where `substr` panics: if
`pos > size()`, or if either end is inside a character.

- **Rust:** `s.get(pos..pos + n)`

```cpp
string s("one two");
assert(s.checked_substr(4).or_panic() == "two");
assert(s.checked_substr(8).is_none());  // past the end
```

### `trim`

```cpp
[[nodiscard]] basic_string_view<value_type> trim(const self^) noexcept safe;
```

Returns the text without the ASCII white space at both ends.

- **Rust:** `trim_ascii`

```cpp
string s("  a b \n");
assert(s.trim() == "a b");
```

### `trim_start`

```cpp
[[nodiscard]] basic_string_view<value_type> trim_start(const self^) noexcept safe;
```

Returns the text without the white space at the start.

- **Rust:** `trim_ascii_start`

```cpp
string s("  a ");
assert(s.trim_start() == "a ");
```

### `trim_end`

```cpp
[[nodiscard]] basic_string_view<value_type> trim_end(const self^) noexcept safe;
```

Returns the text without the white space at the end.

- **Rust:** `trim_ascii_end`

```cpp
string s(" a  ");
assert(s.trim_end() == " a");
```

## Adding text

### `append`

```cpp
void append(self^, basic_string_view<value_type> rhs) safe;
```

Adds text at the end. The text can't be a part of the string itself, because that is
borrowed by the view.

- **Rust:** `push_str`

```cpp
string s("one");
mut s.append(" two");
string more(" three");
mut s.append(more);
assert(s == "one two three");
```

### `operator+=`

```cpp
void operator+=(self^, basic_string_view<value_type> rhs) safe;
```

The same as `append`.

- **Rust:** `+=`

```cpp
string s("one");
mut s += " two";
assert(s == "one two");
```

### `push`

```cpp
void push(self^, char32_t c) safe requires(sizeof(value_type) == 1);
```

Adds one character of any kind at the end, as UTF-8. Only `string` and `u8string`
have it.

- **Panics:** if `c` isn't a Unicode character: a surrogate, or above U+10FFFF
- **Rust:** `push`

```cpp
string s("caf");
mut s.push(U'é');
assert(s == "café" && s.size() == 5);
```

### `push_back`

```cpp
void push_back(self^, value_type c) safe requires(sizeof(value_type) == 1);
```

Adds one ASCII character at the end. Use `push` for other characters. Only `string`
and `u8string` have it.

- **Panics:** if `c` isn't ASCII, since it would be only a part of a character
- **Rust:** `push`

```cpp
string s;
for (char c = 'a'; c <= 'c'; ++c)
  mut s.push_back(c);
assert(s == "abc");
```

### `insert`

```cpp
void insert(self^, size_type pos, basic_string_view<value_type> text) safe;
```

Puts `text` before position `pos`. `pos` can be `size()`, which adds at the end.

- **Panics:** if `pos > size()`, or if `pos` is inside a character
- **Rust:** `insert_str`

```cpp
string s("hello world");
mut s.insert(5, ",");
assert(s == "hello, world");
```

## Replacing and removing text

### `assign`

```cpp
void assign(self^, basic_string_view<value_type> rhs) safe;
```

Replaces all the text and keeps the capacity, so it often needs no new memory.

- **Rust:** `clear` and `push_str`

```cpp
string s("a long text");
mut s.assign("short");
assert(s == "short" && s.capacity() >= 11);
```

### `operator=`

```cpp
void operator=(self^, basic_string_view<value_type> rhs) safe;
```

The same as `assign`. It changes the string, so it is written `mut s = "text"`.

- **Rust:** `clear` and `push_str`

```cpp
string s("old");
mut s = "new";
assert(s == "new");
```

### `replace`

```cpp
void replace(self^, size_type pos, size_type n,
             basic_string_view<value_type> text) safe;
```

Puts `text` in place of the `n` code units from `pos` on. `n` can reach past the end.
To replace every occurrence of a text, use `replace_all`.

- **Panics:** if `pos > size()`, or if either end is inside a character
- **Rust:** `replace_range`

```cpp
string s("hello world");
mut s.replace(0, 5, "goodbye");
assert(s == "goodbye world");
```

### `erase`

```cpp
void erase(self^, size_type pos, size_type n = size_type(-1)) safe;
```

Removes `n` code units from `pos` on. Without `n`, it removes everything after `pos`.

- **Panics:** if `pos > size()`, or if either end is inside a character
- **Rust:** `replace_range(pos..pos + n, "")`

```cpp
string s("hello, world");
mut s.erase(5, 1);
assert(s == "hello world");
mut s.erase(5);
assert(s == "hello");
```

### `pop_back`

```cpp
optional<char32_t> pop_back(self^) noexcept safe;
```

Removes the last character, whatever its length, and returns it. Returns `.none` if
the string is empty.

- **Rust:** `pop`

```cpp
string s("café");
assert((mut s.pop_back()).or_panic() == U'é');
assert(s == "caf");
```

### `resize`

```cpp
void resize(self^, size_type n, value_type c = value_type()) safe;
```

Makes the size `n`, by removing the text after that or by adding copies of `c`.

- **Panics:** if `n` is inside a character, or if copies are to be added and `c` is
  only a part of a character
- **Rust:** `truncate`, `extend(repeat(c))`

```cpp
string s("abc");
mut s.resize(5, '.');
assert(s == "abc..");
mut s.resize(1);
assert(s == "a");
```

### `clear`

```cpp
void clear(self^) noexcept safe;
```

Removes all the text and keeps the capacity.

- **Rust:** `clear`

```cpp
string s("text");
mut s.clear();
assert(s.empty() && s.capacity() >= 4);
```

## Memory

### `reserve`

```cpp
void reserve(self^, size_type n) safe;
```

Makes the capacity at least `n`, counted from the start as in `std::string`. Rust's
`reserve` counts the bytes to add.

- **Rust:** `reserve(n - len)`

```cpp
string s;
mut s.reserve(100);
assert(s.empty() && s.capacity() >= 100);
```

### `try_reserve`

```cpp
[[nodiscard]] bool try_reserve(self^, size_type n) noexcept safe;
```

Makes the capacity at least `n`, as `reserve` does, and returns true. If the memory
can't be had, the string is left as it was and the result is false; `reserve` panics
there.

- **Rust:** `try_reserve_exact(n - len)`

```cpp
string s;
assert(!mut s.try_reserve(std::size_t(-1)));  // no such memory
assert(mut s.try_reserve(100));
assert(s.empty() && s.capacity() >= 100);
```

### `try_append`

```cpp
[[nodiscard]] bool try_append(self^, basic_string_view<value_type> rhs) noexcept safe;
```

Adds text at the end, as `append` does, and returns true. If the string can't grow
to hold it, the string is left as it was and the result is false; `append` panics
there.

- **Rust:** `try_reserve(rhs.len())`, then `push_str`

```cpp
string s("ab");
if (mut s.try_append("cd"))
  assert(s == "abcd");
else
  assert(s == "ab");  // no memory: unchanged
```

### `try_insert`, `try_push`, `try_push_back`, `try_resize`

```cpp
[[nodiscard]] bool try_insert(self^, size_type pos, basic_string_view<value_type> text) noexcept safe;
[[nodiscard]] bool try_push(self^, char32_t c) noexcept safe;
[[nodiscard]] bool try_push_back(self^, value_type c) noexcept safe;
[[nodiscard]] bool try_resize(self^, size_type n, value_type c = value_type()) noexcept safe;
```

Do what `insert`, `push`, `push_back` and `resize` do, and return true. Where
those panic, the string is left as it was and the result is false: for a
position that is out of range or inside a character, for a `c` that isn't a
whole character, and if memory runs out.

- **Rust:** none

```cpp
string s("ad");
assert(!mut s.try_insert(3, "x"));  // past the end
assert(mut s.try_insert(1, "bc"));
assert(mut s.try_push(U'é') && mut s.try_push_back('!'));
assert(!mut s.try_push(0xD800));    // not a character
assert(s == "abcdé!");
assert(!mut s.try_resize(5));       // would split é
assert(mut s.try_resize(4) && s == "abcd");
```

### `try_clone`

```cpp
[[nodiscard]] optional<basic_string> try_clone(const self^) noexcept safe;
```

Returns a copy of the string, as `cpy s` makes, or `.none` if memory runs out;
`cpy` panics there.

- **Rust:** none

```cpp
string s("text");
match (s.try_clone()) {
  .some(copy) => assert(copy == s);
  .none       => assert(s == "text");  // no memory: s is untouched
};
```

### `try_assign`, `try_replace`, `try_shrink_to_fit`

```cpp
[[nodiscard]] bool try_assign(self^, basic_string_view<value_type> rhs) noexcept safe;
[[nodiscard]] bool try_replace(self^, size_type pos, size_type n,
                               basic_string_view<value_type> text) noexcept safe;
[[nodiscard]] bool try_shrink_to_fit(self^) noexcept safe;
```

Do what `assign`, `replace` and `shrink_to_fit` do, and return true. Where those
panic, the string is left as it was and the result is false: for `try_replace`,
a position that is out of range or inside a character; for all three, running
out of memory.

- **Rust:** none

```cpp
string s("one two");
assert(!mut s.try_replace(9, 1, "x"));  // past the end
assert(mut s.try_replace(0, 3, "1") && s == "1 two");
if (mut s.try_assign("three"))
  assert(s == "three");
else
  assert(s == "1 two");  // no memory: unchanged
if (mut s.try_shrink_to_fit()) assert(s.capacity() == s.size());
```

### `try_to_upper`, `try_to_lower`

```cpp
[[nodiscard]] optional<basic_string> try_to_upper(const self^) noexcept safe;
[[nodiscard]] optional<basic_string> try_to_lower(const self^) noexcept safe;
```

Return what `to_upper` and `to_lower` return, or `.none` if memory runs out for
the copy.

- **Rust:** none

```cpp
string s("Mixed");
assert(s.try_to_upper().or_panic() == "MIXED");
assert(s.try_to_lower().or_panic() == "mixed");
```

### `shrink_to_fit`

```cpp
void shrink_to_fit(self^) safe;
```

Gives back the memory that the text doesn't use.

- **Rust:** `shrink_to_fit`

```cpp
string s("text");
mut s.reserve(100);
mut s.shrink_to_fit();
assert(s.capacity() == 4);
```

## Making a new string

### `operator+`

```cpp
basic_string operator+(const self^, basic_string_view<value_type> rhs) safe;
```

Returns a new string with `rhs` after this text. Each `+` copies the text, so use
`append` to build a string from many parts.

- **Rust:** `s.clone() + rhs`

```cpp
string s("one");
string longer = s + " two";
assert(longer == "one two" && s == "one");
```

### `to_upper`

```cpp
[[nodiscard]] basic_string to_upper(const self^) safe;
```

Returns a copy in which the letters `a` to `z` are capitals. Other letters, such as
`é`, stay as they are.

- **Rust:** `to_ascii_uppercase`

```cpp
string s("café 1");
assert(s.to_upper() == "CAFé 1");
```

### `to_lower`

```cpp
[[nodiscard]] basic_string to_lower(const self^) safe;
```

Returns a copy in which the letters `A` to `Z` are small letters. Other letters stay
as they are.

- **Rust:** `to_ascii_lowercase`

```cpp
string s("Hello");
assert(s.to_lower() == "hello");
```

### `replace_all`

```cpp
[[nodiscard]] basic_string replace_all(const self^, basic_string_view<value_type> from,
                                       basic_string_view<value_type> to) safe;
```

Returns a copy in which each `from` is replaced by `to`.

- **Panics:** if `from` is empty
- **Rust:** `replace`

```cpp
string s("a.b.c");
assert(s.replace_all(".", "::") == "a::b::c");
```

## Numbers and text

### `to_string`

```cpp
template<class T> string to_string(T value) safe;   // integers, floating point, bool
```

Returns the text of a number or a `bool`. A floating-point number gets as many digits
as it takes to read the same value back, and never an exponent. It doesn't accept a
`char`.

- **Rust:** `to_string`

```cpp
assert(to_string(-42) == "-42");
assert(to_string(0.1) == "0.1");
assert(to_string(2.0) == "2");
assert(to_string(true) == "true");
```

### `try_to_string`

```cpp
template<class T> [[nodiscard]] optional<string> try_to_string(T value) noexcept safe;
```

Returns what `to_string` returns, or `.none` if memory runs out for the text;
`to_string` panics there.

- **Rust:** none

```cpp
match (try_to_string(-42)) {
  .some(text) => assert(text == "-42");
  .none       => assert(true);  // no memory
};
assert(try_to_string(0.1).or_panic() == "0.1");
assert(try_to_string(true).or_panic() == "true");
```

### `parse`

```cpp
template<class T> constexpr expected<T, parse_error> parse(string_view s) safe;
template<class T> constexpr expected<T, parse_error> parse(string_view s, int base) safe;
```

Reads a number of type `T` from text. All of the text has to be the number, so trim
white space first. A floating-point number can have an exponent, or be `inf` or
`nan`; one that is too large becomes infinity. The form with `base` is for integers,
and takes no prefix such as `0x`.

- **Panics:** if `base` isn't from 2 to 36
- **Rust:** `parse::<T>`, `from_str_radix`

```cpp
assert(parse<int>("-42").or_panic() == -42);
assert(parse<double>("2.5").or_panic() == 2.5);
assert(parse<int>("ff", 16).or_panic() == 255);
```

### `parse_error`

```cpp
enum class parse_error { empty, invalid, overflow };
```

Why `parse` failed: there was no text, the text isn't a number of that type, or the
number doesn't fit in the type.

- **Rust:** `IntErrorKind`, `ParseFloatError`

```cpp
assert(parse<int>("").err_or_panic() == parse_error::empty);
assert(parse<int>("12 apples").err_or_panic() == parse_error::invalid);
assert(parse<unsigned char>("256").err_or_panic() == parse_error::overflow);
```

## Characters

These functions take one character of any character type. They know only the ASCII
characters, and the locale of the program doesn't change what they do. For every
other character, the tests are false.

### `is_ascii_digit`

```cpp
template<class C> constexpr bool is_ascii_digit(C c) noexcept safe;
```

Returns whether `c` is one of `0` to `9`.

- **Rust:** `is_ascii_digit`

```cpp
assert(is_ascii_digit('7'));
assert(!is_ascii_digit('a'));
```

### `is_ascii_hexdigit`

```cpp
template<class C> constexpr bool is_ascii_hexdigit(C c) noexcept safe;
```

Returns whether `c` is one of `0` to `9`, `a` to `f` or `A` to `F`.

- **Rust:** `is_ascii_hexdigit`

```cpp
assert(is_ascii_hexdigit('F'));
assert(!is_ascii_hexdigit('g'));
```

### `is_ascii_alphabetic`

```cpp
template<class C> constexpr bool is_ascii_alphabetic(C c) noexcept safe;
```

Returns whether `c` is an ASCII letter.

- **Rust:** `is_ascii_alphabetic`

```cpp
assert(is_ascii_alphabetic('q'));
assert(!is_ascii_alphabetic(U'é'));  // a letter, but not in ASCII
```

### `is_ascii_alphanumeric`

```cpp
template<class C> constexpr bool is_ascii_alphanumeric(C c) noexcept safe;
```

Returns whether `c` is an ASCII letter or digit.

- **Rust:** `is_ascii_alphanumeric`

```cpp
assert(is_ascii_alphanumeric('q') && is_ascii_alphanumeric('7'));
assert(!is_ascii_alphanumeric('_'));
```

### `is_ascii_uppercase`

```cpp
template<class C> constexpr bool is_ascii_uppercase(C c) noexcept safe;
```

Returns whether `c` is one of `A` to `Z`.

- **Rust:** `is_ascii_uppercase`

```cpp
assert(is_ascii_uppercase('Q'));
assert(!is_ascii_uppercase('q'));
```

### `is_ascii_lowercase`

```cpp
template<class C> constexpr bool is_ascii_lowercase(C c) noexcept safe;
```

Returns whether `c` is one of `a` to `z`.

- **Rust:** `is_ascii_lowercase`

```cpp
assert(is_ascii_lowercase('q'));
assert(!is_ascii_lowercase('Q'));
```

### `is_ascii_punctuation`

```cpp
template<class C> constexpr bool is_ascii_punctuation(C c) noexcept safe;
```

Returns whether `c` is a visible ASCII character that is neither a letter nor a digit.

- **Rust:** `is_ascii_punctuation`

```cpp
assert(is_ascii_punctuation('_') && is_ascii_punctuation('!'));
assert(!is_ascii_punctuation(' '));
```

### `is_ascii_whitespace`

```cpp
template<class C> constexpr bool is_ascii_whitespace(C c) noexcept safe;
```

Returns whether `c` is white space that `trim` removes. Unlike in Rust, that includes
the vertical tab, `\v`.

- **Rust:** `is_ascii_whitespace`

```cpp
assert(is_ascii_whitespace(' ') && is_ascii_whitespace('\n'));
assert(!is_ascii_whitespace('x'));
```

### `to_ascii_uppercase`

```cpp
template<class C> constexpr C to_ascii_uppercase(C c) noexcept safe;
```

Returns the capital of a small ASCII letter, and every other character as it is.

- **Rust:** `to_ascii_uppercase`

```cpp
assert(to_ascii_uppercase('a') == 'A');
assert(to_ascii_uppercase('1') == '1');
```

### `to_ascii_lowercase`

```cpp
template<class C> constexpr C to_ascii_lowercase(C c) noexcept safe;
```

Returns the small letter of an ASCII capital, and every other character as it is.

- **Rust:** `to_ascii_lowercase`

```cpp
assert(to_ascii_lowercase('A') == 'a');
```

### `to_digit`

```cpp
template<class C> constexpr optional<unsigned> to_digit(C c, unsigned base = 10) safe;
```

Returns the value of a digit, or `.none` if `c` isn't a digit in that base. Letters
in either case are the digits from 10 on.

- **Panics:** if `base` isn't from 2 to 36
- **Rust:** `to_digit`

```cpp
assert(to_digit('7').or_panic() == 7);
assert(to_digit('f', 16).or_panic() == 15);
assert(to_digit('8', 8).is_none());
```

## Text that may be wrong

Bytes from a file or a network may not be well-formed UTF, and making a `string` or
a `string_view` of those panics. These two functions don't.

### `checked_string_view`

```cpp
template<class CharT>
[[nodiscard]] constexpr auto checked_string_view/(a)(const [CharT; dyn]^/a units) noexcept safe
  -> optional<basic_string_view<CharT>/a>;
```

Returns a view of the code units, or `.none` if they aren't well-formed. It copies
nothing.

- **Rust:** `str::from_utf8`

```cpp
vector<char> bytes = {'o', 'k'};
assert(checked_string_view(bytes.slice()).or_panic() == "ok");
mut bytes.push_back(char(0xff));  // never part of UTF-8
assert(checked_string_view(bytes.slice()).is_none());
```

### `string_from_utf8_lossy`

```cpp
template<class CharT> requires(sizeof(CharT) == 1)
basic_string<CharT> string_from_utf8_lossy(const [CharT; dyn]^ units) safe;
```

Returns a string with the text of the bytes, in which U+FFFD, the replacement
character, stands for each part that isn't UTF-8. Use it to show text of which not
every byte matters.

- **Rust:** `String::from_utf8_lossy`

```cpp
vector<char> bytes = {'a', char(0xff), 'b'};
assert(string_from_utf8_lossy(bytes.slice()) == "a\uFFFDb");
```

## Literals

Both can be used after `using namespace std2` or
`using namespace std2::literals::string_literals`. They exist for all five character
types.

### `operator""sv2`

```cpp
constexpr auto operator""sv2(const char* p, std::size_t len) noexcept safe -> string_view/static;
```

Makes a literal a `string_view`. A plain literal converts to a view where one is
expected, so this is needed only where the type comes from the literal, as with
`auto`.

- **Rust:** `"text"`

```cpp
auto v = "text"sv2;  // a string_view, not a const char*
assert(v.size() == 4);
```

### `operator""s2`

```cpp
auto operator""s2(const char* p, std::size_t len) noexcept safe -> string;
```

Makes a new `string` with the text of a literal.

- **Rust:** `String::from("text")`

```cpp
auto s = "text"s2;  // a string
mut s.append("!");
assert(s == "text!");
```

## Interfaces

### Interfaces of strings and views

```cpp
impl basic_string<CharT> : cloneable;        // and equal, ordered, hashable, default_value
impl basic_string<char> : display;
impl basic_string<CharT> : from<basic_string_view<CharT>>;

impl basic_string_view<CharT> : cloneable;   // and equal, ordered, hashable
impl basic_string_view<char> : display;
```

These let strings and views be keys of maps, elements of sorted slices and arguments
of `format`. A string and a view of the same text have the same hash. Cloning a view
copies only the view. Only text of `char` can be formatted.

- **Rust:** `Clone`, `PartialEq`, `Ord`, `Hash`, `Default`, `Display`, `From<&str>`

```cpp
string a("a");
string b("b");
assert(compare(^const a, ^const b) == ordering::less);
assert(display_string(^const a) == "a");
string_view view = "text";
string s = into<string>(view);
assert(s == "text");
hash<string> of_string;
hash<string_view> of_view;
assert(of_string(^const s) == of_view(^const view));
```
