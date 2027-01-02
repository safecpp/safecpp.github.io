---
title: 'Files and standard streams'
description: 'Reading and writing one open file, printing, and reading lines of input.'
---

Reading and writing one open file, printing, and reading lines of input.

```cpp
class file;
enum class seek_from : unsigned char;
struct io_error;
```

A `file` is an open file. It is closed when it is dropped, and there is no `file` that
isn't open, so a closed one can't be used by mistake. It can be relocated and given to
another thread, but not copied. It takes the place of `std::FILE*` and `std::fstream`,
and is Rust's `File`.

Operations that can fail return an `expected`. The error is an `errno` value from
`<cerrno>`, such as `ENOENT`. `io_error` turns it into text. Running out of memory is
the error `ENOMEM`, not a panic: in `open`, and in the members that read into memory.

To read or write a whole file by name in one call, use `read_to_string` and `write` in
`std2::filesystem`.

Output is buffered: it can stay in memory until `flush` is called or the file is
dropped. Rust's `File` needs a `BufWriter` for that.

## Opening and closing

The examples on this page keep their files in a directory of their own, made by this
type:

```cpp
// Makes a directory of its own, and removes it at the end.
struct scratch {
  string path;

  scratch() safe : path(make()) { }
  ~scratch() safe { fs::remove_all(path.str()).or_panic(); }

  string file(const self^, string_view name) safe {
    return fs::join(self->path.str(), name);
  }

  static string make() safe {
    string base = fs::join(fs::temp_directory_path().or_panic().str(), "std2-guide-file");
    for (int i = 0;; ++i) {
      string path = format("{}-{}", base, i);
      if (fs::create_directory(path.str()).or_panic())  // false if it exists
        return rel path;
    }
  }
};
```

### `file::open`

```cpp
static expected<file, int> open(string_view path, string_view mode) safe;
```

Opens the file at `path`. `mode` says what for, as in C's `fopen`:

| Mode | Reads | Writes | If the file is missing | If it exists |
|---|---|---|---|---|
| `"r"` | yes | no | fails with `ENOENT` | is kept |
| `"w"` | no | yes | is made | is emptied |
| `"a"` | no | yes, at the end | is made | is kept |
| `"r+"` | yes | yes | fails with `ENOENT` | is kept |
| `"w+"` | yes | yes | is made | is emptied |
| `"a+"` | yes | yes, at the end | is made | is kept |

A `b` may follow each of them and changes nothing on POSIX systems. Any other mode gives
the error `EINVAL`, and so does a path that is empty or has a zero byte in it.

- **Rust:** `File::open`, `File::create`, `OpenOptions`

```cpp
scratch dir;
string path = dir.file("notes.txt");
assert(file::open(path.str(), "r").err_or_panic() == ENOENT);
{
  file f = file::open(path.str(), "w").or_panic();
  mut f.write_text("one").or_panic();
}
file f = file::open(path.str(), "r").or_panic();
assert(mut f.read_to_string().or_panic() == "one");
```

### `~file`

```cpp
~file() safe;
```

Dropping a `file` writes out what is still buffered and closes it. An error at that point
is lost. Call `flush` first if the program has to know that everything was written.

- **Rust:** dropping a `File`

```cpp
scratch dir;
string path = dir.file("notes.txt");
{
  file f = file::open(path.str(), "w").or_panic();
  mut f.write_text("text").or_panic();
}  // 'f' is dropped here, which writes the text out and closes the file
assert(fs::read_to_string(path.str()).or_panic() == "text");
```

## Reading

Reading from a file that was opened only for writing gives the error `EBADF`.

### `file::read`

```cpp
expected<std::size_t, int> read(self^, [unsigned char; dyn]^ buffer) safe;
```

Reads bytes into `buffer` and returns how many it read. Fewer than the buffer holds means
that the file has ended. Use it for a file that is too large to hold in memory.

- **Rust:** `read`

```cpp
scratch dir;
string path = dir.file("data");
fs::write(path.str(), "hello").or_panic();

file f = file::open(path.str(), "r").or_panic();
vector<unsigned char> buffer;
mut buffer.resize(4, 0);
assert(mut f.read(mut buffer.slice()).or_panic() == 4);
assert(buffer[0] == 'h');
assert(mut f.read(mut buffer.slice()).or_panic() == 1);  // the end is near
assert(mut f.read(mut buffer.slice()).or_panic() == 0);  // the end
```

