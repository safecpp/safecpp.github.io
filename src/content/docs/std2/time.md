---
title: 'Time: chrono'
description: 'Spans of time, points in time, and the two clocks that give them.'
---

Spans of time, points in time, and the two clocks that give them.

```cpp
namespace chrono {
  class duration;
  template<class Clock> class time_point;
  struct steady_clock;
  struct system_clock;
}
```

There is one type for a span of time, `duration`, which counts nanoseconds in
64 bits. That reaches about 292 years either way. A `time_point` is a point on
one clock. All of these are small values that are copied freely.

Three differences from `std::chrono` matter:

- `duration` isn't a template. Seconds and milliseconds have the same type, so
  no casts are needed between them.
- Arithmetic that leaves the 64-bit range panics; it never wraps around.
- `steady_clock` and `system_clock` give points of different types, so the
  compiler rejects subtracting one from the other.

Rust's `Duration` can't be negative. A std2 `duration` can.

For calendar dates, see `date_time` on the page about dates. To wait for some
time, use `this_thread::sleep_for`.

## Making a duration

### `duration`

```cpp
constexpr duration() noexcept safe;
constexpr explicit duration(std::int64_t nanoseconds) noexcept safe;
```

Makes a span of zero, or one of a number of nanoseconds. The functions below
make one from other units and are easier to read.

- **Rust:** `Duration::ZERO`, `Duration::from_nanos`

```cpp
chrono::duration zero;
chrono::duration d(1500);  // nanoseconds
assert(zero.count() == 0);
assert(d == chrono::nanoseconds(1500));
```

### `nanoseconds`

```cpp
constexpr duration nanoseconds(std::int64_t n) noexcept safe;
```

Makes a span of `n` nanoseconds. Any `n` fits.

- **Rust:** `Duration::from_nanos`

```cpp
assert(chrono::nanoseconds(5).count() == 5);
```

### `microseconds`

```cpp
constexpr duration microseconds(std::int64_t n) noexcept safe;
```

Makes a span of `n` microseconds.

- **Panics:** if the span is outside the range of `duration`
- **Rust:** `Duration::from_micros`

```cpp
assert(chrono::microseconds(5) == chrono::nanoseconds(5000));
```

### `milliseconds`

```cpp
constexpr duration milliseconds(std::int64_t n) noexcept safe;
```

Makes a span of `n` milliseconds.

- **Panics:** if the span is outside the range of `duration`
- **Rust:** `Duration::from_millis`

```cpp
chrono::duration timeout = chrono::milliseconds(250);
assert(timeout == chrono::microseconds(250000));
```

### `seconds`

```cpp
constexpr duration seconds(std::int64_t n) noexcept safe;
```

Makes a span of `n` seconds.

- **Panics:** if the span is outside the range of `duration`
- **Rust:** `Duration::from_secs`

```cpp
assert(chrono::seconds(2) == chrono::milliseconds(2000));
```

### `minutes`

```cpp
constexpr duration minutes(std::int64_t n) noexcept safe;
```

Makes a span of `n` minutes.

- **Panics:** if the span is outside the range of `duration`
- **Rust:** `Duration::from_secs(60 * n)`

```cpp
assert(chrono::minutes(2) == chrono::seconds(120));
```

### `hours`

```cpp
constexpr duration hours(std::int64_t n) noexcept safe;
```

Makes a span of `n` hours. A day is `hours(24)`.

- **Panics:** if the span is outside the range of `duration`
- **Rust:** `Duration::from_secs(3600 * n)`

```cpp
assert(chrono::hours(24).to_seconds() == 86400);
```

## Reading a duration

### `duration::count`

```cpp
constexpr std::int64_t count(self) noexcept safe;
```

Returns the span in nanoseconds, exactly.

- **Rust:** `as_nanos`

```cpp
assert(chrono::microseconds(3).count() == 3000);
```

### `duration::to_microseconds`

```cpp
constexpr std::int64_t to_microseconds(self) noexcept safe;
```

Returns the whole microseconds in the span. The rest is dropped, also for a
negative span.

- **Rust:** `as_micros`

```cpp
assert(chrono::nanoseconds(2999).to_microseconds() == 2);
```

### `duration::to_milliseconds`

```cpp
constexpr std::int64_t to_milliseconds(self) noexcept safe;
```

Returns the whole milliseconds in the span. The rest is dropped, also for a
negative span.

- **Rust:** `as_millis`

```cpp
assert(chrono::seconds(3).to_milliseconds() == 3000);
```

### `duration::to_seconds`

```cpp
constexpr std::int64_t to_seconds(self) noexcept safe;
```

Returns the whole seconds in the span. The rest is dropped, also for a negative
span.

