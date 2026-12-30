---
title: 'Files and directories: filesystem'
description: 'Finds, makes, copies, renames and removes files and directories by name.'
---

Finds, makes, copies, renames and removes files and directories by name.

```cpp
#include <std2/filesystem.h>
namespace fs = std2::filesystem;
```

`<std2.h>` doesn't include this header, because it takes long to compile. The examples on
this page use the short name `fs`.

A path is text in UTF-8, a `string_view`; there is no path type. Functions that can fail
return an `expected` whose error is an `errno` value from `<cerrno>`, such as `ENOENT`.
`io_error` turns it into text. Four errors come from std2 itself:

- `EINVAL` for a path that is empty or has a zero byte in it.
- `ENOMEM` if memory runs out, where a function that returns no `expected` would panic.
- `EILSEQ` for a name from the operating system, or a file read as text, that isn't UTF-8.
- `EOVERFLOW` for a time that a `duration` can't hold.

Other programs can change files at any moment, so an answer can be out of date when you use
it. Don't ask `exists` before opening a file; open it, and handle the error.

It is Rust's `std::fs` with the text functions of `Path`, and `std::filesystem`.

## Paths as text

These functions look only at the text and never at the disk. Those that return a
`string_view` return a part of the path they were given.

### `join`

```cpp
string join(string_view directory, string_view name) safe;
```

Puts a separator between the two, unless there is one. If `name` is an absolute path, the
result is `name` alone.

- **Rust:** `Path::join`

```cpp
assert(fs::join("notes", "a.txt") == "notes/a.txt");
assert(fs::join("notes/", "a.txt") == "notes/a.txt");
assert(fs::join("notes", "/etc/hosts") == "/etc/hosts");
```

### `file_name`

```cpp
string_view file_name(string_view path) safe;
```

Returns what comes after the last separator. It is empty if the path ends in one.

- **Rust:** `Path::file_name`

```cpp
assert(fs::file_name("notes/a.txt") == "a.txt");
assert(fs::file_name("notes/").empty());
```

### `parent_path`

```cpp
string_view parent_path(string_view path) safe;
```

Returns what comes before the file name, without the separator. It is empty if the path has
no directory in it.

- **Rust:** `Path::parent`

```cpp
assert(fs::parent_path("notes/a.txt") == "notes");
assert(fs::parent_path("a.txt").empty());
```

### `extension`

```cpp
string_view extension(string_view path) safe;
```

Returns the last dot of the file name and what follows it. It is empty if there is no dot,
or only one at the start of the name.

- **Rust:** `Path::extension`, which leaves out the dot

```cpp
assert(fs::extension("notes/a.tar.gz") == ".gz");
assert(fs::extension("notes/README").empty());
assert(fs::extension(".profile").empty());
```

### `stem`

```cpp
string_view stem(string_view path) safe;
```

Returns the file name without its extension.

- **Rust:** `Path::file_stem`

```cpp
assert(fs::stem("notes/a.txt") == "a");
assert(fs::stem("a.tar.gz") == "a.tar");
```

### `is_absolute`

```cpp
bool is_absolute(string_view path) safe;
```

Returns whether the path starts at the root, and so doesn't depend on the current
directory.

- **Rust:** `Path::is_absolute`

```cpp
assert(fs::is_absolute("/tmp"));
assert(!fs::is_absolute("notes/a.txt"));
```

### `normalized`

```cpp
string normalized(string_view path) safe;
```

Returns the path without `.` parts, and with each `..` removed together with the name
before it. If that name is a symbolic link, the result can be another file. `canonical` asks
the file system and is right in that case too. Rust has no such function.

```cpp
assert(fs::normalized("a/./b/../c") == "a/c");
```

## Asking about a file

