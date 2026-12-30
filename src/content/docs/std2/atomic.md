---
title: 'atomic and atomic_flag'
description: 'A value that several threads can read and change at the same time without a lock.'
---

A value that several threads can read and change at the same time without a lock.

```cpp
template<class T> class atomic;
class atomic_flag;
```

Each operation on an `atomic` happens in one step, so no thread sees a
half-finished change. Use it for a counter, a flag or another single small value.
To keep several values in step with each other, use a `mutex`.

An `atomic` is changed through a shared borrow, `const atomic<T>^`. That is what
lets several threads hold one, and why `store` works on a `const` atomic. To
share one, let scoped threads borrow it, or put it in an `arc`.

`T` must be a type that `std::atomic` accepts, which is one that can be copied
byte by byte. An `atomic` can be shared when `T` is `send`. It can't be copied.
It is Rust's `AtomicI32`, `AtomicBool` and the others, and `std::atomic<T>`.

**Memory orders.** Most members take a `std::memory_order` last. It says what
other threads may conclude about the rest of memory from this operation. The
default, `std::memory_order_seq_cst`, is the strictest and always correct. A
weaker one can be faster, but is easy to get wrong. A wrong order never makes the
atomic itself undefined.

- **Panics:** any member that is given a value that is none of the memory orders

## Reading and writing

### `atomic`

```cpp
constexpr atomic(T t = T()) safe requires(is_clone_v<T>);
```

Makes an atomic that holds `t`, or `T()` if nothing is given.

- **Rust:** `AtomicI32::new`

```cpp
atomic<int> zero;
atomic<int> n(5);
assert(zero.load() == 0 && n.load() == 5);
```

### `atomic::load`

```cpp
T load(const self^, std::memory_order memory_order = std::memory_order_seq_cst) noexcept safe;
```

Returns a copy of the value.

- **Panics:** if the order is `release` or `acq_rel`, which a read can't have
- **Rust:** `load`

```cpp
atomic<int> n(5);
assert(n.load() == 5);
assert(n.load(std::memory_order_relaxed) == 5);
```

### `atomic::store`

```cpp
void store(const self^, T op, std::memory_order memory_order = std::memory_order_seq_cst) noexcept safe;
```

Replaces the value with `op`.

- **Panics:** if the order is `consume`, `acquire` or `acq_rel`, which a write
  can't have
- **Rust:** `store`

```cpp
const atomic<int> n(1);
n.store(2);  // 'n' is const, and other threads may be using it
assert(n.load() == 2);
```

### `atomic::exchange`

```cpp
T exchange(const self^, T op, std::memory_order memory_order = std::memory_order_seq_cst) noexcept safe;
```

Replaces the value with `op` and returns the old value, in one step.

- **Rust:** `swap`

```cpp
atomic<int> n(1);
int old = n.exchange(2);
assert(old == 1 && n.load() == 2);
```

### `atomic::compare_exchange_strong`

```cpp
bool compare_exchange_strong(const self^, T^ expected, T desired,
                             std::memory_order memory_order = std::memory_order_seq_cst) noexcept safe;
bool compare_exchange_strong(const self^, T^ expected, T desired,
                             std::memory_order success, std::memory_order failure) noexcept safe;
```

Changes the value only if it is still what you expect. If the value equals
`*expected`, it stores `desired` and returns true. If not, it leaves the value
alone, writes what it found to `*expected` and returns false.

The second form takes one memory order for each outcome. A failure only reads, so
`failure` has to be an order that a read can have.

- **Panics:** if `failure` is `release` or `acq_rel`
- **Rust:** `compare_exchange`

```cpp
atomic<int> n(5);
int expected = 4;
assert(!n.compare_exchange_strong(^expected, 9));
assert(expected == 5);  // the value that was found
assert(n.compare_exchange_strong(^expected, 9));
assert(n.load() == 9);
```

### `atomic::compare_exchange_weak`

```cpp
bool compare_exchange_weak(const self^, T^ expected, T desired,
                           std::memory_order memory_order = std::memory_order_seq_cst) noexcept safe;
bool compare_exchange_weak(const self^, T^ expected, T desired,
                           std::memory_order success, std::memory_order failure) noexcept safe;
```

As `compare_exchange_strong`, but it may fail even though the values are equal.
It is faster on some machines. Use it in a loop that tries again, which is how to
build an operation that `atomic` doesn't have.

