---
title: 'Numbers'
description: "Arithmetic that can't overflow by accident, bit operations, and conversions between numbers."
---

Arithmetic that can't overflow by accident, bit operations, and conversions between numbers.

The built-in `+`, `-` and `*` wrap around if the result of signed numbers
doesn't fit, or panic if the program is compiled with
`-fsafecxx-overflow-panic`. Division by zero panics. The functions here let you
say what should happen instead:

- `checked_` functions return `.none` if the result doesn't fit.
- `wrapping_` functions keep the low bits.
- `saturating_` functions stop at the lowest or highest value.

Unless an entry says otherwise, `T` is any integer type except `bool`, and the
declarations leave out that requirement. Both arguments have the same type, so
write `checked_add(n, 1L)` for a `long`. The mathematical functions of `<cmath>`,
such as `std::sqrt`, can be called from safe code as they are.

## Checked arithmetic

### `checked_add`

```cpp
template<class T> [[nodiscard]] constexpr optional<T> checked_add(T a, T b) noexcept safe;
```

Returns `a + b`, or `.none` if it doesn't fit in `T`.

- **Rust:** `checked_add`

```cpp
int highest = std::numeric_limits<int>::max();
assert(checked_add(1, 2) == optional<int>(.some(3)));
assert(checked_add(highest, 1).is_none());
```

### `checked_sub`

```cpp
template<class T> [[nodiscard]] constexpr optional<T> checked_sub(T a, T b) noexcept safe;
```

Returns `a - b`, or `.none` if it doesn't fit in `T`. For unsigned numbers that
is whenever `a < b`.

- **Rust:** `checked_sub`

```cpp
assert(checked_sub(5, 7) == optional<int>(.some(-2)));
assert(checked_sub(5u, 7u).is_none());  // an unsigned number can't be -2
```

### `checked_mul`

```cpp
template<class T> [[nodiscard]] constexpr optional<T> checked_mul(T a, T b) noexcept safe;
```

Returns `a * b`, or `.none` if it doesn't fit in `T`.

- **Rust:** `checked_mul`

```cpp
assert(checked_mul(6, 7) == optional<int>(.some(42)));
assert(checked_mul(1000000, 1000000).is_none());
```

### `checked_div`

```cpp
template<class T> [[nodiscard]] constexpr optional<T> checked_div(T a, T b) noexcept safe;
```

Returns `a / b`, or `.none` if `b` is zero. The lowest value of a signed type
divided by -1 doesn't fit either, and gives `.none`.

- **Rust:** `checked_div`

```cpp
assert(checked_div(7, 2) == optional<int>(.some(3)));
assert(checked_div(7, 0).is_none());
```

### `checked_rem`

```cpp
template<class T> [[nodiscard]] constexpr optional<T> checked_rem(T a, T b) noexcept safe;
```

Returns the remainder `a % b`, or `.none` in the cases where `checked_div`
returns `.none`.

- **Rust:** `checked_rem`

```cpp
assert(checked_rem(7, 2) == optional<int>(.some(1)));
assert(checked_rem(7, 0).is_none());
```

### `checked_neg`

```cpp
template<class T> [[nodiscard]] constexpr optional<T> checked_neg(T a) noexcept safe;
```

Returns `-a`, or `.none` if it doesn't fit in `T`. That is so for the lowest
value of a signed type, and for every unsigned number but 0.

- **Rust:** `checked_neg`

```cpp
assert(checked_neg(5) == optional<int>(.some(-5)));
assert(checked_neg(5u).is_none());
```

## Wrapping arithmetic

Use these where wrapping around is what you want, as in a hash or a checksum.
They never panic, whatever the compiler options.

### `wrapping_add`

```cpp
template<class T> constexpr T wrapping_add(T a, T b) noexcept safe;
```

Returns the low bits of `a + b`, as many as `T` has.

- **Rust:** `wrapping_add`

```cpp
uint8_t a = 250;
uint8_t b = 10;
assert(wrapping_add(a, b) == 4);  // 260 - 256
```

### `wrapping_sub`

```cpp
template<class T> constexpr T wrapping_sub(T a, T b) noexcept safe;
```

