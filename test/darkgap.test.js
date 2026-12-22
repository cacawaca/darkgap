import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../src/index.js';

const DARK = ':root { color-scheme: light dark; --bg: #fff; --text: #111 } .dark { --bg: #0f1115; --text: #eee }\n';
const run = (text, path = 'a.css') => check([{ path, text }]);
/** "rule first-word-of-message" for every finding that is not a note */
const gaps = (text, path) => run(text, path).findings.filter((f) => !f.note).map((f) => `${f.rule} ${f.message.split(' ')[0]}`);

test('variables without a dark value', () => {
  assert.deepEqual(gaps(`${DARK}:root { --card: #fff; --heading: #0b0c0f }`), ['variable --card', 'variable --heading']);
  const [finding] = run(`${DARK}:root {\n  --card: #fff }`).findings;
  assert.equal(finding.line, 3);
  assert.match(finding.message, /stays light \(#ffffff\)/);
});

test('variables that may stay the same', () => {
  for (const css of [
    ':root { --brand: #2b72e5; --radius: 8px; --white: #fff; --gray-100: #f3f4f6; --shadow-text: #000 }', // accents, sizes, raw palette
    ':root { --card: var(--bg); --heading: var(--text) }', // follow a variable that changes
    ':root { --warning: #facc15; --warning-foreground: #1c1917; --on-gold: #111; --gold: #fc0 }', // both halves of a pair stay
    ':root { --card: light-dark(#fff, #111) }', ':root { --tooltip-bg: rgb(255 255 255 / 10%) }',
    ':root { --card: #fff; /* darkgap: same */ }', ':root {\n/* darkgap: same */\n--card: #fff }', ':root { --bg-image: url(x.png) }',
  ]) assert.deepEqual(gaps(DARK + css), [], css);
  assert.deepEqual(run(`${DARK}:root { --brand: #2b72e5 }`).findings.map((f) => f.note), [true]);
});

test('an alias of a raw palette colour is a gap, once', () => {
  assert.deepEqual(gaps(`${DARK}:root { --white: #fff; --card: var(--white) } @theme inline { --color-card: var(--card) }`), ['variable --card']);
  assert.deepEqual(gaps(':root { color-scheme: dark; --background: 0 0% 100%; --card: 0 0% 100% } .dark { --background: 240 10% 4% }'), ['variable --card']);
});

test('all ways to write a dark theme count', () => {
  for (const dark of ['.dark { --bg: #000 }', '[data-theme="dark"] { --bg: #000 }', 'html.theme-dark { --bg: #000 }', '@media (prefers-color-scheme: dark) { :root { --bg: #000 } }', '@media (prefers-color-scheme: dark) { :root:not([data-theme="light"], .light) { --bg: #000 } }']) {
    const css = `:root { color-scheme: light dark; --bg: #fff; --card: #fff } ${dark}`;
    assert.deepEqual(gaps(css), ['variable --card'], dark);
    assert.deepEqual(gaps(css.replace('--bg: #000', '--bg: #000; --card: #111')), [], dark);
  }
});

test('the system setting and the switch must agree', () => {
  const css = (media, selector) => `:root { color-scheme: light dark; --a: 1; --b: 2 } @media (prefers-color-scheme: dark) { :root { ${media} } } .dark { ${selector} }`;
  assert.deepEqual(gaps(css('--a: #000; --b: 1', '--b: 1; --a: #000')), []);
  assert.deepEqual(gaps(css('--a: RGB(0  0 0)', '--a: rgb(0 0 0)')), []);
  assert.deepEqual(gaps(css('--a: 3', '--a: 4')), ['sync --a']);
  assert.deepEqual(gaps(css('--a: 3; --b: 1', '--a: 3')), ['sync --b']);
  // One of them only switches color-scheme: there is nothing to compare.
  assert.deepEqual(gaps(css('color-scheme: dark', '--a: 4')), []);
});

test('hard-coded colours in rules', () => {
  for (const [css, expected] of [
    ['.a { background: #fff }', ['hard-coded .a']], ['.a { background: #f8f9fb no-repeat; color: #111 }', ['hard-coded .a']], ['.a { color: #333 }', ['hard-coded .a']],
    ['.a { background: var(--bg); color: #222 }', ['hard-coded .a']], ['body { background: white }', ['hard-coded body']],
  ]) assert.deepEqual(gaps(DARK + css), expected, css);
  for (const css of [
    '.a { background: #fff } .dark .a { background: #111 }', '.a { color: #222 } @media (prefers-color-scheme: dark) { .a { color: #ddd } }', '.a { background: #facc15; color: #111 }',
    '.a { background: linear-gradient(#fff, #eee); color: #111 }', '.a { color: #fff; background: #2b72e5 }', '.b { background: #fc0 } .b .icon { color: #111 } .b.big { color: #222 } .b:hover { color: #000 }',
    '.a::before { background: #fff }', '.switch-thumb { background: #fff }', '@media print { .a { background: #fff; color: #000 } }', '.a { background: rgb(255 255 255 / 10%) }',
    '.a { background: var(--card, #fff) }', '.light .a { background: #fff }', '.a { background: light-dark(#fff, #111) }', '.a { background: #fff /* darkgap: ignore */ }', '.a { border-color: #eee }',
  ]) assert.deepEqual(gaps(DARK + css), [], css);
});

test('color-scheme', () => {
  const css = ':root { --bg: #fff } .dark { --bg: #000 }';
  assert.deepEqual(gaps(css), ['color-scheme no']);
  assert.deepEqual(gaps(css.replace('.dark {', '.dark { color-scheme: dark;')), []);
  assert.deepEqual(gaps(css.replace(':root {', ':root { color-scheme: light;')), ['color-scheme no']);
  assert.deepEqual(gaps(':root { --bg: #fff } @media (prefers-color-scheme: dark) { :root { --bg: #000 } }'), ['color-scheme no']);
  assert.deepEqual(check([{ path: 'a.css', text: css }, { path: 'b.html', text: '<meta name="color-scheme" content="light dark">' }]).findings, []);
});

test('Tailwind classes', () => {
  const classes = (text) => run(`<p className="dark:p-1" /><p className="${text}" />`, 'a.tsx').findings.map((f) => f.message.split(' ')[0]);
  for (const [text, expected] of [
    ['bg-white', ['bg-white']], ['bg-white dark:bg-black', []], ['bg-white hover:bg-gray-50 dark:bg-black', ['hover:bg-gray-50']],
    ['bg-white dark:bg-black hover:bg-gray-50 dark:hover:bg-gray-800', []], ['hover:bg-gray-50 hover:dark:bg-gray-800', []],
    ['text-gray-900', ['text-gray-900']], ['text-gray-900 dark:text-lg', ['text-gray-900']], ['bg-yellow-300 text-black', []], ['bg-brand text-black', []], ['bg-card text-gray-900', ['text-gray-900']],
    ['bg-white text-gray-900', ['bg-white']], ['bg-white dark:bg-black text-gray-900', ['text-gray-900']], ['bg-white/10 text-white', []], ['bg-gray-900 text-gray-500', []],
    ['border border-gray-200', ['border-gray-200']], ['border-gray-200 dark:border-white/10', []], ['print:bg-white md:text-black', ['md:text-black']], ['bg-background text-foreground', []],
  ]) assert.deepEqual(classes(text), expected, text);
});

test('Tailwind: classes joined in one expression belong together', () => {
  assert.deepEqual(gaps("<p className={cn('bg-white', on && 'dark:bg-black')} />", 'a.tsx'), []);
  assert.deepEqual(gaps("const b = cva('text-black', { variants: { a: 'dark:text-white' } });", 'a.tsx'), []);
  assert.deepEqual(gaps('<p className="bg-white" /><p className="dark:bg-black" />', 'a.tsx'), ['tailwind bg-white']);
  assert.deepEqual(gaps('.btn { @apply bg-white; } .x { @apply bg-white dark:bg-black; }'), ['tailwind bg-white']);
  // A project without dark: classes and without a dark theme has only one theme.
  assert.equal(run('<p className="bg-white" />', 'a.tsx').theme, null);
  assert.deepEqual(gaps('const text = "the bg-white class"; // dark:bg-black', 'a.tsx'), []);
});

test('a site that is dark by default is checked the other way round', () => {
  const css = ':root { color-scheme: dark light; --bg: #0b0b0c; --panel: #17181a; --text: #eee; --title: #fff } [data-theme=light] { --bg: #fff; --text: #111 }';
  assert.equal(run(css).theme, 'light');
  assert.deepEqual(gaps(css), ['variable --panel', 'variable --title']);
});

test('one theme only: nothing to compare', () => {
  assert.deepEqual(run(':root { --bg: #fff } .a { background: #fff }'), { theme: null, findings: [] });
});

test('separate pages do not share variables, components do', () => {
  const page = '<style>:root { --card: #fff }</style>';
  assert.deepEqual(check([{ path: 'a.css', text: DARK }, { path: 'b.html', text: page }]).findings, []);
  const vue = '<template/>\r\n<style>\r\n.a { background: #fff }\r\n</style>';
  assert.deepEqual(check([{ path: 'a.css', text: DARK }, { path: 'b.vue', text: vue }]).findings.map((f) => [f.file, f.line]), [['b.vue', 3]]);
});
