---
title: 'mutex, shared_mutex and condition_variable'
description: 'A value that threads take turns to use, and a way to wait until it changes.'
---

A value that threads take turns to use, and a way to wait until it changes.

```cpp
template<class T+> class mutex;
template<class T+> class shared_mutex;
class condition_variable;
```

A `mutex<T>` holds the value it protects. The only way to the value is to lock the
mutex, which gives a guard. The guard gives access to the value and unlocks the
mutex when it is dropped. So the value can't be used without the lock, and the
unlock can't be forgotten.

A `shared_mutex<T>` also lets several threads read at the same time. Use it when
reads take long and changes are rare; otherwise a `mutex` is usually faster.

Three differences from `std::mutex` matter:

- The mutex owns its value. `std::mutex` stands next to the data, and nothing
  checks that they are used together.
- Locking a mutex that the thread already holds panics. It is never undefined
  behaviour.
- `mutex`, `shared_mutex` and `condition_variable` can be relocated, though not
  copied.

To share a mutex, let scoped threads borrow it, or put it in an `arc`. They are
Rust's `Mutex<T>`, `RwLock<T>` and `Condvar`. There is no poisoning, because a panic
ends the program.

A guard belongs to the thread that locked, so it can't be given to another.
Changing the value needs a guard with a name: `auto guard = m.lock();` and then
`*mut guard = 1;`. Reading can use one without: `*m.lock()`.

## `mutex`

### `mutex`

```cpp
constexpr mutex() safe requires requires { requires safe(T()); };
constexpr explicit mutex(T data) noexcept safe;
```

Makes an unlocked mutex that holds `T()` or `data`.

- **Rust:** `Mutex::default`, `Mutex::new`

```cpp
mutex<vector<int>> list;  // holds an empty vector
mutex<int> n(5);
assert((*list.lock()).empty());
assert(*n.lock() == 5);
```

### `mutex::lock`

```cpp
[[nodiscard]] lock_guard lock(const self^) safe;
```

Waits until no other thread holds the mutex, locks it and returns the guard. Keep
the guard only as long as it is needed, since other threads wait meanwhile.

- **Panics:** if the calling thread already holds this mutex
- **Rust:** `lock().unwrap()`

```cpp
mutex<int> total(0);
auto add = [t = ^const total]() safe {
  for (int i = 0; i < 100; ++i) {
    auto guard = t->lock();
    *mut guard += 1;
  }  // 'guard' is dropped here, which unlocks
};
thread::scope(cpy add, cpy add);
assert(*total.lock() == 200);
```

### `mutex::try_lock`

```cpp
[[nodiscard]] optional<lock_guard> try_lock(const self^) safe;
```

Locks the mutex if it is free and returns the guard. It never waits: it gives
`.none` if any thread holds the mutex, also the calling one.

- **Rust:** `try_lock`

```cpp
mutex<int> m(1);
{
  auto guard = m.lock();
  assert(m.try_lock().is_none());
}
auto guard = m.try_lock().or_panic();
assert(*guard == 1);
```

### `mutex::lock_guard::operator*`

```cpp
T^ operator*(self^) noexcept safe;
const T^ operator*(const self^) noexcept safe;
```

Gives the value, to read or, with `mut`, to change. The borrow can't outlive the
guard.

- **Rust:** `*guard`

```cpp
mutex<int> m(1);
auto guard = m.lock();
*mut guard = 2;
assert(*guard == 2);
```

### `mutex::lock_guard::borrow`

```cpp
T^ borrow(self^) noexcept safe;
const T^ borrow(const self^) noexcept safe;
```

Does the same as `operator*`. It reads better when a member is called on the value.

- **Rust:** `&*guard`, `&mut *guard`

```cpp
mutex<string> m(string("a"));
auto guard = m.lock();
mut guard.borrow().append("b");
assert(guard.borrow().size() == 2);
```

### `mutex::lock_guard::wait`

```cpp
void wait(self^, const condition_variable^ cv) noexcept safe;
```

Unlocks the mutex, waits until another thread notifies `cv`, and locks the mutex
again.