Returns the low bits of `a - b`.

- **Rust:** `wrapping_sub`

```cpp
uint8_t a = 0;
uint8_t b = 1;
assert(wrapping_sub(a, b) == 255);
```

### `wrapping_mul`

```cpp
template<class T> constexpr T wrapping_mul(T a, T b) noexcept safe;
```

Returns the low bits of `a * b`.

- **Rust:** `wrapping_mul`

```cpp
uint8_t a = 100;
uint8_t b = 3;
assert(wrapping_mul(a, b) == 44);  // 300 - 256
```

### `wrapping_neg`

```cpp
template<class T> constexpr T wrapping_neg(T a) noexcept safe;
```

Returns the low bits of `-a`. The lowest value of a signed type gives itself.

- **Rust:** `wrapping_neg`

```cpp
int lowest = std::numeric_limits<int>::min();
assert(wrapping_neg(5) == -5);
assert(wrapping_neg(lowest) == lowest);
```

## Saturating arithmetic

Use these where the nearest possible value is good enough, as for a volume or a
brightness.

### `saturating_add`

```cpp
template<class T> constexpr T saturating_add(T a, T b) noexcept safe;
```

Returns `a + b`, or the nearest value of `T` if that doesn't fit.

- **Rust:** `saturating_add`

```cpp
uint8_t a = 250;
uint8_t b = 10;
assert(saturating_add(a, b) == 255);
```

### `saturating_sub`

```cpp
template<class T> constexpr T saturating_sub(T a, T b) noexcept safe;
```

Returns `a - b`, or the nearest value of `T` if that doesn't fit. For unsigned
numbers, that means it stops at 0.

- **Rust:** `saturating_sub`

```cpp
assert(saturating_sub(5u, 7u) == 0);
```

### `saturating_mul`

```cpp
template<class T> constexpr T saturating_mul(T a, T b) noexcept safe;
```

Returns `a * b`, or the nearest value of `T` if that doesn't fit.

- **Rust:** `saturating_mul`

```cpp
int lowest = std::numeric_limits<int>::min();
assert(saturating_mul(1000000, -1000000) == lowest);
```

## Overflowing arithmetic

These give two answers at once, as a tuple: the low bits of the result, as the
wrapping functions do, and whether the exact result didn't fit. Use them to
carry on with the wrapped value and still know that it wrapped. They never
panic.

### `overflowing_add`

```cpp
template<class T> constexpr (T, bool) overflowing_add(T a, T b) noexcept safe;
```

Returns the low bits of `a + b`, and `true` if `a + b` doesn't fit in `T`.

- **Rust:** `overflowing_add`

```cpp
uint8_t a = 250;
uint8_t b = 10;
(uint8_t, bool) sum = overflowing_add(a, b);
assert(sum.0 == 4);  // 260 - 256
assert(sum.1);       // it didn't fit
```

### `overflowing_sub`

```cpp
template<class T> constexpr (T, bool) overflowing_sub(T a, T b) noexcept safe;
```

Returns the low bits of `a - b`, and `true` if `a - b` doesn't fit in `T`.

- **Rust:** `overflowing_sub`

```cpp
assert(overflowing_sub(5u, 2u) == (3u, false));
assert(overflowing_sub(0u, 1u).1);
```

### `overflowing_mul`

```cpp
template<class T> constexpr (T, bool) overflowing_mul(T a, T b) noexcept safe;
```

Returns the low bits of `a * b`, and `true` if `a * b` doesn't fit in `T`.

- **Rust:** `overflowing_mul`

```cpp
assert(overflowing_mul(1000000000u, 10u) == (1410065408u, true));
```

### `overflowing_neg`

```cpp
template<class T> constexpr (T, bool) overflowing_neg(T a) noexcept safe;
```

Returns the low bits of `-a`, and `true` if `-a` doesn't fit in `T`: for the
lowest value of a signed type, and for every unsigned value but 0.

- **Rust:** `overflowing_neg`

```cpp
int lowest = std::numeric_limits<int>::min();
assert(overflowing_neg(5) == (-5, false));
assert(overflowing_neg(lowest) == (lowest, true));
```

### `overflowing_abs`

