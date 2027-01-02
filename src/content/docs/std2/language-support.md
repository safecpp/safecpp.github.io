---
title: 'Language support'
description: 'The names in std2 that the compiler itself uses: for literals, braced lists, thread safety, unchecked subscripts, and return?.'
---

The names in std2 that the compiler itself uses: for literals, braced lists,
thread safety, unchecked subscripts, and `return?`.

A program rarely needs to write these. They matter when you write a container, a
string type or a result type of your own.

## String literals

### `string_constant`

```cpp
template<class CharT> class string_constant;
```

What a string literal becomes in safe code. A `const char*` doesn't know how long
its text is or whether it still exists. A `string_constant` knows its length, and
its text is there for the whole program. A function that takes one accepts only
literals.

Only the compiler can make a `string_constant`; it has no public constructor. The
literal must be valid Unicode text. One such as `"\xff"` is a compile-time error
here, though it can still initialize a `const char*` or an array.

For a function that should take any text, use `string_view`, which a literal also
converts to.

- **Rust:** `&'static str`

```cpp
std::size_t length_of(string_constant<char> s) safe {
  return (*s.text())~length;
}
```

```cpp
assert(length_of("hello") == 5);
```

### `text`

```cpp
constexpr const [CharT; dyn]^/static text(self) noexcept safe;
```

Returns the characters of the literal as a slice, without the null at the end.
The slice can be kept for as long as the program runs.

- **Rust:** `as_bytes`

```cpp
string_constant<char> s = "abc";
const [char; dyn]^/static units = s.text();
assert((*units)~length == 3);  // the null at the end isn't included
assert(units[0] == 'a');
```

## Braced lists

### `initializer_list`

```cpp
template<class T> class initializer_list/(a);

constexpr initializer_list() noexcept safe;
```

What a braced list becomes when a parameter has this type. A constructor that
takes one can be called as `vector<int> v = {1, 2, 3}`.

A `std::initializer_list` only lets its elements be copied. This one owns them,
so a container can take them out, even if they can't be copied. The list can't be
copied, and it can't be used after the array that holds its elements is gone: at
the end of the statement, or of the scope of a variable that the braced list
initializes.

The constructor without arguments makes an empty list.

- **Rust:** an array taken by value, `[T; N]`

```cpp
class bag {
  vector<string> items_;

public:
  bag(initializer_list<string> items) safe {
    while (true) {
      optional<string> item = mut items.next();
      if (item.is_none()) break;
      mut items_.push_back((rel item).or_panic());
    }
  }

  std::size_t size(const self^) safe { return self->items_.size(); }
};
```

```cpp
bag b = {string("pen"), string("key")};
assert(b.size() == 2);
initializer_list<int> none;
assert(none.size() == 0);
```

### `next`

```cpp
constexpr optional<T> next(self^) noexcept safe;
```

Takes the next element out of the list and returns it, or returns `.none` when
there are none left. The list doesn't implement `iterator`, so go through it with
a `while` loop, as the constructor above does.

- **Rust:** `next`, on the array's `into_iter()`

```cpp
int first_of(initializer_list<int> list) safe {
  return (mut list.next()).unwrap_or(-1);
}
```

```cpp
assert(first_of({4, 5, 6}) == 4);
assert(first_of({}) == -1);
```

### `size`

```cpp
constexpr std::size_t size(const self^) noexcept safe;
```

Returns how many elements are left in the list. A container can use it to
allocate its memory once.

- **Rust:** `len`

```cpp
std::size_t left_after_one(initializer_list<int> list) safe {
  mut list.next();
  return list.size();
}
```

```cpp
assert(left_after_one({4, 5, 6}) == 2);
```

### `slice`

```cpp
constexpr [T; dyn]^ slice(self^) noexcept safe;
constexpr const [T; dyn]^ slice(const self^) noexcept safe;
```

Borrows the elements that are left as a slice, to read or, with `mut`, to change.

- **Rust:** `as_slice`, `as_mut_slice`

