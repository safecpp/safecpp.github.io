---
title: 'thread and this_thread'
description: 'Runs a function at the same time as the rest of the program.'
---

Runs a function at the same time as the rest of the program.

```cpp
class thread;
template<class R+> class join_handle;
namespace this_thread { }
```

There are three ways to start a thread:

- `thread::scope` runs a few functions, each on a thread of its own, and waits for
  all of them. The functions may borrow local variables. Prefer it when it fits.
- `thread::spawn` starts one thread and gives its result later.
- The `thread` constructor starts one thread that has no result.

Safe code can't have a data race. A value given to a thread must be `send`, and a
value that two threads borrow must be `sync`. The compiler rejects the call
otherwise. A `cell` isn't `sync`, for example; an `atomic` and a `mutex` are.

Two differences from `std::thread` matter:

- Dropping a `thread` lets it run on. It doesn't end the program.
- A thread started by the constructor or `spawn` can outlive the function that
  started it, so it can't be given a borrow of a local variable. Give it the value,
  or an `arc`.

A panic in any thread ends the whole program, so joining a thread can't fail as it
can in Rust.

## Starting a thread

### `thread`

```cpp
template<class F+, class... Args+>
thread/(where F: static, Args...: static)(F f, Args... args) safe
  requires(F~is_send && (Args~is_send && ...) && safe(mut f(rel args...)));
```

Starts a thread that calls `f(args...)`. The function and the arguments move to
the new thread, which drops them when it ends. What `f` returns is dropped too;
use `spawn` to get it.

If the operating system can't start a thread, the program panics.
`std::thread`'s constructor throws `std::system_error`.

- **Rust:** `thread::spawn`

```cpp
arc<atomic<int>> total(atomic<int>(0));
thread t([](arc<atomic<int>> sum, int n) safe { sum->fetch_add(n); }, cpy total, 5);
(rel t).join();
assert(total->load() == 5);
```

### `thread::spawn`

```cpp
template<class F+, class... Args+>
static auto spawn/(where F: static, Args...: static)(F f, Args... args) safe
  -> join_handle<decltype(f(rel args...))>
  requires(/* as the constructor, and the result is send and isn't void */);
```

Starts a thread as the constructor does, and returns a handle that gives what `f`
returned. A thread that can fail returns an `expected`.

A function that returns nothing isn't accepted. Use the constructor for that.

- **Rust:** `thread::spawn`

```cpp
join_handle<int> h = thread::spawn([](int n) safe {
  int sum = 0;
  for (int i : views::iota(1, n + 1))
    sum += i;
  return sum;
}, 100);
int sum = (rel h).join();
assert(sum == 5050);
```

## Ending a thread

### `thread::join`

```cpp
void join(self) safe;
```

Waits until the thread has returned. It uses up the `thread`, so it is called as
`(rel t).join()` and can't be called twice.

- **Rust:** `JoinHandle::join`

```cpp
arc<atomic<bool>> done(atomic<bool>(false));
thread t([d = cpy done]() safe { d->store(true); });
(rel t).join();  // 't' can't be used after this
assert(done->load());
```

### `~thread`

```cpp
~thread() safe;
```

Dropping a `thread` that wasn't joined lets it run on by itself. Nothing waits for
it then: when `main` returns, the program ends even if the thread is still
running.

- **Rust:** dropping a `JoinHandle`

```cpp
auto ch = channel<int>();
sender<int> tx = rel ch.0;
receiver<int> rx = rel ch.1;
{
  thread t([tx = rel tx]() safe { tx.send(1).or_panic(); });
}  // 't' is dropped here, and its thread runs on
assert(rx.recv().or_panic() == 1);
```

### `join_handle::join`

```cpp
R join(self) safe;
```

Waits until the thread has returned and gives its result. It uses up the handle.
If the handle is dropped instead, the thread runs on and its result is dropped
when it ends.

- **Rust:** `JoinHandle::join`

```cpp
auto h = thread::spawn([](string_view text) safe { return parse<int>(text); },
                       string_view("12x"));
expected<int, parse_error> result = (rel h).join();
assert(result.is_err());
```

## Threads that borrow

### `thread::scope`

```cpp
template<class... F+>
static void scope(F... fs) safe
  requires((F~is_send && ...) && (safe(mut fs()) && ...));
```

Calls each function on a thread of its own and returns when all have returned.
Because no thread is left afterwards, the functions may borrow local variables.
Several can share a `const` borrow of something that is `sync`; a mutable borrow
belongs to one function alone. A function gives its result by writing through a
borrow.

- **Panics:** if a thread can't be started, after those that did start have
  returned
- **Rust:** `thread::scope` with a `spawn` for each function

```cpp
vector<int> v = {3, 1, 4, 1, 5};
int sum = 0;
int largest = 0;
thread::scope(
  [r = ^mut sum, s = v.slice()]() mutable safe {
    for (const int^ x : s) *r += *x;
  },
  [r = ^mut largest, s = v.slice()]() mutable safe {
    for (const int^ x : s) if (*x > *r) *r = *x;
  });
assert(sum == 14 && largest == 5);
```

### `thread::scope_each`

```cpp
template<iterator I, class F>
static void scope_each(I it, F f) safe
  requires(/* the items are send, f is sync and can be called with an item */);
```

Calls `f(item)` for each item that an iterator gives, each on a thread of its own,
and returns when all have returned. The items can be borrows, as from
`mut v.iter()`, which gives each thread one element to change.

It starts as many threads as there are items. For a long list, make one item of
each part of it.

- **Panics:** if a thread can't be started, after those that did start have
  returned
- **Rust:** `thread::scope` with a `spawn` in a loop

```cpp
vector<int> v = {1, 2, 3};
thread::scope_each(mut v.iter(), [](int^ x) safe { *x *= 10; });
assert((v == vector<int>{10, 20, 30}));
```

## The machine and the calling thread

### `thread::hardware_concurrency`

```cpp
static unsigned hardware_concurrency() noexcept safe;
```

Returns how many threads the machine can run at once, or 1 if that isn't known.
Use it to decide how many parts to divide work into.

- **Rust:** `available_parallelism`

```cpp
assert(thread::hardware_concurrency() >= 1);
```

### `this_thread::sleep_for`

```cpp
void sleep_for(chrono::duration d) noexcept safe;
```

Stops the calling thread for at least `d`. It returns at once if `d` is zero or
negative. To wait for another thread, use `join`, a channel or a
`condition_variable` instead of sleeping.

- **Rust:** `thread::sleep`

```cpp
auto start = chrono::steady_clock::now();
this_thread::sleep_for(chrono::milliseconds(2));
assert(chrono::steady_clock::now() - start >= chrono::milliseconds(2));
```

### `this_thread::yield`

```cpp
void yield() noexcept safe;
```

Lets other threads run before this one goes on. It belongs in a loop that waits
for something that is about to happen.

- **Rust:** `thread::yield_now`

```cpp
arc<atomic<bool>> ready(atomic<bool>(false));
thread t([r = cpy ready]() safe { r->store(true); });
while (!ready->load())
  this_thread::yield();
(rel t).join();
assert(ready->load());
```
