"""Copy the documents the site shares with the project into the site.

Usage: python3 sync-docs.py [PROJECT_DIR]   (default: the directory above this one)

- spec/draft.md -> src/content/docs/reference/spec.md
  The pandoc front matter is replaced by Starlight's, and the rest of the
  pandoc-only syntax is rewritten (see convert_pandoc).
- RUST_MAPPING.md -> src/content/docs/reference/rust-mapping.md
  The leading '# ' heading becomes the page title.
- spec/std2.md -> src/content/docs/reference/std2.md
- spec/std2-guide/*.md, with the examples in test/docs/std2/*.cpp
  -> src/content/docs/std2/
- llvm-project/SAFECXX_CHANGELOG.md -> src/content/docs/releases.md
  The text before the first version is replaced by the page's own, and each
  version gets a link to its packages.
"""
import pathlib
import re
import sys
import textwrap

HERE = pathlib.Path(__file__).resolve().parent
SRC = pathlib.Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else HERE.parent
OUT = HERE / "src" / "content" / "docs" / "reference"


def front_matter(title, description):
    return f"---\ntitle: {title!r}\ndescription: {description!r}\n---\n\n"


def strip_front_matter(text):
    if text.startswith("---\n"):
        end = text.index("\n---\n", 4)
        return text[end + 5 :]
    return text


def convert_pandoc(text):
    """Rewrites the pandoc-only syntax the spec uses into what Starlight renders:
    '::: add' blocks become <div class="spec-add"> blocks, empty anchor spans
    '[]{#id}' become <span id="id"></span>, and ```cxx fences become ```cpp."""
    out, in_fence, in_add = [], False, False
    for line in text.splitlines():
        if line.lstrip().startswith(("```", "~~~")):
            if not in_fence and line.lstrip().startswith("```cxx"):
                line = line.replace("```cxx", "```cpp", 1)
            in_fence = not in_fence
        if not in_fence:
            line = re.sub(r"\[\]\{#([\w-]+)\}", r'<span id="\1"></span>', line)
        if not in_fence and re.fullmatch(r":::\s*add\s*", line):
            out += ['<div class="spec-add">', ""]
            in_add = True
            continue
        if not in_fence and in_add and line.strip() == ":::":
            out += ["", "</div>"]
            in_add = False
            continue
        out.append(line)
    if in_add:
        sys.exit("spec: unterminated '::: add' block")
    return "\n".join(out) + "\n"


def sync_spec():
    text = (SRC / "spec" / "draft.md").read_text(encoding="utf-8")
    body = convert_pandoc(strip_front_matter(text))
    page = front_matter(
        "Specification",
        "The Safe C++ proposal (D3390) with the Clang fork's changes marked.",
    ) + body
    (OUT / "spec.md").write_text(page, encoding="utf-8")


def sync_mapping():
    text = (SRC / "RUST_MAPPING.md").read_text(encoding="utf-8")
    first, _, rest = text.partition("\n")
    title = first[2:].strip() if first.startswith("# ") else "Mapping to Rust"
    body = rest if first.startswith("# ") else text
    page = front_matter(title, "What each Safe C++ construct and std2 type becomes in Rust.")
    (OUT / "rust-mapping.md").write_text(page + body.lstrip("\n"), encoding="utf-8")


def sync_std2():
    text = (SRC / "spec" / "std2.md").read_text(encoding="utf-8")
    page = front_matter(
        "std2 library",
        "The specification of std2, the standard library that ships with the compiler.",
    ) + strip_front_matter(text)
    page = page.replace("](draft.md)", "](/reference/spec/)")
    (OUT / "std2.md").write_text(page, encoding="utf-8")


GUIDE = SRC / "spec" / "std2-guide"
EXAMPLES = SRC / "test" / "docs" / "std2"
GUIDE_OUT = OUT.parent / "std2"


def read_examples(path):
    """The examples of a test file, by name: the lines between an
    '// example: NAME' line and the next one or '// end'. An example is a
    function, of which only the body is shown; a 'NAME setup' is shown whole."""
    examples, name = {}, None
    for line in path.read_text(encoding="utf-8").splitlines():
        if line == "// end":
            name = None
        elif line.startswith("// example: "):
            name = line.removeprefix("// example: ")
            if name in examples:
                sys.exit(f"{path}: two examples named '{name}'")
            examples[name] = []
        elif name is not None:
            examples[name].append(line)
    result = {}
    for name, lines in examples.items():
        text = "\n".join(lines).strip("\n")
        if not name.endswith(" setup"):
            head, _, rest = text.partition("\n")
            if not head.endswith("{") or not rest.endswith("\n}") or "\n}" in rest[:-2]:
                sys.exit(f"{path}: the example '{name}' isn't one function")
            text = textwrap.dedent(rest[:-2])
        result[name] = text
    return result


def sync_guide():
    """spec/std2-guide/*.md -> src/content/docs/std2/. The '# ' heading becomes
    the page title, the first paragraph the description, and each
    '<!-- example: NAME -->' the code of that example."""
    GUIDE_OUT.mkdir(parents=True, exist_ok=True)
    for path in sorted(GUIDE.glob("*.md")):
        title, _, body = path.read_text(encoding="utf-8").partition("\n")
        if not title.startswith("# "):
            sys.exit(f"{path}: doesn't start with a '# ' heading")
        title = title[2:].replace("`", "")
        description = " ".join(body.strip().split("\n\n")[0].split()).replace("`", "")
        test = EXAMPLES / f"{path.stem}.cpp"
        examples = read_examples(test) if test.exists() else {}
        used = set()

        def example(match):
            name = match[1]
            if name not in examples:
                sys.exit(f"{path}: no example '{name}' in {test}")
            used.add(name)
            return f"```cpp\n{examples[name]}\n```"

        body = re.sub(r"^<!-- example: (.+) -->$", example, body, flags=re.MULTILINE)
        if unused := examples.keys() - used:
            sys.exit(f"{test}: not shown on the page: {', '.join(sorted(unused))}")
        page = front_matter(title, description) + body.lstrip("\n")
        (GUIDE_OUT / path.name).write_text(page, encoding="utf-8")


RELEASES = "https://github.com/safecpp/llvm-project/releases"


def sync_releases():
    """The changelog's sections, one per version under a '## VERSION' heading.
    What comes before the first of them is addressed to whoever makes a
    release, so the page has an introduction of its own."""
    path = SRC / "llvm-project" / "SAFECXX_CHANGELOG.md"
    text = path.read_text(encoding="utf-8")
    start = re.search(r"^## ", text, flags=re.MULTILINE)
    if not start:
        sys.exit(f"{path}: no '## VERSION' heading")

    def packages(match):
        return f"{match[0]}\n\n[Packages of {match[1]}]({RELEASES}/tag/safecxx-v{match[1]})"

    body = re.sub(r"^## (\S+)$", packages, text[start.start() :], flags=re.MULTILINE)
    page = front_matter(
        "Releases",
        "What changed in each release of the Safe C++ compiler and its tools.",
    ) + (
        "What changed in each release of the Safe C++ compiler and its tools, newest\n"
        f"first. The packages of every release are on [GitHub]({RELEASES});\n"
        "[Set up your environment](/guides/setup/) says how to use one.\n\n"
    )
    (OUT.parent / "releases.md").write_text(page + body, encoding="utf-8")


OUT.mkdir(parents=True, exist_ok=True)
sync_spec()
sync_mapping()
sync_std2()
sync_guide()
sync_releases()
print(f"synced spec, Rust mapping, std2 and releases pages from {SRC}")
