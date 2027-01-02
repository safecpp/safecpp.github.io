---
title: 'Other synchronization types'
description: 'Small types for doing something once, for waiting until others are ready, and for giving each thread a value of its own.'
---

Small types for doing something once, for waiting until others are ready, and for
giving each thread a value of its own.

```cpp
class once_flag;
template<class T+> class once_lock;
template<class T+, class F+ = T (*)() safe> class lazy_lock;
class latch;
class barrier;
class semaphore;
template<class T+> class local_key;
```

| To do this | Use |
|---|---|
| Compute a global value when it is first needed | `lazy_lock` |
| Set a value once, from a place that knows it later | `once_lock` |
| Run some code once, without a value | `once_flag` and `call_once` |
| Wait until a number of things have been done | `latch` |
| Let a group of threads finish each step together | `barrier` |
| Limit how many threads do something at once | `semaphore` |
| Give each thread its own value | `local_key` |

All of them but `local_key` are used through shared borrows, so scoped threads can
borrow one, and an `arc` can hold one. None can be copied.

## `once_flag` and `call_once`

### `once_flag`

```cpp
constexpr once_flag() safe;
```

Makes a flag for which nothing has run yet.

- **Rust:** `Once::new`

```cpp
once_flag started;
assert(!started.done());
```

### `call_once`

```cpp
template<class F>
void call_once(const once_flag^ flag, F f) safe
  requires requires(F g) { requires safe(g()); };
```

Calls `f`, unless a `call_once` with the same flag has finished before. If another
thread is running its function at that moment, the call waits for it. So the work is
always done when `call_once` returns.

If the work makes a value, use `once_lock` or `lazy_lock`, which hold the value.

- **Panics:** if `f` calls `call_once` with the same flag
- **Rust:** `Once::call_once`

```cpp
once_flag flag;
atomic<int> calls(0);
auto work = [f = ^const flag, c = ^const calls]() safe {
  call_once(*f, [c]() safe { ++*c; });
  assert(c->load() == 1);  // done, whichever thread did it
};
thread::scope(cpy work, cpy work, cpy work);
assert(calls.load() == 1);
```

### `once_flag::done`

```cpp
bool done(const self^) noexcept safe;
```

Returns whether a `call_once` with this flag has finished.

- **Rust:** `Once::is_completed`

```cpp
once_flag flag;
call_once(flag, []() safe { });
assert(flag.done());
```

## `once_lock`

Holds a value that is set at most once and then only read. Reading takes no lock, so
it is faster than a `mutex`.

### `once_lock`

```cpp
constexpr once_lock() safe;
```

Makes one without a value.

- **Rust:** `OnceLock::new`

```cpp
once_lock<string> name;
assert(name.get().is_none());
```

### `once_lock::get`

```cpp
optional<const T^> get(const self^) noexcept safe;
```

Borrows the value, or gives `.none` if it hasn't been set.

- **Rust:** `get`

```cpp
once_lock<int> port;
assert(port.get().is_none());
port.set(8080).or_panic();
assert(*port.get().or_panic() == 8080);
```

### `once_lock::set`

```cpp
expected<(), T> set(const self^, T value) safe;
```

Sets the value if there is none. If there is one already, it stays, and `value` comes
back as the error.

- **Panics:** if called by the function given to `get_or_init` on the same lock
- **Rust:** `set`

```cpp
once_lock<int> port;
assert(port.set(8080).is_ok());
assert(port.set(9090).err_or_panic() == 9090);  // it stays 8080
assert(*port.get().or_panic() == 8080);
```

### `once_lock::get_or_init`

```cpp
template<class F>
const T^ get_or_init(const self^, F f) safe
  requires requires(F g) { requires safe(g()); };
```

Borrows the value, and sets it first to what `f` returns if there is none. If several
threads ask at once, one calls its function and the others wait for the value.

- **Panics:** if `f` calls `get_or_init` on the same lock
- **Rust:** `get_or_init`

```cpp
once_lock<string> greeting;
const string^ a = greeting.get_or_init([]() safe { return string("hello"); });
const string^ b = greeting.get_or_init([]() safe { return string("unused"); });
assert(*a == "hello" && *b == "hello");
```

### `once_lock::get_mut`

```cpp
optional<T^> get_mut(self^) noexcept safe;
```

Borrows the value to change it, or gives `.none` if it hasn't been set. It needs a
mutable borrow of the lock, so no other thread can be reading.

