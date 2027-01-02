---
title: 'box and unique_ptr'
description: 'The only owner of one value on the heap.'
---

The only owner of one value on the heap.

```cpp
template<class T+> class box;
template<class T+> using unique_ptr = optional<box<T>>;
```

Use a `box` for a type that contains itself, such as a tree or a list, for a
large value that should be cheap to pass on, or to hold values of different types
that share an interface. The value is destroyed and its memory freed when the box
goes. It is Rust's `Box<T>` and `std::unique_ptr<T>`.

Two differences from `std::unique_ptr` matter:

- A `box` is never null. Passing it on with `rel` ends the old variable, so there
  is no empty box left behind. `unique_ptr` is the form that can be empty.
- The value is changed in the mutable context: `*mut b = 1`, `mut b->x = 1`.

## Making a box

### `box`

```cpp
explicit box(T t) safe;
template<class U> explicit box(U t) safe;   // U is an integer type and T a number type
box(const box^ rhs) safe requires(is_clone_v<T>);
box(T* p) noexcept;
```

Moves `t` into new memory on the heap. For a box of a number, an integer of
another type is converted first, so `box<long>(0)` holds a zero. A copy is
written `cpy b` and copies the value into a second box, so it needs a `T` that
can be copied.

- **Panics:** if memory runs out
- **Rust:** `Box::new`, `b.clone()`

```cpp
box<string> a(string("text"));
box<string> b = cpy a;  // a second string in a second allocation
mut b->append("!");
assert(*a == "text" && *b == "text!");
```

A class can't have a member of its own type, but it can own one in a box:

```cpp
struct node {
  int value;
  unique_ptr<node> next;  // a node can't hold a node, but it can own one
};
```

```cpp
node second{2, unique_ptr<node>(.none)};
node first{1, unique_ptr<node>(.some(box<node>(rel second)))};
assert(first.value == 1 && first.next.is_some());
```

`box(T* p)` takes ownership of an object that already exists. It isn't `safe`: the
pointer has to come from `new` or from `leak`, can't be null, and nothing else can
own the object.

- **Rust:** `Box::from_raw`

```cpp
unsafe {
  int* p = new int(7);
  box<int> b(p);  // b now owns *p and will delete it
}
assert(*b == 7);
```

### `make_default`

```cpp
static box make_default() safe requires(safe(T()));
```

Makes a box that holds `T()`, the default value.

- **Panics:** if memory runs out
- **Rust:** `Box::default`

```cpp
auto b = box<int>::make_default();
assert(*b == 0);
```

### `try_new`

```cpp
[[nodiscard]] static expected<box, T> try_new(T t) noexcept safe;
```

Makes a box that holds `t`. If memory runs out, `.err` gives `t` back; the
constructor panics there.

- **Rust:** `Box::try_new`

```cpp
match (box<string>::try_new(string("text"))) {
  .ok(b)  => assert(*b == "text");
  .err(s) => assert(s == "text");  // no memory: the string is back
};
```

### `try_clone`

```cpp
[[nodiscard]] optional<box> try_clone(const self^) safe;
```

Makes a new box that holds a copy of the value, as `cpy b` does, or returns
`.none` if memory runs out for the box; `cpy` panics there.

- **Rust:** none

```cpp
box<int> b(1);
match (b.try_clone()) {
  .some(copy) => assert(*copy == 1);
  .none       => assert(*b == 1);  // no memory: b is untouched
};
```

## Using the value

### `borrow`

```cpp
const T^ borrow(const self^) noexcept safe;
T^ borrow(self^) noexcept safe;
```

Borrows the value, to read or, with `mut`, to change.

- **Rust:** `as_ref`, `as_mut`

```cpp
box<int> b(1);
int^ value = mut b.borrow();
*value = 2;
assert(*b.borrow() == 2);
```

### `operator*`

```cpp
const T^ operator*(const self^) noexcept safe;
T^ operator*(self^) noexcept safe;
```

Gives the value, to read with `*b` or to change with `*mut b`.

- **Rust:** `*b`

```cpp
box<int> b(1);
*mut b += 1;
assert(*b == 2);
```

### `operator->`

```cpp
const T^ operator->(const self^) noexcept safe;
T^ operator->(self^) noexcept safe;
```

Reaches a member of the value. Write `mut b->x` to change a member or to call one
that changes the value.

- **Rust:** `b.field`

```cpp
struct point {
  int x;
  int y;
};
```

```cpp
box<point> p(point{1, 2});
mut p->x = 10;
assert(p->x == 10 && p->y == 2);
```

### `get`

```cpp
T* get(const self^) noexcept safe;
```

Returns the address of the value, for calling C functions. The address stays the
same when the box is passed on. Using the pointer is unsafe, and the box still
owns the value.

- **Rust:** `as_ptr`

```cpp
box<int> b(5);
int* p = b.get();
unsafe { assert(*p == 5); }  // b still owns the value
```

