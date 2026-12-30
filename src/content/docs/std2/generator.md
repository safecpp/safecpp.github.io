---
title: 'generator'
description: 'What a coroutine returns when it gives a series of values one at a time.'
---

What a coroutine returns when it gives a series of values one at a time.

```cpp
template<class T> class generator/(a);
```

A generator is the short way to write an iterator. The function body computes the
values in an ordinary loop and hands out each one with `co_yield`. The function
is paused there until the next value is asked for, and keeps its variables in the
meantime.

It is `std::generator` from C++23. Rust has nothing like it in its stable
version; `gen` blocks are planned.

A generator can't be copied, and it can be gone through only once.

## Writing a generator

### `generator`

```cpp
generator<T>/static f(...) safe;
```

A function that contains `co_yield` and returns a `generator<T>` is a generator
of `T`. Calling it makes the generator, but doesn't run the body yet. Its
constructor isn't public: a call is the only way to make one. The body ends as
usual, or with `co_return` without a value. `co_await` can't be used in it.

`/static` says that the generator doesn't borrow anything. It is needed for a
function whose parameters hold no borrows, as here.

- **Panics:** if there is no memory for the coroutine's variables

An exception that leaves the body ends the program.

```cpp
generator<int>/static count_up(int from, int to) safe {
  for (; from != to; ++from)
    co_yield from;
}
```

A `for` loop takes the generator by value. For one that has a name, write
`rel g`.

```cpp
int sum = 0;
for (int i : count_up(1, 4))
  sum += i;
assert(sum == 1 + 2 + 3);
```

### A generator as an iterator

```cpp
impl generator<T> : iterator;
impl generator<T> : make_iter;
```

A generator is an [iterator](/std2/iterator/), so the [views](/std2/views/) and
the [iterator functions](/std2/iterator-functions/) take it.

```cpp
auto square = [](int i) safe { return i * i; };
auto squares = to<vector<int>>(views::transform(count_up(1, 4), square));
assert((squares == vector<int>{1, 4, 9}));
```

### Borrowing

```cpp
generator<T> f(const U^ x) safe;
```

A generator can borrow from its caller. With one borrow among the parameters,
the return type needs no lifetime: it is that of the parameter. What is borrowed
can't be changed or destroyed while the generator exists.

The items can be borrows too, but only of what the caller owns. An item can't
borrow a variable of the coroutine, which could be gone while the caller still
has the item. The compiler rejects that.

```cpp
generator<string_view> long_words(const string^ text) safe {
  for (string_view word : text->str().split_whitespace())
    if (word.size() > 3) co_yield word;
}
```

```cpp
string text("the quick brown fox");
std::size_t total = 0;
for (string_view word : long_words(^const text))
  total += word.size();
assert(total == 5 + 5);  // "quick" and "brown"
```

A generator whose items hold borrows works in a `for` loop and with the functions
and views that hand on the items, such as `to_vector` and `views::filter`. For now,
the compiler still rejects it in `views::peekable`, `views::zip` and a
`views::transform` whose function returns a borrow. Collect the items with `to_vector` first and
use the `into_iter` of the vector.

### Yielding owned values

```cpp
co_yield rel x;
```

`co_yield` takes its value by value. A string, a container or another value that
isn't copied by itself is given away with `rel`, and the caller owns it from
then on. To keep it too, write `co_yield cpy x`.

```cpp
generator<string>/static lines_of(string name) safe {
  string greeting("Hello ");
  mut greeting.append(name.str());
  co_yield rel greeting;
  co_yield rel name;
}
```

```cpp
auto g = lines_of(string("Ada"));
assert((mut g.next()).or_panic() == "Hello Ada");
assert((mut g.next()).or_panic() == "Ada");
```

## Using a generator

### `next`

```cpp
optional<T> next(self^) safe;
```

Runs the coroutine up to its next `co_yield` and returns the value. When the
coroutine ends it returns `.none`, and so does every call after that.

This generator writes down how far it has come:

```cpp
generator<int> logged(vector<int>^ log) safe {
  mut log->push_back(1);
  co_yield 10;
  mut log->push_back(2);
}
```

- **Rust:** `Iterator::next`

```cpp
vector<int> log;
auto g = logged(^log);
assert(mut g.next() == optional<int>(.some(10)));
assert((mut g.next()).is_none());
assert((mut g.next()).is_none());
drp g;
assert((log == vector<int>{1, 2}));
```

### `~generator`

```cpp
~generator() safe;
```

Ends the coroutine where it is paused, and destroys its variables and parameters.
The rest of its body doesn't run. With `logged` from above:

```cpp
vector<int> log;
auto g = logged(^log);
mut g.next();
drp g;  // the coroutine never runs its last statement
assert((log == vector<int>{1}));
```

### `promise_type`

```cpp
class promise_type;
```

The part of a generator that the compiler uses to run the coroutine. It is public
because the language requires it. A program has no use for it.
