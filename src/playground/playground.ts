// The playground page: an editor whose program is checked as it changes.
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { bracketMatching, indentUnit } from '@codemirror/language';
import { lintGutter, type Diagnostic as Marker, setDiagnostics } from '@codemirror/lint';
import { EditorState, type Text } from '@codemirror/state';
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightSpecialChars,
  keymap,
  lineNumbers,
} from '@codemirror/view';
import { safecpp } from './language';
import { decode, encode } from './share';
import type { Check, Diagnostic, Load, Reply, Result } from './worker';

const CHECK_DELAY = 500; // ms without typing before a check
const CHECK_LIMIT = 30_000; // ms before a check is stopped

const examples = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>('./examples/*.cpp', { eager: true, query: '?raw', import: 'default' }),
  ).map(([path, text]) => [path.replace(/^.*\/|\.cpp$/g, ''), text]),
);

function find<T extends Element>(root: Element, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`playground: no ${selector}`);
  return element;
}

/** Converts the checker's byte offsets into positions in the document. */
function positions(source: string): (byte: number) => number {
  // biome-ignore lint/suspicious/noControlCharactersInRegex: the ASCII range
  if (/^[\x00-\x7f]*$/.test(source)) return (byte) => Math.min(byte, source.length);
  const bytes = new TextEncoder().encode(source);
  const decoder = new TextDecoder();
  return (byte) => decoder.decode(bytes.subarray(0, byte)).length;
}

/** The editor's markers: one for each error or warning, with its notes. */
function markers(result: Result, doc: Text): Marker[] {
  const at = positions(doc.toString());
  const found: Marker[] = [];
  for (let i = 0; i < result.diagnostics.length; ) {
    const main = result.diagnostics[i++];
    if (!main) break;
    const notes: Diagnostic[] = [];
    for (let next = result.diagnostics[i]; next?.level === 'note'; next = result.diagnostics[++i])
      notes.push(next);
    // An error in a header is marked where the program led to it.
    const place = [main, ...notes].find((d) => d.begin !== undefined);
    const from = at(place?.begin ?? 0);
    const lines = notes.map((n) => (n.line && !n.file ? `line ${n.line}: ` : '') + n.message);
    found.push({
      from,
      to: Math.max(from, at(place?.end ?? 0)),
      severity: main.level === 'warning' ? 'warning' : 'error',
      message: [main.message, ...lines].join('\n'),
      actions: [main, ...notes]
        .filter((d) => d.edits)
        .slice(0, 3)
        .map((d) => ({
          name: 'Apply fix',
          apply(view) {
            // The offsets are only right for the program that was checked.
            if (!view.state.doc.eq(doc)) return;
            view.dispatch({
              changes: (d.edits ?? []).map((e) => ({
                from: at(e.begin),
                to: at(e.end),
                insert: e.text,
              })),
            });
          },
        })),
    });
  }
  return found.sort((a, b) => a.from - b.from);
}

/** Shows the compiler's output, with a link at each place in the program. */
function render(output: HTMLElement, text: string, goTo: (line: number, column: number) => void) {
  output.replaceChildren();
  for (const line of text.split('\n')) {
    const row = document.createElement('span');
    const parts = line.match(/^(.+?):(\d+):(\d+): (error|fatal error|warning|note): (.*)$/);
    if (parts) {
      const [, file = '', row_ = '', column = '', level = '', message = ''] = parts;
      row.className = `level-${level.replace('fatal ', '')}`;
      const label = `${file.replace(/^\/(resource\/include|include\/c\+\+\/v1|include)?\/?/, '')}:${row_}:${column}`;
      if (file === '/example.cpp') {
        const link = document.createElement('button');
        link.type = 'button';
        link.textContent = label;
        link.addEventListener('click', () => goTo(Number(row_), Number(column)));
        row.append(link);
      } else {
        row.append(label);
      }
      const strong = document.createElement('strong');
      strong.textContent = `${level}: `;
      row.append(' ', strong, message);
    } else {
      row.textContent = line;
      if (/^\s*\d* \|/.test(line)) row.className = 'snippet';
    }
    output.append(row, '\n');
  }
}

