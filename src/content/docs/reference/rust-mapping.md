---
title: 'Safe C++ to Rust: construct mapping'
description: 'What each Safe C++ construct and std2 type becomes in Rust.'
---

This document says, for each construct of the Safe C++ dialect this compiler accepts
(`#feature on safety`) and each `std2` library type, what it becomes in Rust. It is the
contract between three parties:

- people and agents porting code, who need to know what each construct turns into;
- the planned **portability check** in this compiler, which reports, function by function,
  whether code can be ported and what its Rust signature is;
- a C++ adapter for [rust-anything](https://github.com/erkamyaman/rust-anything), which would
  run that check and then port one function at a time, as it does for other languages.

The aim is that code which compiles under Safe C++ already obeys Rust's ownership and
borrowing rules, so a port changes syntax, not design. Where this compiler accepts something
Rust would not, or where there is no direct Rust equivalent, the entry says so.

Each row gives the Safe C++ form, the Rust form, and notes. The notes column flags:

- **needs a person**: no mechanical translation; someone has to choose;
- **not portable**: no Rust equivalent; the portability check will report it;
- **not yet**: the compiler doesn't implement or enforce this yet (see `TASKS.md`).

## Ownership, moves and drops

Safe C++ uses the same object model as Rust: a move is destructive, and a moved-from
variable can't be used until it is assigned again. A value is dropped once, at the end of
its scope, unless it was moved out.

| Safe C++ | Rust | Notes |
|---|---|---|
| `T x = make();` | `let x: T = make();` | A class with a destructor is dropped at scope end, as in Rust. |
| `T x;` (a class with no default constructor), then `x = make();` | `let x: T;`, then `x = make();` | In a safe function. Using `x` before it has a value is an error. |
| `rel x` | `x` (a move) | Relocation is a bitwise move, as in Rust. Using `x` afterwards is an error until it's reassigned. |
| `cpy x` | `x` for `Copy` types, `x.clone()` otherwise | |
| `drp x` | `drop(x)` | A use of `x`, also when `x` is a borrow. |
| `x = rel y;` (class type) | `x = y;` | Drops the old value of `x`, then moves `y` in, as in Rust. |
| `return x;` (local or by-value parameter) | `x` / `return x;` | Moves, as in Rust. |
| By-value class parameter | By-value parameter | The callee drops it, as in Rust. |
| Partial moves (`rel s.field`) | Partial moves | Drop flags per field, as in Rust. |
| `operator rel` with a body (custom relocation) | — | **Not portable**: Rust moves are always bitwise. Planned: an error in safe code. |
| `operator rel(...) = delete` (pinned type) | `Pin<...>` / `PhantomPinned` | **Needs a person**. |
| `= trivial` destructor | No `Drop` impl | |
| User-defined destructor | `impl Drop` | Such a class is not copied implicitly or with `cpy` unless it declares a copy constructor, as a Rust type with `Drop` is not `Copy`. |
| `std2::forget(x)` | `std::mem::forget(x)` | |
| `std2::manually_drop<T>` | `std::mem::ManuallyDrop<T>` | |

## Borrows

| Safe C++ | Rust | Notes |
|---|---|---|
| `const T^` | `&T` | |
| `T^` | `&mut T` | |
| `^const x` | `&x` | |
| `^x` | `&mut x` | |
| `*p`, `p->f` | `*p`, `p.f` | |
| `mut expr` (mutable context, e.g. `mut v->set(y)`) | `v.set(y)` with `let mut v` | Safe C++ marks the mutation at the use; Rust marks the variable. |
| Copying a `T^` (passing it on) | Implicit reborrow `&mut *p` | Same behaviour as Rust's implicit reborrow. |
| Two-phase borrows (`v.push(v.len())`) | Two-phase borrows | Same rules. |
| `T*` (raw pointer) | `*mut T` / `*const T` | Dereferencing needs `unsafe`, as in Rust. |
| `T&` (C++ reference) in safe code | — | **Needs a person**: usually `&mut T` or `&T`. Prefer `T^` in code meant to be ported. |
| `&&x` | — | **Not yet** in the dialect. |

## Lifetimes

| Safe C++ | Rust | Notes |
|---|---|---|
| `int^/a` | `&'a mut i32` | |
| `const int^/a` | `&'a i32` | |
| `/static` | `'static` | |
| `/_` | `'_` | |
| `auto f/(a, b)(const int^/a x, const int^/b y) -> const int^/a` | `fn f<'a, 'b>(x: &'a i32, y: &'b i32) -> &'a i32` | A function's own lifetimes need a trailing return type to be named in the result. |
| `/(a, b where b : a)` | `<'a, 'b: 'a>` | |
| `where T : a` | `T: 'a` | |
| Lifetime elision | Lifetime elision | Same rules as Rust: one lifetime per unnamed parameter position, and the result takes `self`'s or the only input lifetime. The compiler also accepts Circle's rule: if exactly one parameter has lifetimes, the result takes it. |
| `struct view/(a) { const int^/a p; };` | `struct View<'a> { p: &'a i32 }` | A member that holds a borrow must name its lifetime (a class parameter or `/static`), as in Rust. |
| `view/a`, `view/static` | `View<'a>`, `View<'static>` | |
| `struct two/(a, b where b : a)` | `struct Two<'a, 'b: 'a>` | Functions taking a `two/a/b` may assume `b : a`, as Rust's implied bounds. Building one must meet the constraint. |
| Outlives bounds a class's members imply (`const T^/a p` gives `T : a`) | Inferred outlives bounds | Inferred, as Rust does. |
| `vector<str/a>` | `Vec<&'a str>` | A template's type arguments bring their lifetimes. |
| Member functions of `view/(a)` using `/a` | `impl<'a> View<'a> { ... }` | Static members included. A definition outside the class names the class's lifetimes in a trailing return type: `auto view::get(const self^) -> const int^/a`. |
| A lambda naming the enclosing function's `/a` | A closure naming `'a` | |
| A closure capturing borrows | A closure capturing references | The closure carries its captures' lifetimes. A closure that borrows a local can't escape the local. All captures share one lifetime here (more conservative than Rust). `[&x]` in a safe lambda is always a shared borrow; where Rust would infer a mutable one, write `[p = ^x]() mutable safe`. |
| Variance | Variance | Inferred from members, as Rust does. |

## Functions and methods

| Safe C++ | Rust | Notes |
|---|---|---|
| `void f() safe` | `fn f()` | Safe code. |
| A function not marked `safe` | `unsafe fn` | Callable only from `unsafe` code in safe functions. |
| `unsafe { ... }` | `unsafe { ... }` | |
| `const self^` | `&self` | |
| `self^` | `&mut self` | |
| `self` | `self` | |
| `x.f()` on `const self^` / `mut x.f()` on `self^` | `x.f()` | |
| `static` member function | Associated function | |
| Constructors | `fn new(...) -> Self` and other named constructors | **Needs a person** for the names when there are several. |
| Aggregate init `S{a, b}` | `S { f: a, g: b }` | |
| Function overloading | — | **Not portable**: one name per function in Rust. Planned check. |
| Default arguments | — | **Not portable**: separate functions or an options struct. Planned check. |
| Operator overloads | `impl Add`, `impl Index` and the like | Most map; `operator=`, `operator,`, `operator&&` and conversion operators don't. |
| Templates constrained by interfaces (`requires impl<T, I>`) | Generics with trait bounds (`T: I`) | |
| Templates constrained only by use (duck typing) | — | **Needs a person**: the trait bounds have to be written. Planned check. |
| Lambdas | Closures | |

## Data types

| Safe C++ | Rust | Notes |
|---|---|---|
| `int`, `unsigned`, `int64_t`, ... | `i32`, `u32`, `i64`, ... | Signed overflow wraps, as in Rust's release builds, or panics with `-fsafecxx-overflow-panic`, as in its debug builds. Unsigned arithmetic always wraps, where Rust's debug builds panic. Division by zero panics in both. A shift count is taken modulo the width, or panics with the flag. `int(d)` for a floating-point `d` saturates and gives 0 for a NaN, as `d as i32` does. |
| `bool`, `char`, `double` | `bool`, `u8`/`i8` (C++ `char` is a byte), `f64` | Rust's `char` is a Unicode code point, not a byte. |
| `[T; N]` | `[T; N]` | |
| `[T; dyn]` (slice) | `[T]` | |
| `const [T; dyn]^`, `[T; dyn]^` | `&[T]`, `&mut [T]` | |
| `^a` of an array, giving a slice borrow | `&a[..]` / `a.as_slice()` | |
| `s[i]` | `s[i]` | Panics out of bounds, as in Rust. `[i; unsafe]` skips the check (`get_unchecked`). |
| `(*s)~length` | `s.len()` | |
| `std2::subslice(s, a, b)` | `&s[a..b]`, `&mut s[a..b]` | |
| `split_at(s, i)`, `get(s, i)`, `first(s)`, `last(s)`, `chunks(s, n)`, `windows(s, n)` | `s.split_at(i)`, ... and their `_mut` forms | In `std2`. One function for shared and mutable slices. `split_at` gives a `pair` (`.first`, `.second`). |
| `equal_elements(a, b)`, `starts_with(s, p)`, `ends_with(s, p)` | `a == b`, `s.starts_with(p)`, `s.ends_with(p)` | In `std2`. `==` is not available on slices. |
| `to_array<N>(s)` | `<[T; N]>::try_from(s).ok()` | In `std2`. |
| `checked_cast<To>(x)` | `To::try_from(x).ok()` | In `std2`; integers. |
| `to_bits(x)`, `from_bits<float>(b)`, `to_le_bytes(x)`, `from_le_bytes<T>(b)`, ... | `x.to_bits()`, `f32::from_bits(b)`, `x.to_le_bytes()`, `T::from_le_bytes(b)` | In `std2`. |
| `T[N]` (C array) | — | Use `[T; N]` in code meant to be ported. |
| `(T, U)`, `(T,)`, `()` | `(T, U)`, `(T,)`, `()` | |
| `t.0`, `t.1` | `t.0`, `t.1` | |
| `choice` | `enum` | |
| `.alt(x)` (construct) | `Enum::Alt(x)` | |
| `default a` alternative | `impl Default` returning `Enum::A` | |
| `struct` / `class` without bases | `struct` | |
| Base classes, `virtual` | — | **Not portable**: use an interface (trait) and composition. Planned check. |
| `union` (not a `choice`) | `union` | `unsafe`; usually **needs a person** to become an `enum`. |
| `mutable` members | `Cell<T>` / `RefCell<T>` | **Needs a person**. |
| `static const T x = value;`, never destroyed | `static X: T = value;` | The same rules: a constant initializer and a `sync` type. |
| `static const lazy_lock<T> x(f);` | `static X: LazyLock<T> = LazyLock::new(f);` | |
| Global mutable variables | `static` with `Mutex` / atomics | **Needs a person**. rust-anything also leaves units with global state in the original language. |

## `match`

| Safe C++ | Rust | Notes |
|---|---|---|
| `match(x) { ... };` | `match x { ... }` | Exhaustiveness is checked, as in Rust. |
| `.alt(p) => e;` | `Enum::Alt(p) => e,` | |
| `_ => e;` | `_ => e,` | |
| `pat if cond => e;` | `pat if cond => e,` | |
| `lo..hi`, `lo..=hi`, `lo..`, `..hi`, `..=hi` | Same range patterns | Integers only. Exhaustiveness over ranges is more conservative than Rust's: `0..=255` on a `u8` still needs `_`. |
| `{T}(p)` (type pattern) | An or-pattern over the alternatives whose payload is `T` | |
| Binding `^const x` | `ref x` | |
| Binding `^x` | `ref mut x` | |
| Binding `cpy x` | `x` (copy) | |
| Binding `rel x` | `x` (move) | |
| Binding `x` | `x` | Names the payload in place. A plain binding in Rust copies or moves; pick `ref x` when the payload must stay put. |
| Binding `&x` | — | **Needs a person**: a C++ reference, usually `ref mut x`. |

### Aggregate and slice patterns

| Safe C++ | Rust | Notes |
|---|---|---|
| `[a, b]` on a tuple | `(a, b)` | |
| `[a, b]` on a class | `S { x: a, y: b }` | By position, in declaration order. |
| `[a, b]` on an array or a slice | `[a, b]` | On a slice, it matches only that length. |
| `[a, .., z]` | `[a, .., z]`, `(a, .., z)` | |
| `[a, ^const rest @ ..]` | `[a, ref rest @ ..]` | |
| `[a, ^rest @ ..]` | `[a, ref mut rest @ ..]` | |
| `rest @ ..` on an array | Same | `rest` is a slice, `[T; dyn]`. In Rust it is an array, `[T; N - 1]`. A `cpy` or `rel` of it is an error. |

```cpp
// match s { [] => 0, [x] => *x, [first, rest @ ..] => first + rest.len() as i32 }
int f(const [int; dyn]^ s) safe {
  return match(*s) {
    [] => 0;
    [x] => x;
    [first, ^rest @ ..] => first + (int)(*rest)~length;
  };
}
```

Rust matches the borrow itself and makes each binding a borrow. In Safe C++ the
operand is dereferenced (`match(*s)`, or `match(mut *s)` to change it), and a plain
binding names the element in place.

## Interfaces

| Safe C++ | Rust | Notes |
|---|---|---|
| `interface I { ... };` | `trait I { ... }` | |
| `typename value_type;` in an interface | `type ValueType;` | |
| A method with a body in an interface | A default method | |
| `impl T : I { ... };` | `impl I for T { ... }` | |
| `template<class T> impl Box<T> : I` | `impl<T> I for Box<T>` | |
| `template<class T> interface I { ... };` | `trait I<T> { ... }` | A type implements `I<int>` and `I<long>` separately. |
| `impl X : I<int>`, `impl<X, I<int>>` | `impl I<i32> for X`, a bound `X: I<i32>` | |
| `template<I<int> F>`, `dyn I<int>` | `<F: I<i32>>`, `dyn I<i32>` | |
| `impl int : I` | `impl I for i32` | |
| `override` | — | Not needed in Rust. |
| `x.I::f()`, `impl<T, I>::f(x)` | `x.f()`, `I::f(&x)`, `<T as I>::f(&x)` | |
| `std2::send`, `std2::sync` | `Send`, `Sync` | |
| `[[unsafe::send(cond)]]`, `[[unsafe::sync(cond)]]` | `unsafe impl Send` / `unsafe impl Sync`, possibly conditional | |
| `const dyn I^`, `dyn I^` | `&dyn I`, `&mut dyn I` | The interface qualifies by Rust's rules, except that a method can't opt out with `where Self: Sized`. |
| `const dyn I*`, `dyn I*` | `*const dyn I`, `*mut dyn I` | |
| `dyn I + send + sync` | `dyn I + Send + Sync` | |
| `dyn I/a` | `dyn I + 'a` | Left out, it is `/static` in a return type or a member, where Rust uses the lifetime of the `&`. In a parameter it is a lifetime of its own. |
| `box<dyn I>`, `rc<dyn I>`, `arc<dyn I>` | `Box<dyn I>`, `Rc<dyn I>`, `Arc<dyn I>` | `box<T>` converts implicitly to `box<dyn I>`, and so do the others. `box<dyn I>(value)` is `Box::new(value) as Box<dyn I>`. A `weak` doesn't convert. |
| `for (x : range)` over `iterator` / `make_iter` | `for x in iter` | |

A borrow of any type with an impl converts to a borrow of `dyn I`:

```cpp
interface shape { int area(const self^) safe; };
impl square : shape { int area(const self^) safe override { return self->side * self->side; } };

int twice(const dyn shape^ s) safe { return 2 * s->area(); }
int of_square(const square^ q) safe { return twice(q); }
```

Objects of different types are owned in the same way:

```cpp
std2::vector<std2::box<dyn shape>> all{};
mut all.push_back(std2::box<square>(square{2}));      // all.push(Box::new(Square { side: 2 }))
for (const std2::box<dyn shape>^ s : all) use((*s)->area());
```

When the set of types is known, a `choice` can be stored by value, without an allocation:

```cpp
choice shape { circle(circle), square(square) };

int area(const shape^ s) safe {
  return match (*s) {
    .circle(^c) => 3 * c->r * c->r;
    .square(^q) => q->side * q->side;
  };
}
```

A virtual class can also be used through a borrow, which suits C++ code that already has
one. Its functions and its destructor are declared `safe`. Ported `virtual` code **needs a
person**:

```cpp
struct shape {
  virtual int area() const safe = 0;
  virtual ~shape() safe {}
};
struct square final : shape {
  int side;
  square(int s) safe : side(s) {}
  int area() const safe override { return side * side; }
};
int twice(const shape^ s) safe { return 2 * s->area(); }
```

`std2::box<shape>` can own a `square`, because `shape` has a virtual destructor:
`std2::box<shape> b = std2::box<square>(square(3));`. In Rust this is a `Box<dyn Shape>` too. What
the object borrows must be `/static`. The box is `send` only if `shape` is declared
`[[unsafe::send(true)]]`, which is `trait Shape: Send` in Rust.

## std2 library types

| std2 | Rust | Notes |
|---|---|---|
| `box<T>` | `Box<T>` | |
| `unique_ptr<T>` (`optional<box<T>>`) | `Option<Box<T>>` | |
| `rc<T>` | `Rc<T>` | |
| `arc<T>` | `Arc<T>` | |
| `a.ptr_eq(^const b)`, `(rel a).try_unwrap()`, `mut a.make_mut()` | `Rc::ptr_eq(&a, &b)`, `Rc::try_unwrap(a)`, `Rc::make_mut(&mut a)` | Members in `std2`, on `rc` and `arc`. |
| `vector<T>` | `Vec<T>` | `insert(i, x)` / `remove(i)` / `pop_back()` / `clear()` as `Vec::insert` / `remove` / `pop` / `clear`. |
| `deque<T>` | `VecDeque<T>` | `insert`, `truncate`, `resize`, `retain`, `retain_mut` as there. `remove(i)` panics when `i` is out of range, where Rust gives `None`. |
| `cpy v` of a `vector`, `map`, `box` | `v.clone()` | Requires `is_clone_v<T>`, Rust's `T: Clone`: false for a mutable borrow `T^` (Rust's `&mut T`), passed through std2 containers. Upstream std2 made `box` uncopyable; Rust wins. |
| `is_clone_v<T>` | `T: Clone` | A specialization of `std2::is_clone` declares a user type's answer. |
| `s.push(U'x')` on `string` | `s.push('x')` | Appends UTF-8; panics on a non-scalar value. |
| `s = "text"`, `mut s.resize(n)`, `mut s.shrink_to_fit()` | `s.clear(); s.push_str("text")`, `s.truncate(n)` when it is shorter, `s.shrink_to_fit()` | |
| `mut v.remove_prefix(n)`, `mut v.remove_suffix(n)` on `string_view` | `v = &v[n..]`, `v = &v[..v.len() - n]` | |
| `split(s, pred)`, `contains(s, x)` on slices | `s.split(pred)` / `s.split_mut(pred)`, `s.contains(&x)` | |
| `views::concat(a, b, c)` | `a.chain(b).chain(c)` | At most four sources, all of one type. |
| `to_string(n)` | `n.to_string()` | Integers, floats (shortest round-trip, never exponent form; `NaN`, `inf`), `bool`. |
| `parse<T>(s)` → `expected<T, parse_error>` | `s.parse::<T>()` → `Result<T, _>` | `parse_error::empty` / `invalid` / `overflow`; out-of-range floats round to `inf` / `0`. |
| `parse<T>(s, base)`, `to_digit(c, base)` | `T::from_str_radix(s, base)`, `c.to_digit(base)` | |
| `s.split_once(x)`, `rsplit_once`, `strip_prefix`, `strip_suffix`, `split_whitespace()` | same, and `split_ascii_whitespace()` | On `string_view`. |
| `s.replace_all(a, b)`, `join(v.iter(), ", ")` | `s.replace(a, b)`, `v.join(", ")` | `replace_all` of an empty text panics; Rust inserts between characters. |
| `is_ascii_digit(c)` and the others | `c.is_ascii_digit()` | `is_ascii_whitespace` includes the vertical tab; Rust's doesn't. |
| `abs(n)`, `checked_abs`, `unsigned_abs` | `n.abs()`, ... | `abs` of the lowest value always panics; Rust's only in debug builds. |
| `args()`, `env_var(name)`, `exit(n)` | `env::args()`, `env::var(name)`, `process::exit(n)` | `args` gives a `vector<string_view/static>`. |
| `thread::hardware_concurrency()` | `thread::available_parallelism()` | |
| `views::iota(a, b)`, `iota(a)`, `repeat(v, n)`, `single(v)`, `empty<T>()` | `a..b`, `a..`, `iter::repeat_n`, `iter::once`, `iter::empty` | |
| `views::chunk(it, n)`, `views::slide(it, n)` | `chunks`, `windows` on a slice | These take any iterator and give `vector`s. `std2` has `chunks` and `windows` for slices too. |
| `std::sqrt(x)` and most of `<cmath>` | `x.sqrt()`, ... | Safe to call as they are. |
| `opt.map(f)`, `opt.and_then(f)`, `opt.unwrap_or(x)` | same | Consume the optional: `(rel opt).map(f)`. |
| `opt.as_ref()`, `opt.as_mut()`, `opt.unwrap_or_else(f)`, `opt.ok_or_else(f)` | same | `expected` has `as_ref`, `as_mut`, `or_else` and `unwrap_or_else` too. |
| `r.ok_()`, `r.err_()` | `r.ok()`, `r.err()` | The names `ok` and `err` are taken by the alternatives. |
| `(rel x).or_panic()`, `(rel r).err_or_panic()` | `x.unwrap()`, `r.unwrap_err()` | `unwrap()` and `unwrap_err()` remain as deprecated names. |
| `return? r` | `r?` | Circle's spelling: a choice with a `[[safety::unwrap]]` alternative (`ok`, `some`) yields its payload; any other alternative is returned from the function, with its payload (`.err(e)`, `.none`). No `From` conversion of the error. `break? r` and `continue? r` leave or continue the loop instead. |
| `match x { P => { ...; v } }` | same | A block arm is a statement expression whose value is its last statement; one whose last statement doesn't complete has no value. |
| `map<K, V>` | `BTreeMap<K, V>` | Keys ordered by `<`. `insert` returns the replaced value (`Option<V>`); `get` / `get_mut` / `remove` / `contains_key` take `&K`; iteration yields `map_entry` (`.key`, `.value`) in key order, Rust's `(&K, &V)`. `m.range(low, high)` is `m.range(low..high)`, but empty where Rust's panics because `low` is after `high`. |
| `map<K, V, Less>`, `flat_map<K, V>` | none | An order of its own needs a wrapper key type with its own `Ord`; a `flat_map` is a sorted `Vec<(K, V)>`. |
| `unordered_map<K, V, Hash>` | `HashMap<K, V, S>` | `S: BuildHasher` makes the hasher; `Hash` hashes the key itself. |
| `m.get("name")` on a `map<string, V>` | `m.get("name")` | `key_view<K>` is Rust's `Borrow<Q>`. On every member of the maps and sets that searches. |
| `mut m.retain(f)`, `mut m.for_each(f)`, `m.values()` | `m.retain(f)`, `m.iter_mut().for_each(f)`, `m.values()` | |
| `set_union(a, b)`, `set_intersection`, `set_difference`, `set_symmetric_difference` | `&a \| &b`, `&a & &b`, `&a - &b`, `&a ^ &b` | |
| `(a, b) == (c, d)`, `<` and the others | same | |
| `function<R(A) const>`, `function<R(A)>` | `Box<dyn Fn(A) -> R>`, `Box<dyn FnMut(A) -> R>` | `send_function` adds `Send` (and `Sync` for `const`). `function<R(A)>/a` is `Box<dyn FnMut(A) -> R + 'a>`; without a lifetime it is `'static` in members and return types. |
| `std2::filesystem::read_to_string(p)`, `write`, `remove`, `read_directory` and others | `std::fs::read_to_string(p)`, ... | Paths are UTF-8 text, not `Path`. Errors are `errno` values; `io_error(n)` is Rust's `io::Error`. |
| `mut f.seek(n, seek_from::end)`, `mut f.position()` | `f.seek(SeekFrom::End(n))`, `f.stream_position()` | |
| `format("{}", v)` of a container, `optional` or tuple | `format!("{:?}", v)` | Rust writes `Some(1)`; std2 writes `some(1)`. |
| `chrono::date_time`, `to_utc`, `from_utc`, `parse_utc` | None in `std` | A package such as `chrono`. |
| `string` comparisons | `Ord` / `PartialEq` on `String` | `compare`, `<`, `==`: code units compared unsigned, as Rust's byte order. |
| `string` | `String` | |
| `string_view` / `str` | `&str` | `str/a` is `&'a str`. |
| `string_constant` | `&'static str` | |
| `optional<T>` | `Option<T>` | |
| `expected<T, E>` | `Result<T, E>` | |
| `cell<T>` | `Cell<T>` | |
| `ref_cell<T>` with `ref` / `ref_mut` | `RefCell<T>` with `Ref` / `RefMut` | |
| `unsafe_cell<T>` | `UnsafeCell<T>` | |
| `mutex<T>`, `lock_guard` | `Mutex<T>`, `MutexGuard` | |
| `shared_mutex<T>`, `lock_guard`, `shared_lock_guard` | `RwLock<T>`, `RwLockWriteGuard`, `RwLockReadGuard` | |
| `atomic<T>` | `AtomicI32`, `AtomicU64`, ... | `wait`, `notify_one` and `notify_all` have no counterpart in `std`; the `atomic-wait` crate has them. |
| `thread` | `std::thread::JoinHandle<()>` (from `thread::spawn`) | |
| `thread::spawn(f, args...)`, `join_handle<R>` | `thread::spawn(f)`, `JoinHandle<T>` | `join` gives the value itself, not a `Result`: a panic ends the program. |
| `channel<T>()`, `channel<T>(capacity)` | `mpsc::channel`, `mpsc::sync_channel` | One `sender` type for both. A capacity of zero panics. |
| `thread_local const local_key<T> k(make)`, `k.with(f)` | `thread_local!`, `LocalKey::with` | `T` is a `cell` or `ref_cell` when the value changes. |
| `semaphore` | None in `std` | A `Mutex` and a `Condvar`, or a package. |
| `random_engine`, `shuffle`, `choose` | `rand`: `StdRng`, `SliceRandom` | `uniform(1, 6)` includes both ends: `random_range(1..=6)`. |
| `sort_by_key`, `stable_sort_by_key` | `sort_unstable_by_key`, `sort_by_key` | The unmarked name is the unstable one, as in C++. |
| `nth_element`, `swap_ranges`, `partition_point`, `min_by_key` | `select_nth_unstable`, `swap_with_slice`, `partition_point`, `min_by_key` | |
| `generator<T>`, a coroutine with `co_yield` | a `gen` block (unstable), or a type that implements `Iterator` | A parameter that holds a borrow must outlive the lifetime of the generator |
| `slice_iterator<T>` | `std::slice::Iter<T>` | |
| `vector<T>::into_iterator` | `std::vec::IntoIter<T>` | |
| `initializer_list<T>` | Array or slice literal | |
| `source_location` | `std::panic::Location` | |
| `manually_drop<T>` | `ManuallyDrop<T>` | |

