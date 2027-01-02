---
title: 'views'
description: 'Functions that make an iterator, from another iterator or from values.'
---

Functions that make an iterator, from another iterator or from values.

```cpp
namespace std2::views;
```

A view takes an [iterator](/std2/iterator/) and is an iterator itself, so views can
be chained:

```cpp
views::take(views::filter(v.iter(), is_even), 10)
```

Nothing is computed when a view is made. Each step of the result steps the
source as far as it needs to. A view takes its source by value, so a named
iterator is given with `rel it`. To keep the iterator, use `by_ref`.

Views are the counterpart of `std::views` and of the methods of Rust's
`Iterator`. They take iterators, not containers: write `v.iter()` for the
elements of `v`, `mut v.iter()` to change them, or `(rel v).into_iter()` for the
elements by value.

The functions given to `filter`, `take_while`, `drop_while` and `next_if` get a
shared borrow of the item, because the item itself is still needed. When the
items are borrows already, as those of `v.iter()` are, that is a borrow of a
borrow: the parameter is `const int^ const^ x`, and `**x` is the number.

A function given to a view must be callable from safe code, so a lambda is
marked `safe`.

## Changing and choosing items

### `transform`

```cpp
template<iterator I, class F>
constexpr transform_iterator<I, F> transform(I it, F f) safe;
```

Gives `f(x)` for each item `x`.

- **Rust:** `map`

```cpp
vector<int> v = {1, 2, 3};
auto twice = [](const int^ x) safe { return *x * 2; };
auto doubled = to<vector<int>>(views::transform(v.iter(), twice));
assert((doubled == vector<int>{2, 4, 6}));
```

`f` can return a borrow of a part of its item. The result then borrows what the
source borrows.

```cpp
struct point {
  int x;
  int y;
};
```

```cpp
vector<point> points = {point{1, 10}, point{2, 20}};
auto y_of = [](point^ p) safe { return ^p->y; };
for (int^ y : views::transform(mut points.iter(), y_of))
  *y += 1;
assert(points[0].y == 11 && points[1].y == 21);
```

### `filter`

```cpp
template<iterator I, class P>
constexpr filter_iterator<I, P> filter(I it, P pred) safe;
```

Gives the items for which `pred` returns true.

- **Rust:** `filter`

```cpp
vector<int> v = {1, 2, 3, 4};
int sum = 0;
auto is_even = [](const int^ const^ x) safe { return **x % 2 == 0; };
for (const int^ x : views::filter(v.iter(), is_even))
  sum += *x;
assert(sum == 2 + 4);
```

### `take`

```cpp
template<iterator I>
constexpr take_iterator<I> take(I it, std::size_t n) safe;
```

Gives at most the first `n` items. It doesn't step the source past them, so it
also ends a source that has no end.

- **Rust:** `take`

```cpp
auto first = to<vector<int>>(views::take(views::iota(1), 3));  // iota(1) has no end
assert((first == vector<int>{1, 2, 3}));
```

### `drop`

```cpp
template<iterator I>
constexpr drop_iterator<I> drop(I it, std::size_t n) safe;
```

Leaves out the first `n` items and gives the rest.

- **Rust:** `skip`

```cpp
auto rest = to<vector<int>>(views::drop(views::iota(0, 5), 2));
assert((rest == vector<int>{2, 3, 4}));
```

### `take_while`

```cpp
template<iterator I, class P>
constexpr take_while_iterator<I, P> take_while(I it, P pred) safe;
```

Gives the items up to the first one for which `pred` returns false. That item is
dropped, and nothing is given after it, even if `pred` would be true again.

- **Rust:** `take_while`

```cpp
vector<int> v = {1, 2, 9, 3};
auto below_5 = [](const int^ x) safe { return *x < 5; };
auto small = to<vector<int>>(views::take_while((rel v).into_iter(), below_5));
assert((small == vector<int>{1, 2}));
```

### `drop_while`

```cpp
template<iterator I, class P>
constexpr drop_while_iterator<I, P> drop_while(I it, P pred) safe;
```

Leaves out the items up to the first one for which `pred` returns false, and
gives that one and all after it. `pred` isn't called again after that.

- **Rust:** `skip_while`

```cpp
vector<int> v = {1, 2, 9, 3};
auto below_5 = [](const int^ x) safe { return *x < 5; };
auto rest = to<vector<int>>(views::drop_while((rel v).into_iter(), below_5));
assert((rest == vector<int>{9, 3}));
```

### `stride`

```cpp
template<iterator I>
constexpr stride_iterator<I> stride(I it, std::size_t step) safe;
```

Gives the first item, and then every item `step` places after the last one.

