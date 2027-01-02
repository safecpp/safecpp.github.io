---
title: 'Channels'
description: 'A queue that carries values from one or more threads to another.'
---

A queue that carries values from one or more threads to another.

```cpp
template<class T+> class sender;
template<class T+> class receiver;
template<class T+> choice try_send_error;
```

`channel<T>()` makes both ends of a queue. A `sender` puts values in and can be
copied, so that several threads can send. The one `receiver` takes them out. Each
value belongs to one thread at a time, so no lock is needed around it.

The channel closes by itself. When every `sender` has been dropped, the receiver
gets what is still in the queue and then `.none`. When the `receiver` has been
dropped, sending fails and gives the value back.

Values from one sender arrive in the order it sent them. Values from several senders
are mixed. C++'s standard library has no equivalent. It is Rust's `std::sync::mpsc`.

## Making a channel

### `channel`

```cpp
template<class T>
(sender<T>, receiver<T>) channel() safe;
template<class T>
(sender<T>, receiver<T>) channel(std::size_t capacity) safe;
```

Makes a channel and returns its two ends in a tuple. Take them out with `rel ch.0`
and `rel ch.1`.

Without a capacity, the queue grows as needed and sending never waits.

- **Rust:** `mpsc::channel`

```cpp
auto ch = channel<int>();
sender<int> tx = rel ch.0;
receiver<int> rx = rel ch.1;
thread t([tx = rel tx]() safe {
  for (int i : views::iota(1, 4))
    tx.send(i).or_panic();
});
int sum = 0;
for (int x : rel rx)  // ends when the thread has dropped 'tx'
  sum += x;
(rel t).join();
assert(sum == 6);
```

With a capacity, the queue holds at most that many values, and `send` waits while it
is full. This keeps senders that are faster than the receiver from filling the
memory.

- **Panics:** if `capacity` is zero
- **Rust:** `mpsc::sync_channel`

```cpp
auto ch = channel<int>(2);
ch.0.send(1).or_panic();
ch.0.send(2).or_panic();
assert(ch.0.try_send(3).is_err());  // full: 'send' would wait
```

### `try_channel`

```cpp
template<class T>
optional<(sender<T>, receiver<T>)> try_channel(std::size_t capacity) safe;
```

Makes a channel with a capacity, as `channel(capacity)` does, or returns `.none`
where that panics: if `capacity` is zero or memory runs out.

- **Rust:** none

```cpp
assert(try_channel<int>(0).is_none());
auto [tx, rx] = try_channel<int>(2).or_panic();
assert(tx.try_send(1).is_ok());
assert(rx.try_recv().or_panic() == 1);
```

## Sending

### `sender`

```cpp
sender(const sender^ rhs) safe;
```

A copy, written `cpy tx`, is another sender for the same channel. The channel stays
open until all of them are dropped, so drop the ones you don't use. Otherwise the
receiver waits forever.

- **Rust:** `Sender::clone`

```cpp
auto ch = channel<int>();
sender<int> tx = rel ch.0;
receiver<int> rx = rel ch.1;
thread a([tx = cpy tx]() safe { tx.send(1).or_panic(); });
thread b([tx = cpy tx]() safe { tx.send(2).or_panic(); });
drp tx;  // otherwise the loop below would wait for it
int sum = 0;
for (int x : rel rx)
  sum += x;
assert(sum == 3);
(rel a).join();
(rel b).join();
```

### `sender::send`

```cpp
expected<(), T> send(const self^, T value) safe;
```

Puts `value` at the end of the queue. If the channel has a capacity and is full, it
first waits for room. If the receiver has been dropped, it gives `value` back as the
error.

- **Rust:** `send`

```cpp
auto ch = channel<string>();
sender<string> tx = rel ch.0;
receiver<string> rx = rel ch.1;
tx.send(string("first")).or_panic();
assert(rx.recv().or_panic() == "first");
drp rx;
string back = tx.send(string("second")).err_or_panic();
assert(back == "second");
```

### `sender::try_send`

```cpp
[[nodiscard]] expected<(), try_send_error<T>> try_send(const self^, T value) safe;
```

As `send`, but never waits. The error says why `value` wasn't sent, and gives it
back.

- **Rust:** `try_send`

```cpp
auto ch = channel<int>(1);
sender<int> tx = rel ch.0;
receiver<int> rx = rel ch.1;
assert(tx.try_send(1).is_ok());
assert(tx.try_send(2).is_err());  // no room
assert(rx.recv().or_panic() == 1);
assert(tx.try_send(3).is_ok());
```

### `try_send_error`

```cpp
template<class T+>
choice try_send_error {
  full(T),
  closed(T);
};
```

Why `try_send` gave the value back. With `.full` the queue had no room, and trying
again later can work. With `.closed` the receiver has been dropped, and it can't.

- **Rust:** `TrySendError`

```cpp
auto ch = channel<int>(1);
ch.0.send(1).or_panic();
int refused = match (ch.0.try_send(2).err_or_panic()) -> int {
  .full(value) => value;
  .closed(value) => -1;
};
assert(refused == 2);
```

## Receiving

A `for` over a receiver takes values until the channel is closed. It uses the
receiver up: `for (T x : rel rx)`. To keep the receiver, iterate over
`views::by_ref(^rx)`.

A receiver can be given to another thread, but two threads can't share one. Values
that are still in the queue when it is dropped are dropped with it.

### `receiver::recv`

```cpp
optional<T> recv(const self^) noexcept safe;
```

Takes the value at the front of the queue, waiting for one if the queue is empty. It
gives `.none` when the queue is empty and every sender has been dropped.

- **Rust:** `recv`

```cpp
auto ch = channel<int>();
sender<int> tx = rel ch.0;
receiver<int> rx = rel ch.1;
thread t([tx = rel tx]() safe { tx.send(5).or_panic(); });
assert(rx.recv().or_panic() == 5);  // waits for the value
assert(rx.recv().is_none());        // no sender is left
(rel t).join();
```

### `receiver::try_recv`

```cpp
[[nodiscard]] optional<T> try_recv(const self^) noexcept safe;
```

Takes the value at the front if there is one now. It never waits. `.none` can mean
that the queue is empty for the moment or that the channel is closed; Rust's error
tells the two apart.

- **Rust:** `try_recv`

```cpp
auto ch = channel<int>();
assert(ch.1.try_recv().is_none());
ch.0.send(1).or_panic();
assert(ch.1.try_recv().or_panic() == 1);
```

### `receiver::recv_for`

```cpp
optional<T> recv_for(const self^, chrono::duration timeout) noexcept safe;
```

As `recv`, but gives up with `.none` after `timeout`.

- **Rust:** `recv_timeout`

```cpp
auto ch = channel<int>();
assert(ch.1.recv_for(chrono::milliseconds(1)).is_none());
ch.0.send(1).or_panic();
assert(ch.1.recv_for(chrono::milliseconds(1)).or_panic() == 1);
```

### `receiver::next`

```cpp
optional<T> next(self^) noexcept safe;
```

Does what `recv` does. It makes the receiver an iterator, so that it works in a
`for` and with the views and functions that take an iterator.

- **Rust:** `Iterator::next` on `rx.iter()`

```cpp
auto ch = channel<int>();
sender<int> tx = rel ch.0;
receiver<int> rx = rel ch.1;
for (int i : views::iota(0, 5))
  tx.send(i).or_panic();
// By borrow, so that 'rx' can still be used afterwards.
assert(sum(views::take(views::by_ref(^rx), 3)) == 3);
assert((mut rx.next()).or_panic() == 3);
```