export async function startPlayground(root: HTMLElement) {
  const status = find<HTMLElement>(root, '[data-status]');
  const output = find<HTMLElement>(root, '[data-output]');
  const progress = find<HTMLProgressElement>(root, 'progress');
  const example = find<HTMLSelectElement>(root, '[data-example]');
  const std = find<HTMLSelectElement>(root, '[data-std]');
  const share = find<HTMLButtonElement>(root, '[data-share]');
  const base = root.dataset.base ?? '/playground/';

  const say = (text: string, state: 'busy' | 'ok' | 'bad') => {
    status.textContent = text;
    status.dataset.state = state;
  };

  let source = examples.hello ?? '';
  const shared = new URLSearchParams(location.hash.slice(1));
  const code = shared.get('code');
  if (code) {
    try {
      source = await decode(code);
      example.value = '';
    } catch {
      output.textContent = 'The program in this link is damaged, so an example is shown instead.';
    }
  }
  const wanted = shared.get('std');
  if (wanted && Array.from(std.options, (o) => o.value).includes(wanted)) std.value = wanted;

  let worker: Worker;
  let ready = false;
  let id = 0;
  let running: { id: number; doc: Text; limit: number } | undefined;
  let waiting = false;
  let timer = 0;

  const view = new EditorView({
    parent: find(root, '[data-editor]'),
    state: EditorState.create({
      doc: source,
      extensions: [
        lineNumbers(),
        lintGutter(),
        highlightSpecialChars(),
        history(),
        drawSelection(),
        highlightActiveLine(),
        bracketMatching(),
        indentUnit.of('  '),
        safecpp,
        keymap.of([
          {
            key: 'Mod-Enter',
            run() {
              checkNow();
              return true;
            },
          },
          ...defaultKeymap,
          ...historyKeymap,
          indentWithTab,
        ]),
        EditorView.contentAttributes.of({
          'aria-label': 'Safe C++ program. Press Escape then Tab to leave the editor.',
        }),
        EditorView.updateListener.of((update) => {
          if (!update.docChanged) return;
          clearTimeout(timer);
          timer = window.setTimeout(checkNow, CHECK_DELAY);
        }),
      ],
    }),
  });

  const goTo = (line: number, column: number) => {
    const doc = view.state.doc;
    const target = doc.line(Math.min(line, doc.lines));
    const position = Math.min(target.from + positions(target.text)(column - 1), target.to);
    view.dispatch({ selection: { anchor: position }, scrollIntoView: true });
    view.focus();
  };

  function checkNow() {
    clearTimeout(timer);
    if (!ready) return;
    if (running) {
      waiting = true;
      return;
    }
    const doc = view.state.doc;
    const limit = window.setTimeout(() => {
      running = undefined;
      waiting = false;
      output.textContent = `The check was stopped after ${CHECK_LIMIT / 1000} seconds.`;
      worker.terminate();
      startWorker(false);
    }, CHECK_LIMIT);
    running = { id: ++id, doc, limit };
    say('Checking…', 'busy');
    const message: Check = { type: 'check', id, source: doc.toString(), std: std.value };
    worker.postMessage(message);
  }

  function finish(show: (doc: Text) => void) {
    if (!running) return;
    clearTimeout(running.limit);
    const { doc } = running;
    running = undefined;
    show(doc);
    if (waiting) {
      waiting = false;
      checkNow();
    }
  }

  function showResult(result: Result, ms: number, doc: Text) {
    const count = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;
    const seconds = `${(ms / 1000).toFixed(1)} s`;
    const warnings = result.warnings ? `, ${count(result.warnings, 'warning')}` : '';
    if (result.ok) say(`Accepted${warnings} (${seconds})`, 'ok');
    else say(`Refused: ${count(result.errors, 'error')}${warnings} (${seconds})`, 'bad');
    if (result.text) render(output, result.text, goTo);
    else output.textContent = 'No errors.';
    // The markers belong to the program that was checked. After an edit, the
    // check that follows sets them.
    if (view.state.doc.eq(doc)) view.dispatch(setDiagnostics(view.state, markers(result, doc)));
  }

  function startWorker(checkFirst: boolean) {
    ready = false;
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      switch (data.type) {
        case 'progress': {
          const mb = (n: number) => (n / 1e6).toFixed(1);
          progress.hidden = false;
          progress.value = data.loaded / data.total;
          say(`Downloading the checker: ${mb(data.loaded)} of ${mb(data.total)} MB`, 'busy');
          break;
        }
        case 'starting':
          progress.hidden = true;
          say('Starting the checker…', 'busy');
          break;
        case 'ready':
          ready = true;
          if (checkFirst) checkNow();
          else say('Stopped. Edit the program to check it again.', 'bad');
          break;
        case 'failed':
          progress.hidden = true;
          say('The checker could not be loaded', 'bad');
          output.textContent = `${data.message}\nReload the page to try again.`;
          break;
        case 'result':
          if (data.id === running?.id) finish((doc) => showResult(data.result, data.ms, doc));
          break;
        case 'crashed':
          if (data.id === running?.id)
            finish(() => {
              // The parser and template instantiation recurse, and a browser
              // gives them less stack than the compiler has.
              const deep = data.message.startsWith('RangeError');
              say(deep ? 'Nested too deeply' : 'The checker crashed', 'bad');
              output.textContent = deep
                ? "This program nests or recurses too deeply for the browser's stack."
                : `This program crashed the checker, which is a bug in it.\n${data.message}`;
              view.dispatch(setDiagnostics(view.state, []));
            });
          break;
      }
    };
    worker.onerror = () => {
      progress.hidden = true;
      say('The checker could not be started', 'bad');
    };
    const message: Load = { type: 'load', base: new URL(base, location.href).href };
    worker.postMessage(message);
  }

  example.addEventListener('change', () => {
    const text = examples[example.value];
    if (text === undefined) return;
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });
    checkNow();
  });
  std.addEventListener('change', checkNow);
  share.addEventListener('click', async () => {
    const fragment = new URLSearchParams({
      code: await encode(view.state.doc.toString()),
      std: std.value,
    });
    window.history.replaceState(null, '', `#${fragment}`);
    let said = 'Link is in the address bar';
    try {
      await navigator.clipboard.writeText(location.href);
      said = 'Link copied';
    } catch {
      // The browser refused access to the clipboard.
    }
    const label = share.textContent;
    share.textContent = said;
    setTimeout(() => {
      share.textContent = label;
    }, 2000);
  });

  say('Loading…', 'busy');
  startWorker(true);
}
