// Loads the WebAssembly checker built by playground/build.sh. It is used by
// the worker in the browser and by playground/tests/ in Node.

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/**
 * Starts the checker.
 * @param {(options: object) => Promise<any>} createModule default export of checker.mjs
 * @param {WebAssembly.Module} wasm the compiled checker.wasm
 * @param {Record<string, string>} headers the contents of headers.json
 * @returns {Promise<(source: string, std: string) => any>} checks one source file.
 *   After it throws, the checker must be started again.
 */
export async function startChecker(createModule, wasm, headers) {
  const module = await createModule({
    instantiateWasm(imports, done) {
      WebAssembly.instantiate(wasm, imports).then((instance) => done(instance, wasm));
      return {};
    },
    print() {},
    printErr() {},
  });

  /** Copies text into the module, null-terminated. */
  const put = (text) => {
    const bytes = encoder.encode(text);
    const pointer = module._malloc(bytes.length + 1);
    module.HEAPU8.set(bytes, pointer);
    module.HEAPU8[pointer + bytes.length] = 0;
    return { pointer, size: bytes.length };
  };

  for (const [path, text] of Object.entries(headers)) {
    const name = put(path);
    const data = put(text);
    module._checker_add_header(name.pointer, data.pointer, data.size);
    module._free(name.pointer);
    module._free(data.pointer);
  }

  return (source, std) => {
    const code = put(source);
    const version = put(std);
    // The result pointer is unsigned, but arrives as a signed 32-bit number.
    const result = module._checker_check(code.pointer, code.size, version.pointer) >>> 0;
    const end = module.HEAPU8.indexOf(0, result);
    const json = decoder.decode(module.HEAPU8.subarray(result, end));
    module._free(code.pointer);
    module._free(version.pointer);
    return JSON.parse(json);
  };
}
