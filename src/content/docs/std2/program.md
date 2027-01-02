---
title: 'Panics and the program'
description: "Stopping on a mistake, and the program's arguments, environment and exit."
---

Stopping on a mistake, and the program's arguments, environment and exit.

A panic is how std2 reacts to a mistake in the program, such as an index out of
bounds: it prints where that happened and ends the program at once. It is
Rust's `panic!` with `panic = "abort"`. It can't be caught, and no destructor
runs. For a failure that a correct program has to deal with, such as a missing
file, return an `expected`.

`assert`, `std::abort` and `std::terminate` can be called from safe code as they
are.

## Panics

### `panic`

```cpp
constexpr [[noreturn, safety::panic(panic_code::generic)]] 
void panic(str msg, source_location loc = source_location::current()) noexcept safe;
```

Prints the file, line and column of the call, the name of the function it is in,
and `msg` to standard error, and then calls `abort()`. Leave out `loc`, unless
you want to report another place, such as your function's caller.

- **Rust:** `panic!`

```cpp
int percent(int part, int whole) safe {
  if (whole == 0) panic("percent of nothing");
  return 100 * part / whole;
}
```

```cpp
assert(percent(1, 4) == 25);
// percent(1, 0) would end the program here
```

### `panic_bounds`

```cpp
constexpr [[noreturn, safety::panic(panic_code::bounds)]] 
void panic_bounds(str msg, source_location loc = source_location::current()) noexcept safe;
```

Does the same as `panic`, and is marked as a panic about an index. Use it for
the bounds checks of your own containers.

- **Rust:** `panic!`

```cpp
struct week {
  [int; 7] hours;

  int on_day(const self^, int day) safe {
    if (day < 1 || day > 7) panic_bounds("day must be from 1 to 7");
    return self->hours[day - 1];
  }
};
```

```cpp
week w{{8, 8, 8, 8, 4, 0, 0}};
assert(w.on_day(5) == 4);
```

### `panic_code`

```cpp
enum class panic_code { generic, bounds, divide_by_zero, lifetime };
```

The kinds of panic. The attribute `[[safety::panic(code)]]` on a function tells
the compiler that calling it is a panic of that kind. The compiler uses the same
kinds for the checks it adds itself. Most programs call `panic` and never need
this.

```cpp
assert(panic_code::generic != panic_code::bounds);
```

## Where a call was made

A `source_location` is a place in the source: a file, a function, a line and a
column. It is Rust's `core::panic::Location` and `std::source_location`.

### `source_location::current`

```cpp
static constexpr source_location current(/* filled in by the compiler */) noexcept safe;
static constexpr consteval source_location current(const char* file_name, const char* function_name,
                                                   uint32_t line, uint32_t column) noexcept safe;
```

Without arguments, gives the place where it is written. As the default argument
of a parameter, it gives the place of the call instead, so a function can find
out where it was called from.

With four arguments, it makes a location of your own, for example to report a
place in another file. This happens while compiling, and the names have to be
string literals or other constant text that ends in a null character.

- **Rust:** `Location::caller()` in a function with `#[track_caller]`

```cpp
uint32_t line_of_caller(source_location loc = source_location::current()) safe {
  return loc.line();
}
```

```cpp
uint32_t first = line_of_caller();
uint32_t second = line_of_caller();
assert(second == first + 1);

source_location made = source_location::current("table.txt", "row", 3, 1);
assert(made.line() == 3);
```

### `file_name`

```cpp
constexpr const char* file_name(const self^) noexcept safe;
```

Returns the name of the file, as null-terminated text that is never null.
Reading through the pointer is unsafe.

- **Rust:** `file`

```cpp
source_location loc = source_location::current("table.txt", "row", 3, 1);
const char* name = loc.file_name();
unsafe { assert(std::strcmp(name, "table.txt") == 0); }
```

### `function_name`

```cpp
constexpr const char* function_name(const self^) noexcept safe;
```

Returns the name of the function, in the same form as `file_name`.

```cpp
source_location loc = source_location::current();
const char* name = loc.function_name();
unsafe { assert(std::strcmp(name, "function_name") == 0); }
```

### `line`

```cpp
constexpr uint32_t line(const self^) noexcept safe;
```

Returns the line, counted from 1.

- **Rust:** `line`

```cpp
source_location loc = source_location::current("table.txt", "row", 3, 1);
assert(loc.line() == 3);
```

### `column`

```cpp
constexpr uint32_t column(const self^) noexcept safe;
```

Returns the column, counted from 1.

- **Rust:** `column`

```cpp
source_location loc = source_location::current("table.txt", "row", 3, 1);
assert(loc.column() == 1);
```

## The program

### `args`

```cpp
vector<string_view/static> args() safe;
```

Returns the arguments that the program was started with. The first is by
convention the program's name. It can be called anywhere, not only in `main`,
and the views stay valid until the program ends. It exists on systems whose C
library is glibc or Apple's.

- **Panics:** if an argument isn't UTF-8
- **Rust:** `std::env::args`

```cpp
vector<string_view/static> arguments = args();
assert(arguments.size() == 1);  // only the program's name
```

### `env_var`

```cpp
expected<string, env_error> env_var(string_view name) safe;
```

Returns a copy of the value of an environment variable. A variable that is set
to nothing gives an empty string, not an error. Changing the environment with
`setenv` is unsafe, because another thread may be reading it.

- **Rust:** `std::env::var`

```cpp
assert(env_var("PATH").is_ok());
assert(env_var("NO_SUCH_VARIABLE").is_err());
```

### `env_error`

```cpp
enum class env_error { not_present, not_utf8 };
```

Why `env_var` gave no value: the variable isn't set, or its value isn't UTF-8.
It implements `error`, so `message` gives a text to show, and `display`, so it
can be printed.

- **Rust:** `std::env::VarError`

```cpp
env_error e = env_var("NO_SUCH_VARIABLE").err_or_panic();
assert(e == env_error::not_present);
assert(e.error::message() == "environment variable not found");
```

### `exit`

```cpp
[[noreturn]] void exit(int status) noexcept safe;
```

Ends the program and gives `status` to whoever started it; 0 means success. As
with `std::exit`, output is flushed and objects with static storage are
destroyed, but local variables aren't. A `const` object with static storage that
is declared in safe code isn't destroyed either.

C leaves a second call undefined. Here, another thread that calls it waits for
the program to end. Write `std2::exit` if the file has `using namespace std2`,
because C's `exit` is in the global namespace.

- **Panics:** if a destructor or function that `exit` runs calls it again
- **Rust:** `std::process::exit`

```cpp
string text("not destroyed");
assert(!text.empty());
std2::exit(0);  // the program ends here, with status 0
```
