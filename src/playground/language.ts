// Highlighting for the playground's editor: CodeMirror's C-like mode with the
// dialect's keywords and lifetimes.
import { HighlightStyle, StreamLanguage, syntaxHighlighting } from '@codemirror/language';
import { clike } from '@codemirror/legacy-modes/mode/clike';
import { tags } from '@lezer/highlight';

const words = (text: string) => Object.fromEntries(text.split(/\s+/).map((word) => [word, true]));

const mode = clike({
  name: 'safecpp',
  keywords: words(
    'alignas alignof auto break case catch class concept const consteval constexpr constinit ' +
      'const_cast continue co_await co_return co_yield decltype default delete do dynamic_cast ' +
      'else enum explicit extern final for friend goto if inline mutable namespace new noexcept ' +
      'operator override private protected public reinterpret_cast requires return sizeof static ' +
      'static_assert static_cast struct switch template this thread_local throw try typedef ' +
      'typename union using virtual volatile while ' +
      'safe unsafe choice match mut cpy rel drp interface impl self dyn where',
  ),
  types: words(
    'bool char char8_t char16_t char32_t double float int long short signed unsigned void wchar_t ' +
      'size_t int8_t int16_t int32_t int64_t uint8_t uint16_t uint32_t uint64_t',
  ),
  atoms: words('true false nullptr'),
  blockKeywords: words('case class do else for if struct switch try while choice interface match'),
  isIdentifierChar: /[\w$]/,
  hooks: {
    '#': (stream: { skipToEnd(): void; match(pattern: RegExp): unknown }) => {
      stream.match(/^\s*\w+(\s+(on|off)\s+\w+)?/);
      return 'meta';
    },
    '^': (stream: { match(pattern: RegExp): unknown }) => {
      stream.match(/^\/[A-Za-z_]\w*/);
      return 'modifier';
    },
  },
});

const style = HighlightStyle.define([
  { tag: tags.keyword, class: 'tok-keyword' },
  { tag: tags.modifier, class: 'tok-borrow' },
  { tag: [tags.typeName, tags.standard(tags.typeName)], class: 'tok-type' },
  { tag: tags.string, class: 'tok-string' },
  { tag: [tags.number, tags.atom, tags.bool], class: 'tok-number' },
  { tag: tags.comment, class: 'tok-comment' },
  { tag: tags.meta, class: 'tok-meta' },
]);

export const safecpp = [StreamLanguage.define(mode), syntaxHighlighting(style)];
