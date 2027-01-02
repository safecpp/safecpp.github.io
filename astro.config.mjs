// @ts-check
import { readFileSync } from 'node:fs';
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import starlightLinksValidator from 'starlight-links-validator';

// Adds Safe C++ keywords, borrows and lifetimes on top of Shiki's C++ grammar,
// so every ```cpp block on the site is highlighted as the dialect.
const safecppGrammar = JSON.parse(
  readFileSync(new URL('./src/grammars/safecpp.injection.json', import.meta.url), 'utf8'),
);

export default defineConfig({
  site: 'https://safecpp.github.io',
  integrations: [
    starlight({
      title: 'Safe C++',
      description: 'A memory-safe dialect of C++ with a borrow checker, implemented in Clang.',
      social: [
        { icon: 'github', label: 'GitHub', href: 'https://github.com/safecpp/llvm-project' },
      ],
      customCss: ['./src/styles/custom.css'],
      components: { Banner: './src/components/Banner.astro' },
      // Fails the build on a link to a page or heading that doesn't exist.
      plugins: [starlightLinksValidator()],
      expressiveCode: {
        shiki: { langs: [safecppGrammar] },
      },
      sidebar: [
        { label: 'Overview', link: '/' },
        {
          label: 'Start here',
          items: [
            'guides/setup',
            'guides/install',
            'guides/tour',
            'playground',
            'guides/examples',
            'guides/migrate',
            'guides/tools',
          ],
        },
        {
          label: 'std2',
          items: [
            { label: 'Overview', slug: 'std2' },
            {
              label: 'Containers',
              collapsed: true,
              items: [
                'std2/vector',
                'std2/deque',
                'std2/queues',
                'std2/map',
                'std2/flat-map',
                'std2/set',
                'std2/unordered',
                'std2/slice',
              ],
            },
            {
              label: 'Text and formatting',
              collapsed: true,
              items: ['std2/string', 'std2/string-view', 'std2/format'],
            },
            {
              label: 'Values and functions',
              collapsed: true,
              items: [
                'std2/optional',
                'std2/expected',
                'std2/function',
                'std2/utilities',
                'std2/numbers',
                'std2/random',
                'std2/interfaces',
              ],
            },
            {
              label: 'Ownership',
              collapsed: true,
              items: ['std2/box', 'std2/rc', 'std2/cells'],
            },
            {
              label: 'Iteration',
              collapsed: true,
              items: ['std2/iterator', 'std2/views', 'std2/iterator-functions', 'std2/generator'],
            },
            {
              label: 'Threads',
              collapsed: true,
              items: [
                'std2/thread',
                'std2/arc',
                'std2/mutex',
                'std2/atomic',
                'std2/channel',
                'std2/synchronization',
              ],
            },
            {
              label: 'Time, files and program',
              collapsed: true,
              items: ['std2/time', 'std2/dates', 'std2/file', 'std2/filesystem', 'std2/program'],
            },
            {
              label: 'Language and std',
              collapsed: true,
              items: ['std2/language-support', 'std2/interop'],
            },
            'std2/left-out',
          ],
        },
        {
          label: 'Reference',
          items: ['reference/spec', 'reference/std2', 'reference/rust-mapping'],
        },
        {
          label: 'Project',
          items: ['status', 'releases', 'faq', 'evidence', 'ai'],
        },
      ],
    }),
  ],
});
