---
title: 'function'
description: 'An owned callable of any type, such as a lambda with what it captured.'
---

An owned callable of any type, such as a lambda with what it captured.

```cpp
template<class R, class... Args> class function<R(Args...)>/(b = static);
template<class R, class... Args> class function<R(Args...) const>/(b = static);
template<class R, class... Args> class send_function<R(Args...)>/(b = static);
template<class R, class... Args> class send_function<R(Args...) const>/(b = static);
```

Every lambda has a type of its own. A `function<int(int)>` can hold any of them
that takes an `int` and gives an `int`, so different ones can go in one
`vector`, or in a member of a class. A function that only calls what it is given
doesn't need this; a template parameter does the job without an allocation. It
is Rust's `Box<dyn Fn(...)>` and `std::move_only_function`.

There are four forms. Choose by whether the callable changes what it captured,
and whether it goes to another thread:

| Type | The callable | Called as | Rust |
|---|---|---|---|
| `function<R(Args...)>` | May change what it captured | `mut f(x)` | `Box<dyn FnMut(Args) -> R>` |
| `function<R(Args...) const>` | Doesn't change it | `f(x)` | `Box<dyn Fn(Args) -> R>` |
| `send_function<R(Args...)>` | As the first, and is `send` | `mut f(x)` | `Box<dyn FnMut(Args) -> R + Send>` |
| `send_function<R(Args...) const>` | As the second, and is `send` and `sync` | `f(x)` | `Box<dyn Fn(Args) -> R + Send + Sync>` |

Four differences from `std::function` matter in safe code:

- It always holds a callable. For one that may be absent, use
  `optional<function<...>>`.
- It can be moved with `rel` but not copied.
- The callable has to be `safe`.
- The compiler checks that whatever the callable borrowed outlives the
  `function`.

The result `R` can't be a borrow. A borrow in `Args` lasts for the call only, so
a callable that keeps one doesn't compile.

## In one thread

### `function`

```cpp
template<class F+> function/(where F: b)(F f) safe;
```

Takes ownership of `f` and stores it on the heap. The result of `f` has to
convert to `R`; if `R` is `void`, it is dropped. A pointer to a function and an
object with an `operator()` work as well as a lambda. The conversion is
implicit, so a lambda can be given where a `function` is expected.

- **Panics:** if memory runs out
- **Rust:** `Box::new(|x| ...)`

```cpp
int by = 3;
vector<function<int(int) const>> steps;
mut steps.push_back([by](int x) safe { return x + by; });
mut steps.push_back([](int x) safe { return x * 2; });
int n = 1;
for (const function<int(int) const>^ step : steps)
  n = (*step)(n);
assert(n == 8);
```

The lifetime `/b` says how long the things that the callable borrowed live. For a
local variable the compiler finds it. A member or a return type without a
lifetime takes only callables that borrow nothing, or only what lives for the
whole program. To allow others, write it out: `function<void()>/a`.

```cpp
int clicks = 0;
{
  function<void()> on_click = [c = ^clicks]() mutable safe { *c += 1; };
  mut on_click();
  mut on_click();
}  // the borrow of 'clicks' ends here
assert(clicks == 2);
```

### `operator()`

```cpp
R operator()(self^, Args... args) safe;        // function<R(Args...)>
R operator()(const self^, Args... args) safe;  // function<R(Args...) const>
```

Calls the callable. The first form needs `mut`, because the call may change what
was captured.

- **Rust:** `f(x)`

```cpp
function<int()> counter = [n = 0]() mutable safe { return ++n; };
mut counter();
assert(mut counter() == 2);

function<int(int) const> twice = [](int x) safe { return 2 * x; };
assert(twice(4) == 8);
```

## Across threads

### `send_function`

```cpp
template<class F+> send_function/(where F: b)(F f) safe;
```

As `function`, for a callable that can go to another thread. Everything it
captured has to be `send`, and for the `const` form `sync` too: an `arc` is
fine, an `rc` isn't. The `send_function` itself is then `send` and `sync`; a
`function` is neither, whatever it holds.

- **Panics:** if memory runs out
- **Rust:** `Box::new(|x| ...)` as a `Box<dyn FnMut(...) + Send>`

```cpp
send_function<int(int) const> add_one = [](int x) safe { return x + 1; };
assert(add_one(1) == 2);
```

### `operator()` of `send_function`

```cpp
R operator()(self^, Args... args) safe;        // send_function<R(Args...)>
R operator()(const self^, Args... args) safe;  // send_function<R(Args...) const>
```

Calls the callable, as for `function`. A `thread` can be given a
`send_function`, and calls it in the new thread.

- **Rust:** `f(x)`

```cpp
auto total = arc<atomic<int>>(atomic<int>(0));
send_function<void()> job = [total = cpy total]() safe { total->fetch_add(5); };
thread worker(rel job);  // the thread calls it
(rel worker).join();
assert(total->load() == 5);
```
