---
title: 'Calendar dates: chrono::date_time'
description: 'Dates and times of day in UTC, converted from and to points of the system clock.'
---

Dates and times of day in UTC, converted from and to points of the system clock.

```cpp
namespace chrono {
  struct date_time;
  enum class weekday : unsigned char;
}
```

A `date_time` holds a year, month, day and time of day as plain numbers. The
system clock's `time_point` holds one count of nanoseconds. Calculate with
`time_point`, and convert to a `date_time` to show or take apart a date.

Everything here is in UTC and in the calendar in use today, also for years
before that calendar was introduced. There are no time zones and no leap
seconds.

Rust's standard library has no calendar dates, so the entries on this page name
no Rust equivalent. Rust programs use a package such as `chrono` or `time`.

## `date_time`

### `date_time`

```cpp
struct date_time {
  std::int32_t year;
  std::int32_t month = 1;       // 1 to 12
  std::int32_t day = 1;         // 1 to 31
  std::int32_t hour = 0;        // 0 to 23
  std::int32_t minute = 0;      // 0 to 59
  std::int32_t second = 0;      // 0 to 59
  std::int32_t nanosecond = 0;  // 0 to 999'999'999
};
```

The members of a date, given in braces in this order. Those left out at the end
get the values shown. Nothing checks the numbers when they are set: ask
`is_valid`, or let `from_utc` check them.

```cpp
chrono::date_time meeting{2026, 12, 24, 10, 30};
assert(meeting.month == 12 && meeting.minute == 30 && meeting.second == 0);
chrono::date_time new_year{2027};  // 1 January at midnight
assert(new_year.month == 1 && new_year.day == 1 && new_year.hour == 0);
```

### `date_time::is_valid`

```cpp
constexpr bool is_valid(self) noexcept safe;
```

Returns whether the members name a date and time that exists. 29 February is
valid only in a leap year.

```cpp
chrono::date_time leap_day{2024, 2, 29};
chrono::date_time no_such_day{2026, 2, 29};
assert(leap_day.is_valid());
assert(!no_such_day.is_valid());
```

### `date_time::is_leap_year`

```cpp
static constexpr bool is_leap_year(std::int32_t y) noexcept safe;
```

Returns whether year `y` has a 29 February.

```cpp
assert(chrono::date_time::is_leap_year(2024));
assert(!chrono::date_time::is_leap_year(2026));
assert(!chrono::date_time::is_leap_year(1900));
assert(chrono::date_time::is_leap_year(2000));
```

### `date_time::days_in_month`

```cpp
static constexpr std::int32_t days_in_month(std::int32_t y, std::int32_t m) noexcept safe;
```

Returns how many days month `m` of year `y` has, or 0 if `m` isn't from 1 to 12.

```cpp
assert(chrono::date_time::days_in_month(2024, 2) == 29);
assert(chrono::date_time::days_in_month(2026, 4) == 30);
assert(chrono::date_time::days_in_month(2026, 13) == 0);
```

### `date_time::operator==`

```cpp
constexpr bool operator==(self, date_time rhs) noexcept safe;
```

Returns whether all members are equal. `!=` works too.

```cpp
chrono::date_time a{2026, 12, 24};
chrono::date_time b{2026, 12, 24, 10};
assert(a != b);
b.hour = 0;
assert(a == b);
```

### `date_time::operator<`, `<=`, `>`, `>=`

```cpp
constexpr bool operator<(self, date_time rhs) noexcept safe;
constexpr bool operator<=(self, date_time rhs) noexcept safe;
constexpr bool operator>(self, date_time rhs) noexcept safe;
constexpr bool operator>=(self, date_time rhs) noexcept safe;
```

Compare the years first, then the months, and so on. For valid dates, the
earlier one is the lesser.

```cpp
chrono::date_time christmas_eve{2026, 12, 24};
chrono::date_time new_year{2027, 1, 1};
assert(christmas_eve < new_year);
assert(new_year >= christmas_eve);
```

