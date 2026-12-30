// Compares the WebAssembly checker with the native compiler: both check every
// .cpp file of the project's test suite, and must print the same text.
//
// Usage: node playground/tests/compare.mjs [--jobs N] [FILE...]
// Run it after test/tools/build-clang.sh and playground/build.sh have been run
// on the same sources.
import { spawnSync } from 'node:child_process';
import { globSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { zstdDecompressSync } from 'node:zlib';
import { startChecker } from '../../src/playground/checker.js';

const here = dirname(fileURLToPath(import.meta.url));
const project = resolve(here, '../../..');
const built = join(here, '../../public/playground');
const root = join(project, 'build/playground/root');
const clang = join(project, 'build/llvm-clang/bin/clang');

// The arguments in checker.cpp, with the headers under `root`.
const nativeArgs = (std) => [
  ...['-cc1', '-triple', 'wasm64-unknown-emscripten', '-fsyntax-only'],
  ...['-main-file-name', 'example.cpp', '-resource-dir', `${root}/resource`],
  ...['compat', 'c++/v1'].flatMap((d) => ['-internal-isystem', `${root}/include/${d}`]),
  ...['-internal-isystem', `${root}/resource/include`, '-internal-isystem', `${root}/include`],
  ...[`-std=${std}`, '-fdeprecated-macro', '-ferror-limit', '19'],
  ...['-fgnuc-version=4.2.1', '-fno-implicit-modules', '-fskip-odr-check-in-gmf'],
  ...['-fcxx-exceptions', '-fexceptions', '-x', 'c++'],
];

if (isMainThread) {
  const args = process.argv.slice(2);
  const jobs = args[0] === '--jobs' ? Number(args.splice(0, 2)[1]) : 8;
  const files = args.length
    ? args.map((f) => resolve(f))
    : globSync('test/**/*.cpp', { cwd: project }).map((f) => join(project, f));
  const headers = JSON.parse(zstdDecompressSync(readFileSync(join(built, 'headers.json.zst'))));
  rmSync(root, { recursive: true, force: true });
  for (const [path, text] of Object.entries(headers)) {
    mkdirSync(dirname(root + path), { recursive: true });
    writeFileSync(root + path, text);
  }
  const wasm = new WebAssembly.Module(
    zstdDecompressSync(readFileSync(join(built, 'checker.wasm.zst'))),
  );
  const shared = { files, headers, wasm, next: new Int32Array(new SharedArrayBuffer(4)) };
  const totals = { same: 0, withErrors: 0, different: 0, crashed: 0, ms: 0, nativeMs: 0 };
  await Promise.all(
    Array.from({ length: Math.min(jobs, files.length) }, (_, id) => {
      const worker = new Worker(new URL(import.meta.url), { workerData: { ...shared, id } });
      worker.on('message', (m) => {
        totals[m.outcome]++;
        if (m.outcome === 'same' && !m.ok) totals.withErrors++;
        totals.ms += m.ms;
        totals.nativeMs += m.nativeMs;
        if (m.outcome !== 'same') console.log(`${m.outcome}: ${m.file}\n${m.detail}`);
      });
      return new Promise((done, failed) => {
        worker.on('exit', done);
        worker.on('error', failed);
      });
    }),
  );
  console.log(
    `${files.length} files: ${totals.same} same (${totals.withErrors} with errors), ` +
      `${totals.different} different, ${totals.crashed} crashed; mean time ` +
      `${Math.round(totals.ms / files.length)} ms, native ${Math.round(totals.nativeMs / files.length)} ms`,
  );
  process.exit(totals.same === files.length && files.length > 0 ? 0 : 1);
} else {
  const { files, headers, wasm, next, id } = workerData;
  const { default: createModule } = await import(join(built, 'checker.mjs'));
  const start = () => startChecker(createModule, wasm, headers);
  let check = await start();
  // The native compiler sees the source under the name the checker uses.
  const dir = join(project, `build/playground/compare-${id}`);
  mkdirSync(dir, { recursive: true });
  for (;;) {
    const i = Atomics.add(next, 0, 1);
    if (i >= files.length) break;
    const source = readFileSync(files[i], 'utf8');
    const std = source.match(/RUN:.*-std=(c\+\+\d\d)/)?.[1] ?? 'c++20';
    writeFileSync(join(dir, 'example.cpp'), source);
    const t0 = performance.now();
    const native = spawnSync(clang, [...nativeArgs(std), join(dir, 'example.cpp')], {
      encoding: 'utf8',
      maxBuffer: 1 << 28,
    });
    const nativeMs = performance.now() - t0;
    const expected = native.stderr.replaceAll(root, '').replaceAll(`${dir}/`, '/');
    const report = { file: files[i].slice(project.length + 1), nativeMs, ms: 0 };
    const t1 = performance.now();
    try {
      const result = check(source, std);
      report.ms = performance.now() - t1;
      report.ok = result.ok;
      report.outcome = result.text === expected ? 'same' : 'different';
      if (report.outcome === 'different') {
        const [a, b] = [expected.split('\n'), result.text.split('\n')];
        const line = a.findIndex((text, n) => text !== b[n]);
        report.detail = `  native: ${a[line]}\n  wasm:   ${b[line]}`;
      }
    } catch (error) {
      report.outcome = 'crashed';
      report.detail = `  native exit ${native.status ?? native.signal}, wasm: ${error}`;
      check = await start();
    }
    parentPort.postMessage(report);
  }
}