The examples from here on keep their files in a directory of their own, made by this type:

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
    string base = fs::join(fs::temp_directory_path().or_panic().str(), "std2-guide-fs");
    for (int i = 0;; ++i) {
      string path = format("{}-{}", base, i);
      if (fs::create_directory(path.str()).or_panic())  // false if it exists
        return rel path;
    }
  }
};
```

### `exists`

```cpp
bool exists(string_view path) safe;
```

Returns whether there is a file or directory with this name. A symbolic link counts as what
it points to. It is false if the operating system can't tell.

- **Rust:** `Path::exists`

```cpp
scratch dir;
string path = dir.file("a.txt");
assert(!fs::exists(path.str()));
fs::write(path.str(), "text").or_panic();
assert(fs::exists(path.str()));
```

### `is_file`

```cpp
bool is_file(string_view path) safe;
```

Returns whether this is an ordinary file, or a symbolic link to one.

- **Rust:** `Path::is_file`

```cpp
scratch dir;
string path = dir.file("a.txt");
fs::write(path.str(), "text").or_panic();
assert(fs::is_file(path.str()));
assert(!fs::is_file(dir.path.str()));
```

### `is_directory`

```cpp
bool is_directory(string_view path) safe;
```

Returns whether this is a directory, or a symbolic link to one.

- **Rust:** `Path::is_dir`

```cpp
scratch dir;
assert(fs::is_directory(dir.path.str()));
assert(!fs::is_directory(dir.file("missing").str()));
```

### `is_symlink`

```cpp
bool is_symlink(string_view path) safe;
```

Returns whether the path itself is a symbolic link, whatever it points to.

- **Rust:** `Path::is_symlink`

```cpp
scratch dir;
string path = dir.file("link");
// std2 has no function that makes a link.
unsafe {
  std::filesystem::create_symlink("target", std::string(path.data(), path.size()));
}
assert(fs::is_symlink(path.str()));
assert(!fs::exists(path.str()));  // what it points to doesn't exist
```

### `file_size`

```cpp
expected<std::uint64_t, int> file_size(string_view path) safe;
```

Returns the size of an ordinary file in bytes.

- **Rust:** `fs::metadata(path)?.len()`

```cpp
scratch dir;
string path = dir.file("a.txt");
fs::write(path.str(), "hello").or_panic();
assert(fs::file_size(path.str()).or_panic() == 5);
assert(fs::file_size(dir.file("b.txt").str()).err_or_panic() == ENOENT);
```

### `last_write_time`

```cpp
expected<chrono::time_point<chrono::system_clock>, int> last_write_time(string_view path) safe;
```

Returns when the file was last written, as a point of the system clock. `chrono::to_utc`
gives its date.

- **Rust:** `fs::metadata(path)?.modified()`

```cpp
scratch dir;
string path = dir.file("a.txt");
fs::write(path.str(), "text").or_panic();
auto written = fs::last_write_time(path.str()).or_panic();
assert(written > chrono::parse_utc("2020-01-01T00:00:00Z").or_panic());
```

## Whole files

### `read`

```cpp
expected<vector<unsigned char>, int> read(string_view path) safe;
```

Returns the contents of a file as bytes.

- **Rust:** `fs::read`

```cpp
scratch dir;
string path = dir.file("data");
fs::write(path.str(), "ab").or_panic();
vector<unsigned char> bytes = fs::read(path.str()).or_panic();
assert((bytes == vector<unsigned char>{'a', 'b'}));
```

### `read_to_string`

```cpp
expected<string, int> read_to_string(string_view path) safe;
```

Returns the contents of a file as text. If they aren't UTF-8, the error is `EILSEQ`.

- **Rust:** `fs::read_to_string`

```cpp
scratch dir;
string path = dir.file("a.txt");
fs::write(path.str(), "text").or_panic();
assert(fs::read_to_string(path.str()).or_panic() == "text");
assert(fs::read_to_string(dir.file("b.txt").str()).err_or_panic() == ENOENT);
```

### `write`

```cpp
expected<(), int> write(string_view path, string_view text) safe;
expected<(), int> write(string_view path, const [unsigned char; dyn]^ data) safe;
```

Makes a file that holds the text or the bytes. If the file exists, its contents are
replaced. To add to the end of a file, use `file::open` with the mode `"a"`.

- **Rust:** `fs::write`

```cpp
scratch dir;
string path = dir.file("a.txt");
fs::write(path.str(), "old").or_panic();
fs::write(path.str(), "new").or_panic();  // replaces the contents
assert(fs::read_to_string(path.str()).or_panic() == "new");
vector<unsigned char> bytes = {1, 2, 3};
fs::write(path.str(), bytes.slice()).or_panic();
assert(fs::file_size(path.str()).or_panic() == 3);
```

## Making, copying and removing

### `create_directory`

```cpp
expected<bool, int> create_directory(string_view path) safe;
```

Makes a directory. The directory it is in has to exist. It returns true if it made one, and
false if there was one already.

- **Rust:** `fs::create_dir`, which fails if there is one

```cpp
scratch dir;
string notes = dir.file("notes");
assert(fs::create_directory(notes.str()).or_panic());
assert(!fs::create_directory(notes.str()).or_panic());  // it exists
assert(fs::create_directory(dir.file("x/y").str()).err_or_panic() == ENOENT);
```

### `create_directories`

```cpp
expected<bool, int> create_directories(string_view path) safe;
```

Makes a directory and those above it that are missing. It returns false if the directory
exists already.

- **Rust:** `fs::create_dir_all`

```cpp
scratch dir;
string deep = dir.file("one/two/three");
assert(fs::create_directories(deep.str()).or_panic());
assert(fs::is_directory(deep.str()));
```

### `copy_file`

```cpp
expected<(), int> copy_file(string_view from, string_view to, bool overwrite = false) safe;
```

Copies a file's contents and permissions. If there is a file called `to`, the error is
`EEXIST`, unless `overwrite` is true.

- **Rust:** `fs::copy`, which always overwrites

```cpp
scratch dir;
string a = dir.file("a.txt");
string b = dir.file("b.txt");
fs::write(a.str(), "text").or_panic();
fs::copy_file(a.str(), b.str()).or_panic();
assert(fs::read_to_string(b.str()).or_panic() == "text");
assert(fs::copy_file(a.str(), b.str()).err_or_panic() == EEXIST);
assert(fs::copy_file(a.str(), b.str(), true).is_ok());
```

### `rename`

```cpp
expected<(), int> rename(string_view from, string_view to) safe;
```

Gives a file or directory another name, which can be in another directory. A file that is
called `to` already is replaced without asking.

- **Rust:** `fs::rename`

```cpp
scratch dir;
string a = dir.file("a.txt");
string b = dir.file("b.txt");
fs::write(a.str(), "text").or_panic();
fs::rename(a.str(), b.str()).or_panic();
assert(!fs::exists(a.str()));
assert(fs::exists(b.str()));
```

### `remove`

```cpp
expected<bool, int> remove(string_view path) safe;
```

Removes a file, a symbolic link or an empty directory. It returns false if there was
nothing with that name.

- **Rust:** `fs::remove_file`, `fs::remove_dir`

```cpp
scratch dir;
string path = dir.file("a.txt");
fs::write(path.str(), "text").or_panic();
assert(fs::remove(path.str()).or_panic());
assert(!fs::remove(path.str()).or_panic());  // nothing is left to remove
```

### `remove_all`

```cpp
expected<std::uint64_t, int> remove_all(string_view path) safe;
```

Removes a file, or a directory with everything in it. It returns how many files and
directories that was, and 0 if there was nothing. A symbolic link is removed, but not what
it points to. This can't be undone.

- **Rust:** `fs::remove_dir_all`

```cpp
scratch dir;
string notes = dir.file("notes");
fs::create_directory(notes.str()).or_panic();
fs::write(fs::join(notes.str(), "a.txt").str(), "text").or_panic();
assert(fs::remove(notes.str()).err_or_panic() == ENOTEMPTY);
assert(fs::remove_all(notes.str()).or_panic() == 2);  // the file and the directory
```

## Listing directories

### `read_directory`

```cpp
expected<vector<directory_entry>, int> read_directory(string_view path) safe;
```

Returns what a directory holds, in no particular order.

- **Rust:** `fs::read_dir`

```cpp
scratch dir;
fs::write(dir.file("a.txt").str(), "text").or_panic();
fs::create_directory(dir.file("sub").str()).or_panic();
int files = 0;
int directories = 0;
for (fs::directory_entry e : fs::read_directory(dir.path.str()).or_panic()) {
  if (e.type == fs::file_type::regular) ++files;
  if (e.type == fs::file_type::directory) ++directories;
}
assert(files == 1 && directories == 1);
```

### `read_directory_recursive`

```cpp
expected<vector<directory_entry>, int> read_directory_recursive(string_view path) safe;
```

Returns what a directory holds, what the directories in it hold, and so on. Each directory
comes before its contents. Symbolic links aren't followed. Rust's standard library has no
such function.

```cpp
scratch dir;
fs::create_directory(dir.file("sub").str()).or_panic();
fs::write(dir.file("sub/a.txt").str(), "text").or_panic();
auto all = fs::read_directory_recursive(dir.path.str()).or_panic();
assert(all.size() == 2);
assert(all[0].name() == "sub");
assert(all[1].name() == "a.txt");
```

### `directory_entry`

```cpp
struct directory_entry {
  string path;
  file_type type;
  bool is_utf8;
};
```

One file or directory in a list. `path` is the path of the directory joined with the name,
so it can be used to open the file.

A name that isn't UTF-8 can't be held as text. The parts that are wrong are then replaced by
the character U+FFFD, and `is_utf8` is false. Such a `path` doesn't find the file.

- **Rust:** `DirEntry`

```cpp
scratch dir;
string path = dir.file("a.txt");
fs::write(path.str(), "text").or_panic();
auto all = fs::read_directory(dir.path.str()).or_panic();
assert(all[0].path == path);
assert(all[0].type == fs::file_type::regular);
assert(all[0].is_utf8);
```

### `directory_entry::name`

```cpp
string_view name(const self^) safe;
```

Returns the last part of `path`, the name in its directory.

- **Rust:** `DirEntry::file_name`

```cpp
scratch dir;
fs::write(dir.file("a.txt").str(), "text").or_panic();
auto all = fs::read_directory(dir.path.str()).or_panic();
assert(all[0].name() == "a.txt");
```

### `file_type`

```cpp
enum class file_type : unsigned char { regular, directory, symlink, other };
```

What a `directory_entry` is. A symbolic link is `symlink`, whatever it points to. `other`
stands for devices, pipes and the like.

- **Rust:** `FileType`

```cpp
scratch dir;
fs::create_directory(dir.file("sub").str()).or_panic();
auto all = fs::read_directory(dir.path.str()).or_panic();
assert(all[0].type == fs::file_type::directory);
```

## Known places

### `current_path`

```cpp
expected<string, int> current_path() safe;
```

Returns the current directory, where paths that aren't absolute start.

- **Rust:** `env::current_dir`

```cpp
string here = fs::current_path().or_panic();
assert(fs::is_absolute(here.str()) && fs::is_directory(here.str()));
```

### `temp_directory_path`

```cpp
expected<string, int> temp_directory_path() safe;
```

Returns the directory for temporary files. Nothing in it is removed for you.

- **Rust:** `env::temp_dir`

```cpp
string temp = fs::temp_directory_path().or_panic();
assert(fs::is_directory(temp.str()));
```

### `absolute`

```cpp
expected<string, int> absolute(string_view path) safe;
```

Returns the path from the root, by putting the current directory in front if needed. The
file doesn't have to exist.

- **Rust:** `path::absolute`

```cpp
string here = fs::current_path().or_panic();
string path = fs::absolute("a.txt").or_panic();
assert(path == fs::join(here.str(), "a.txt"));
```

### `canonical`

```cpp
expected<string, int> canonical(string_view path) safe;
```

Returns the path from the root without any symbolic link, `.` or `..` in it. Two paths lead
to the same place if this gives the same text for both. The file has to exist.

- **Rust:** `fs::canonicalize`

```cpp
scratch dir;
fs::create_directory(dir.file("sub").str()).or_panic();
string direct = fs::canonical(dir.path.str()).or_panic();
string around = fs::canonical(dir.file("sub/..").str()).or_panic();
assert(direct == around);
assert(fs::canonical(dir.file("missing").str()).err_or_panic() == ENOENT);
```