- **Panics:** if `failure` is `release` or `acq_rel`
- **Rust:** `compare_exchange_weak`

```cpp
atomic<int> n(5);
int seen = n.load();
int doubled = seen * 2;
while (!n.compare_exchange_weak(^seen, doubled))
  doubled = seen * 2;  // 'seen' is now the current value: try again with it
assert(n.load() == 10);
```

## Changing the value in one step

The `fetch_` members return the value from before the change. `add_fetch` and
`sub_fetch` return the value after it. Integers wrap around when they overflow and
never panic, also in a build that panics for ordinary overflow.

### `atomic::fetch_add`

```cpp
T fetch_add(const self^, T op, std::memory_order memory_order = std::memory_order_seq_cst) noexcept safe;
```

Adds `op` and returns the value before that. For integers and floating-point
types.

- **Rust:** `fetch_add`

```cpp
atomic<int> total(0);
thread::scope_each(views::iota(1, 5), [t = ^const total](int i) safe { t->fetch_add(i); });
assert(total.load() == 10);
assert(total.fetch_add(1) == 10);  // the value before
```

### `atomic::fetch_sub`

```cpp
T fetch_sub(const self^, T op, std::memory_order memory_order = std::memory_order_seq_cst) noexcept safe;
```

Subtracts `op` and returns the value before that. For integers and floating-point
types.

- **Rust:** `fetch_sub`

```cpp
atomic<int> n(10);
assert(n.fetch_sub(3) == 10);
assert(n.load() == 7);
```

### `atomic::add_fetch`

```cpp
T add_fetch(const self^, T op, std::memory_order memory_order = std::memory_order_seq_cst) noexcept safe;
```

Adds `op` and returns the new value.

- **Rust:** `fetch_add(op) + op`

```cpp
atomic<int> n(10);
assert(n.add_fetch(5) == 15);  // the value after
atomic<double> sum(0.5);
assert(sum.add_fetch(1.0) == 1.5);
```

### `atomic::sub_fetch`

```cpp
T sub_fetch(const self^, T op, std::memory_order memory_order = std::memory_order_seq_cst) noexcept safe;
```

Subtracts `op` and returns the new value.

- **Rust:** `fetch_sub(op) - op`

```cpp
atomic<int> n(10);
assert(n.sub_fetch(3) == 7);
```

### `atomic::operator++`

```cpp
T operator++(const self^) noexcept safe;
T operator++(const self^, int) noexcept safe;
```

Adds one. `++a` returns the new value and `a++` the old one.

- **Rust:** `fetch_add(1)`

```cpp
atomic<int> n(0);
assert(++n == 1);
assert(n++ == 1);
assert(n.load() == 2);
```

### `atomic::operator--`

```cpp
T operator--(const self^) noexcept safe;
T operator--(const self^, int) noexcept safe;
```

Subtracts one. `--a` returns the new value and `a--` the old one.

- **Rust:** `fetch_sub(1)`

```cpp
atomic<int> n(2);
assert(--n == 1);
assert(n-- == 1);
assert(n.load() == 0);
```

### `atomic::fetch_max`

```cpp
T fetch_max(const self^, T op, std::memory_order memory_order = std::memory_order_seq_cst) noexcept safe
  requires(std::is_arithmetic_v<T>);
```

Stores `op` if it is greater than the value, and returns the value before that.
Use it to keep the highest number that any thread has seen.

- **Rust:** `fetch_max`

```cpp
atomic<int> highest(5);
highest.fetch_max(3);
assert(highest.load() == 5);
highest.fetch_max(8);
assert(highest.load() == 8);
```

### `atomic::fetch_min`

```cpp
T fetch_min(const self^, T op, std::memory_order memory_order = std::memory_order_seq_cst) noexcept safe
  requires(std::is_arithmetic_v<T>);
```

Stores `op` if it is less than the value, and returns the value before that.

- **Rust:** `fetch_min`

```cpp
atomic<int> lowest(5);
assert(lowest.fetch_min(3) == 5);
assert(lowest.load() == 3);
```

### `atomic::fetch_and`

```cpp
T fetch_and(const self^, T op, std::memory_order memory_order = std::memory_order_seq_cst) noexcept safe;
```

Keeps only the bits that are also set in `op`, and returns the value before that.
For integers.

- **Rust:** `fetch_and`