### `date_time::cmp`

```cpp
constexpr ordering cmp(self, date_time rhs) noexcept safe;
```

Compares once and says which of the three it is: `ordering::less`,
`ordering::equal` or `ordering::greater`. The order is that of `<`.

```cpp
chrono::date_time morning{2026, 12, 24, 9};
chrono::date_time evening{2026, 12, 24, 21};
assert(morning.cmp(evening) == ordering::less);
assert(evening.cmp(evening) == ordering::equal);
```

## Converting

### `to_utc`

```cpp
constexpr date_time to_utc(time_point<system_clock> t) noexcept safe;
```

Gives the date and time of a point of the system clock. Every point has one.
For the time now, call `chrono::to_utc(chrono::system_clock::now())`.

```cpp
chrono::time_point<chrono::system_clock> t(chrono::hours(24) + chrono::minutes(5));
chrono::date_time d = chrono::to_utc(t);
assert((d == chrono::date_time{1970, 1, 2, 0, 5}));
```

### `from_utc`

```cpp
constexpr optional<time_point<system_clock>> from_utc(date_time d) noexcept safe;
```

Gives the point of the system clock at a date and time. It gives `.none` if `d`
isn't valid, or if it is outside what a `time_point` can hold: from 1677-09-21 to
2262-04-11.

```cpp
auto t = chrono::from_utc(chrono::date_time{1970, 1, 2}).or_panic();
assert(t.time_since_epoch() == chrono::hours(24));
assert(chrono::from_utc(chrono::date_time{2026, 2, 29}).is_none());
```

### `parse_utc`

```cpp
constexpr optional<time_point<system_clock>> parse_utc(string_view text) safe;
```

Reads a date and time in the format of RFC 3339, which most web services and logs
use: `2026-12-24T10:30:00Z`. It gives `.none` for text in any other form, for a
date that doesn't exist and for one that a `time_point` can't hold.

- The `T` can also be `t` or a space.
- The seconds can have a fraction, `10:30:00.25Z`. Digits after the ninth are
  ignored.
- `Z`, or `z`, means UTC. An offset such as `+01:00` can stand there instead, and
  is taken off to give UTC.

```cpp
auto noon = chrono::parse_utc("2026-12-24T12:00:00Z").or_panic();
auto noon_in_paris = chrono::parse_utc("2026-12-24T12:00:00+01:00").or_panic();
assert(noon - noon_in_paris == chrono::hours(1));
assert(chrono::parse_utc("24 December 2026").is_none());
```

### Printing a date

```cpp
impl chrono::date_time : display;
impl chrono::time_point<chrono::system_clock> : display;
```

A `date_time` and a point of the system clock can be given to `format`,
`println` and the other print functions. Both are written as `parse_utc` reads
them, with as many digits of a fraction as they need.

```cpp
chrono::date_time d{2026, 12, 24, 10, 30};
assert(format("{}", d) == "2026-12-24T10:30:00Z");
chrono::time_point<chrono::system_clock> t(chrono::milliseconds(1250));
assert(format("{}", t) == "1970-01-01T00:00:01.25Z");
```

## Days of the week

### `weekday`

```cpp
enum class weekday : unsigned char {
  sunday, monday, tuesday, wednesday, thursday, friday, saturday,
};
```

A day of the week. Sunday is 0. It prints as its English name.

```cpp
chrono::weekday day = chrono::weekday::saturday;
bool weekend = day == chrono::weekday::saturday || day == chrono::weekday::sunday;
assert(weekend);
assert(format("{}", day) == "Saturday");
```

### `weekday_of`

```cpp
constexpr weekday weekday_of(date_time d) noexcept safe;
```

Returns the day of the week that `d` falls on. The date has to be valid for the
answer to mean anything; the function doesn't check it.

```cpp
assert(chrono::weekday_of(chrono::date_time{2026, 12, 24}) == chrono::weekday::thursday);
```
