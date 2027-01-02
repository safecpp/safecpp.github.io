---
title: 'Formatting'
description: 'Text made from values, with the format strings of std::format.'
---

Text made from values, with the format strings of `std::format`.

```cpp
std2::println("{} of {:>5.2f}", count, ratio);
```

Each `{}` in the format string stands for an argument. The string is checked
against the arguments when the program is compiled. A call with too few
arguments, or a format that doesn't fit the type, doesn't compile.

The syntax is that of `std::format`: `{:>8}` aligns to the right in 8 places,
`{:.2f}` prints two decimals, `{:x}` prints hexadecimal, `{1}` names an argument
by its position. `{{` and `}}` print braces.

The functions are in `<std2/format.h>`, which `<std2.h>` includes.

## Making text

### `format`

```cpp
template<class... Args>
string format(format_string<std::type_identity_t<Args>...> fmt,
              const Args^... args) safe;
```

Returns the formatted text as a `string`. The arguments are only borrowed, so
they can be used again.

The format string must be a literal. One that is chosen while the program runs
isn't supported.

The result is always valid Unicode. Bytes that aren't, such as a `char` above
127 or those in a `std::string`, become the replacement character U+FFFD.

- **Panics:** if memory runs out, or for a bad width from an argument (below)
- **Rust:** `format!`

```cpp
string name("Ada");
double ratio = 0.5;
assert(format("{} is {:.2f}", name, ratio) == "Ada is 0.50");
assert(format("{:>5}|{:<5}|{:^5}", 42, 42, 42) == "   42|42   | 42  ");
assert(format("{:#x} {:05}", 255, 42) == "0xff 00042");
assert(format("{1}{0}{1}", 'a', 'b') == "bab");
assert(format("{{}}") == "{}");
```

A width or precision can come from an argument, written as a second pair of
braces. The argument must be an integer that isn't negative.

- **Panics:** if the width or precision is negative or too large. Before C++26,
  also if it isn't an integer; from C++26, that doesn't compile.
- **Rust:** `{:width$}`, `{:.*}`

```cpp
int width = 6;
assert(format("[{:{}}]", 42, width) == "[    42]");
assert(format("[{:.{}f}]", 1.25, 1) == "[1.2]");
```

### `try_format`

```cpp
template<class... Args>
[[nodiscard]] optional<string> try_format(format_string<std::type_identity_t<Args>...> fmt,
                                          const Args^... args) safe;
```

Returns what `format` returns, or `.none` where `format` panics: if memory runs
out for the text, or for a bad width from an argument.

The text of an argument that implements `display` comes from its `try_fmt`, so
the std2 types report running out of memory too. Two cases are left. A type of
your own that doesn't write `try_fmt` still panics, as its `fmt` does. And a
program compiled without exceptions is ended by the standard library when its
formatting runs out of memory.

- **Rust:** `write!` to a `String`, after `try_reserve`

```cpp
string name("Ada");
match (try_format("{} is {}", name, 36)) {
  .some(text) => assert(text == "Ada is 36");
  .none       => assert(name == "Ada");  // no memory: nothing was made
};
assert(try_format("{:{}}", 7, -1).is_none());  // a negative width
```

### What can be formatted

| Argument | Formats |
|---|---|
| Integers, floating-point numbers, `bool`, `char` | all that `std::format` has for the type |
| `std::string` | those of a string: alignment, width, precision |
| `void*`, `const void*`, `nullptr` | those of a pointer; prints the address |
| Any other type that implements `display` | those of a string |

The last row includes the strings and string views of std2, `char32_t`, and
containers, `optional`, pairs and tuples of types that can be formatted. A borrow
is formatted as what it borrows. `char8_t`, `char16_t` and `wchar_t` print as
numbers.

`std::string_view`, `std::span` and `const char*` are rejected. Nothing shows
that the text they point to still exists. Use a `std2::string_view` instead.

```cpp
int n = 255;
const int^ borrowed = ^const n;
assert(format("{:x}", borrowed) == "ff");
vector<int> v = {1, 2};
assert(format("{:>8}", v) == "  [1, 2]");
```

### Your own types

```cpp
impl T : display;
```