```cpp
int largest(initializer_list<int> list) safe {
  sort(mut list.slice());
  const [int; dyn]^ sorted = list.slice();
  return sorted[(*sorted)~length - 1];
}
```

```cpp
assert(largest({4, 9, 6}) == 9);
```

### `data`

```cpp
constexpr T* data(self^) noexcept safe;
constexpr const T* data(const self^) noexcept safe;
```

Returns a pointer to the first element that is left. Using the pointer is unsafe.
It is null for an empty list made without arguments.

- **Rust:** `as_mut_ptr`, `as_ptr`

```cpp
int second_of(initializer_list<int> list) safe {
  assert(list.size() >= 2);
  const int* p = list.data();
  unsafe { return p[1]; }  // there are at least two
}
```

```cpp
assert(second_of({4, 5, 6}) == 5);
```

### `advance`

```cpp
void advance(self^, std::size_t n) noexcept;  // not safe
```

Removes the first `n` elements from the list without destroying them. A container
uses it after it has moved the elements into its own memory through `data()`,
which is faster than calling `next` for each.

It isn't `safe`. The program has to know that `n` is no more than `size()`, and
that the elements have been taken out. An element that wasn't is never destroyed.

```cpp
int sum_of_two(initializer_list<int> list) safe {
  assert(list.size() >= 2);
  unsafe {
    const int* p = list.data();
    int sum = p[0] + p[1];
    mut list.advance(2);  // the first two have been taken
  }
  assert(list.size() == 1);
  return sum;
}
```

```cpp
assert(sum_of_two({4, 5, 6}) == 9);
```

### `~initializer_list`

```cpp
~initializer_list() safe;
```

Destroys the elements that nobody took out.

```cpp
void ignore(initializer_list<rc<int>> list) safe {}
```

```cpp
rc<int> counted(1);
ignore({cpy counted, cpy counted});
assert(counted.strong_count() == 1);  // both copies are gone
```

## Thread safety

### `send`

```cpp
interface send {};
```

A type is `send` if a value of it can be given to another thread. `thread`
requires it of the function and the arguments that it is given.

There is nothing to implement. The compiler works it out: a class is `send` if
all its members are. Raw pointers aren't, and neither is `rc`, whose count can
only be changed by one thread at a time. Test a type with `T~is_send` or
`impl<T, send>`.

- **Rust:** `Send`

```cpp
static_assert(vector<int>~is_send);
static_assert(!rc<int>~is_send);  // its count isn't atomic
static_assert(impl<arc<int>, send>);
```

### `sync`

```cpp
interface sync {};
```

A type is `sync` if several threads can use one value of it at the same time
through shared borrows. The compiler works it out as for `send`. A type that can
be changed through a shared borrow, such as `cell`, isn't `sync`. Putting it in a
`mutex` makes it so.

- **Rust:** `Sync`

```cpp
static_assert(vector<int>~is_sync);
static_assert(!cell<int>~is_sync);  // changes through a shared borrow
static_assert(impl<mutex<cell<int>>, sync>);
```

### Overriding `send` and `sync`

```cpp
class [[unsafe::send(condition), unsafe::sync(condition)]] C;
```

A class that holds a raw pointer is neither `send` nor `sync`, even if it uses
the pointer correctly. These attributes say otherwise. Without a condition they
mean true. `[[unsafe::send(false)]]` does the opposite, and keeps a class on its
thread.

The compiler believes what the attributes say. A wrong one allows data races in
safe code, which is why the names start with `unsafe`.

- **Rust:** `unsafe impl Send for C {}`, `impl !Send for C {}`

```cpp
// Owned by a C library that may be called from any thread.
class [[unsafe::send, unsafe::sync]] handle {
  void* unsafe raw_ = nullptr;

public:
  bool is_open(const self^) safe { return self->raw_ != nullptr; }
};
```

```cpp
static_assert(!impl<void*, send>);
static_assert(handle~is_send && handle~is_sync);
```

