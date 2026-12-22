import { parseColor } from './color.js';
import { createResolver, flattenRules, onlyStyleBlocks, parseCss } from './css.js';
import { describeRule, isGlobal } from './scopes.js';

const OTHER = { dark: 'light', light: 'dark' };

/** Parse the CSS of a file into entries: one per selector, with the theme and mechanism it belongs to. */
export function readStyles({ path, text }) {
  const isCss = /\.p?css$/i.test(path);
  const css = isCss ? text : /\.(html?|vue|svelte|astro)$/i.test(path) ? onlyStyleBlocks(text) : '';
  const sheet = parseCss(css);
  const entries = flattenRules(sheet).flatMap((rule) => describeRule(rule).map((entry) => ({
    ...entry, path, order: rule.start, mechanism: entry.theme === null ? null : entry.viaMedia ? 'media' : 'selector',
  })));
  return { path, text, css, entries, lineAt: sheet.lineAt };
}

/**
 * Collect the variables of a project. `override` is the theme that is written as a change of the default one:
 * usually dark, but light when the site is dark by default. Null when there is only one theme.
 */
export function readTheme(styles) {
  const maps = { base: new Map(), dark: { media: new Map(), selector: new Map() }, light: { media: new Map(), selector: new Map() } };
  let touches = { dark: 0, light: 0 };
  for (const { entries, path, lineAt } of styles) {
    for (const { base, theme, condition, mechanism, rule } of entries) {
      if (theme === 'dark' || theme === 'light') touches[theme] += rule.declarations.length;
      if (!isGlobal(base) || condition || (theme !== null && !maps[theme])) continue;
      const target = theme === null ? maps.base : maps[theme][mechanism];
      for (const decl of rule.declarations) {
        if (decl.prop.startsWith('--')) target.set(decl.prop, { value: decl.value, path, line: lineAt(decl.start), start: decl.start });
      }
    }
  }
  const usesLightDark = styles.some((s) => /(?<![\w-])light-dark\(/i.test(s.css));
  const override = touches.dark || usesLightDark ? 'dark' : touches.light ? 'light' : null;
  const base = new Map(maps.base);
  if (override) {
    // [data-theme=light] { --bg: #fff } next to a dark block, without :root, is the default theme too.
    for (const map of Object.values(maps[OTHER[override]])) for (const [name, def] of map) if (!base.has(name)) base.set(name, def);
  }
  const overrides = override ? maps[override] : { media: new Map(), selector: new Map() };
  const changed = new Map([...overrides.media, ...overrides.selector]);
  return { override, base, overrides, changed, themed: themedNames(base, changed), resolve: {
    base: createResolver((name) => base.get(name)?.value),
    override: createResolver((name) => (changed.get(name) ?? base.get(name))?.value),
  } };
}

/** Names whose value differs between the themes, directly or through another variable. */
function themedNames(base, changed) {
  const themed = new Set(changed.keys());
  for (const [name, { value }] of base) if (/light-dark\(/i.test(value)) themed.add(name);
  for (let size = -1; size !== themed.size; ) {
    size = themed.size;
    for (const [name, { value }] of base) if (dependsOn(value, themed)) themed.add(name);
  }
  return themed;
}

export const dependsOn = (value, names) => [...value.matchAll(/(?<![\w-])var\(\s*(--[^\s,)]+)/gi)].some((m) => names.has(m[1]));

/** A variable value as a colour; also bare "220 9% 46%" triplets used as hsl(var(--x)). */
export function toColor(value) {
  if (value === null || value === undefined) return null;
  return parseColor(/^[\d.]+(deg)?\s+[\d.]+%\s+[\d.]+%$/.test(value) ? `hsl(${value})` : value);
}
