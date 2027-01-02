---
title: 'stack, queue and priority_queue'
description: 'Three containers that give their elements back in a fixed order.'
---

Three containers that give their elements back in a fixed order.

```cpp
template<class T+> class stack;
template<class T+> class queue;
template<class T+, class Less = less<T>> class priority_queue;
template<class T+> using binary_heap = priority_queue<T>;
```

| Type | `pop` takes out | Kept in |
|---|---|---|
| `stack` | the element added last | a `vector` |
| `queue` | the element added first | a `deque` |
| `priority_queue` | the greatest element | a binary heap in a `vector` |

They offer less than `vector` and `deque`, so that the code says how it uses
its elements. None of them can be gone through with a `for`. Rust has no
separate type for the first two: it uses `Vec<T>` as a stack and `VecDeque<T>`
as a queue. `priority_queue` is Rust's `BinaryHeap<T>`.

In `std`, `pop` returns nothing, and calling it on an empty container is
undefined behaviour. Here `pop` returns an `optional` with the element, or
`.none` if there is none.

## `stack`

### `stack`

```cpp
constexpr stack() safe;
stack(const stack^ rhs) safe;
```

Makes an empty stack or a copy of another. A copy is written `cpy s` and
copies each element, so it needs a `T` that can be copied.

- **Rust:** `Vec::new()`, `s.clone()`

```cpp
stack<int> s;
mut s.push(1);
stack<int> copy = cpy s;
mut copy.push(2);
assert(s.size() == 1 && copy.size() == 2);
```

### `stack::size`

```cpp
size_type size(const self^) noexcept safe;
```

Returns the number of elements.

- **Rust:** `len`

```cpp
stack<int> s;
mut s.push(1);
mut s.push(2);
assert(s.size() == 2);
```

### `stack::empty`

```cpp
[[nodiscard]] bool empty(const self^) noexcept safe;
```

Returns whether there are no elements.

- **Rust:** `is_empty`

```cpp
stack<int> s;
assert(s.empty());
mut s.push(1);
assert(!s.empty());
```

### `stack::top`

```cpp
const T^ top(const self^) noexcept safe;
T^ top(self^) noexcept safe;
```

Borrows the element that `pop` would take out, to read or, with `mut`, to
change.

- **Panics:** if the stack is empty
- **Rust:** `v.last().unwrap()`

```cpp
stack<int> s;
mut s.push(1);
mut s.push(2);
assert(*s.top() == 2);
*mut s.top() = 20;
assert(*s.top() == 20 && s.size() == 2);
```

### `stack::peek`, `stack::peek_mut`

```cpp
optional<const T^> peek(const self^) noexcept safe;
optional<T^> peek_mut(self^) noexcept safe;
```

Borrows the element that `pop` would take out, to read or to change, or
returns `.none` if the stack is empty; `top` panics there.

- **Rust:** `v.last()`, `v.last_mut()`

```cpp
stack<int> s;
assert(s.peek().is_none());
mut s.push(1);
mut s.push(2);
assert(*s.peek().or_panic() == 2);
*(mut s.peek_mut()).or_panic() = 20;
assert(*s.top() == 20 && s.size() == 2);
```

### `stack::push`

```cpp
void push(self^, T t) safe;
```

Puts `t` on top. The stack takes ownership of it.

- **Rust:** `push`

```cpp
stack<string> s;
mut s.push(string("first"));
mut s.push(string("second"));
assert(*s.top() == "second");
```

### `stack::pop`

```cpp
optional<T> pop(self^) noexcept safe;
```

Takes out the top element and returns it, or returns `.none` if the stack is
empty.

- **Rust:** `pop`

```cpp
stack<int> s;
mut s.push(1);
mut s.push(2);
assert(mut s.pop() == optional<int>(.some(2)));
assert(mut s.pop() == optional<int>(.some(1)));
assert((mut s.pop()).is_none());
```

### `stack::clear`

```cpp
void clear(self^) safe;
```

Drops every element.

- **Rust:** `clear`

```cpp
stack<int> s;
mut s.push(1);
mut s.push(2);
mut s.clear();
assert(s.empty());
```

## `queue`

### `queue`

```cpp
constexpr queue() safe;
queue(const queue^ rhs) safe;
```