```cpp
template<class T> constexpr (T, bool) overflowing_abs(T a) noexcept safe;
```

Returns the absolute value and `false`. For the lowest value of a signed type,
whose absolute value doesn't fit, it returns that value and `true`.

- **Rust:** `overflowing_abs`

```cpp
int lowest = std::numeric_limits<int>::min();
assert(overflowing_abs(-10) == (10, false));
assert(overflowing_abs(lowest) == (lowest, true));
```

## Powers

The exponent is an `unsigned`, and for `pow` any integer. Anything to the
power 0 is 1, 0 included.

### `pow`

```cpp
template<class T> constexpr T pow(T base, unsigned exp) safe;
template<class T> constexpr T pow(T base, int exp) safe;
template<class T, class E> constexpr T pow(T base, E exp) safe;
```

Returns `base` multiplied by itself `exp` times. `T` and `E` are integer
types. It panics if the result doesn't fit in `T`, or if `exp` is negative.

After `using namespace std2`, `pow(2, 10)` is this function, also in a file
that includes `<cmath>`. With an exponent that is neither an `int` nor an
`unsigned`, some standard libraries make the call ambiguous with the `pow` of
`<cmath>`: write `std2::pow` there.

- **Rust:** `pow`

```cpp
assert(pow(2, 10) == 1024);
assert(pow(-3, 3) == -27);
assert(pow(7, 0) == 1);
```

### `checked_pow`

```cpp
template<class T> [[nodiscard]] constexpr optional<T> checked_pow(T base, unsigned exp) noexcept safe;
```

Returns the power, or `.none` if it doesn't fit in `T`.

- **Rust:** `checked_pow`

```cpp
uint8_t three = 3;
assert(checked_pow(three, 5).or_panic() == 243);
assert(checked_pow(three, 6).is_none());  // 729
```

### `wrapping_pow`

```cpp
template<class T> constexpr T wrapping_pow(T base, unsigned exp) noexcept safe;
```

Returns the low bits of the power.

- **Rust:** `wrapping_pow`

```cpp
uint8_t three = 3;
assert(wrapping_pow(three, 6) == 217);  // 729 - 2 * 256
```

### `saturating_pow`

```cpp
template<class T> constexpr T saturating_pow(T base, unsigned exp) noexcept safe;
```

Returns the power, or the nearest value of `T` if it doesn't fit: the lowest
value for a negative base and an odd exponent, the highest otherwise.

- **Rust:** `saturating_pow`

```cpp
int highest = std::numeric_limits<int>::max();
int lowest = std::numeric_limits<int>::min();
assert(saturating_pow(10, 20) == highest);
assert(saturating_pow(-10, 21) == lowest);
```

### `overflowing_pow`

```cpp
template<class T> constexpr (T, bool) overflowing_pow(T base, unsigned exp) noexcept safe;
```

Returns the low bits of the power, and `true` if the power doesn't fit in `T`.

- **Rust:** `overflowing_pow`

```cpp
uint8_t three = 3;
(uint8_t, bool) power = overflowing_pow(three, 6);
assert(power.0 == 217);
assert(power.1);
```

## Other arithmetic

### `abs`

```cpp
template<class T> T abs(T a) safe;           // integers
template<class T> T abs(T a) noexcept safe;  // floating point
```

Returns the absolute value. Write `std2::abs` if the file has
`using namespace std2`, because C's `abs` is in the global namespace.

- **Panics:** for the lowest value of a signed integer type, whose absolute value
  doesn't fit
- **Rust:** `abs`

```cpp
assert(std2::abs(-5) == 5);
assert(std2::abs(-2.5) == 2.5);
```

### `checked_abs`

```cpp
template<class T> [[nodiscard]] constexpr optional<T> checked_abs(T a) noexcept safe;
```

Returns the absolute value, or `.none` if it doesn't fit in `T`.

- **Rust:** `checked_abs`

```cpp
int lowest = std::numeric_limits<int>::min();
assert(checked_abs(-5) == optional<int>(.some(5)));
assert(checked_abs(lowest).is_none());
```

### `unsigned_abs`

```cpp
template<class T> constexpr std::make_unsigned_t<T> unsigned_abs(T a) noexcept safe;
```

