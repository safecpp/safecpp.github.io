---
title: 'string_view'
description: 'A borrow of text that something else owns.'
---

A borrow of text that something else owns.

```cpp
template<class CharT> class basic_string_view/(a);

using string_view = basic_string_view<char>;         // also named str
using wstring_view = basic_string_view<wchar_t>;     // also named wstr
using u8string_view = basic_string_view<char8_t>;    // also named u8str
using u16string_view = basic_string_view<char16_t>;  // also named u16str
using u32string_view = basic_string_view<char32_t>;  // also named u32str
```

A `string_view` is a pointer and a length. It is the type to use for a parameter
that reads text: a literal converts to it, and so does a `string`. Copying it
copies no text. It is Rust's `&str` and `std::string_view`.

Differences from `std::string_view`:

- The borrow checker makes sure that the text lives as long as the view.
- The text is always well-formed UTF: UTF-8 in a `string_view`, UTF-16 in a
  `u16string_view`, UTF-32 in a `u32string_view`.
- Sizes and positions count code units, which are bytes in a `string_view`. An
  operation that would cut a character in two panics.

In the declarations below, `value_type` is `CharT`, and `size_type` is
`std::size_t`.

## Making a view

### `basic_string_view`

```cpp
constexpr basic_string_view(string_constant<value_type> sc) noexcept safe;
constexpr basic_string_view(const [value_type; dyn]^/a str) safe;
constexpr basic_string_view(const [value_type; dyn]^/a str, no_utf_check) noexcept;
basic_string_view() = delete;
```

Makes a view of a literal, or of a slice of code units after checking that they are
well-formed. There is no view without text: write `""` for an empty one.
`checked_string_view` is the function for text that may be wrong, since it returns
`.none` where the constructor panics.

- **Panics:** if the code units aren't well-formed UTF
- **Rust:** a literal, `str::from_utf8(bytes).unwrap()`

```cpp
string_view literal = "hello";
vector<char> bytes = {'o', 'k'};
string_view v(bytes.slice());  // checks that the bytes are UTF-8
assert(literal.size() == 5 && v == "ok");
```

With `no_utf_check{}`, a type declared in the class, the constructor doesn't look at
the text. It isn't `safe`, so the program has to know that the text is
well-formed.

- **Rust:** `str::from_utf8_unchecked`

```cpp
vector<char> bytes = {'o', 'k'};
// Letters of ASCII are well-formed UTF-8.
unsafe { string_view v(bytes.slice(), string_view::no_utf_check{}); }
assert(v == "ok");
```

### `is_valid_utf`

```cpp
static constexpr bool is_valid_utf(const [value_type; dyn]^ units) noexcept safe;
```

Returns whether the code units are well-formed UTF, so that a view can be made of
them.

- **Rust:** `str::from_utf8(units).is_ok()`

```cpp
vector<char> bytes = {'o', 'k'};
assert(string_view::is_valid_utf(bytes.slice()));
mut bytes.push_back(char(0xff));  // never part of UTF-8
assert(!string_view::is_valid_utf(bytes.slice()));
```

## Size and contents

### `size`

```cpp
constexpr size_type size(self) noexcept safe;
```

Returns the length in code units, not in characters.

- **Rust:** `len`

```cpp
assert(string_view("abc").size() == 3);
assert(string_view("é").size() == 2);  // one character, two bytes
```

### `empty`

```cpp
[[nodiscard]] constexpr bool empty(self) noexcept safe;
```

Returns whether there is no text.

- **Rust:** `is_empty`

```cpp
assert(string_view("").empty());
assert(!string_view("a").empty());
```

### `slice`

```cpp
constexpr const [value_type; dyn]^/a slice(self) noexcept safe;
```

Gives the code units as a slice. A view has no `operator[]`, so this is how to
reach one code unit.

- **Rust:** `as_bytes`

```cpp
string_view v = "abc";
assert(v.slice()[1] == 'b');
```

### `data`

```cpp
constexpr const value_type* data(self) noexcept safe;
```

Returns a pointer to the first code unit, for calling C functions together with
`size`. There is no null character at the end. The pointer can be null if the text
is empty. Using it is unsafe.

