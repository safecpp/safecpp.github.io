"""Pack the headers the playground's checker needs into one JSON object that
maps each path to its text.

Usage: python3 pack-headers.py RESOURCE_INCLUDE SYSROOT_INCLUDE OUT [CLANG]

Headers for graphics, processor intrinsics and Emscripten's own ports are left
out: they are most of the size and no example program needs them.

Comments are taken out of the headers, which makes the packed file about a
third smaller. A block comment becomes spaces, with its line breaks kept; a
line comment is removed; then white space at the end of each line is removed.
So every token keeps its line and column, and the checker's messages are the
ones the full headers give. With CLANG, the native compiler, this is checked:
it lexes each header with and without its comments, and the packing fails if
any token differs.
"""

import concurrent.futures
import json
import pathlib
import re
import subprocess
import sys
import tempfile

resource, sysroot, out = map(pathlib.Path, sys.argv[1:4])
clang = sys.argv[4] if len(sys.argv) > 4 else None

RESOURCE = ["__std*.h", "__float*.h", "std*.h", "float.h", "inttypes.h", "iso646.h",
            "limits.h", "tgmath.h", "varargs.h", "std2.h", "std2/**/*", "__stdarg*"]
SYSROOT = ["*.h", "bits/**/*", "sys/**/*", "wasi/**/*", "emscripten/**/*.h", "c++/v1/**/*",
           "arpa/*", "net/*", "netinet/*", "compat/xlocale.h", "compat/st*.h", "compat/math.h",
           "compat/time.h", "compat/malloc.h", "compat/sys/**/*"]
SKIP = ("c++/v1/experimental/", "c++/v1/__cxx03/", "mimalloc", "wasm_simd128.h", "omp")

IDENT = re.compile(r"[A-Za-z0-9_]")
RAW_PREFIX = re.compile(r"(?:u8|u|U|L)?R$")
# Directives whose text is not made of ordinary tokens.
FREE_TEXT = re.compile(r"[ \t]*#[ \t]*(error|warning)\b")
# The first line of a token in clang's -dump-raw-tokens output.
TOKEN_START = re.compile(r"([a-z_0-9]+) +'(.*)$")


def end_of_line(text, start):
    """The index of the line break that ends the logical line at `start`: a
    backslash before a line break continues the line."""
    position = start
    while True:
        end = text.find("\n", position)
        if end == -1:
            return len(text)
        if text[end - 1 : end] == "\\" or text[end - 2 : end] == "\\\r":
            position = end + 1
            continue
        return end


def strip_comments(text):
    out = []
    i, n = 0, len(text)
    line_start = 0
    while i < n:
        c = text[i]
        if c == "\n":
            out.append(c)
            i += 1
            line_start = i
            continue
        # '#error it's wrong' holds an apostrophe that opens no literal.
        if i == line_start and FREE_TEXT.match(text, i):
            end = end_of_line(text, i)
            out.append(text[i:end])
            i = end
            continue
        if text.startswith("//", i):
            # The line breaks of a continued comment are kept, for the line
            # numbers after it.
            end = end_of_line(text, i)
            out.append("\n" * text.count("\n", i, end))
            i = end
            continue
        if text.startswith("/*", i):
            end = text.find("*/", i + 2)
            end = n if end == -1 else end + 2
            out.append("".join(ch if ch == "\n" else " " for ch in text[i:end]))
            i = end
            continue
        if c == '"':
            # R"delim( ... )delim"
            before = "".join(out[-3:])[-4:]
            prefix = RAW_PREFIX.search(before)
            if prefix and not IDENT.match(before[: prefix.start()][-1:]):
                open_paren = text.find("(", i)
                delim = text[i + 1 : open_paren]
                close = text.find(")" + delim + '"', open_paren)
                end = n if close == -1 else close + len(delim) + 2
                out.append(text[i:end])
                i = end
                continue
        if c == "'" and re.search(r"(?<![A-Za-z0-9_])[0-9][0-9A-Za-z_.']*$", "".join(out[-40:])[-40:]):
            # 1'000 is a digit separator, not a character literal; u8'a' is one.
            out.append(c)
            i += 1
            continue
        if c == '"' or c == "'":
            j = i + 1
            while j < n and text[j] != c and text[j] != "\n":
                j += 2 if text[j] == "\\" else 1
            end = min(j + 1, n)
            out.append(text[i:end])
            i = end
            continue
        out.append(c)
        i += 1
    return re.sub(r"[ \t]+(?=\n)", "", "".join(out))


def tokens(path, root):
    """The tokens of a file with their lines and columns, without its comments
    and white space."""
    result = subprocess.run(
        [clang, "-cc1", "-x", "c++", "-std=c++20", "-dump-raw-tokens", str(path)],
        capture_output=True, text=True, errors="replace")
    # One entry per token: kind 'spelling' Loc=<file:line:col> [flags]. A
    # spelling may run over several lines. The flags tell of the white space
    # before a token, and the path differs between the two trees.
    lines, keep = [], False
    for line in result.stderr.splitlines():
        start = TOKEN_START.match(line)
        if start:
            kind, rest = start.group(1), start.group(2)
            blank = kind == "unknown" and re.fullmatch(
                r"(?:\\n|\\r|\\t|\\f|\\v|\s)*'?(?:\s*Loc=.*)?", rest)
            keep = kind != "comment" and not blank
        if keep:
            lines.append(re.sub(r"(Loc=<[^>]*>).*$", r"\1", line).replace(str(root), ""))
    return lines


def same_tokens(name, full_root, stripped_root):
    return name, tokens(full_root / name, full_root) == tokens(stripped_root / name, stripped_root)


def check(full, stripped):
    """Stops the packing if a header has other tokens without its comments."""
    with tempfile.TemporaryDirectory() as work:
        roots = pathlib.Path(work, "full"), pathlib.Path(work, "stripped")
        for root, tree in zip(roots, (full, stripped)):
            for name, text in tree.items():
                path = root / name.lstrip("/")
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(text, encoding="utf-8")
        names = [name.lstrip("/") for name in full]
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
            results = pool.map(lambda name: same_tokens(name, *roots), names)
            different = [name for name, same in results if not same]
    if different:
        sys.exit("pack-headers: taking the comments out changed the tokens of "
                 + ", ".join(different[:10]))


files = {}


def add(root, patterns, prefix):
    for pattern in patterns:
        for path in root.glob(pattern):
            name = path.relative_to(root).as_posix()
            if path.is_file() and not name.startswith(SKIP) and path.suffix != ".in":
                files[f"{prefix}/{name}"] = path.read_text(encoding="utf-8")


add(resource, RESOURCE, "/resource/include")
add(sysroot, SYSROOT, "/include")
for needed in ("/resource/include/std2.h", "/include/c++/v1/vector", "/include/stdio.h"):
    if needed not in files:
        sys.exit(f"pack-headers: {needed} not found")
stripped = {name: strip_comments(text) for name, text in files.items()}
if clang:
    check(files, stripped)
out.write_text(json.dumps(dict(sorted(stripped.items())), ensure_ascii=False), encoding="utf-8")
before, after = (sum(len(text) for text in tree.values()) for tree in (files, stripped))
print(f"packed {len(stripped)} headers, {after:,} characters ({before:,} with comments)"
      + ("" if clang else "; not checked against the compiler"))
