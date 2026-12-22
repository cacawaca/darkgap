const GRAY = 'slate|gray|zinc|neutral|stone';
const HUE = 'red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
/** Utilities that only make sense on a light page. */
const LIGHT_ONLY = [
  ['bg', new RegExp(`^bg-(white|(${GRAY})-(50|100|200)|(${HUE})-(50|100))$`)],
  ['text', new RegExp(`^text-(black|(${GRAY})-(700|800|900|950)|(${HUE})-(800|900|950))$`)],
  ['border', new RegExp(`^(border|divide)(-[trblxy])?-(${GRAY})-(100|200)$`)],
];
const FAMILY = {
  bg: /^bg-(?!(cover|contain|center|top|bottom|left|right|no-repeat|repeat|fixed|local|scroll|clip-|origin-|blend-))/,
  text: /^text-(?!(xs|sm|base|lg|\d?xl|left|center|right|justify|start|end|wrap|nowrap|balance|pretty|ellipsis|clip)$)/,
  border: /^(border|divide)(-[trblxy])?-(?!(\d|solid|dashed|dotted|none|collapse|separate)\b)/,
};

/** Names that usually change with the theme by themselves. Any other background, such as bg-brand, is taken as fixed. */
const THEMED_BACKGROUND = /^bg-(background|card|popover|muted|surface|canvas|page|base|sidebar|secondary|accent|transparent|none|inherit|current|\(|\[var)/;

/** hover:dark:bg-x/50 -> { variants: ['dark', 'hover'], utility: 'bg-x', faint } */
function parseClass(word) {
  const parts = word.replace(/^!|!$/g, '').split(/:(?![^[(]*[\])])/);
  const [utility, alpha] = parts.pop().split(/\/(?![^[(]*[\])])/);
  return { word, variants: parts.sort(), utility, faint: alpha !== undefined && parseFloat(alpha.replace(/^\[\.?/, '')) <= 50 };
}

export const usesDarkVariant = (text) => /(?<![\w-])dark:[\w[!-]/.test(text);

/** Pieces of source where classes belong together: an attribute, a className={...} expression, a cn(...) call, an @apply. */
function classGroups(text) {
  const groups = [];
  const covered = [];
  const add = (start, end) => {
    if (covered.some(([from, to]) => start >= from && end <= to)) return;
    covered.push([start, end]);
    groups.push({ start, text: text.slice(start, end) });
  };
  for (const m of text.matchAll(/(?<![\w-])(?:cn|clsx|cx|cva|tv|classNames|classnames|twMerge|twJoin)\(|(?<![\w:-])class(?:Name)?=(["'{])|:class="|@apply\s/g)) {
    const open = m.index + m[0].length;
    if (m[0].endsWith('(')) add(open, closing(text, open, '(', ')'));
    else if (m[1] === '{') add(open, closing(text, open, '{', '}'));
    else {
      const end = m[0].startsWith('@apply') ? /[;}]/ : m[1] === "'" ? /'/ : /"/;
      const length = text.slice(open).search(end);
      add(open, length < 0 ? text.length : open + length);
    }
  }
  return groups;
}

function closing(text, start, open, close) {
  let depth = 1;
  for (let i = start; i < text.length; i++) {
    if (text[i] === open) depth++;
    else if (text[i] === close && --depth === 0) return i;
  }
  return text.length;
}

/** Colour utilities without a dark: partner in the same group of classes. */
export function checkTailwind({ path, text }) {
  const findings = [];
  for (const group of classGroups(text)) {
    const classes = [...group.text.matchAll(/[^\s"'`{},]+/g)].map((m) => ({ ...parseClass(m[0]), start: group.start + m.index }));
    const hasPartner = (item, family) => classes.some((c) => c.variants.includes('dark') && FAMILY[family].test(c.utility)
      && c.variants.filter((v) => v !== 'dark').join() === item.variants.join());
    for (const item of classes) {
      if (item.variants.includes('dark') || item.variants.includes('print') || item.faint) continue;
      const family = LIGHT_ONLY.find(([, pattern]) => pattern.test(item.utility))?.[0];
      if (!family || hasPartner(item, family)) continue;
      // Dark text on a background that stays put is readable in both themes.
      const steady = classes.some((c) => FAMILY.bg.test(c.utility) && !THEMED_BACKGROUND.test(c.utility) && !c.faint && !hasPartner(c, 'bg')
        && (!c.variants.length || c.variants.join() === item.variants.join()));
      if (family !== 'bg' && steady) continue;
      const partner = [...item.variants, `${{ bg: 'bg', text: 'text', border: item.utility.startsWith('divide') ? 'divide' : 'border' }[family]}-...`].join(':');
      findings.push({ file: path, start: item.start, rule: 'tailwind', message: `${item.word} has no dark:${partner} next to it` });
    }
  }
  return findings;
}