Returns the absolute value in the unsigned type of the same size, where it
always fits.

- **Rust:** `unsigned_abs`

```cpp
int lowest = std::numeric_limits<int>::min();
assert(unsigned_abs(-5) == 5u);
assert(unsigned_abs(lowest) == 2147483648u);
```

### `signum`

```cpp
template<class T> constexpr T signum(T a) noexcept safe;
```

Returns 1 for a number above zero, 0 for zero and -1 for one below zero.
Rust's `is_positive` and `is_negative` are `a > 0` and `a < 0`.

- **Rust:** `signum`

```cpp
assert(signum(42) == 1);
assert(signum(0) == 0);
assert(signum(-42) == -1);
```

### `gcd`

```cpp
template<class T> constexpr std::make_unsigned_t<T> gcd(T a, T b) noexcept safe;
```

Returns the greatest common divisor of two numbers, ignoring their signs. It is
0 if both are 0. The result is unsigned, so it always fits.

```cpp
assert(gcd(12, 18) == 6u);
assert(gcd(-12, 18) == 6u);
```

### `lcm`

```cpp
template<class T> constexpr optional<T> lcm(T a, T b) noexcept safe;
```

Returns the least common multiple of two unsigned numbers, or `.none` if it
doesn't fit in `T`. It is 0 if either is 0.

```cpp
assert(lcm(4u, 6u) == optional<unsigned>(.some(12)));
assert(lcm(4000000000u, 3u).is_none());
```

### `midpoint`

```cpp
template<class T> T midpoint(T a, T b) noexcept safe;  // integers
template<class T> T midpoint(T a, T b) noexcept safe;  // floating point
```

Returns the number half-way between `a` and `b`. Unlike `(a + b) / 2`, it can't
overflow. Half-way between two integers is rounded toward `a`; Rust rounds it
toward zero.

- **Rust:** `midpoint`

```cpp
assert(midpoint(0, 5) == 2);  // 2.5, rounded toward 0
assert(midpoint(5, 0) == 3);  // 2.5, rounded toward 5
assert(midpoint(1.0, 2.0) == 1.5);
```

## Bits

These work on the bits of a number, so `T` is an unsigned integer type.

### `popcount`

```cpp
template<class T> constexpr int popcount(T x) noexcept safe;
```

Returns how many bits are 1.

- **Rust:** `count_ones`

```cpp
assert(popcount(0b1011u) == 3);
```

### `countl_zero`

```cpp
template<class T> constexpr int countl_zero(T x) noexcept safe;
```

Returns how many bits are 0 above the highest 1. For 0, that is the number of
bits in `T`.

- **Rust:** `leading_zeros`

```cpp
assert(countl_zero(1u) == 31);
assert(countl_zero(0u) == 32);
```

### `countr_zero`

```cpp
template<class T> constexpr int countr_zero(T x) noexcept safe;
```

Returns how many bits are 0 below the lowest 1. For 0, that is the number of
bits in `T`.

- **Rust:** `trailing_zeros`

```cpp
assert(countr_zero(0b1000u) == 3);
```

### `rotl`

```cpp
template<class T> constexpr T rotl(T x, int count) noexcept safe;
```

Moves the bits to the left by `count` places. Those that leave at the top come
back at the bottom. Any count works: a negative one moves to the right, and one
larger than the width goes round more than once.
A signed number is rotated as its bits, the sign bit like any other.

- **Rust:** `rotate_left`

```cpp
assert(rotl(0x12345678u, 4) == 0x23456781u);
```

### `rotr`

```cpp
template<class T> constexpr T rotr(T x, int count) noexcept safe;
```

As `rotl`, to the right.

- **Rust:** `rotate_right`

```cpp
assert(rotr(0x12345678u, 4) == 0x81234567u);
```

### `has_single_bit`

```cpp
template<class T> constexpr bool has_single_bit(T x) noexcept safe;
```

Returns whether exactly one bit is 1, which means that `x` is a power of two.

- **Rust:** `is_power_of_two`

```cpp
assert(has_single_bit(8u));
assert(!has_single_bit(6u) && !has_single_bit(0u));
```