## Panics

| Safe C++ | Rust | Notes |
|---|---|---|
| Out-of-bounds index | Panic | Same. |
| Division by zero | Panic | Same. |
| Integer overflow | Panic (debug) / wrap (release) | Wraps; `-fsafecxx-overflow-panic` makes signed overflow and an out-of-range shift count panic. Unsigned arithmetic always wraps. |
| `-fsafecxx-no-panic` (checks off) | `get_unchecked` and the like | |

## C++ features with no Rust equivalent

These are what the planned portability check reports. Code meant to be ported should avoid
them, or keep them behind a boundary that stays in C++.

| Feature | What to do instead |
|---|---|
| Inheritance and `virtual` functions | Interfaces (traits) and composition. Dynamic dispatch is **not yet** in the dialect. |
| Function overloading | Distinct names, or a trait over the argument type. |
| Default arguments | Separate functions or an options struct. |
| Implicit conversions (converting constructors, conversion operators) | Explicit conversion functions (`From` / `Into`). |
| Exceptions (`throw`, `try`) | `expected<T, E>` (`Result`), or a panic. The borrow checker does not model exceptions; the plan is to disallow `throw` in safe code. |
| Custom relocation (`operator rel` with a body) | Bitwise relocation (the default). |
| C++ references (`T&`) in signatures | Borrows (`T^`, `const T^`). |
| Templates without interface constraints | Constrain them with interfaces (trait bounds). |
| Variadic templates (except tuples) | Macros or fixed arities. **Needs a person**. |
| Preprocessor macros | Functions, constants, or `macro_rules!`. **Needs a person**. |
| `goto` | Loops with labels. |
| `friend` | Module privacy (`pub(crate)`). |
| `mutable` members | `Cell` / `RefCell`. |
| Global mutable state, `static` locals | Passed-in state, or `static` with synchronization. |
| Pointer arithmetic | Slices and indices. |