- **Rust:** `get_mut`

```cpp
once_lock<int> n;
assert((mut n.get_mut()).is_none());
n.set(1).or_panic();
*mut n.get_mut().or_panic() += 1;
assert(*n.get().or_panic() == 2);
```

### `once_lock::take`

```cpp
optional<T> take(self^) noexcept safe;
```

Takes the value out, or gives `.none` if it hasn't been set. The lock is then as new
and can be set again.

- **Rust:** `take`

```cpp
once_lock<int> n;
n.set(5).or_panic();
assert((mut n.take()).or_panic() == 5);
assert(n.get().is_none());
assert(n.set(6).is_ok());  // it can be set again
```

## `lazy_lock`

Holds a value and the function that computes it. The function runs the first time the
value is used, by whichever thread comes first. This is the way to have a global value
that isn't a constant.

### `lazy_lock`

```cpp
constexpr explicit lazy_lock(F f) safe;
```

Keeps `f` for later. Nothing is computed yet. The type of the value follows from `f`
in `lazy_lock x(f);`, or is written, as in `const lazy_lock<int> x(f);`.

- **Rust:** `LazyLock::new`

```cpp
const lazy_lock<vector<int>> squares([]() safe {
  vector<int> v;
  for (int i : views::iota(0, 10))
    mut v.push_back(i * i);
  return rel v;
});
```

```cpp
assert((*squares).size() == 10);
assert((*squares)[3] == 9);
```

### `lazy_lock::get`

```cpp
const T^ get(const self^) safe;
```

Borrows the value, computing it first if this is the first use. Other threads that ask
meanwhile wait for it.

- **Panics:** if the function uses the same `lazy_lock`
- **Rust:** `LazyLock::force`

```cpp
atomic<int> calls(0);
lazy_lock answer([c = ^const calls]() safe { ++*c; return 42; });
assert(calls.load() == 0);  // nothing is computed yet
assert(*answer.get() == 42);
assert(*answer.get() == 42);
assert(calls.load() == 1);
```

### `lazy_lock::operator*`

```cpp
const T^ operator*(const self^) safe;
```

Does the same as `get`.

- **Panics:** if the function uses the same `lazy_lock`
- **Rust:** `*lazy`

```cpp
lazy_lock name([]() safe { return string("Ada"); });
assert(*name == "Ada");
```

## `latch`

A counter that only goes down. Threads wait until it reaches zero. After that it stays
open, so use a new one for the next time. Rust's standard library has none; its
nearest is `Barrier`.

### `latch`

```cpp
explicit latch(std::size_t count) safe;
```

Makes a latch that opens after `count` steps. With zero it is open from the start.

```cpp
latch ready(3);
assert(!ready.try_wait());
latch open(0);
open.wait();  // returns at once
```

### `latch::count_down`

```cpp
void count_down(const self^, std::size_t n = 1) noexcept safe;
```

Lowers the count by `n`, and wakes every waiting thread if that makes it zero. It never
waits.

- **Panics:** if `n` is more than the count

```cpp
latch l(3);
l.count_down();
l.count_down(2);
assert(l.try_wait());
```

### `latch::try_wait`

```cpp
[[nodiscard]] bool try_wait(const self^) noexcept safe;
```

Returns whether the count is zero. Despite its name, it doesn't wait.

```cpp
latch l(1);
assert(!l.try_wait());
l.count_down();
assert(l.try_wait());
```

### `latch::wait`

```cpp
void wait(const self^) noexcept safe;
```

Waits until the count is zero. It returns at once if it already is.

```cpp
latch prepared(2);
atomic<int> parts(0);
auto worker = [l = ^const prepared, p = ^const parts]() safe {
  ++*p;
  l->count_down();
};
thread::scope(cpy worker, cpy worker, [l = ^const prepared, p = ^const parts]() safe {
  l->wait();
  assert(p->load() == 2);
});
```

## `barrier`

A place where threads wait for each other. When the last of the group has arrived, all
go on, and the barrier is ready for the next round. It is `std::barrier` without a
function to call at the end of each round.

### `barrier`

```cpp
explicit barrier(std::size_t n) safe;
```

Makes a barrier for a group of `n` threads. With zero or one, nobody ever waits.

- **Rust:** `Barrier::new`

```cpp
barrier alone(1);
assert(alone.wait());  // nobody else to wait for
```

### `barrier::wait`

```cpp
bool wait(const self^) noexcept safe;
```