### `bit_floor`

```cpp
template<class T> constexpr T bit_floor(T x) noexcept safe;
```

Returns the largest power of two that isn't above `x`, and 0 for 0.

```cpp
assert(bit_floor(10u) == 8);
```

### `bit_ceil`

```cpp
template<class T> constexpr optional<T> bit_ceil(T x) noexcept safe;
```

Returns the smallest power of two that isn't below `x`, or `.none` if it doesn't
fit in `T`. For 0 it is 1.

- **Rust:** `checked_next_power_of_two`

```cpp
assert(bit_ceil(10u) == optional<unsigned>(.some(16)));
assert(bit_ceil(3000000000u).is_none());
```

### `byteswap`

```cpp
template<class T> constexpr T byteswap(T x) noexcept safe;
```

Returns `x` with its bytes in the opposite order. To read or write numbers in a
file format, use `from_be_bytes` and the others below, which name the order of
the bytes and give the same result on every machine.

- **Rust:** `swap_bytes`

```cpp
assert(byteswap(0x12345678u) == 0x78563412u);
```

## Comparing numbers of different types

The built-in operators convert a negative number to a large unsigned one before
they compare it with an unsigned number, so `-1 < 1u` is false. These compare the
values as they are. The two types can be any integer types except `bool`.

### `cmp_equal`

```cpp
template<class T, class U> constexpr bool cmp_equal(T a, U b) noexcept safe;
```

Returns whether `a` and `b` are the same number.

```cpp
assert(cmp_equal(5, 5u));
assert(!cmp_equal(-1, 4294967295u));  // -1 == 4294967295u is true
```

### `cmp_not_equal`

```cpp
template<class T, class U> constexpr bool cmp_not_equal(T a, U b) noexcept safe;
```

Returns whether `a` and `b` are different numbers.

```cpp
assert(cmp_not_equal(-1, 4294967295u));
```

### `cmp_less`

```cpp
template<class T, class U> constexpr bool cmp_less(T a, U b) noexcept safe;
```

Returns whether `a` is less than `b`.

```cpp
assert(cmp_less(-1, 1u));  // -1 < 1u is false
```

### `cmp_greater`

```cpp
template<class T, class U> constexpr bool cmp_greater(T a, U b) noexcept safe;
```

Returns whether `a` is greater than `b`.

```cpp
assert(cmp_greater(1u, -1));
```

### `cmp_less_equal`

```cpp
template<class T, class U> constexpr bool cmp_less_equal(T a, U b) noexcept safe;
```

Returns whether `a` is less than or equal to `b`.

```cpp
assert(cmp_less_equal(-1, 0u) && cmp_less_equal(0, 0u));
```

### `cmp_greater_equal`

```cpp
template<class T, class U> constexpr bool cmp_greater_equal(T a, U b) noexcept safe;
```

Returns whether `a` is greater than or equal to `b`.

```cpp
assert(cmp_greater_equal(0u, -1) && cmp_greater_equal(0u, 0));
```

## Converting between integer types

`static_cast<To>(x)` is safe as well, but silently keeps the low bits if the
number doesn't fit, as Rust's `as`. For a conversion that always fits, there is
`into`.

### `in_range`

```cpp
template<class To, class From> constexpr bool in_range(From x) noexcept safe;
```

Returns whether a `To` can hold the number `x`.

- **Rust:** `To::try_from(x).is_ok()`

```cpp
assert(in_range<uint8_t>(200));
assert(!in_range<uint8_t>(300) && !in_range<uint8_t>(-1));
```

### `checked_cast`

```cpp
template<class To, class From> [[nodiscard]] constexpr optional<To> checked_cast(From x) noexcept safe;
```

Returns `x` as a `To`, or `.none` if a `To` can't hold it.

- **Rust:** `To::try_from(x).ok()`

```cpp
assert(checked_cast<uint8_t>(200).is_some());
assert(checked_cast<uint8_t>(300).is_none());
```

### `saturating_cast`

```cpp
template<class To, class From> constexpr To saturating_cast(From x) noexcept safe;
```

Returns `x` as a `To`, or the nearest value of `To` if it can't hold it.

