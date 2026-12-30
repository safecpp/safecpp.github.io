// Checks the playground's examples with the WebAssembly checker: one whose
// first line says "Refused" must have an error, and be accepted after the fix
// its comment gives; the others must be accepted. Also checks that programs
// written to exhaust the checker end with an error or an exception, and that it
// works again afterwards.
//
// Usage: node playground/tests/examples.mjs
import { globSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { decompress } from 'fzstd';
import { startChecker } from '../../src/playground/checker.js';

const site = join(import.meta.dirname, '../..');
const built = join(site, 'public/playground');
const { default: createModule } = await import(join(built, 'checker.mjs'));
// Unpacked with fzstd, as the page does.
const unpack = (name) => decompress(readFileSync(join(built, name)));
const wasm = new WebAssembly.Module(unpack('checker.wasm.zst'));
const headers = JSON.parse(new TextDecoder().decode(unpack('headers.json.zst')));
const start = () => startChecker(createModule, wasm, headers);

const fixes = {
  'use-after-move': [['t = rel s', 't = cpy s']],
  'invalidated-borrow': [
    [
      '  mut v.push_back(2);\n  std2::println(*first);',
      '  std2::println(*first);\n  mut v.push_back(2);',
    ],
  ],
  'dangling-return': [
    ['auto answer() safe -> const int^/static', 'int answer() safe'],
    ['return ^const n', 'return n'],
    ['return *answer()', 'return answer()'],
  ],
  lifetimes: [
    ['longer/(a, b)', 'longer/(a)'],
    ['^/b y', '^/a y'],
  ],
  'unsafe-call': [['return read(p);', 'unsafe { return read(p); }']],
  threads: [['std2::rc<int>', 'std2::arc<int>']],
};

let failures = 0;
const expect = (name, ok, text = '') => {
  console.log(`${ok ? 'ok' : 'FAILED'}: ${name}`);
  if (!ok) {
    failures++;
    console.log(text);
  }
};

let check = await start();
for (const file of globSync(join(site, 'src/playground/examples/*.cpp')).sort()) {
  const name = basename(file, '.cpp');
  const source = readFileSync(file, 'utf8');
  const refused = source.startsWith('// Refused');
  for (const std of ['c++20', 'c++23', 'c++26']) {
    const result = check(source, std);
    expect(
      `${name} is ${refused ? 'refused' : 'accepted'} in ${std}`,
      result.ok !== refused,
      result.text,
    );
  }
  if (!refused) continue;
  let fixed = source;
  for (const [from, to] of fixes[name] ?? []) fixed = fixed.replaceAll(from, to);
  const result = check(fixed, 'c++20');
  expect(`${name} is accepted when fixed`, fixed !== source && result.ok, result.text);
}

const hello = readFileSync(join(site, 'src/playground/examples/hello.cpp'), 'utf8');
const hard = {
  'no source': '',
  'text that is not ASCII': 'int é = "日本";',
  'a missing header': '#include <nothing.h>',
  'a header that includes itself': '#include "/example.cpp"',
  'deeply nested parentheses': `int x = ${'('.repeat(1e5)}1`,
  'a long chain of operators': `int x = 1${'+1'.repeat(5e4)};`,
  'nested blocks': `void f() ${'{'.repeat(5e4)}`,
  'endless template recursion':
    'template <int N> struct S { static const int v = S<N + 1>::v; }; int x = S<0>::v;',
  'endless constant evaluation': 'constexpr int f() { for (;;) ; } static_assert(f());',
};
for (const [name, source] of Object.entries(hard)) {
  let outcome;
  try {
    const result = check(source, 'c++20');
    outcome = result.ok ? 'accepted' : `refused: ${result.diagnostics[0]?.message}`;
  } catch (error) {
    outcome = `stopped: ${error}`;
    check = await start();
  }
  expect(`${name} (${outcome.slice(0, 90)})`, check(hello, 'c++20').ok);
}

// The checker keeps the compiled start of a program for the next one. What it
// reports must not depend on that: each program gives the same text when it is
// checked again, and a header that is missing is reported every time.
const std2 = '#feature on safety\n#include <std2.h>\n';
const starts = {
  'a missing header after std2': [
    `${std2}#include <nothing.h>\nint main() {}\n`,
    /nothing\.h. file not found/,
  ],
  'a missing header before std2': [
    `#include <nothing.h>\n${std2}int main() {}\n`,
    /nothing\.h. file not found/,
  ],
  'an #error before the code': [`${std2}#error stop here\nint main() {}\n`, /stop here/],
  'an error after std2': [`${std2}int main() { return x; }\n`, /undeclared identifier .x./],
};
for (const [name, [source, message]] of Object.entries(starts)) {
  const first = check(source, 'c++20');
  check(hello, 'c++20');
  const again = check(source, 'c++20');
  expect(
    `${name} is reported, twice alike`,
    !first.ok && message.test(first.text) && first.text === again.text,
    `${first.text}\n---\n${again.text}`,
  );
}

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
