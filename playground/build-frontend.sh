#!/bin/bash
# Configure and build clang's frontend libraries for WebAssembly.
# No code generator is linked into the playground. The table generators come
# from the native build, so build that first (test/tools/build-clang.sh).
# Usage: build-frontend.sh [ninja arguments]
# Environment:
#   PROJECT  the project root          (default: two directories above this one)
#   EMSDK    the Emscripten SDK        (default: $PROJECT/emsdk)
#   JOBS     parallel jobs             (default: 16)
#   OPT      optimization level        (default: -O2; -Oz gives a smaller, slower checker)
#   BUILD    the build directory       (default: $PROJECT/build/playground/llvm);
#            the level is fixed when a directory is first configured, so each
#            level needs a directory of its own
set -euo pipefail
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
PROJECT=${PROJECT:-$(cd "$HERE/../.." && pwd)}
EMSDK=${EMSDK:-$PROJECT/emsdk}
OPT=${OPT:--O2}
BUILD=${BUILD:-$PROJECT/build/playground/llvm}

if [ ! -f "$BUILD/build.ninja" ]; then
  "$EMSDK/upstream/emscripten/emcmake" cmake -G Ninja -S "$PROJECT/llvm-project/llvm" -B "$BUILD" \
    -DCMAKE_BUILD_TYPE=Release \
    -DCMAKE_CXX_FLAGS_RELEASE="$OPT -DNDEBUG" -DCMAKE_C_FLAGS_RELEASE="$OPT -DNDEBUG" \
    -DLLVM_NATIVE_TOOL_DIR="$PROJECT/build/llvm-clang/bin" \
    -DLLVM_ENABLE_PROJECTS="clang;lld" -DLLVM_TARGETS_TO_BUILD=WebAssembly \
    -DLLVM_DEFAULT_TARGET_TRIPLE=wasm64-unknown-emscripten \
    -DLLVM_ENABLE_THREADS=OFF -DLLVM_ENABLE_ZLIB=OFF -DLLVM_ENABLE_ZSTD=OFF \
    -DLLVM_ENABLE_LIBXML2=OFF -DLLVM_ENABLE_LIBEDIT=OFF -DLLVM_ENABLE_LZMA=OFF \
    -DLLVM_ENABLE_PIC=OFF -DLLVM_ENABLE_BACKTRACES=OFF \
    -DLLVM_BUILD_TOOLS=OFF -DLLVM_BUILD_UTILS=OFF \
    -DLLVM_INCLUDE_TESTS=OFF -DLLVM_INCLUDE_EXAMPLES=OFF -DLLVM_INCLUDE_BENCHMARKS=OFF \
    -DCLANG_INCLUDE_TESTS=OFF -DCLANG_ENABLE_STATIC_ANALYZER=OFF -DCLANG_ENABLE_CIR=OFF \
    -DCLANG_ENABLE_OBJC_REWRITER=OFF
fi
targets=("$@")
[ ${#targets[@]} -eq 0 ] && targets=(clangFrontend clang-resource-headers)
exec nice -n 19 ionice -c3 ninja -j"${JOBS:-16}" -C "$BUILD" "${targets[@]}"
