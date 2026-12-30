---
title: 'random_engine'
description: 'A generator of random numbers.'
---

A generator of random numbers.

```cpp
class random_engine;
```

One class gives random bits, integers, floating-point numbers and yes-or-no
answers. It takes the place of `std::random_device`, the engines such as
`std::mt19937`, and the uniform distributions. Rust's standard library has no
random numbers; this is `StdRng` of the `rand` crate.

To put a slice in a random order or to pick one of its elements, give the
generator to `shuffle` or `choose`, which are on the page about slices.

If the operating system chose the seed, the numbers can't be predicted from
earlier ones. Two limits remain:

- A process made by `fork` gives the same numbers as its parent. Make a new
  generator in it.
- The memory that held the generator isn't cleared. Use a cryptographic library
  for keys that have to stay secret for long.

## Making a generator

### `random_engine`

```cpp
random_engine() safe;
explicit random_engine(std::uint64_t seed) safe;
random_engine(const random_engine^) = delete;
```

Without an argument, the operating system gives the seed, and the numbers differ
in every run. With a seed, they are the same in every run and on every machine,
which is what tests and simulations need. They are then only as hard to guess
as the seed. A generator can't be copied, because the copy would repeat its
numbers. Pass `^rng` to a function that needs one.

- **Panics:** without a seed, if the operating system has no random numbers to
  give
- **Rust:** `StdRng::from_os_rng()`, `StdRng::seed_from_u64(seed)`

```cpp
random_engine from_system;
random_engine a(42);
random_engine b(42);
assert(mut a.next() == mut b.next());  // the same seed, the same numbers
int side = mut from_system.uniform(1, 6);
assert(side >= 1 && side <= 6);
```

## Getting random values

### `next`

```cpp
std::uint64_t next(self^) noexcept safe;
```

Returns 64 random bits. For a number in a range, use `uniform`: `next() % n`
gives some results slightly more often than others.

- **Rust:** `next_u64`

```cpp
random_engine rng(1);
std::uint64_t first = mut rng.next();
std::uint64_t second = mut rng.next();
assert(first != second);
```

### `uniform`

```cpp
template<class T> T uniform(self^, T low, T high) safe;  // integers
template<class T> T uniform(self^, T low, T high) safe;  // floating point
double uniform(self^) safe;
```

Returns a number from a range, each as likely as the others:

- For integers, from `low` to `high`, **both included**.
- For floating point, from `low` up to but not including `high`.
- Without arguments, a `double` from 0 up to but not including 1.

Both bounds have the same type. The integer types are those of up to 64 bits,
except `bool` and the character types.

- **Panics:** for integers, if `high < low`; for floating point, unless
  `low < high` and `high - low` is finite
- **Rust:** `random_range(low..=high)`, `random_range(low..high)`,
  `random::<f64>()`

```cpp
random_engine rng(1);
for (int i = 0; i < 100; ++i) {
  int side = mut rng.uniform(1, 6);
  assert(side >= 1 && side <= 6);
  double angle = mut rng.uniform(0.0, 360.0);
  assert(angle >= 0 && angle < 360);
  double part = mut rng.uniform();
  assert(part >= 0 && part < 1);
}
```

### `chance`

```cpp
bool chance(self^, double p) safe;
```

Returns true with probability `p`, from 0 for never to 1 for always.

- **Panics:** unless `p` is from 0 to 1
- **Rust:** `random_bool`

```cpp
random_engine rng(1);
int heads = 0;
for (int i = 0; i < 1000; ++i)
  if (mut rng.chance(0.5)) ++heads;
assert(heads > 400 && heads < 600);
assert(!mut rng.chance(0) && mut rng.chance(1));
```

### `fill_bytes`

```cpp
void fill_bytes(self^, [unsigned char; dyn]^ out) safe;
```

Sets every byte of a slice to a random one.

- **Rust:** `fill_bytes`

```cpp
random_engine rng(1);
vector<unsigned char> bytes;
mut bytes.resize(100, 0);
mut rng.fill_bytes(mut bytes.slice());
int zeros = 0;
for (const unsigned char^ b : bytes)
  if (*b == 0) ++zeros;
assert(zeros < 10);  // hardly any byte is still 0
```