- **Panics:** if `step` is 0
- **Rust:** `step_by`

```cpp
auto tens = to<vector<int>>(views::stride(views::iota(0, 35), 10));
assert((tens == vector<int>{0, 10, 20, 30}));
```

### `enumerate`

```cpp
template<iterator I>
constexpr enumerate_iterator<I> enumerate(I it) safe;
```

Gives each item with its position, counted from zero, as a
`pair<std::size_t, item>`.

- **Rust:** `enumerate`

```cpp
vector<string> names = {string("Ada"), string("Grace")};
for (pair<std::size_t, const string^> p : views::enumerate(names.iter()))
  assert(*p.second == names[p.first]);
```

### `scan`

```cpp
template<iterator I, class S, class F>
constexpr scan_iterator<I, S, F> scan(I it, S state, F f) safe;
```

Like `transform`, with a value that is kept from one item to the next. `f` is
given a mutable borrow of `state` and the item, and returns an `optional`. The
view gives the value in it, and ends at the first `.none`.

Use it for running totals. For only the last total, use `fold_left`.

- **Rust:** `scan`

```cpp
vector<int> v = {1, 2, 3, 4};
auto add = [](int^ total, const int^ x) safe -> optional<int> {
  *total += *x;
  if (*total > 6) return .none;
  return .some(*total);
};
auto totals = to<vector<int>>(views::scan(v.iter(), 0, add));
assert((totals == vector<int>{1, 3, 6}));
```

### `reverse`

```cpp
template<iterator I>
  constexpr requires /* I has next_back */
reverse_iterator<I> reverse(I it) safe;
```

Gives the items from the last to the first. The source must be one that can be
stepped from the back, which means that it has a member `next_back`; otherwise
the call doesn't compile. See [`next_back`](#next_back) for which ones do.

- **Rust:** `rev`

```cpp
auto down = to<vector<int>>(views::reverse(views::iota(1, 4)));
assert((down == vector<int>{3, 2, 1}));
```

## Groups of items

### `chunk`

```cpp
template<iterator I>
constexpr chunk_iterator<I> chunk(I it, std::size_t n) safe;
```

Gives the items in vectors of `n`. The last vector is shorter if the items don't
divide evenly. To divide a slice, `chunks` does it without making vectors.

- **Panics:** if `n` is 0
- **Rust:** `chunks`, on a slice

```cpp
auto pieces = views::chunk(views::iota(0, 5), 2);
assert(((mut pieces.next()).or_panic() == vector<int>{0, 1}));
assert(((mut pieces.next()).or_panic() == vector<int>{2, 3}));
assert(((mut pieces.next()).or_panic() == vector<int>{4}));
assert((mut pieces.next()).is_none());
```

### `slide`

```cpp
template<iterator I>
  constexpr requires /* the items can be copied */
slide_iterator<I> slide(I it, std::size_t n) safe;
```

Gives every run of `n` neighbouring items, each as a vector of copies. The runs
overlap: each starts one item later than the one before. There are none if the
source has fewer than `n` items. For a slice, `windows` does it without copying.

- **Panics:** if `n` is 0
- **Rust:** `windows`, on a slice

```cpp
auto runs = views::slide(views::iota(0, 4), 3);
assert(((mut runs.next()).or_panic() == vector<int>{0, 1, 2}));
assert(((mut runs.next()).or_panic() == vector<int>{1, 2, 3}));
assert((mut runs.next()).is_none());
```

### `join`

```cpp
template<iterator I>
  constexpr requires /* the items are iterators */
join_iterator<I> join(I it) safe;
```

Takes an iterator whose items are iterators, and gives the items of the first,
then those of the second, and so on. The items must be iterators, not
containers, so the example turns each row into one.

