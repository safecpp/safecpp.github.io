// The playground's web worker: downloads the checker, then checks the source
// files the page sends. A check that never ends is stopped by the page, which
// terminates the worker.
import { decompress } from 'fzstd';
import build from './build-info.json';
import { startChecker } from './checker.js';

export type Load = { type: 'load'; base: string };
export type Check = { type: 'check'; id: number; source: string; std: string };
export type Reply =
  | { type: 'progress'; loaded: number; total: number }
  | { type: 'starting' }
  | { type: 'ready' }
  | { type: 'failed'; message: string }
  | { type: 'result'; id: number; ms: number; result: Result }
  | { type: 'crashed'; id: number; message: string };

export type Edit = { begin: number; end: number; text: string };
export type Diagnostic = {
  level: 'error' | 'warning' | 'note';
  message: string;
  line?: number;
  column?: number;
  /** Set when the diagnostic is in a header. */
  file?: string;
  /** What to underline, in bytes from the start of the source. */
  begin?: number;
  end?: number;
  edits?: Edit[];
};
export type Result = {
  ok: boolean;
  errors: number;
  warnings: number;
  text: string;
  diagnostics: Diagnostic[];
};

const reply = (message: Reply) => postMessage(message);

let start: () => Promise<(source: string, std: string) => Result>;
let check: ((source: string, std: string) => Result) | undefined;

/** Downloads a Zstandard file and unpacks it, reporting the bytes as they arrive. */
async function download(url: string, onBytes: (count: number) => void): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`${url}: ${response.status}`);
  const count = new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
    transform(chunk, controller) {
      onBytes(chunk.length);
      controller.enqueue(chunk);
    },
  });
  const bytes = new Uint8Array(await new Response(response.body.pipeThrough(count)).arrayBuffer());
  // A server may send a .zst file with 'Content-Encoding: zstd', and then the
  // browser has unpacked it already. A Zstandard file starts with these bytes.
  const magic = [0x28, 0xb5, 0x2f, 0xfd];
  if (!magic.every((byte, index) => bytes[index] === byte)) return bytes.buffer;
  // Browsers don't all unpack Zstandard themselves, so fzstd does it.
  const unpacked = decompress(bytes);
  const whole = unpacked.byteOffset === 0 && unpacked.byteLength === unpacked.buffer.byteLength;
  return (whole ? unpacked.buffer : unpacked.slice().buffer) as ArrayBuffer;
}

async function load(base: string) {
  // The version keeps a browser from combining files of different builds.
  const url = (name: string) => `${base}${name}?v=${build.version}`;
  let loaded = 0;
  const onBytes = (count: number) => {
    loaded = Math.min(loaded + count, build.size);
    reply({ type: 'progress', loaded, total: build.size });
  };
  const [{ default: createModule }, wasm, headers] = await Promise.all([
    import(/* @vite-ignore */ url('checker.mjs')),
    download(url('checker.wasm.zst'), onBytes),
    download(url('headers.json.zst'), onBytes),
  ]);
  reply({ type: 'starting' });
  const module = await WebAssembly.compile(wasm);
  const texts = JSON.parse(new TextDecoder().decode(headers));
  start = () => startChecker(createModule, module, texts);
  check = await start();
}

/** Makes the checker compile std2 once, which it keeps for the checks to come. */
function warmUp() {
  try {
    check?.('#feature on safety\n#include <std2.h>\nint main() {}\n', 'c++20');
  } catch {
    check = undefined;
  }
}

addEventListener('message', async ({ data }: MessageEvent<Load | Check>) => {
  if (data.type === 'load') {
    try {
      await load(data.base);
      reply({ type: 'ready' });
    } catch (error) {
      reply({ type: 'failed', message: String(error) });
      return;
    }
    warmUp();
    return;
  }
  const begin = performance.now();
  try {
    check ??= await start();
    const result = check(data.source, data.std);
    reply({ type: 'result', id: data.id, ms: performance.now() - begin, result });
  } catch (error) {
    // The module's memory can't be trusted after a crash.
    check = undefined;
    reply({ type: 'crashed', id: data.id, message: String(error) });
  }
});
