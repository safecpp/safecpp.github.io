---
title: 'What std2 leaves out'
description: "The parts of the C++ standard library that std2 doesn't have, and why."
---

The parts of the C++ standard library that std2 doesn't have, and why.

std2 isn't a copy of `std` with checks added. Some parts of `std` can't be made
safe, some solve problems that Safe C++ doesn't have, and some are used too
rarely to earn their place. This page lists them with what to use instead.

A program can still use anything from `std`. Calling a function that isn't
marked `safe` needs an `unsafe` block, and the program then answers for it.
Parts of `std` that have nothing unsafe about them, such as `std::sqrt`,
`std::numeric_limits` and `std::strong_ordering`, can be used in safe code as
they are.

## Can't be made safe

These rely on the programmer to follow a rule that the compiler can't check.

| Not in std2 | Why | Use instead |
|---|---|---|
| Pairs of iterators, `advance`, `distance`, sentinels | Nothing ties the end to the beginning, or either to the container | `iter()`, `views` and slices |
| `counted_iterator`, `views::counted` | Trust a pointer and a count | A slice |
| `new`, `delete`, `malloc`, `free`, `launder` | The program must free once, and not use the object after | `box`, `vector`, `rc`, `arc` |
| `uninitialized_copy`, `construct_at`, `destroy_at`, `start_lifetime_as` | Work on memory that holds no object | `vector`, `manually_drop` |
| `shared_ptr` and `weak_ptr` | Many owners can change one object at once | `rc` in one thread, `arc` across threads, with `ref_cell` or `mutex` to change the value |
| `bit_cast` for any type | Could make a borrow or a `bool` out of any bits | `to_bits`, `from_bits`, `to_le_bytes` and others, for numbers |
| `recursive_mutex` | Two guards in one thread would give two mutable borrows of one value | `mutex`, locked once and the guard passed on |
| `signal`, `raise` | Hardly anything is allowed in a signal handler | |
| `setjmp`, `longjmp` | Skip destructors, and the borrow checker can't follow them | `expected` |
| `va_list`, `printf`, `scanf` | The arguments have no types | `format`, `println`, `parse` |
| `<cfenv>` | Changes how later arithmetic behaves without the compiler knowing | |
| Fences, hazard pointers, RCU | For building lock-free structures, which is unsafe work in any case | `atomic`, `mutex`, `channel` |

## The language does it

| Not in std2 | Use instead |
|---|---|
| `variant`, `visit` | A `choice` type and `match`, which the compiler checks for missing cases |
| `tuple_cat`, `apply` | Tuples are part of the language: `(int, string)`, `t.0`, `f(t.[:]...)` |
| `span` | Slices, `[T; dyn]^` |
| `move`, `forward` | `rel x`, which also ends the use of `x` |
| `reference_wrapper`, `ref` | A borrow can be stored, copied and put in a container |
| `bind`, `bind_front`, `not_fn`, `mem_fn`, `invoke` | A lambda, or a direct call |
| `plus`, `greater` and the other function objects | A lambda |
| Range concepts, `subrange`, `borrowed_range`, `dangling` | The borrow checker finds what `dangling` is for |
| Exceptions, `exception_ptr`, `error_code` | Safe code can't throw. Functions that can fail return an `expected` |

## Another type does the job

| Not in std2 | Why | Use instead |
|---|---|---|
| `list`, `forward_list`, `hive` | A linked list is rarely faster, and its one strength, elements that stay in place, matters less when the compiler rules out dangling borrows | `vector`, `deque` |
| `multimap`, `multiset` and the unordered ones | A map to a list is clearer | `map<K, vector<V>>`, or a map to a count |
| Node handles (`extract`, `merge`) | | `remove` returns the value, and `insert` takes it |
| `any` | Rarely needed, and it can only be checked while the program runs | A `choice` of the possible types, or `box<dyn I>` |
| `function_ref` | | A template parameter, or a borrow of a `dyn I` |
| `bitset` | | An unsigned integer with `popcount` and others, or `vector<bool>`, which is an ordinary vector |
| `future`, `promise`, `packaged_task`, `async` | | `thread::spawn`, whose `join` returns the result; `channel`; `once_lock` |
| `jthread`, `stop_token` | | `thread::scope`, which waits for its threads; an `atomic<bool>` or closing a channel to stop them |
| `iostream`, `fstream`, `stringstream`, manipulators | Hold formatting state that changes later output | `println`, `format`, `file`, `read_line` |

## Better as a separate library

These are useful but large, or need work that never ends.

| Not in std2 | Why |
|---|---|
| Regular expressions | Too large for the standard library. Rust leaves them to a library too |
| Time zones, leap seconds, other clocks | Need a database that has to be kept up to date |
| `complex`, `valarray`, `linalg`, `simd`, `mdspan`, special functions | For numeric programs |
| Random distributions other than uniform | For statistics and simulation |
| Senders, schedulers, a `task` type | Safe coroutines and `generator` are there. Running tasks needs an executor, and the senders of C++26 have no lifetimes to check against |
| Locales, `<codecvt>`, wide streams | Global state that any thread can change, and an old model of text. std2 strings are always UTF |

## Left out because the need is rare

| Not in std2 | Note |
|---|---|
| Allocators, `<memory_resource>` | Every container type would carry a second parameter for a few programs. Rust's isn't stable either |
| `timed_mutex`, `shared_timed_mutex` | `try_lock` is there |
| `scoped_lock` for several mutexes | It prevents a deadlock, not a memory error. Lock in a fixed order |
| `condition_variable_any` | Waiting works with `mutex` |
| `adjacent_difference`, `boyer_moore_searcher` | |
| `atexit`, `quick_exit` | Exit functions run while other threads may still use what they clean up. `exit` is there |
| File permissions, free space, making links | Can be added if they are wanted |
| Starting other programs (`system`) | Deserves a design of its own, as Rust's `Command` |

## Missing for now

Things that fit std2 but aren't written yet are in the coverage list,
`STD2_COVERAGE.md` in the project, which goes through the standard library
feature by feature. Two examples are `concat` for iterators of different types,
and `reverse` for `deque` and `chars()`.