It can return without a notification, so call it in a loop that tests the value.
Other threads can change the value during the wait, so no borrow from the guard can
be kept across it.

- **Panics:** if `cv` has been used with another mutex
- **Rust:** `Condvar::wait`

```cpp
mutex<int> parcels(0);
condition_variable arrived;
thread::scope(
  [p = ^const parcels, a = ^const arrived]() safe {
    auto guard = p->lock();
    while (*guard == 0)
      mut guard.wait(*a);
    *mut guard -= 1;
  },
  [p = ^const parcels, a = ^const arrived]() safe {
    {
      auto guard = p->lock();
      *mut guard += 1;
    }
    a->notify_one();
  });
assert(*parcels.lock() == 0);
```

### `mutex::lock_guard::wait_for`

```cpp
bool wait_for(self^, const condition_variable^ cv, chrono::duration timeout) noexcept safe;
```

As `wait`, but gives up after `timeout`. It returns false if the time ran out. The
mutex is locked again in both cases. In a loop, compute the time that is left from a
deadline, so that the waits don't add up to more.

- **Panics:** if `cv` has been used with another mutex
- **Rust:** `Condvar::wait_timeout`

```cpp
mutex<bool> ready(false);
condition_variable changed;
auto deadline = chrono::steady_clock::now() + chrono::milliseconds(2);
auto guard = ready.lock();
while (!*guard && chrono::steady_clock::now() < deadline)
  mut guard.wait_for(changed, deadline - chrono::steady_clock::now());
assert(!*guard);  // nobody set it, so the time ran out
```

## `shared_mutex`

A thread can hold one guard of a `shared_mutex` at a time, of either kind. A second
one could wait for the first forever.

### `shared_mutex`

```cpp
constexpr shared_mutex() safe requires requires { requires safe(T()); };
constexpr explicit shared_mutex(T data) noexcept safe;
```

Makes an unlocked `shared_mutex` that holds `T()` or `data`.

- **Rust:** `RwLock::default`, `RwLock::new`

```cpp
shared_mutex<string> empty;
shared_mutex<int> n(5);
assert((*empty.lock_shared()).empty());
assert(*n.lock_shared() == 5);
```

### `shared_mutex::lock`

```cpp
[[nodiscard]] lock_guard lock(const self^) safe;
```

Waits until no other thread holds a guard, and returns the guard for changing the
value.

- **Panics:** if the calling thread already holds a guard of this lock
- **Rust:** `write().unwrap()`

```cpp
shared_mutex<int> m(1);
{
  auto guard = m.lock();
  *mut guard = 2;
}
assert(*m.lock_shared() == 2);
```

### `shared_mutex::lock_shared`

```cpp
[[nodiscard]] shared_lock_guard lock_shared(const self^) safe;
```

Waits until no other thread holds the guard for changing, and returns a guard for
reading. Several threads can hold one at the same time.

- **Panics:** if the calling thread already holds a guard of this lock
- **Rust:** `read().unwrap()`

```cpp
shared_mutex<int> m(7);
barrier both(2);
auto reader = [m = ^const m, b = ^const both]() safe {
  auto guard = m->lock_shared();
  b->wait();  // goes on only when both threads hold a guard
  assert(*guard == 7);
};
thread::scope(cpy reader, cpy reader);
```

### `shared_mutex::try_lock`

```cpp
[[nodiscard]] optional<lock_guard> try_lock(const self^) safe;
```

As `lock`, but never waits: it gives `.none` if any thread holds a guard of either
kind.

- **Rust:** `try_write`

```cpp
shared_mutex<int> m(1);
{
  auto reader = m.lock_shared();
  assert(m.try_lock().is_none());
}
assert(m.try_lock().is_some());
```

### `shared_mutex::try_lock_shared`

```cpp
[[nodiscard]] optional<shared_lock_guard> try_lock_shared(const self^) safe;
```

As `lock_shared`, but never waits: it gives `.none` if a thread holds the guard for
changing, or if the calling thread already holds a guard.

- **Rust:** `try_read`

```cpp
shared_mutex<int> m(1);
{
  auto writer = m.lock();
  assert(m.try_lock_shared().is_none());
}
assert(*m.try_lock_shared().or_panic() == 1);
```