- **Rust:** `as_ptr`

```cpp
string_view v = "abc";
const char* p = v.data();
unsafe { assert(p[2] == 'c'); }
```

### `is_char_boundary`

```cpp
constexpr bool is_char_boundary(self, size_type i) noexcept safe;
```

Returns whether a character starts at position `i`, or the text ends there. Those
are the positions at which the text can be cut. It is false for a position past the
end.

- **Rust:** `is_char_boundary`

```cpp
string_view v = "aéb";
assert(v.is_char_boundary(1));   // é starts here
assert(!v.is_char_boundary(2));  // the second byte of é
assert(v.is_char_boundary(3));
```

### `is_ascii`

```cpp
constexpr bool is_ascii(self) noexcept safe;
```

Returns whether every character is an ASCII one. In such text, each character is one
code unit.

- **Rust:** `is_ascii`

```cpp
assert(string_view("cafe").is_ascii());
assert(!string_view("café").is_ascii());
```

## Comparing

### `operator==`

```cpp
constexpr bool operator==(self, basic_string_view rhs) noexcept safe;
```

Returns whether both have the same text. `!=` works too. A literal or a `string` can
be on either side.

- **Rust:** `==`

```cpp
string_view v = "abc";
assert(v == "abc");
assert(v != "abd");
```

### `operator<`, `>`, `<=`, `>=`

```cpp
constexpr bool operator<(self, basic_string_view rhs) noexcept safe;
constexpr bool operator>(self, basic_string_view rhs) noexcept safe;
```

Compares in dictionary order by the numbers of the code units, which isn't the order
of any language: capitals come before small letters. `compare` tells all
three cases apart in one call.

- **Rust:** `<`, `>`, `<=`, `>=`

```cpp
string_view a = "apple";
string_view b = "pear";
assert(a < b && b >= a);
assert(string_view("Z") < string_view("a"));  // capitals come first in ASCII
```

### `compare`

```cpp
constexpr int compare(self, basic_string_view rhs) noexcept safe;
```

Compares in the same order, in one call. The result is negative if this text comes
first, zero if they are equal, and positive if `rhs` comes first.

- **Rust:** `cmp`

```cpp
string_view v = "b";
assert(v.compare("a") > 0);
assert(v.compare("b") == 0);
assert(v.compare("c") < 0);
```

## Searching

The searches return a position, or `npos` if there is nothing to find. `pos` is
where they start.

### `npos`

```cpp
static constexpr size_type npos = size_type(-1);
```

As a result, means "not found". As a length given to `substr`, means "up to the
end".

- **Rust:** `None`

```cpp
string_view v = "abc";
assert(v.find("x") == string_view::npos);
assert(v.substr(1, string_view::npos) == "bc");
```

### `find`

```cpp
constexpr size_type find(self, basic_string_view needle, size_type pos = 0) noexcept safe;
constexpr size_type find(self, value_type c, size_type pos = 0) noexcept safe;
```

Returns where `needle`, or the code unit `c`, first occurs at or after `pos`.

- **Rust:** `find`

```cpp
string_view v = "one two one";
assert(v.find("one") == 0);
assert(v.find("one", 1) == 8);
assert(v.find('t') == 4);
assert(v.find("three") == string_view::npos);
```

### `rfind`

```cpp
constexpr size_type rfind(self, basic_string_view needle) noexcept safe;
```

Returns where the last occurrence of `needle` starts.

- **Rust:** `rfind`

```cpp
string_view v = "one two one";
assert(v.rfind("one") == 8);
```

### `contains`

```cpp
constexpr bool contains(self, basic_string_view needle) noexcept safe;
```

Returns whether `needle` occurs in the text.

- **Rust:** `contains`

```cpp
string_view v = "one two";
assert(v.contains("two"));
assert(!v.contains("three"));
```

### `starts_with`

```cpp
constexpr bool starts_with(self, basic_string_view prefix) noexcept safe;
```

Returns whether the text starts with `prefix`. `strip_prefix` also gives what comes
after it.

- **Rust:** `starts_with`

```cpp
string_view v = "https://example.com";
assert(v.starts_with("https://"));
```