- **Rust:** `as_secs`

```cpp
assert(chrono::milliseconds(2500).to_seconds() == 2);
assert(chrono::milliseconds(-2500).to_seconds() == -2);  // toward zero
```

### `duration::to_seconds_double`

```cpp
constexpr double to_seconds_double(self) noexcept safe;
```

Returns the seconds with their fraction. Use it to compute a rate, such as
bytes per second.

- **Rust:** `as_secs_f64`

```cpp
assert(chrono::milliseconds(2500).to_seconds_double() == 2.5);
```

### Printing a `duration`

```cpp
impl chrono::duration : display;
```

A `duration` can be given to `format`, `println` and the other print functions.
It is written as a number of the largest unit that it holds at least one of:
`s`, `ms`, `µs` or `ns`. Nothing is rounded.

- **Rust:** `{:?}`

```cpp
assert(format("{}", chrono::milliseconds(1500)) == "1.5s");
assert(format("{}", chrono::milliseconds(20)) == "20ms");
assert(format("{}", chrono::duration()) == "0ns");
```

## Calculating with durations

### `duration::operator+`

```cpp
constexpr duration operator+(self, duration rhs) noexcept safe;
```

Adds two spans.

- **Panics:** if the result is outside the range of `duration`
- **Rust:** `+`

```cpp
chrono::duration d = chrono::minutes(1) + chrono::seconds(30);
assert(d.to_seconds() == 90);
```

### `duration::operator-`

```cpp
constexpr duration operator-(self, duration rhs) noexcept safe;
```

Subtracts a span. The result is negative if `rhs` is the longer one.

- **Panics:** if the result is outside the range of `duration`
- **Rust:** `-`, which panics where this gives a negative span

```cpp
chrono::duration d = chrono::seconds(1) - chrono::seconds(3);
assert(d == chrono::seconds(-2));  // a span can be negative
```

### `duration::operator*`

```cpp
constexpr duration operator*(self, std::int64_t n) noexcept safe;
```

Multiplies the span by a number. The number goes on the right: `d * 2`.

- **Panics:** if the result is outside the range of `duration`
- **Rust:** `*`

```cpp
chrono::duration delay = chrono::milliseconds(100);
for (int i = 0; i < 3; ++i)
  delay = delay * 2;
assert(delay == chrono::milliseconds(800));
```

### `duration::operator/`

```cpp
constexpr duration operator/(self, std::int64_t n) noexcept safe;
```

Divides the span by a number, dropping any fraction of a nanosecond.

- **Panics:** if `n` is zero, or if the result is outside the range of
  `duration`, which only the lowest span divided by -1 is
- **Rust:** `/`

```cpp
assert(chrono::seconds(3) / 2 == chrono::milliseconds(1500));
assert(chrono::nanoseconds(7) / 2 == chrono::nanoseconds(3));
```

### `duration::checked_add`, `checked_sub`, `checked_mul`, `checked_div`

```cpp
[[nodiscard]] constexpr optional<duration> checked_add(self, duration rhs) noexcept safe;
[[nodiscard]] constexpr optional<duration> checked_sub(self, duration rhs) noexcept safe;
[[nodiscard]] constexpr optional<duration> checked_mul(self, std::int64_t n) noexcept safe;
[[nodiscard]] constexpr optional<duration> checked_div(self, std::int64_t n) noexcept safe;
```

Calculates what `+`, `-`, `*` and `/` do, and returns `.none` where the
operator panics: if the result is outside the range of `duration`, or if
the divisor is zero. Use them when a span comes from outside the program.

- **Rust:** `checked_add`, `checked_sub`, `checked_mul`, `checked_div`

```cpp
chrono::duration longest(INT64_MAX);
assert(chrono::seconds(1).checked_add(chrono::seconds(2)).or_panic() == chrono::seconds(3));
assert(longest.checked_add(chrono::nanoseconds(1)).is_none());
assert(chrono::duration().checked_sub(longest).is_some());
assert(longest.checked_mul(2).is_none());
assert(chrono::seconds(3).checked_div(2).or_panic() == chrono::milliseconds(1500));
assert(chrono::seconds(3).checked_div(0).is_none());
```

### `duration::operator==`

```cpp
constexpr bool operator==(self, duration rhs) noexcept safe;
```

Returns whether both spans have the same length. `!=` works too.

- **Rust:** `==`

```cpp
assert(chrono::seconds(1) == chrono::milliseconds(1000));
assert(chrono::seconds(1) != chrono::seconds(2));
```

### `duration::operator<`, `<=`, `>`, `>=`

```cpp
constexpr bool operator<(self, duration rhs) noexcept safe;
constexpr bool operator<=(self, duration rhs) noexcept safe;
constexpr bool operator>(self, duration rhs) noexcept safe;
constexpr bool operator>=(self, duration rhs) noexcept safe;
```

