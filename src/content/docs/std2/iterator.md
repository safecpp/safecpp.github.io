---
title: 'iterator'
description: 'The interface of a type that gives items one at a time, and the one that lets a type be used in a for loop.'
---

The interface of a type that gives items one at a time, and the one that lets a
type be used in a `for` loop.

```cpp
interface iterator {
  typename item_type;
  optional<item_type> next(self^) safe;
};

interface make_iter {
  typename iter_type;
  typename iter_mut_type;
  typename into_iter_type;

  iter_type      iter(const self^) safe;
  iter_mut_type  iter(self^) safe;
  into_iter_type iter(self) safe;
};
```

An iterator is one object, not a pair of a beginning and an end. Each call of
`next` returns the next item, or `.none` when there are no more. The containers,
slices and strings of std2 all give iterators. The functions in
[views](/std2/views/) make one iterator from another, and the
[iterator functions](/std2/iterator-functions/) go through one to compute a result.

`iterator` is Rust's `Iterator`, and `make_iter` is its `IntoIterator`.

To write an iterator, implement `iterator` for a type of your own, as shown
below.

## The `iterator` interface

### `next`

```cpp
constexpr optional<item_type> next(self^) safe;
```

Returns the next item and steps past it, or returns `.none` if there are no more.
Because it changes the iterator, it is called with `mut`.

This type counts down to 1. It implements the interface with an `impl` block:

```cpp
struct countdown {
  int left;
};

impl countdown : iterator {
  using item_type = int;

  optional<int> next(self^) safe override {
    if (self->left == 0) return .none;
    return .some(self->left--);
  }
};
```

An `impl` block doesn't add a member to the type itself, so the call names the
interface. The iterators of std2 also have an ordinary member `next`, and are
stepped with `mut it.next()`.

- **Rust:** `Iterator::next`

```cpp
countdown c{2};
assert(mut c.iterator::next() == optional<int>(.some(2)));
assert(mut c.iterator::next() == optional<int>(.some(1)));
assert((mut c.iterator::next()).is_none());
```

### `item_type`

```cpp
typename item_type;
```

The type of the items. For an iterator that borrows the elements of a container
it is a borrow, such as `const int^`. Code that works with any iterator `I`
writes it as `typename impl<I, iterator>::item_type`.

- **Rust:** `Iterator::Item`

```cpp
using item = impl<countdown, iterator>::item_type;
item first = impl<countdown, iterator>::next(^mut countdown{3}).or_panic();
assert(first == 3);
static_assert(__is_same(item, int));
```

### Using an iterator in a template

```cpp
template<iterator I> ... f(I it) safe;
```

Writing `iterator` in place of `typename` accepts only types that implement it.
Inside, call `impl<I, iterator>::next(^it)`, which works for every iterator,
whether or not it has a member `next`.

- **Rust:** `fn f<I: Iterator>(it: I)`

```cpp
template<iterator I>
std::size_t length_of(I it) safe {
  std::size_t n = 0;
  while (impl<I, iterator>::next(^it).is_some()) ++n;
  return n;
}
```

```cpp
vector<int> v = {10, 20, 30};
assert(length_of(v.iter()) == 3);
assert(length_of(countdown{5}) == 5);
```

## The `make_iter` interface

A type that can be the range of a `for` loop implements `make_iter`. All std2
containers do.

### `iter`

```cpp
constexpr iter_type      iter(const self^) safe;
constexpr iter_mut_type  iter(self^) safe;
constexpr into_iter_type iter(self) safe;
```

Returns the iterator that a `for` loop steps. There are three, for a loop that
reads the range, one that may change its elements, and one that uses it up. A
type has to implement all three. This one gives the `countdown` from above for
each of them:

```cpp
struct down_from {
  int start;
};

impl down_from : make_iter {
  using iter_type = countdown;
  using iter_mut_type = countdown;
  using into_iter_type = countdown;

  iter_type iter(const self^) safe override { return countdown{self->start}; }
  iter_mut_type iter(self^) safe override { return countdown{self->start}; }
  into_iter_type iter(self) safe override { return countdown{self.start}; }
};
```

- **Rust:** `iter`, `iter_mut`, `into_iter`

```cpp
down_from d{3};
int sum = 0;
for (int i : d)
  sum += i;
assert(sum == 6);
```

### `iter_type`

```cpp
typename iter_type;
```

The type of the iterator for a loop that reads the range.

- **Rust:** `<&C as IntoIterator>::IntoIter`

```cpp
using shared = impl<down_from, make_iter>::iter_type;
static_assert(__is_same(shared, countdown));
```

### `iter_mut_type`

```cpp
typename iter_mut_type;
```

The type of the iterator for a loop that may change the elements. For a
container, its items are mutable borrows.

- **Rust:** `<&mut C as IntoIterator>::IntoIter`

```cpp
using changing = impl<vector<int>, make_iter>::iter_mut_type;
using item = impl<changing, iterator>::item_type;
static_assert(__is_same(item, int^));
```

### `into_iter_type`

```cpp
typename into_iter_type;
```

The type of the iterator for a loop that uses up the range. For a container, its
items are the elements themselves.

- **Rust:** `<C as IntoIterator>::IntoIter`

```cpp
using consuming = impl<vector<int>, make_iter>::into_iter_type;
using item = impl<consuming, iterator>::item_type;
static_assert(__is_same(item, int));
```

### Range-based `for`

```cpp
for (const T^ x : v)
for (T^ x : ^v)
for (T x : rel v)
```

How the range is written decides which `iter` the loop calls:

| The range | Calls | For a container, gives |
|---|---|---|
| `v`, a variable, or a shared borrow | `iter(const self^)` | `const T^`, to read each element |
| `^v`, or a mutable borrow | `iter(self^)` | `T^`, to change each element |
| `rel v`, or a value that a call returns | `iter(self)` | `T`, each element by value |