To put texts together with a separator, use the function
[`std2::join`](/std2/string-view/#join).

- **Rust:** `flatten`

```cpp
vector<vector<int>> rows = {vector<int>{1, 2}, vector<int>{3}};
auto items_of = [](const vector<int>^ row) safe { return row.iter(); };
int sum = 0;
for (const int^ x : views::join(views::transform(rows.iter(), items_of)))
  sum += *x;
assert(sum == 6);
```

### `flat_map`

```cpp
template<iterator I, class F>
constexpr join_iterator<transform_iterator<I, F>> flat_map(I it, F f) safe;
```

Calls `f` for each item, and gives the items of each iterator that `f` returns.
It is `join(transform(it, f))`.

- **Rust:** `flat_map`

```cpp
auto below = [](int n) safe { return views::iota(0, n); };
auto counts = to<vector<int>>(views::flat_map(views::iota(1, 4), below));
assert((counts == vector<int>{0, 0, 1, 0, 1, 2}));
```

## Several iterators together

### `zip`

```cpp
template<iterator A, iterator B>
constexpr zip_iterator<A, B> zip(A a, B b) safe;
template<iterator A, iterator B, iterator C>
constexpr zip3_iterator<A, B, C> zip(A a, B b, C c) safe;
```

Steps two iterators together and gives a `pair` of their items. It ends when
either of them ends.

- **Rust:** `zip`

```cpp
vector<string> names = {string("Ada"), string("Grace")};
vector<int> ages = {36, 85, 7};
int sum = 0;
for (pair<const string^, const int^> p : views::zip(names.iter(), ages.iter())) {
  assert(!p.first->empty());
  sum += *p.second;
}
assert(sum == 36 + 85);  // 7 has no partner
```

With three iterators the items are tuples, whose parts are `t.0`, `t.1` and
`t.2`.

```cpp
vector<int> a = {1, 2};
vector<int> b = {10, 20};
int sum = 0;
for ((const int^, const int^, int) t : views::zip(a.iter(), b.iter(), views::iota(100)))
  sum += *t.0 * *t.1 + t.2;
assert(sum == (10 + 100) + (40 + 101));
```

### `concat`

```cpp
template<iterator I>
constexpr concat_iterator<I, 2> concat(I a, I b) safe;
template<iterator I>
constexpr concat_iterator<I, 3> concat(I a, I b, I c) safe;
template<iterator I>
constexpr concat_iterator<I, 4> concat(I a, I b, I c, I d) safe;
```

Gives the items of `a`, then those of `b`, and so on. All of them must have the
same type, not only the same items: an `iota` and a `single` can't be put
together, even if both give `int`.

- **Rust:** `chain`

```cpp
auto all = to<vector<int>>(
    views::concat(views::iota(0, 2), views::iota(5, 7), views::iota(9, 10)));
assert((all == vector<int>{0, 1, 5, 6, 9}));
```

## Iterators from values

### `iota`

```cpp
template<class T>  constexpr // an integer type
iota_iterator<T> iota(T first, std::type_identity_t<T> last) noexcept safe;
template<class T>  constexpr // an integer type
iota_from_iterator<T> iota(T first) noexcept safe;
```

Gives the integers from `first` up to, but not including, `last`. There are none
if `last` isn't greater than `first`. `first` decides the type: for positions in
a container, write `views::iota(std::size_t(0), v.size())`.

Without `last` there is no end. The largest value of `T` is still given.

- **Panics:** without `last`, when stepped past the largest value of `T`
- **Rust:** `first..last`, `first..`

```cpp
int sum = 0;
for (int i : views::iota(1, 4))
  sum += i;
assert(sum == 6);
auto from_ten = views::iota(10);
assert((mut from_ten.next()).or_panic() == 10);
assert((mut from_ten.next()).or_panic() == 11);
```

### `repeat`

```cpp
template<class T>
  constexpr requires /* T can be copied */
repeat_iterator<T> repeat(T value) safe;
template<class T>
  constexpr requires /* T can be copied */
repeat_iterator<T> repeat(T value, std::size_t n) safe;
```

Gives copies of `value`: `n` of them, or without end.

- **Rust:** `iter::repeat`, `iter::repeat_n`

```cpp
assert((to<vector<int>>(views::repeat(7, 3)) == vector<int>{7, 7, 7}));
auto endless = views::repeat(string("ab"));
assert((mut endless.next()).or_panic() == "ab");
```

### `single`

```cpp
template<class T>
constexpr single_iterator<T> single(T value) safe;
```

Gives `value`, once. It is useful with `concat`, to add one item to others.

- **Rust:** `iter::once`

```cpp
auto it = to<vector<int>>(views::concat(views::single(0), views::single(9)));
assert((it == vector<int>{0, 9}));
```

### `empty`

```cpp
template<class T>
constexpr single_iterator<T> empty() safe;
```

Gives nothing. The type has to be written: `views::empty<int>()`.

- **Rust:** `iter::empty`

```cpp
auto it = views::empty<int>();
assert((mut it.next()).is_none());
```

## Stepping an iterator by hand

### `by_ref`

```cpp
template<iterator I>
constexpr by_ref_iterator<I> by_ref(I^ it) safe;
```

Borrows an iterator instead of taking it. What the view takes is gone from `it`,
and the rest is still there when the borrow ends. Use it to give some of the
items to a function, and go on with the others.

- **Rust:** `by_ref`

```cpp
auto it = views::iota(0, 6);
int first_two = sum(views::take(views::by_ref(^it), 2));
int others = sum(rel it);
assert(first_two == 0 + 1);
assert(others == 2 + 3 + 4 + 5);
```

In a loop, it lets the program go on after a `break`.

```cpp
vector<int> v = {1, 2, 0, 3, 4};
auto it = v.iter();
for (const int^ x : views::by_ref(^it))
  if (*x == 0) break;
assert(*(mut it.next()).or_panic() == 3);
```

### `peekable`

```cpp
template<iterator I>
constexpr peekable_iterator<I> peekable(I it) safe;
```

Gives the same items, and adds `peek` and `next_if` to look at the next item
before taking it. This is what a parser needs.

- **Rust:** `peekable`

```cpp
auto it = views::peekable(string_view("  x").chars());
auto is_space = [](const char32_t^ c) safe { return *c == U' '; };
while ((mut it.next_if(is_space)).is_some()) {}
assert((mut it.next()).or_panic() == U'x');
```

### `peek`

```cpp
// in peekable_iterator<I>
optional<const item_type^> peek(self^) safe;
```

Borrows the item that `next` would give, without taking it, or returns `.none` at
the end. It is called with `mut`, because it may have to step the source. The
iterator can't be stepped while the borrow is in use.

- **Rust:** `Peekable::peek`

```cpp
auto it = views::peekable(views::iota(5, 7));
assert(*(mut it.peek()).or_panic() == 5);
assert((mut it.next()).or_panic() == 5);  // peek didn't take it
assert(*(mut it.peek()).or_panic() == 6);
```

### `next_if`

```cpp
// in peekable_iterator<I>
template<class P>
constexpr optional<item_type> next_if(self^, P pred) safe;
```

Takes the next item if `pred` returns true for it. Otherwise it returns `.none`
and the item stays.

- **Rust:** `Peekable::next_if`

```cpp
auto it = views::peekable(views::iota(4, 6));
auto is_even = [](const int^ x) safe { return *x % 2 == 0; };
assert(mut it.next_if(is_even) == optional<int>(.some(4)));
assert((mut it.next_if(is_even)).is_none());  // 5 isn't even
assert((mut it.next()).or_panic() == 5);      // and is still there
```

## Members of every view

The functions above return objects of the classes named in their declarations.
Use `auto` for them. Their constructors are public, but there is no need to call
one.

### `next`

```cpp
optional<item_type> next(self^) safe;
```

Returns the next item, or `.none` if there are no more.

- **Rust:** `next`

```cpp
auto it = views::take(views::iota(7), 1);
assert((mut it.next()).or_panic() == 7);
assert((mut it.next()).is_none());
```

### `next_back`

```cpp
optional<item_type> next_back(self^) safe;
```

Returns the last item that hasn't been taken yet from either end, or `.none`.
These views have it:

- `iota` with a `last`, `single` and `empty`;
- `transform`, `filter` and `reverse`, if their source has it.

The iterators over a slice, a vector, a `map`, a `flat_map` and a `set` have it
too. Those over a `deque`, an unordered container or the characters of a string
don't.

- **Rust:** `next_back`

```cpp
vector<int> v = {1, 2, 3};
auto tens = views::transform(v.iter(), [](const int^ x) safe { return *x * 10; });
assert((mut tens.next_back()).or_panic() == 30);
assert((mut tens.next()).or_panic() == 10);
assert((mut tens.next_back()).or_panic() == 20);
assert((mut tens.next_back()).is_none());
```

### `item_type`

```cpp
using item_type = /* the type of the items */;
```

The type of the items that the view gives.

- **Rust:** `Iterator::Item`

```cpp
auto it = views::enumerate(views::iota(0, 3));
static_assert(__is_same(decltype(it)::item_type, pair<std::size_t, int>));
```

### A view in a loop

```cpp
for (T x : view)
for (T x : rel view)
```

A view that has a name can be the range of a `for` loop. The loop goes through a
copy, so a second loop starts where the first one did.

A view over mutable borrows can't be copied, since the copy would give the same
elements again. Use it up with `rel view`, or write `views::by_ref(^view)` to
keep what the loop leaves. The compiler's message says so.

- **Rust:** `for x in view.clone()`, `for x in view`

```cpp
vector<int> v = {1, 2, 3};
auto doubled = views::transform(v.iter(), [](const int^ x) safe { return *x * 2; });
int sum = 0;
for (int x : doubled) sum += x;
for (int x : doubled) sum += x;  // starts again
assert(sum == 12 + 12);

auto above_1 = [](const int^ const^ x) safe { return **x > 1; };
auto large = views::filter(mut v.iter(), above_1);
for (int^ x : rel large) *x = 0;  // 'rel' is needed
assert((v == vector<int>{1, 0, 0}));
```