## Unchecked subscripts

### `no_runtime_check`

```cpp
struct no_runtime_check {};
```

The type that marks an `operator[]` without a bounds check. `a[i; unsafe]` on a
class calls `a.operator[](i, no_runtime_check{})`. Declare that overload in a
container of your own to allow it. On an array or a slice the compiler leaves
out the check itself.

The overload isn't `safe`, so in safe code the expression has to be in an
`unsafe` block. The program then has to know that the index is in bounds.

- **Rust:** `get_unchecked`

```cpp
class week {
  [int; 7] hours_ = {8, 8, 8, 8, 8, 0, 0};

public:
  const int^ operator[](const self^, std::size_t day) safe {
    return ^const self->hours_[day];  // checked
  }

  // Precondition: day < 7.
  const int^ operator[](const self^, std::size_t day, no_runtime_check) {
    return ^const self->hours_[day; unsafe];
  }
};
```

```cpp
week w;
assert(w[4] == 8);
int sum = 0;
for (std::size_t day : views::iota(std::size_t(0), 7))
  sum += w[day; unsafe];  // day is less than 7
assert(sum == 40);
```

## Results that can fail

### `[[safety::unwrap]]`

```cpp
choice C { [[safety::unwrap]] value(T), /* other alternatives */ };
```

Marks the alternative of a choice that holds the normal result. The operators
`return?`, `break?` and `continue?` then work on the choice. They give the value
of that alternative, or leave with one of the others. In std2 it marks `some` of
`optional` and `ok` of `expected`.

A `for` loop uses it as well: it runs for as long as `next` returns the marked
alternative.

- **Rust:** the unstable trait `Try`

```cpp
choice reply {
  [[safety::unwrap]] text(string),
  refused,
  failed(int)
};

reply shout(reply r) safe {
  string s = return? rel r;  // returns here unless r is .text
  mut s.push_back('!');
  return .text(rel s);
}
```

```cpp
bool shouted = match (shout(.text(string("hi")))) -> bool {
  .text(s) => s == "hi!";
  _ => false;
};
bool passed_on = match (shout(.failed(3))) -> bool {
  .failed(code) => code == 3;
  _ => false;
};
assert(shouted && passed_on);
```

### `return?`

```cpp
T value = return? e;
```

Gives the value in `e`. If `e` has none, the function returns, with the `.none`
or the `.err` that `e` holds. So the return type of the function must be able to
hold it: an `optional` for an `optional`, an `expected` with the same type of
error for an `expected`.

`e` is used up. A variable is written `return? rel x`. In a template, the type of
`e` can't depend on a template parameter; that holds for `break?` and `continue?`
too.

- **Rust:** `e?`

```cpp
optional<int> sum_of_ends(const vector<int>^ v) safe {
  auto it = v->iter();
  const int^ first = return? mut it.next();
  const int^ last = return? mut it.next_back();
  return .some(*first + *last);
}
```

```cpp
vector<int> v = {1, 2, 3};
assert(sum_of_ends(^const v) == optional<int>(.some(4)));
vector<int> none;
assert(sum_of_ends(^const none).is_none());
```

### `break?`

```cpp
T value = break? e;
```

Gives the value in `e`, or leaves the loop if there is none.

- **Rust:** `let Some(value) = e else { break };`

```cpp
vector<int> v = {1, 2, 3};
int sum = 0;
while (true) {
  int x = break? mut v.pop_back();
  sum += x;
}
assert(sum == 6);
```

### `continue?`

```cpp
T value = continue? e;
```

Gives the value in `e`, or goes on with the next round of the loop if there is
none.

- **Rust:** `let Some(value) = e else { continue };`

```cpp
vector<optional<int>> readings;
mut readings.push_back(.some(4));
mut readings.push_back(.none);
mut readings.push_back(.some(5));
int sum = 0;
for (optional<int> r : rel readings)
  sum += continue? rel r;
assert(sum == 9);
```