A type of yours can be formatted once it implements the interface `display`. Its
`fmt` adds the text to the end of `out`. The width and alignment in the format
string apply to the whole text.

- **Rust:** `impl Display for T`

```cpp
struct point {
  int x;
  int y;
};

impl point : display {
  void fmt(const self^, string^ out) safe override {
    mut out->append(format("({}, {})", self->x, self->y).str());
  }
};
```

```cpp
point p{3, 4};
assert(format("{}", p) == "(3, 4)");
assert(format("[{:>8}]", p) == "[  (3, 4)]");
```

There is no counterpart of Rust's `Debug` and `{:?}`.

## Printing

These four format their arguments as `format` does, and panic when it does. They
need at least one argument. With only a string, a call prints the string as it
is, and braces in it have no meaning.

### `print`

```cpp
template<class First, class... Rest>
void print(format_string<std::type_identity_t<First>,
                         std::type_identity_t<Rest>...> fmt,
           const First^ first, const Rest^... rest) safe;
```

Writes the text to standard output.

- **Rust:** `print!`

```cpp
print("{} of ", 1);
print("{}\n", 3);  // the line is "1 of 3"
```

### `println`

```cpp
template<class First, class... Rest>
void println(format_string<std::type_identity_t<First>,
                           std::type_identity_t<Rest>...> fmt,
             const First^ first, const Rest^... rest) safe;
```

Writes the text and a line feed to standard output.

- **Rust:** `println!`

```cpp
string name("Ada");
println("{}: {:.1f}", name, 9.75);  // prints "Ada: 9.8"
println("{}");                      // no arguments: prints "{}"
```

### `eprint`

```cpp
template<class First, class... Rest>
void eprint(format_string<std::type_identity_t<First>,
                          std::type_identity_t<Rest>...> fmt,
            const First^ first, const Rest^... rest) safe;
```

Writes the text to standard error. Use it for messages that aren't part of the
program's result.

- **Rust:** `eprint!`

```cpp
eprint("{}% ", 50);
eprint("{}%\n", 100);  // the line is "50% 100%"
```

### `eprintln`

```cpp
template<class First, class... Rest>
void eprintln(format_string<std::type_identity_t<First>,
                            std::type_identity_t<Rest>...> fmt,
              const First^ first, const Rest^... rest) safe;
```

Writes the text and a line feed to standard error.

- **Rust:** `eprintln!`

```cpp
eprintln("can't open {}", string_view("a.txt"));
```

## Format strings

### `format_string`

```cpp
template<class... Args> class format_string;

template<std::size_t N>
constexpr consteval format_string(const char (&text)[N]) safe;
```

A format string that has been checked for arguments of the types `Args`. A
literal converts to it, and the conversion is where the check happens. You need
the name only to write a function of your own that passes a format string on.

In such a function, write the parameter with `std::type_identity_t<T>`. The
compiler then takes `T` from the argument and not from the format string.

- **Rust:** `format_args!`

```cpp
template<class T>
string labelled(string_view label, format_string<std::type_identity_t<T>> fmt,
                const T^ value) safe {
  string out(label);
  mut out.append(format<T>(fmt, value).str());
  return rel out;
}
```

```cpp
assert(labelled("size: ", "{:>4}", 12) == "size:   12");
```

### `data`

```cpp
const char* data(self) noexcept safe;
```

Returns a pointer to the characters of the format string. Using the pointer is
unsafe.

```cpp
format_string<int> fmt("{:x}");
const char* p = fmt.data();
unsafe { assert(p[2] == 'x'); }
```

### `size`

```cpp
std::size_t size(self) noexcept safe;
```

Returns the length of the format string, in bytes.

```cpp
format_string<int> fmt("{:x}");
assert(fmt.size() == 4);
```

## Use from ordinary C++

### `std::formatter`

```cpp
template<class T>
  requires(impl<T, std2::display> && !std::is_arithmetic_v<T>)
struct std::formatter<T, char>;
```

Lets ordinary C++ code give std2 types to `std::format`. It covers every type
that implements `display`, with the formats of a string.

This example is ordinary C++, not a safe function:

```cpp
string name("Ada");
std::string text = std::format("[{:>5}]", name);
assert(text == "[  Ada]");
```
