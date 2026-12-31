---
title: Build from source
description: Build the Safe C++ compiler from source and compile a first program.
---

Packages for Linux and Windows on x86-64 are on the
[releases page](https://github.com/safecpp/llvm-project/releases), and
[Set up your environment](/guides/setup/) says how to use one. This page builds the
compiler from source, which you need for the sanitizers or another platform.
The commands are for Linux, the platform the compiler is developed and
tested on.

## Build from source

You need CMake, Ninja, Python 3 and a C++ compiler that can build LLVM.

```sh
git clone --branch safecxx https://github.com/safecpp/llvm-project.git

cmake -G Ninja -S llvm-project/llvm -B build \
  -DCMAKE_BUILD_TYPE=Release \
  -DLLVM_ENABLE_ASSERTIONS=ON \
  -DLLVM_ENABLE_PROJECTS="clang;clang-tools-extra" \
  -DLLVM_TARGETS_TO_BUILD=X86

ninja -C build -j 16 clang clang-tidy clangd
```

:::caution[Memory]
A full build uses a lot of memory. Pass Ninja a `-j` your machine can hold;
too many parallel jobs can exhaust RAM.
:::

:::note[Fedora: standard library headers not found]
If the built compiler can't find the C++ standard library headers, put a
`clang++.cfg` next to the binary that names your GCC installation, for example
`--gcc-install-dir=/usr/lib/gcc/x86_64-redhat-linux/16`.
:::

### Sanitizers and fuzzing

For AddressSanitizer, ThreadSanitizer and libFuzzer, add these to the CMake
line and build the `runtimes` target:

```sh
-DLLVM_ENABLE_RUNTIMES=compiler-rt \
-DCOMPILER_RT_SANITIZERS_TO_BUILD="asan;tsan" \
-DCOMPILER_RT_BUILD_LIBFUZZER=ON
```

## Your first program

```cpp title="hello.cpp"
#feature on safety
#include <std2.h>

int main() safe {
  std2::vector<int> v{};
  mut v.push_back(1);
  mut v.push_back(2);
  std2::println(v[0]);
}
```

```sh
build/bin/clang++ -std=c++20 hello.cpp -o hello
./hello
```

Safe C++ needs C++20 and no other flag: `#feature on safety` turns it on for
that file. `<std2.h>` ships with the compiler.

## Compiler flags

| Flag | Effect |
|---|---|
| `-fsafecxx-apinotes=<file>` | Loads your own list of functions to treat as safe |
| `-fsafecxx-no-panic` | Removes the run-time checks (array bounds, division by zero) |
| `-fsafecxx-overflow-panic` | Signed overflow and an out-of-range shift count panic; without it they wrap around |
| `-Wsafecxx-rust-portability` | Warns where safe code uses a C++ feature that has no Rust equivalent |

Code that must also build with other compilers can use the macros in
`<safecxx_compat.h>`, which expand to `safe` and `unsafe` here and to nothing
elsewhere.