Makes an empty queue or a copy of another. A copy is written `cpy q` and
copies each element, so it needs a `T` that can be copied.

- **Rust:** `VecDeque::new()`, `q.clone()`

```cpp
queue<int> q;
mut q.push(1);
queue<int> copy = cpy q;
mut copy.push(2);
assert(q.size() == 1 && copy.size() == 2);
```

### `queue::size`

```cpp
size_type size(const self^) noexcept safe;
```

Returns the number of elements.

- **Rust:** `len`

```cpp
queue<int> q;
mut q.push(1);
mut q.push(2);
assert(q.size() == 2);
```

### `queue::empty`

```cpp
[[nodiscard]] bool empty(const self^) noexcept safe;
```

Returns whether there are no elements.

- **Rust:** `is_empty`

```cpp
queue<int> q;
assert(q.empty());
mut q.push(1);
assert(!q.empty());
```

### `queue::front`

```cpp
const T^ front(const self^) noexcept safe;
```

Borrows the element that `pop` would take out: the one added first. It can
only be read.

- **Panics:** if the queue is empty
- **Rust:** `q.front().unwrap()`

```cpp
queue<int> q;
mut q.push(1);
mut q.push(2);
assert(*q.front() == 1);
assert(q.size() == 2);  // still there
```

### `queue::back`

```cpp
const T^ back(const self^) noexcept safe;
```

Borrows the element added last. It can only be read.

- **Panics:** if the queue is empty
- **Rust:** `q.back().unwrap()`

```cpp
queue<int> q;
mut q.push(1);
mut q.push(2);
assert(*q.back() == 2);
```

### `queue::peek`, `queue::peek_back`

```cpp
optional<const T^> peek(const self^) noexcept safe;
optional<const T^> peek_back(const self^) noexcept safe;
```

Borrows the next element to leave (`peek`) or the last one added
(`peek_back`), or returns `.none` if the queue is empty; `front` and `back`
panic there.

- **Rust:** `q.front()`, `q.back()`

```cpp
queue<int> q;
assert(q.peek().is_none() && q.peek_back().is_none());
mut q.push(1);
mut q.push(2);
assert(*q.peek().or_panic() == 1);
assert(*q.peek_back().or_panic() == 2);
assert(q.size() == 2);  // still there
```

### `queue::push`

```cpp
void push(self^, T t) safe;
```

Adds `t` at the back. The queue takes ownership of it.

- **Rust:** `push_back`

```cpp
queue<string> q;
mut q.push(string("first"));
mut q.push(string("second"));
assert(*q.front() == "first" && *q.back() == "second");
```

### `queue::pop`

```cpp
optional<T> pop(self^) noexcept safe;
```

Takes out the element at the front and returns it, or returns `.none` if the
queue is empty.

- **Rust:** `pop_front`

```cpp
queue<int> q;
mut q.push(1);
mut q.push(2);
assert(mut q.pop() == optional<int>(.some(1)));
assert(mut q.pop() == optional<int>(.some(2)));
assert((mut q.pop()).is_none());
```

### `queue::clear`

```cpp
void clear(self^) safe;
```

Drops every element.

- **Rust:** `clear`

```cpp
queue<int> q;
mut q.push(1);
mut q.clear();
assert(q.empty());
```

## `priority_queue`

### `priority_queue`

```cpp
constexpr priority_queue() safe;
explicit priority_queue(Less less) safe;
```

Makes an empty priority queue. By default the greatest element comes out first,
compared with the type's `ordered` impl or its `<`. A `priority_queue` can't
be copied.

- **Rust:** `BinaryHeap::new()`

```cpp
priority_queue<int> q;
mut q.push(3);
mut q.push(5);
mut q.push(1);
assert(*q.top() == 5);
```

For another order, give a type of your own as `Less`. It is called with two
`const T^`, and says whether the first comes out after the second. The call has
to be `safe`. If the order needs a value that is known only when the program
runs, pass an object that holds it to the constructor.

- **Rust:** a wrapper such as `Reverse`, or an `Ord` of your own

```cpp
struct nearest {
  int centre;

  int distance(const self^, int x) safe {
    return x < self->centre ? self->centre - x : x - self->centre;
  }
  // Whether a is further from the centre than b, and so leaves after it.
  bool operator()(const self^, const int^ a, const int^ b) safe {
    return self.distance(*a) > self.distance(*b);
  }
};
```