```cpp
assert(saturating_cast<uint8_t>(300) == 255);
assert(saturating_cast<uint8_t>(-1) == 0);
```

## Numbers as bits and bytes

For a file format or a network protocol. The order of the bytes is part of the
name: `le` has the least significant byte first, `be` the most significant one
first, and `ne` the order of the machine the program runs on. For a
floating-point number, go through `to_bits` and `from_bits`.

### `to_bits`

```cpp
constexpr std::uint32_t to_bits(float x) noexcept safe;
constexpr std::uint64_t to_bits(double x) noexcept safe;
```

Returns the bits of a floating-point number as an integer.

- **Rust:** `to_bits`

```cpp
assert(to_bits(1.0f) == 0x3f800000u);
```

### `from_bits`

```cpp
template<class T> T from_bits(std::uint32_t bits) noexcept safe;  // T is float
template<class T> T from_bits(std::uint64_t bits) noexcept safe;  // T is double
```

Returns the floating-point number that has these bits. Any bits will do: they
make a number, an infinity or a NaN.

- **Rust:** `f32::from_bits`, `f64::from_bits`

```cpp
assert(from_bits<float>(0x3f800000u) == 1.0f);
```

### `to_le_bytes`

```cpp
template<class T> constexpr [unsigned char; sizeof(T)] to_le_bytes(T x) noexcept safe;
```

Returns the bytes of an integer, the least significant one first.

- **Rust:** `to_le_bytes`

```cpp
[unsigned char; 4] bytes = to_le_bytes(0x01020304u);
assert(bytes[0] == 4 && bytes[3] == 1);
```

### `to_be_bytes`

```cpp
template<class T> constexpr [unsigned char; sizeof(T)] to_be_bytes(T x) noexcept safe;
```

Returns the bytes of an integer, the most significant one first. Network
protocols use this order.

- **Rust:** `to_be_bytes`

```cpp
[unsigned char; 4] bytes = to_be_bytes(0x01020304u);
assert(bytes[0] == 1 && bytes[3] == 4);
```

### `to_ne_bytes`

```cpp
template<class T> constexpr [unsigned char; sizeof(T)] to_ne_bytes(T x) noexcept safe;
```

Returns the bytes of an integer in the order that this machine keeps them.

- **Rust:** `to_ne_bytes`

```cpp
[unsigned char; 4] bytes = to_ne_bytes(0x01020304u);
assert(from_ne_bytes<uint32_t>(bytes) == 0x01020304u);
```

### `from_le_bytes`

```cpp
template<class T> constexpr T from_le_bytes([unsigned char; sizeof(T)] bytes) noexcept safe;
```

Returns the integer with these bytes, the least significant one first. The type
has to be written: `from_le_bytes<int>(bytes)`.

- **Rust:** `from_le_bytes`

```cpp
[unsigned char; 4] bytes = {1, 0, 0, 0};
assert(from_le_bytes<uint32_t>(bytes) == 1);
```

### `from_be_bytes`

```cpp
template<class T> constexpr T from_be_bytes([unsigned char; sizeof(T)] bytes) noexcept safe;
```

Returns the integer with these bytes, the most significant one first. To read a
number from a larger buffer, take its bytes with `subslice` and `to_array`:

- **Rust:** `from_be_bytes`

```cpp
optional<uint32_t> read_u32(const [unsigned char; dyn]^ buffer) safe {
  if ((*buffer)~length < 4) return .none;
  return to_array<4>(subslice(buffer, 0, 4))
      .map([]([unsigned char; 4] b) safe { return from_be_bytes<uint32_t>(b); });
}
```

```cpp
vector<unsigned char> buffer = {0, 0, 1, 2, 99};
assert(read_u32(buffer.slice()) == optional<uint32_t>(.some(258)));
```

### `from_ne_bytes`

```cpp
template<class T> constexpr T from_ne_bytes([unsigned char; sizeof(T)] bytes) noexcept safe;
```

Returns the integer with these bytes, in the order of this machine.

- **Rust:** `from_ne_bytes`

```cpp
[unsigned char; 2] bytes = to_ne_bytes(short(-2));
assert(from_ne_bytes<short>(bytes) == -2);
```