```cpp
atomic<unsigned> bits(0b1101);
assert(bits.fetch_and(0b0111) == 0b1101);
assert(bits.load() == 0b0101);
```

### `atomic::fetch_or`

```cpp
T fetch_or(const self^, T op, std::memory_order memory_order = std::memory_order_seq_cst) noexcept safe;
```

Sets the bits that are set in `op`, and returns the value before that. For
integers.

- **Rust:** `fetch_or`

```cpp
atomic<unsigned> bits(0b0001);
assert(bits.fetch_or(0b0100) == 0b0001);
assert(bits.load() == 0b0101);
```

### `atomic::fetch_xor`

```cpp
T fetch_xor(const self^, T op, std::memory_order memory_order = std::memory_order_seq_cst) noexcept safe;
```

Flips the bits that are set in `op`, and returns the value before that. For
integers.

- **Rust:** `fetch_xor`

```cpp
atomic<unsigned> bits(0b0011);
assert(bits.fetch_xor(0b0110) == 0b0011);
assert(bits.load() == 0b0101);
```

## Waiting for a change

Rust's standard library has no equivalent of these three. Its nearest is
`thread::park`.

### `atomic::wait`

```cpp
void wait(const self^, T old, std::memory_order memory_order = std::memory_order_seq_cst) noexcept safe;
```

Blocks the thread until the value is something other than `old`. It returns at
once if it already is. The thread that changes the value has to call `notify_one`
or `notify_all` afterwards.

- **Panics:** if the order is `release` or `acq_rel`

```cpp
atomic<int> answer(0);
thread::scope(
  [a = ^const answer]() safe {
    a->wait(0);  // until the value isn't 0
    assert(a->load() == 42);
  },
  [a = ^const answer]() safe {
    a->store(42);
    a->notify_one();
  });
```

### `atomic::notify_one`

```cpp
void notify_one(const self^) noexcept safe;
```

Wakes one thread that is in `wait`, if there is one. Call it after changing the
value.

```cpp
atomic<bool> ready(false);
thread::scope(
  [r = ^const ready]() safe { r->wait(false); },
  [r = ^const ready]() safe { r->store(true); r->notify_one(); });
assert(ready.load());
```

### `atomic::notify_all`

```cpp
void notify_all(const self^) noexcept safe;
```

Wakes every thread that is in `wait`. Call it after changing the value, when more
than one thread may be waiting.

```cpp
atomic<bool> open(false);
atomic<int> through(0);
auto visitor = [o = ^const open, t = ^const through]() safe {
  o->wait(false);
  ++*t;
};
thread::scope(cpy visitor, cpy visitor,
  [o = ^const open]() safe { o->store(true); o->notify_all(); });
assert(through.load() == 2);
```

## `atomic_flag`

A flag that is either set or clear. An `atomic<bool>` can do all that it does;
`atomic_flag` has names that fit a flag.

### `atomic_flag`

```cpp
constexpr atomic_flag() safe;
```

Makes a flag that is clear.

- **Rust:** `AtomicBool::new(false)`

```cpp
atomic_flag stop;
assert(!stop.test());
```

### `atomic_flag::test_and_set`

```cpp
bool test_and_set(const self^, std::memory_order memory_order = std::memory_order_seq_cst) noexcept safe;
```

Sets the flag and returns whether it was set already. Of several threads that call
it on a clear flag, exactly one gets false.

- **Rust:** `swap(true)`

```cpp
atomic_flag claimed;
assert(!claimed.test_and_set());  // the first to ask
assert(claimed.test_and_set());   // it was set already
```

### `atomic_flag::clear`

```cpp
void clear(const self^, std::memory_order memory_order = std::memory_order_seq_cst) noexcept safe;
```

Clears the flag.

- **Panics:** if the order is `consume`, `acquire` or `acq_rel`
- **Rust:** `store(false)`

```cpp
atomic_flag f;
f.test_and_set();
f.clear();
assert(!f.test());
```

### `atomic_flag::test`

```cpp
bool test(const self^, std::memory_order memory_order = std::memory_order_seq_cst) noexcept safe;
```

Returns whether the flag is set, without changing it.

- **Panics:** if the order is `release` or `acq_rel`
- **Rust:** `load`

```cpp
atomic_flag f;
assert(!f.test());
f.test_and_set();
assert(f.test());
```