### `ends_with`

```cpp
constexpr bool ends_with(self, basic_string_view suffix) noexcept safe;
```

Returns whether the text ends with `suffix`.

- **Rust:** `ends_with`

```cpp
string_view v = "notes.txt";
assert(v.ends_with(".txt"));
```

### `find_first_of`

```cpp
constexpr size_type find_first_of(self, basic_string_view set, size_type pos = 0) noexcept safe;
```

Returns where the first code unit that is one of those in `set` is. Use only ASCII
characters in `set`, here and in the next three: a longer character counts as
several separate code units.

- **Rust:** `find(|c| set.contains(c))`

```cpp
string_view v = "a+b-c";
assert(v.find_first_of("+-") == 1);
assert(v.find_first_of("+-", 2) == 3);
```

### `find_last_of`

```cpp
constexpr size_type find_last_of(self, basic_string_view set) noexcept safe;
```

Returns where the last code unit that is one of those in `set` is.

- **Rust:** `rfind(|c| set.contains(c))`

```cpp
string_view v = "dir/sub\\file";
assert(v.find_last_of("/\\") == 7);
```

### `find_first_not_of`

```cpp
constexpr size_type find_first_not_of(self, basic_string_view set, size_type pos = 0) noexcept safe;
```

Returns where the first code unit that is none of those in `set` is.

- **Rust:** `find(|c| !set.contains(c))`

```cpp
string_view v = "007";
assert(v.find_first_not_of("0") == 2);
```

### `find_last_not_of`

```cpp
constexpr size_type find_last_not_of(self, basic_string_view set) noexcept safe;
```

Returns where the last code unit that is none of those in `set` is.

- **Rust:** `rfind(|c| !set.contains(c))`

```cpp
string_view v = "1.500";
assert(v.find_last_not_of("0") == 2);
```

## Taking a part

These return views of the same text. Nothing is copied, and the result can be used
for as long as the original text is there.

### `substr`

```cpp
[[nodiscard]] constexpr basic_string_view/a substr(self, size_type pos, size_type n = npos) safe;
```

Returns the `n` code units from `pos` on, or fewer if the text ends before that.

- **Panics:** if `pos > size()`, or if either end is inside a character
- **Rust:** `&s[pos..pos + n]`

```cpp
string_view v = "one two";
assert(v.substr(4) == "two");
assert(v.substr(0, 3) == "one");
assert(v.substr(4, 100) == "two");  // stops at the end
```

### `checked_substr`

```cpp
[[nodiscard]] constexpr optional<basic_string_view/a> checked_substr(self, size_type pos,
                                                                     size_type n = npos) noexcept safe;
```

Returns what `substr` returns, or `.none` where `substr` panics: if
`pos > size()`, or if either end is inside a character. Use it when the
positions come from outside the program.

- **Rust:** `s.get(pos..pos + n)`

```cpp
string_view v = "one two";
assert(v.checked_substr(4).or_panic() == "two");
assert(v.checked_substr(7).or_panic().empty());
assert(v.checked_substr(8).is_none());     // past the end
string_view accented = "é!";               // é is two code units
assert(accented.checked_substr(1).is_none());
assert(accented.checked_substr(2).or_panic() == "!");
```

### `trim`

```cpp
[[nodiscard]] constexpr basic_string_view/a trim(self) noexcept safe;
```

Returns the text without the white space at both ends. White space here is the ASCII
kind: space, tab, line feed, vertical tab, form feed and carriage return.

- **Rust:** `trim_ascii`

```cpp
assert(string_view("  a b \n").trim() == "a b");
```

### `trim_start`

```cpp
[[nodiscard]] constexpr basic_string_view/a trim_start(self) noexcept safe;
```

Returns the text without the white space at the start.

- **Rust:** `trim_ascii_start`

```cpp
assert(string_view("  a ").trim_start() == "a ");
```

### `trim_end`

```cpp
[[nodiscard]] constexpr basic_string_view/a trim_end(self) noexcept safe;
```

Returns the text without the white space at the end.

- **Rust:** `trim_ascii_end`

```cpp
assert(string_view(" a  ").trim_end() == " a");
```