Waits until `n` threads have called it. It returns true in one of them, the last to
arrive, and false in the others. Use that to do something once for each round.

- **Rust:** `wait().is_leader()`

```cpp
barrier all(3);
atomic<int> finished(0);
atomic<int> leaders(0);
auto worker = [b = ^const all, f = ^const finished, l = ^const leaders]() safe {
  ++*f;                        // the first step
  if (b->wait()) ++*l;
  assert(f->load() == 3);      // every thread has done the first step
};
thread::scope(cpy worker, cpy worker, cpy worker);
assert(leaders.load() == 1);
```

## `semaphore`

A number of permits. A thread takes one before it does something and gives it back
afterwards, so no more threads do it at once than there are permits. It is
`std::counting_semaphore`. Rust's standard library has none.

Nothing gives a permit back by itself, so make sure that every path calls `release`.

### `semaphore`

```cpp
explicit semaphore(std::size_t permits) safe;
```

Makes a semaphore with `permits` permits. It can start with none.

```cpp
semaphore slots(2);
assert(slots.try_acquire() && slots.try_acquire());
assert(!slots.try_acquire());
```

### `semaphore::acquire`

```cpp
void acquire(const self^) noexcept safe;
```

Takes a permit, waiting until there is one.

```cpp
semaphore slots(2);
atomic<int> inside(0);
thread::scope_each(views::iota(0, 6), [s = ^const slots, n = ^const inside](int) safe {
  s->acquire();
  assert(++*n <= 2);  // never more than two at once
  --*n;
  s->release();
});
```

### `semaphore::try_acquire`

```cpp
[[nodiscard]] bool try_acquire(const self^) noexcept safe;
```

Takes a permit if there is one now, and returns whether it did. It never waits.

```cpp
semaphore s(1);
assert(s.try_acquire());
assert(!s.try_acquire());
```

### `semaphore::try_acquire_for`

```cpp
[[nodiscard]] bool try_acquire_for(const self^, chrono::duration timeout) noexcept safe;
```

As `acquire`, but gives up after `timeout`. It returns whether it took a permit.

```cpp
semaphore s(1);
assert(s.try_acquire_for(chrono::milliseconds(1)));
assert(!s.try_acquire_for(chrono::milliseconds(1)));
```

### `semaphore::release`

```cpp
void release(const self^, std::size_t n = 1) noexcept safe;
```

Adds `n` permits and wakes threads that wait for one. The thread that calls it doesn't
have to have taken any, so one thread can release what another waits for.

- **Panics:** if the number of permits would no longer fit a `std::size_t`

```cpp
semaphore s(0);
s.release(2);
assert(s.try_acquire() && s.try_acquire());
s.release();
assert(s.try_acquire());
```

## `local_key`

A variable that each thread has its own copy of. Declare it `thread_local` and `const`
outside of any function. Each thread makes its value when it first uses the key, and
destroys it when the thread ends.

Safe code can't use a plain `thread_local` variable whose type has a destructor, because
it could be used after it was destroyed. A `local_key` checks for that. A type without a
destructor, such as `cell<int>`, needs no `local_key` when it starts with a constant.

### `local_key`

```cpp
constexpr explicit local_key(T (*make)() safe) noexcept safe;
```

Keeps `make`, the function that makes each thread's value. It can be a lambda without
captures.

- **Rust:** `thread_local!`

```cpp
thread_local const local_key<cell<int>> calls([]() safe { return cell<int>(0); });
```

```cpp
assert(calls.with([](const cell<int>^ c) safe { return c->get(); }) == 0);
```

### `local_key::with`

```cpp
template<class F>
auto with(const self^, F f) safe
  requires requires(F g, const T^ x) { requires safe(mut g(x)); };
```

Calls `f` with a borrow of this thread's value and returns what `f` returns. The borrow
ends with the call, so it can't reach another thread. It is a shared borrow: to change
the value, make it a `cell` or a `ref_cell`.

- **Panics:** if the function that makes the value uses the key, or if the thread has
  already destroyed the value, as the destructor of another `thread_local` variable can
  find
- **Rust:** `LocalKey::with`

```cpp
int count_call() safe {
  return calls.with([](const cell<int>^ c) safe {
    c->set(c->get() + 1);
    return c->get();
  });
}
```

```cpp
assert(count_call() == 1);
assert(count_call() == 2);
int other = thread::spawn(count_call).join();
assert(other == 1);  // the other thread has a count of its own
```