### `file::read_to_end`

```cpp
expected<vector<unsigned char>, int> read_to_end(self^) safe;
```

Reads everything from the current position to the end, as bytes.

- **Rust:** `read_to_end`

```cpp
scratch dir;
string path = dir.file("data");
fs::write(path.str(), "abc").or_panic();

file f = file::open(path.str(), "r").or_panic();
vector<unsigned char> bytes = mut f.read_to_end().or_panic();
assert((bytes == vector<unsigned char>{'a', 'b', 'c'}));
```

### `file::read_to_string`

```cpp
expected<string, int> read_to_string(self^) safe;
```

As `read_to_end`, but gives text. If the bytes aren't UTF-8, the error is `EILSEQ`.

- **Rust:** `read_to_string`

```cpp
scratch dir;
string path = dir.file("names.txt");
fs::write(path.str(), "Ada\nGrace\n").or_panic();

file f = file::open(path.str(), "r").or_panic();
string text = mut f.read_to_string().or_panic();
assert(text == "Ada\nGrace\n");
```

## Writing

Writing to a file that was opened only for reading gives the error `EBADF`. On a file
opened with `+`, reads and writes can follow each other in any order; C needs a call to
`fflush` or `fseek` between them.

### `file::write`

```cpp
expected<std::size_t, int> write(self^, const [unsigned char; dyn]^ data) safe;
```

Writes all the bytes of `data` and returns how many there were.

- **Rust:** `write_all`

```cpp
scratch dir;
string path = dir.file("data");
{
  file f = file::open(path.str(), "w").or_panic();
  vector<unsigned char> bytes = {0, 255, 7};
  assert(mut f.write(bytes.slice()).or_panic() == 3);
}
assert(fs::file_size(path.str()).or_panic() == 3);
```

### `file::write_text`

```cpp
expected<std::size_t, int> write_text(self^, string_view text) safe;
```

Writes text, as UTF-8, and returns how many bytes that was. It adds no line ending. Use
`format` to write numbers and other values.

- **Rust:** `write_all(text.as_bytes())`

```cpp
scratch dir;
string path = dir.file("log.txt");
{
  file f = file::open(path.str(), "a").or_panic();
  assert(mut f.write_text("start\n").or_panic() == 6);
  mut f.write_text(format("{} items\n", 3).str()).or_panic();
}
assert(fs::read_to_string(path.str()).or_panic() == "start\n3 items\n");
```

### `file::flush`

```cpp
[[nodiscard]] bool flush(self^) noexcept safe;
```

Passes buffered output to the operating system, so that other programs can see it. It
returns false if that failed. If nothing was written since the last flush, it does nothing
and returns true.

- **Rust:** `BufWriter::flush`

```cpp
scratch dir;
string path = dir.file("log.txt");
file f = file::open(path.str(), "w").or_panic();
mut f.write_text("saved").or_panic();
assert(mut f.flush());
assert(fs::read_to_string(path.str()).or_panic() == "saved");
```

## The position

Each read and write starts at the file's position and moves it on. A file opened with
`"a"` always writes at its end.

### `file::seek`

```cpp
expected<std::uint64_t, int> seek(self^, std::int64_t offset,
                                  seek_from from = seek_from::start) safe;
```

Moves the position, and returns the new one, counted in bytes from the start of the file.
`offset` counts from the start unless `from` says otherwise.

A position after the end is allowed: writing there fills the gap with zeros. One before the
start gives the error `EINVAL`. Something without positions, such as a pipe, gives `ESPIPE`.

- **Rust:** `seek`

```cpp
scratch dir;
string path = dir.file("data");
file f = file::open(path.str(), "w+").or_panic();
mut f.write_text("hello world").or_panic();
assert(mut f.seek(6).or_panic() == 6);
assert(mut f.read_to_string().or_panic() == "world");
```

### `seek_from`

```cpp
enum class seek_from : unsigned char { start, current, end };
```

What the offset given to `seek` counts from: the start of the file, the current position or
the end. From the last two, the offset is often negative.

- **Rust:** `SeekFrom`

```cpp
scratch dir;
string path = dir.file("data");
file f = file::open(path.str(), "w+").or_panic();
mut f.write_text("hello world").or_panic();
assert(mut f.seek(-5, seek_from::end).or_panic() == 6);
assert(mut f.seek(-2, seek_from::current).or_panic() == 4);
assert(mut f.seek(0, seek_from::start).or_panic() == 0);
```