## Giving up the box

### `into_inner`

```cpp
T into_inner(self) noexcept safe;
```

Uses up the box and returns the value, freeing the memory. A box of a class with
virtual functions doesn't have it unless the class is `final`, because the object
could be of a derived class. Nor does a box of a class with its own
`operator new`.

- **Rust:** `*b`

```cpp
box<string> b(string("text"));
string s = (rel b).into_inner();  // 'b' can't be used after this
assert(s == "text");
```

### `leak`

```cpp
T* leak(self) noexcept safe;
```

Uses up the box without destroying the value, and returns a pointer to it. The
value lives until the program ends, unless the pointer is given back to
`box(T*)`. Use it to hand the value to C code.

- **Rust:** `Box::into_raw`, `Box::leak`

```cpp
box<int> b(5);
int* p = (rel b).leak();
unsafe { box<int> again(p); }  // owned again, so it is freed
assert(*again == 5);
```

## Boxes of different types

### `box` of a base class

```cpp
template<class U+> box/(where U: static)(box<U> b) noexcept safe;
template<class U+> explicit box/(where U: static)(U t) safe;
```

If `T` is a class with a virtual destructor, a `box<T>` can own an object of a
class derived from it. A `box<U>` converts to it, and a value of the derived class
can be given directly. The object can't hold borrows of local variables, because
its type no longer shows them.

Such a box can't be copied, and it can go to another thread only if the base class
is declared `[[unsafe::send(true)]]`.

- **Panics:** the form that takes a value, if memory runs out
- **Rust:** none. The nearest is `Box<dyn I>`

```cpp
struct shape {
  virtual int area() const safe = 0;
  virtual ~shape() safe {}
};

struct square final : shape {
  int side;
  explicit square(int s) safe : side(s) {}
  int area() const safe override { return side * side; }
};

struct strip final : shape {
  int length;
  explicit strip(int n) safe : length(n) {}
  int area() const safe override { return length; }
};
```

```cpp
vector<box<shape>> shapes;
mut shapes.push_back(box<square>(square(3)));  // converts from box<square>
mut shapes.push_back(box<shape>(strip(5)));    // made from the value
int total = 0;
for (const box<shape>^ s : shapes)
  total += (*s)->area();
assert(total == 14);
```

### `box<dyn I>`

```cpp
template<class U+> box/(where U: T)(box<U> b) noexcept safe;
template<class U+> explicit box/(where U: T)(U t) safe;
box(T* p) noexcept;
```

A `box<dyn I>` owns an object of any type that implements the interface `I`. The
type doesn't need a base class or virtual functions. The object is used through
the methods of `I`. Write `box<dyn I + send>` for one that can go to another
thread; it takes only objects that can.

It has the members of the other boxes, except that it can't be copied and has no
`make_default` or `into_inner`. A `box<U>` of a class with virtual functions
converts only if the class is `final`. `box(T* p)` isn't `safe`; it takes a
pointer from `leak` or `new`.

- **Panics:** the form that takes a value, if memory runs out
- **Rust:** `Box<dyn I>`

```cpp
interface speaker {
  string speak(const self^) safe;
};

struct dog {};
impl dog : speaker {
  string speak(const self^) safe override { return string("woof"); }
};

struct parrot { string word; };
impl parrot : speaker {
  string speak(const self^) safe override { return cpy self->word; }
};
```

```cpp
vector<box<dyn speaker>> pets;
mut pets.push_back(box<dog>(dog{}));
mut pets.push_back(box<dyn speaker>(parrot{string("hello")}));
assert(pets[0]->speak() == "woof");
assert(pets[1]->speak() == "hello");
```

## Interfaces

### Interfaces of `box`

```cpp
impl box<T> : cloneable;      // and equal, ordered, hashable, display, default_value
impl box<T> : from<T>;
```

A box can be compared, hashed, formatted and cloned when its value can. Each
acts on the value, not on the address. There is no `operator==`, so compare
the values with `*a == *b`, or use the functions that work with the interfaces.

- **Rust:** `PartialEq`, `Ord`, `Hash`, `Display`, `Clone`, `Default`, `From<T>`

```cpp
box<int> a(1);
box<int> b(2);
assert(compare(^const a, ^const b) == ordering::less);
assert(display_string(^const a) == "1");
box<int> c = into<box<int>>(3);
assert(*c == 3);
```

## A box that can be empty

### `unique_ptr`

```cpp
template<class T+> using unique_ptr = optional<box<T>>;
```

A box or nothing. `.none` takes the place of a null pointer, and you have to look
for it before you can reach the value, so a null pointer is never followed. It
has the members of `optional`, and is no larger than a pointer.

- **Rust:** `Option<Box<T>>`

```cpp
unique_ptr<int> p = .none;
assert(p.is_none());
p = .some(box<int>(5));
box<int> b = (mut p.take()).or_panic();
assert(*b == 5 && p.is_none());
```