### `shared_mutex::lock_guard::operator*`

```cpp
T^ operator*(self^) noexcept safe;
const T^ operator*(const self^) noexcept safe;
```

Gives the value, to read or, with `mut`, to change.

- **Rust:** `*guard`

```cpp
shared_mutex<int> m(1);
auto guard = m.lock();
*mut guard += 1;
assert(*guard == 2);
```

### `shared_mutex::lock_guard::borrow`

```cpp
T^ borrow(self^) noexcept safe;
const T^ borrow(const self^) noexcept safe;
```

Does the same as `operator*`.

- **Rust:** `&*guard`, `&mut *guard`

```cpp
shared_mutex<vector<int>> m;
auto guard = m.lock();
mut guard.borrow().push_back(1);
assert(guard.borrow().size() == 1);
```

### `shared_mutex::shared_lock_guard::operator*`

```cpp
const T^ operator*(const self^) noexcept safe;
```

Gives the value, to read only.

- **Rust:** `*guard`

```cpp
shared_mutex<int> m(5);
auto guard = m.lock_shared();
assert(*guard == 5);
```

### `shared_mutex::shared_lock_guard::borrow`

```cpp
const T^ borrow(const self^) noexcept safe;
```

Does the same as `operator*`.

- **Rust:** `&*guard`

```cpp
shared_mutex<string> m(string("text"));
auto guard = m.lock_shared();
assert(guard.borrow().size() == 4);
```

## `condition_variable`

Lets a thread sleep until another one says that something has changed. The waiting
thread locks a `mutex`, tests the value, and calls the guard's `wait` while the
value isn't what it needs. The other thread changes the value under the same mutex
and then notifies.

Use one `condition_variable` with one mutex only. It doesn't work with a
`shared_mutex`. To hand values from one thread to another, use a channel, which
needs no mutex or `condition_variable` in the program.

### `condition_variable`

```cpp
constexpr condition_variable() safe;
```

Makes a condition variable that no thread waits on.

- **Rust:** `Condvar::new`

```cpp
mutex<bool> ready(false);
condition_variable changed;
thread::scope(
  [r = ^const ready, c = ^const changed]() safe {
    auto guard = r->lock();
    while (!*guard)
      mut guard.wait(*c);
  },
  [r = ^const ready, c = ^const changed]() safe {
    {
      auto guard = r->lock();
      *mut guard = true;
    }
    c->notify_one();
  });
assert(*ready.lock());
```

### `condition_variable::notify_one`

```cpp
void notify_one(const self^) noexcept safe;
```

Wakes one waiting thread. Use it when only one of them can go on. A notification
isn't kept: if no thread waits, nothing happens, so change the value first.

- **Rust:** `notify_one`

```cpp
mutex<vector<int>> jobs;
condition_variable added;
thread::scope(
  [j = ^const jobs, a = ^const added]() safe {
    auto guard = j->lock();
    while ((*guard).empty())
      mut guard.wait(*a);
    assert((mut guard.borrow().pop_back()).or_panic() == 7);
  },
  [j = ^const jobs, a = ^const added]() safe {
    {
      auto guard = j->lock();
      mut guard.borrow().push_back(7);
    }
    a->notify_one();  // one job, so one thread is enough
  });
assert((*jobs.lock()).empty());
```

### `condition_variable::notify_all`

```cpp
void notify_all(const self^) noexcept safe;
```

Wakes every waiting thread. Use it when several can go on, or when they wait for
different things.

- **Rust:** `notify_all`

```cpp
mutex<bool> open(false);
condition_variable opened;
atomic<int> through(0);
auto visitor = [o = ^const open, c = ^const opened, t = ^const through]() safe {
  auto guard = o->lock();
  while (!*guard)
    mut guard.wait(*c);
  ++*t;
};
thread::scope(cpy visitor, cpy visitor,
  [o = ^const open, c = ^const opened]() safe {
    {
      auto guard = o->lock();
      *mut guard = true;
    }
    c->notify_all();
  });
assert(through.load() == 2);
```