The maps and sets reject the second form, since changing a key would break their
order. Slices reject the third, since they don't own their elements.

The range stays borrowed for the whole loop. The body can't add to a vector that
it goes through, or remove from it: that is a compile-time error.

- **Rust:** `for x in &v`, `for x in &mut v`, `for x in v`

```cpp
vector<int> v = {1, 2, 3};
int sum = 0;
for (const int^ x : v)  // borrows each element
  sum += *x;
for (int^ x : ^v)       // borrows each element, to change it
  *x *= 10;
for (int x : rel v)     // uses up the vector
  sum += x;
assert(sum == 6 + 60);
```

## Writing an iterator

### An iterator over borrowed elements

```cpp
class backwards/(a);
```

An iterator that gives borrows holds a borrow of what it goes through, so its
class has a lifetime parameter, written `/(a)`. The items carry the same
lifetime: `next` returns an `optional<const int^/a>`. This says that an item
borrows the elements, not the iterator. The caller can keep an item while it
steps the iterator, and the elements can't change until the last item is out of
use.

In the `impl` block the lifetime is left out, and is that of the class.

- **Rust:** `impl<'a> Iterator for Backwards<'a>`

```cpp
class backwards/(a) {
  const [int; dyn]^/a items_;
  std::size_t left_;

public:
  explicit backwards(const [int; dyn]^/a items) safe
    : items_(items), left_((*items)~length) {}

  optional<const int^/a> next(self^) safe {
    if (self->left_ == 0) return .none;
    --self->left_;
    return .some(^const self->items_[self->left_]);
  }
};

impl backwards : iterator {
  using item_type = const int^;
  optional<item_type> next(self^) safe override { return self.next(); }
};
```

```cpp
vector<int> v = {1, 2, 3};
backwards it(v.slice());
const int^ last = (mut it.next()).or_panic();
const int^ middle = (mut it.next()).or_panic();  // 'last' is still in use
assert(*last == 3 && *middle == 2);
```

An iterator that gives mutable borrows must not be copyable, because two copies
would give the same element twice. Holding a `T^` member is enough: a class with
one can't be copied.

### An iterator over another iterator

```cpp
template<class I> class every_second;
```

An iterator can take its items from another one, as those in `views` do. Name
the item type through the source, as `typename impl<I, iterator>::item_type`.
The items then keep the lifetimes that they have in the source.

- **Rust:** `impl<I: Iterator> Iterator for EverySecond<I>`

```cpp
template<class I>
class every_second {
  I source_;

public:
  using item_type = typename impl<I, iterator>::item_type;

  explicit every_second(I source) safe : source_(rel source) {}

  optional<item_type> next(self^) safe {
    if (impl<I, iterator>::next(^self->source_).is_none()) return .none;
    return impl<I, iterator>::next(^self->source_);
  }
};

template<class I>
impl every_second<I> : iterator {
  using item_type = typename impl<I, iterator>::item_type;
  optional<item_type> next(self^) safe override { return self.next(); }
};
```

```cpp
every_second it(views::iota(0, 6));
auto rest = to<vector<int>>(rel it);
assert((rest == vector<int>{1, 3, 5}));
```

### An iterator as a range

```cpp
impl squares : make_iter;
```

The functions that take an iterator need only `iterator`. A `for` loop over an
iterator needs `make_iter` too. For an iterator that can be copied, the first
two forms of `iter` return a copy, and the last returns the iterator itself.

Rust does this for every iterator without being asked. In std2, an iterator that
has no `make_iter` can still be the range of a loop through one of the `views`,
such as `views::take`.

- **Rust:** `impl<I: Iterator> IntoIterator for I`

```cpp
struct squares {
  int next_root;
  int end;
};

impl squares : iterator {
  using item_type = int;

  optional<int> next(self^) safe override {
    if (self->next_root == self->end) return .none;
    int root = self->next_root++;
    return .some(root * root);
  }
};

impl squares : make_iter {
  using iter_type = squares;
  using iter_mut_type = squares;
  using into_iter_type = squares;

  iter_type iter(const self^) safe override { return *self; }
  iter_mut_type iter(self^) safe override { return *self; }
  into_iter_type iter(self) safe override { return self; }
};
```

```cpp
squares s{1, 4};
int sum = 0;
for (int x : s)       // goes through a copy of 's'
  sum += x;
for (int x : rel s)   // uses up 's'
  sum += x;
assert(sum == 2 * (1 + 4 + 9));
```

### `next_back`

```cpp
optional<item_type> next_back(self^) safe;
```

Returns the last item that hasn't been taken yet, or `.none`. It isn't part of
the interface. An iterator that can be stepped from the back has it as an
ordinary member, and `views::reverse` then accepts the iterator. The two ends
meet: an item taken from one end isn't given again at the other.

- **Rust:** `DoubleEndedIterator::next_back`

```cpp
class numbers_to {
  int first_ = 1;
  int last_;

public:
  explicit numbers_to(int last) safe : last_(last) {}

  optional<int> next(self^) safe {
    if (self->first_ > self->last_) return .none;
    return .some(self->first_++);
  }

  optional<int> next_back(self^) safe {
    if (self->first_ > self->last_) return .none;
    return .some(self->last_--);
  }
};

impl numbers_to : iterator {
  using item_type = int;
  optional<int> next(self^) safe override { return self.next(); }
};
```

```cpp
numbers_to n(4);
assert(mut n.next_back() == optional<int>(.some(4)));
assert(mut n.next() == optional<int>(.some(1)));
auto rest = to<vector<int>>(views::reverse(rel n));
assert((rest == vector<int>{3, 2}));
```