### `strip_prefix`

```cpp
constexpr optional<basic_string_view/a> strip_prefix(self, basic_string_view prefix) noexcept safe;
```

Returns the text after `prefix`, or `.none` if the text doesn't start with it.

- **Rust:** `strip_prefix`

```cpp
string_view option = "--name";
assert(option.strip_prefix("--").or_panic() == "name");
assert(option.strip_prefix("++").is_none());
```

### `strip_suffix`

```cpp
constexpr optional<basic_string_view/a> strip_suffix(self, basic_string_view suffix) noexcept safe;
```

Returns the text before `suffix`, or `.none` if the text doesn't end with it.

- **Rust:** `strip_suffix`

```cpp
string_view file = "notes.txt";
assert(file.strip_suffix(".txt").or_panic() == "notes");
assert(file.strip_suffix(".md").is_none());
```

### `split_once`

```cpp
constexpr optional<pair<basic_string_view/a, basic_string_view/a>>
split_once(self, basic_string_view separator) safe;
```

Cuts the text at the first `separator`, and returns what is before it and what is
after it. Returns `.none` if there is no separator. It suits text such as
`key=value`.

- **Panics:** if `separator` is empty
- **Rust:** `split_once`

```cpp
string_view v = "key=a=b";
auto parts = v.split_once("=").or_panic();
assert(parts.first == "key" && parts.second == "a=b");
assert(v.split_once(":").is_none());
```

### `rsplit_once`

```cpp
constexpr optional<pair<basic_string_view/a, basic_string_view/a>>
rsplit_once(self, basic_string_view separator) safe;
```

As `split_once`, but cuts at the last `separator`.

- **Panics:** if `separator` is empty
- **Rust:** `rsplit_once`

```cpp
string_view v = "archive.tar.gz";
auto parts = v.rsplit_once(".").or_panic();
assert(parts.first == "archive.tar" && parts.second == "gz");
```

### `remove_prefix`

```cpp
constexpr void remove_prefix(self^, size_type n) safe;
```

Makes this view start `n` code units later. The text itself doesn't change.

- **Panics:** if `n > size()`, or if the view would start inside a character
- **Rust:** `s = &s[n..]`

```cpp
string_view v = "one two";
mut v.remove_prefix(4);
assert(v == "two");
```

### `remove_suffix`

```cpp
constexpr void remove_suffix(self^, size_type n) safe;
```

Makes this view end `n` code units earlier. The text itself doesn't change.

- **Panics:** if `n > size()`, or if the view would end inside a character
- **Rust:** `s = &s[..s.len() - n]`

```cpp
string_view v = "one two";
mut v.remove_suffix(4);
assert(v == "one");
```

## Making a changed copy

### `replace_all`

```cpp
[[nodiscard]] constexpr basic_string<value_type> replace_all(self, basic_string_view from,
                                                             basic_string_view to) safe;
```

Returns a new string in which each `from` is replaced by `to`. It goes through the
text once from the start, and doesn't look again at what it has put in.

- **Panics:** if `from` is empty
- **Rust:** `replace`

```cpp
string_view v = "a.b.c";
string s = v.replace_all(".", "::");
assert(s == "a::b::c");
```

## Going through the text

Each of these returns an iterator, for a `for` loop or for the functions that work
on iterators.

### `split`

```cpp
constexpr basic_string_split<value_type>/a split(self, basic_string_view/a separator) safe;
```

Gives the pieces between the separators. Two separators side by side have an empty
piece between them, and text without a separator is one piece.

- **Panics:** if `separator` is empty
- **Rust:** `split`

```cpp
vector<string_view> pieces;
for (string_view piece : string_view("a,,b").split(","))
  mut pieces.push_back(piece);
assert(pieces.size() == 3);
assert(pieces[0] == "a" && pieces[1] == "" && pieces[2] == "b");
```

### `split_whitespace`

```cpp
constexpr basic_string_words<value_type>/a split_whitespace(self) noexcept safe;
```

Gives the words: the pieces between runs of the white space that `trim` removes.
No piece is empty.

- **Rust:** `split_ascii_whitespace`