Compare two spans by length. A negative span is less than zero.

- **Rust:** `<`, `<=`, `>`, `>=`

```cpp
assert(chrono::milliseconds(999) < chrono::seconds(1));
assert(chrono::seconds(1) >= chrono::milliseconds(1000));
```

## Points in time

### `time_point`

```cpp
constexpr time_point() noexcept safe;
constexpr explicit time_point(duration since_epoch) noexcept safe;
```

Makes the point where the clock starts counting, its epoch, or the point that is
`since_epoch` after it. Most programs get their points from a clock's `now`
instead. `Clock` only names the clock, so a test can use a type of its own.

- **Rust:** `UNIX_EPOCH`, `UNIX_EPOCH + d`

```cpp
using wall_time = chrono::time_point<chrono::system_clock>;
wall_time epoch;  // 1970-01-01 00:00 UTC
wall_time day_later(chrono::hours(24));
assert(day_later - epoch == chrono::hours(24));
```

### `time_point::time_since_epoch`

```cpp
constexpr duration time_since_epoch(self) noexcept safe;
```

Returns the span from the clock's epoch to this point. It is negative for a
point before the epoch.

- **Rust:** `duration_since(UNIX_EPOCH)`

```cpp
chrono::time_point<chrono::system_clock> t(chrono::seconds(90));
assert(t.time_since_epoch() == chrono::seconds(90));
```

### `time_point::operator-`

```cpp
constexpr duration operator-(self, time_point rhs) noexcept safe;
constexpr time_point operator-(self, duration d) noexcept safe;
```

Subtracting a point gives the span between the two, negative if `rhs` is the
later one. Subtracting a `duration` gives an earlier point.

- **Panics:** if the result is outside the range of `duration`
- **Rust:** `-`; for two `Instant`s, it gives zero where this gives a negative
  span

```cpp
auto start = chrono::steady_clock::now();
auto end = start + chrono::seconds(5);
assert(end - start == chrono::seconds(5));
assert(start - end == chrono::seconds(-5));
assert(end - chrono::seconds(5) == start);
```

### `time_point::operator+`

```cpp
constexpr time_point operator+(self, duration d) noexcept safe;
```

Gives the point that is `d` later. This is how to make a deadline.

- **Panics:** if the result is outside the range of `duration`
- **Rust:** `+`

```cpp
auto now = chrono::steady_clock::now();
auto deadline = now + chrono::seconds(30);
assert(deadline > now);
```

### `time_point::operator==`

```cpp
constexpr bool operator==(self, time_point rhs) noexcept safe;
```

Returns whether both are the same point. `!=` works too.

- **Rust:** `==`

```cpp
auto t = chrono::steady_clock::now();
assert(t == t + chrono::duration());
assert(t != t + chrono::nanoseconds(1));
```

### `time_point::operator<`, `<=`, `>`, `>=`

```cpp
constexpr bool operator<(self, time_point rhs) noexcept safe;
constexpr bool operator<=(self, time_point rhs) noexcept safe;
constexpr bool operator>(self, time_point rhs) noexcept safe;
constexpr bool operator>=(self, time_point rhs) noexcept safe;
```

Compare two points. The earlier one is the lesser.

- **Rust:** `<`, `<=`, `>`, `>=`

```cpp
auto earlier = chrono::steady_clock::now();
auto later = earlier + chrono::milliseconds(1);
assert(earlier < later);
assert(later >= earlier);
```

## Clocks

### `steady_clock::now`

```cpp
static time_point<steady_clock> now() noexcept safe;
```

Reads the clock that never goes backwards. Use it to measure how long something
takes and for deadlines. Its epoch isn't specified, so a single reading means
nothing by itself.

- **Rust:** `Instant::now`

```cpp
auto start = chrono::steady_clock::now();
long sum = 0;
for (int i = 0; i < 1000; ++i)
  sum += i;
chrono::duration took = chrono::steady_clock::now() - start;
assert(sum == 499500);
assert(took >= chrono::duration());  // never negative on this clock
```

### `system_clock::now`

```cpp
static time_point<system_clock> now() noexcept safe;
```

Reads the clock that tells the date and time, counted from 1970-01-01 00:00 UTC.
A person or a program can set this clock, so a later reading can be the earlier
time. Don't measure with it.

- **Panics:** if the clock is set outside the years 1678 to 2261
- **Rust:** `SystemTime::now`

```cpp
auto now = chrono::system_clock::now();
auto year_2020 = chrono::parse_utc("2020-01-01T00:00:00Z").or_panic();
assert(now > year_2020);
```