## Function boundary for porting one function at a time

To port a function on its own, the porting tool needs its signature in Rust terms and a way to
call across the C++/Rust boundary in both directions.

**The report.** `-Xclang -fsafecxx-port-report=<file>` writes a JSON report per translation
unit. For each function in code with the safety feature it gives:

- **verdict**: portable, or the reasons it isn't, each with a source location (from the table
  above);
- **Rust signature**: parameter and result types mapped with this document, with lifetimes
  (named, or `'l<i>` for elided ones) and `where` bounds, the receiver (`&'a self`,
  `&'a mut self`), and how each parameter is passed (`borrow`, `borrow_mut`, `copy`, `move`,
  `reference`, `raw_pointer`);
- **dependencies**: the functions it calls, so that they can be ported first or bridged;
- **arithmetic**: integer operations whose C++ meaning the translation must keep by hand, each
  with its operator, type and location. `unsigned_wrap`: unsigned arithmetic that wraps in
  C++, which Rust's operators check (use `wrapping_*`, or show it can't overflow); at the width
  of `size_t` only `-`, `--`, `*` and negation are listed, and a `for` loop's own counter
  isn't. `integer_promotion`: arithmetic or `<<` on integers narrower than `int`, which C++
  computes in `int` (widen before the operation in Rust).