```cpp
priority_queue<int, nearest> q(nearest{10});
mut q.push(30);
mut q.push(9);
mut q.push(14);
assert(*q.top() == 9);
```

### `priority_queue::size`

```cpp
size_type size(const self^) noexcept safe;
```

Returns the number of elements. Equal elements are all kept.

- **Rust:** `len`

```cpp
priority_queue<int> q;
mut q.push(1);
mut q.push(1);
assert(q.size() == 2);
```

### `priority_queue::empty`

```cpp
[[nodiscard]] bool empty(const self^) noexcept safe;
```

Returns whether there are no elements.

- **Rust:** `is_empty`

```cpp
priority_queue<int> q;
assert(q.empty());
mut q.push(1);
assert(!q.empty());
```

### `priority_queue::top`

```cpp
const T^ top(const self^) noexcept safe;
```

Borrows the greatest element, which is the one that `pop` would take out. It
can only be read, because changing it could put it in the wrong place.

- **Panics:** if the queue is empty
- **Rust:** `h.peek().unwrap()`

```cpp
priority_queue<string> q;
mut q.push(string("fig"));
mut q.push(string("pear"));
mut q.push(string("apple"));
assert(*q.top() == "pear");
assert(q.size() == 3);  // still there
```

### `priority_queue::peek`

```cpp
optional<const T^> peek(const self^) noexcept safe;
```

Borrows the greatest element, or returns `.none` if the queue is empty;
`top` panics there.

- **Rust:** `h.peek()`

```cpp
priority_queue<int> q;
assert(q.peek().is_none());
mut q.push(3);
mut q.push(8);
assert(*q.peek().or_panic() == 8);
```

### `try_push`, `try_clone`

```cpp
expected<(), T> try_push(self^, T t) safe;     // stack, queue, priority_queue
optional<stack> try_clone(const self^) safe;   // stack; queue returns a queue
```

`try_push` adds `t` as `push` does. If memory runs out, the container is left as
it was and `.err` gives `t` back; `push` panics there. `try_clone` returns a
copy of a `stack` or a `queue`, or `.none` if memory runs out; `cpy` panics
there.

- **Rust:** none

```cpp
stack<string> s;
match (mut s.try_push(string("a"))) {
  .ok(_)     => assert(s.size() == 1);
  .err(back) => assert(back == "a" && s.empty());  // no memory
};
priority_queue<int> h;
assert((mut h.try_push(3)).is_ok() && (mut h.try_push(8)).is_ok());
assert(*h.top() == 8);
queue<int> q;
assert((mut q.try_push(1)).is_ok());
assert(q.try_clone().or_panic().size() == 1);
```

### `priority_queue::push`

```cpp
void push(self^, T t) safe;
```

Adds `t`. The queue takes ownership of it. The time grows with the logarithm
of the size.

- **Rust:** `push`

```cpp
priority_queue<int> q;
mut q.push(2);
assert(*q.top() == 2);
mut q.push(7);
assert(*q.top() == 7);
mut q.push(4);
assert(*q.top() == 7);
```

### `priority_queue::pop`

```cpp
optional<T> pop(self^) safe;
```

Takes out the greatest element and returns it, or returns `.none` if the queue
is empty. Equal elements come out in no particular order. The time grows with
the logarithm of the size.

- **Rust:** `pop`

```cpp
priority_queue<int> q;
mut q.push(2);
mut q.push(7);
mut q.push(4);
assert(mut q.pop() == optional<int>(.some(7)));
assert(mut q.pop() == optional<int>(.some(4)));
assert(mut q.pop() == optional<int>(.some(2)));
assert((mut q.pop()).is_none());
```

### `priority_queue::clear`

```cpp
void clear(self^) safe;
```

Drops every element.

- **Rust:** `clear`

```cpp
priority_queue<int> q;
mut q.push(1);
mut q.clear();
assert(q.empty());
```

### `binary_heap`

```cpp
template<class T+> using binary_heap = priority_queue<T>;
```

Rust's name for a `priority_queue` in the default order. It is the same type.

- **Rust:** `BinaryHeap<T>`

```cpp
binary_heap<int> h;
mut h.push(1);
mut h.push(2);
assert(mut h.pop() == optional<int>(.some(2)));
```
