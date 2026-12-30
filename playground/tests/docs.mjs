// Checks the programs in the site's pages with the WebAssembly checker, so
// that a program copied from the site into the playground does what the page
// says. A program is a ```cpp block with '#feature on safety'; it must be
// accepted, unless the next block is the compiler's error output
// (```text with 'error:'), and then it must be refused. The specification is
// skipped: it has fragments, and programs that are wrong on purpose.
//
// Usage: node playground/tests/docs.mjs [-v]
import { globSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { zstdDecompressSync } from 'node:zlib';
import { startChecker } from '../../src/playground/checker.js';

const site = join(import.meta.dirname, '../..');
const built = join(site, 'public/playground');
const { default: createModule } = await import(join(built, 'checker.mjs'));
const wasm = new WebAssembly.Module(
  zstdDecompressSync(readFileSync(join(built, 'checker.wasm.zst'))),
);
const headers = JSON.parse(zstdDecompressSync(readFileSync(join(built, 'headers.json.zst'))));
const check = await startChecker(createModule, wasm, headers);

let programs = 0;
let failures = 0;
for (const file of globSync(join(site, 'src/content/docs/**/*.{md,mdx}')).sort()) {
  if (file.endsWith('reference/spec.md')) continue;
  const text = readFileSync(file, 'utf8');
  const blocks = [...text.matchAll(/^```(\w+)[^\n]*\n([\s\S]*?)^```$/gm)];
  blocks.forEach((block, i) => {
    const [, language, code = ''] = block;
    if (language !== 'cpp' || !/^#feature on safety/m.test(code)) return;
    const next = blocks[i + 1];
    const refused = next?.[1] === 'text' && /\berror:/.test(next[2] ?? '');
    const result = check(code, 'c++20');
    programs++;
    if (result.ok !== refused) return;
    failures++;
    const line = text.slice(0, block.index).split('\n').length;
    console.log(`${relative(site, file)}:${line}: ${refused ? 'accepted' : 'refused'}`);
    console.log(
      process.argv.includes('-v')
        ? result.text
        : `  ${result.diagnostics.find((d) => d.level === 'error')?.message ?? ''}`,
    );
  });
}
console.log(`${programs} programs, ${failures} failed`);
process.exit(failures || !programs ? 1 : 0);