It also covers types (fields or variants, `copy`, lifetimes, generics) and mutable globals.

**The adapter kit.** `llvm-project/clang/utils/safecxx-adapter-kit` generates the boundary from
the report:

- `extern "C"` shims over the C++ functions, with a C header;
- forwarders that let C++ callers reach the Rust port, switched on one function at a time;
- a Cargo crate holding the boundary types (`#[repr(C)]` mirrors, opaque handles for other
  classes), safe Rust wrappers over the shims, port stubs that call the C++ code until they
  are ported, and `extern "C"` exports of the port;
- record/replay: the shims record calls as JSON lines, and the crate replays them against the
  port.

Slices cross as pointer plus length and borrows cross as pointers. Lifetimes can't cross, so the
Rust wrappers restore them from the report, and `kit.json` names the parameters a returned
borrow comes from.

Owned library values (`Vec`, `String`, `Box`, `Option` of scalars or plain structs, and `&str`)
cross as copies of their contents, and each side builds its own value. A moved argument is
dropped by the caller after the call, and the callee owns its copy. A returned `Vec` or
`String` is a malloc'd buffer that the receiver frees. So no allocation is ever freed by the
other language's allocator.

The kit's README lists what crosses and what doesn't yet. Choices and owned values of other
types don't cross yet. `kit.json` also flags the functions whose C signature fits a plain C
interface (`c_path`).