```cpp
vector<string_view> words;
for (string_view word : string_view("  one\ttwo \n").split_whitespace())
  mut words.push_back(word);
assert(words.size() == 2);
assert(words[0] == "one" && words[1] == "two");
```

### `lines`

```cpp
constexpr basic_string_lines<value_type>/a lines(self) noexcept safe;
```

Gives the lines, without the `\n` or `\r\n` that ends each. A line end at the very
end of the text doesn't start another, empty line.

- **Rust:** `lines`

```cpp
int count = 0;
for (string_view line : string_view("one\r\ntwo\n").lines()) {
  assert(line == "one" || line == "two");
  ++count;
}
assert(count == 2);
```

### `chars`

```cpp
constexpr basic_string_chars<value_type>/a chars(self) noexcept safe;
```

Gives the characters, each as a `char32_t`, however many code units they have.

- **Rust:** `chars`

```cpp
int count = 0;
for (char32_t c : string_view("aé€").chars())
  ++count;
assert(count == 3);  // of 6 bytes
```

### `join`

```cpp
template<iterator I> string join(I it, string_view separator) safe;
```

Puts the texts that an iterator gives into one string, with `separator` between each
two. The texts can be `string_view`s or borrows of `string`s. This is a function, not
a member.

- **Rust:** `join`

```cpp
vector<string> names = {string("Ada"), string("Grace")};
assert(join(names.iter(), ", ") == "Ada, Grace");
assert(join(string_view(" x  y ").split_whitespace(), " ") == "x y");
```

## The iterators

The types that `split`, `split_whitespace`, `lines` and `chars` return. You seldom
need their names, except for a member of a class.

### `next`

```cpp
optional<basic_string_view<CharT>/a> next(self^) safe;            // basic_string_split
optional<basic_string_view<CharT>/a> next(self^) noexcept safe;   // _words and _lines
optional<char32_t> next(self^) noexcept safe;                     // basic_string_chars
```

Returns the next piece or character, or `.none` when there are no more. A `for` loop
calls it for you.

- **Rust:** `next`

```cpp
auto words = string_view("one two").split_whitespace();
assert((mut words.next()).or_panic() == "one");
assert((mut words.next()).or_panic() == "two");
assert((mut words.next()).is_none());
```

### `position`

```cpp
std::size_t position(const self^) noexcept safe;   // basic_string_chars
```

Returns the position of the character that `next` gives next, in code units. Only the
iterator of `chars` has it.

- **Rust:** `char_indices`, `Chars::offset`

```cpp
auto it = string_view("éa").chars();
assert(it.position() == 0);
assert((mut it.next()).or_panic() == U'é');
assert(it.position() == 2);
```

### `basic_string_split`

```cpp
constexpr basic_string_split(basic_string_view<CharT>/a text,
                             basic_string_view<CharT>/a separator) noexcept safe;
```

The iterator of `split`. Prefer `split`: this constructor doesn't check the
separator, and with an empty one the iterator gives empty pieces without end.

- **Rust:** `str::Split`

```cpp
basic_string_split<char> pieces("a-b", "-");
assert((mut pieces.next()).or_panic() == "a");
```

### `basic_string_words`

```cpp
constexpr explicit basic_string_words(basic_string_view<CharT>/a text) noexcept safe;
```

The iterator of `split_whitespace`.

- **Rust:** `str::SplitAsciiWhitespace`

```cpp
basic_string_words<char> words(string_view("one two"));
assert((mut words.next()).or_panic() == "one");
```

### `basic_string_lines`

```cpp
constexpr explicit basic_string_lines(basic_string_view<CharT>/a text) noexcept safe;
```

The iterator of `lines`.

- **Rust:** `str::Lines`

```cpp
basic_string_lines<char> lines(string_view("one\ntwo"));
assert((mut lines.next()).or_panic() == "one");
```

### `basic_string_chars`

```cpp
constexpr explicit basic_string_chars(basic_string_view<CharT>/a text) noexcept safe;
```

The iterator of `chars`.

- **Rust:** `str::Chars`

```cpp
basic_string_chars<char> chars(string_view("ab"));
assert((mut chars.next()).or_panic() == U'a');
```
