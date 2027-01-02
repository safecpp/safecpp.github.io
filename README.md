# safecpp.github.io

The website for Safe C++ for Clang, built with
[Starlight](https://starlight.astro.build/) (Astro) and published to GitHub
Pages by `.github/workflows/pages.yml` on every push to `main`.

## Preview locally

```sh
npm install
npm run dev          # http://localhost:4321, reloads on save
npm run build        # what CI runs; output in dist/
```

Commit `package-lock.json` after the first `npm install`: the publish
workflow installs from it.

## Pages

Pages are Markdown (or MDX) files under `src/content/docs/`; the file path is
the URL. The sidebar is set in `astro.config.mjs`.

| File | Page |
|---|---|
| `index.mdx` | Home: hero, the gallery of refused bugs, why a dialect |
| `guides/install.md` | Building the compiler, first program, flags |
| `guides/tour.md` | The language one piece at a time |
| `guides/examples.mdx` | C++ and Safe C++ side by side, covering every part of std2 |
| `guides/migrate.mdx` | From C++ to Safe C++ to Rust, step by step, with json11 as the worked example |
| `playground.mdx` | The compiler's checks in the browser; see [Playground](#playground) |
| `guides/tools.md` | clangd, clang-tidy, clang-format, the adapter kit |
| `reference/spec.md` | Generated from the project's `spec/draft.md` |
| `reference/std2.md` | Generated from the project's `spec/std2.md` |
| `reference/rust-mapping.md` | Generated from the project's `RUST_MAPPING.md` |
| `std2/*.md` | Generated from the project's `spec/std2-guide/`, with the examples of `test/docs/std2/` |
| `releases.md` | Generated from the fork's `SAFECXX_CHANGELOG.md` |
| `evidence.md` | Test suites, corpora, cross-checks, ported libraries |
| `testing.md` | How it is tested: the suites, Circle and Rust as oracles, std2's origin and tests |
| `ai.md` | How an AI coding agent was used to build the project |
| `faq.md` | Comparisons, how it works, using it |
| `status.md` | Known limitations and differences from the proposal |

The generated pages are edited in the project, not here. Refresh them with
`npm run sync-docs` (or `python3 sync-docs.py PROJECT_DIR`).

## Checks

`npm run verify` runs everything CI runs, in order:

| Script | Tool | Checks |
|---|---|---|
| `lint:code` | [Biome](https://biomejs.dev/) | Formatting and lint of the JS, TS, JSON, CSS and YAML files (`biome.json`) |
| `lint:md` | [markdownlint-cli2](https://github.com/DavidAnson/markdownlint-cli2) | The `.md` pages (`.markdownlint-cli2.jsonc`); MDX is skipped, as markdownlint can't parse it |
| `lint:spell` | [CSpell](https://cspell.org/) | Spelling of the pages' prose, British English (`cspell.json`; add project words to `words`) |
| `typecheck` | `astro check` | Types of the config and the content collections |
| `build` | Astro, with [starlight-links-validator](https://github.com/HiDeoo/starlight-links-validator) | Fails on a link to a page or heading that doesn't exist |

`npm run format` applies Biome's fixes and markdownlint's fixable rules.

The generated pages (`reference/`, `std2/` and `releases.md`) are skipped by the linters; fix
them in the project's sources and run `npm run sync-docs`.

CI: `.github/workflows/checks.yml` runs `lint`, `typecheck` and `build` on
every push and pull request. `.github/workflows/external-links.yml` checks
the links to other sites with [lychee](https://lychee.cli.rs/) once a week,
separately so that another site's outage doesn't fail a push.

## Playground

`/playground/` runs clang's frontend in the browser, as WebAssembly: the
parser, the type checks and the borrow checker, but no code generator. It
needs no server.

| Path | What it is |
|---|---|
| `playground/checker.cpp` | The checker: takes a source file, returns its errors as JSON |
| `playground/build.sh` | Builds everything in `public/playground/`, about 7 MB, and `src/playground/build-info.json`. `OPT=-Oz` makes the checker a quarter smaller and its checks a third slower |
| `playground/pack-headers.py` | Packs the headers without their comments, and has the native compiler check that their tokens are unchanged |
| `src/playground/` | The editor, the web worker and the example programs |

The built files are committed, because CI has no LLVM build to make them from.
Rebuild them after changing the compiler or std2:

```sh
bash playground/build.sh                 # needs the project's native build and ../emsdk
node playground/tests/examples.mjs       # the examples, and programs that exhaust the checker
node playground/tests/compare.mjs        # same errors as the native compiler, over the test suite
```

The build expects this directory inside the project directory; set `PROJECT`
and `EMSDK` if it is elsewhere.

## Highlighting

`src/grammars/safecpp.injection.json` is injected into Shiki's C++ grammar, so
every ```` ```cpp ```` block highlights the dialect's keywords (`safe`, `rel`,
`match`, ...), borrows (`^`), lifetimes (`/a`, `/(a)`), `=>` and `return?`.

## First publish

1. Create the repo `safecpp/safecpp.github.io` and push this directory to its
   `main` branch.
2. In the repo's Settings -> Pages, set Source to "GitHub Actions".
3. The site appears at <https://safecpp.github.io> once the workflow runs.