### `file::position`

```cpp
expected<std::uint64_t, int> position(self^) safe;
```

Returns the position, in bytes from the start of the file.

- **Rust:** `stream_position`

```cpp
scratch dir;
string path = dir.file("data");
file f = file::open(path.str(), "w").or_panic();
assert(mut f.position().or_panic() == 0);
mut f.write_text("hello").or_panic();
assert(mut f.position().or_panic() == 5);
```

## Errors

### `io_error`

```cpp
struct io_error {
  int code;
  constexpr explicit io_error(int value) noexcept safe;
};
```

Gives the operating system's text for an `errno` value. It implements `display`, so it can
be printed and formatted, and `error`, so it can stand for any error. `code` is the value
itself.

- **Rust:** `io::Error::from_raw_os_error`

```cpp
int code = file::open("/no/such/file", "r").err_or_panic();
io_error e(code);
assert(e.code == ENOENT);
assert(format("{}", e) == "No such file or directory");
```

### `io_error::operator==`

```cpp
constexpr bool operator==(const self^, const io_error^ rhs) noexcept safe;
```

Returns whether both have the same `code`. `!=` works too.

- **Rust:** comparing `raw_os_error()`

```cpp
assert(io_error(ENOENT) == io_error(ENOENT));
assert(io_error(ENOENT) != io_error(EACCES));
```

## Printing

Each of these four takes one text, `bool`, integer or floating-point number. To print
several values, or to choose how a number looks, use the forms with a format string:
`println("{} of {}", i, n)`.

- A floating-point number gets six decimals: `1.500000`.
- A character is rejected, because it would print as its number. Write
  `println("{}", c)`.
- Errors are ignored.

### `print`

```cpp
void print(string_view sv) noexcept safe;
void print(string_constant<char> sc) noexcept safe;
void print(bool b) noexcept safe;
template<class T> void print(T x) safe;  // integers and floating-point numbers
```

Writes to standard output, without a line ending.

- **Rust:** `print!`

```cpp
print("Loading...");
print(" done\n");
```

### `println`

```cpp
void println(string_view sv) noexcept safe;
void println(string_constant<char> sc) noexcept safe;
void println(bool b) noexcept safe;
void println(int x) noexcept safe;  // and the other integer types
void println(double x) noexcept safe;  // and float and long double
```

Writes to standard output and ends the line.

- **Rust:** `println!`

```cpp
println(3);
println(1 < 2);
println("Total:");
println(1.5);  // writes 1.500000
```

### `eprint`

```cpp
void eprint(string_view sv) noexcept safe;
void eprint(string_constant<char> sc) noexcept safe;
void eprint(bool b) noexcept safe;
template<class T> void eprint(T x) safe;  // integers and floating-point numbers
```

Writes to standard error, without a line ending. Use standard error for messages to the
person who runs the program, so that they don't mix with its output.

- **Rust:** `eprint!`

```cpp
eprint("warning: ");
eprint(2);
eprint(" files skipped\n");
```

### `eprintln`

```cpp
void eprintln(string_view sv) noexcept safe;
void eprintln(string_constant<char> sc) noexcept safe;
void eprintln(bool b) noexcept safe;
template<class T> void eprintln(T x) safe;  // integers and floating-point numbers
```

Writes to standard error and ends the line.

- **Rust:** `eprintln!`

```cpp
eprintln("cannot open the file");
```

## Reading input

### `read_line`

```cpp
expected<optional<string>, int> read_line() safe;
```

Reads the next line of standard input and returns it without its line ending. At the end of
the input it gives `.none`. An empty line is an empty string, not `.none`.

A line that isn't UTF-8 gives the error `EILSEQ`, and the next call goes on with the line
after it. Running out of memory gives the error `ENOMEM`; the characters read before that
are lost, and the next call goes on with the rest of the line.

- **Rust:** `stdin().read_line`, which keeps the line ending

```cpp
// Standard input holds two lines, "Ada" and "Grace".
vector<string> names;
while (true) {
  optional<string> line = read_line().or_panic();
  if (line.is_none()) break;
  mut names.push_back((rel line).or_panic());
}
assert(names.size() == 2);
assert(names[0] == "Ada" && names[1] == "Grace");
```
