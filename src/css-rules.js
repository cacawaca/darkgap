import { contrast, formatRatio, rgbToOklch, toHex } from './color.js';
import { splitTop } from './css.js';
import { isGlobal } from './scopes.js';
import { dependsOn, toColor } from './theme.js';

const TEXT_NAME = /(^|-)(text|fg|foreground|ink|on|content|link|heading|title|label)(-|$)/i;
const SURFACE_NAME = /(^|-)(bg|background|surface|canvas|paper|card|popover|panel|sidebar|page|body|modal|header)(-|$)/i;
const NOT_A_ROLE = /(^|-)(border|line|outline|ring|shadow|overlay|chart|selection)(-|$)/i;
/** --gray-100, --white: raw colours that roles are made of. They are supposed to stay. */
const PRIMITIVE = /(^|-)(white|black)$|-\d{2,3}$/i;

function roleOf(name) {
  if (NOT_A_ROLE.test(name)) return null;
  if (TEXT_NAME.test(name)) return 'text';
  return SURFACE_NAME.test(name) ? 'surface' : null;
}

/** Background of the page in the overriding theme, if a variable or body rule tells it. */
export function pageColor(styles, theme) {
  for (const name of ['--background', '--bg', '--color-background', '--color-bg', '--bg-primary', '--bg-color', '--page-bg', '--surface', '--body-bg']) {
    const color = theme.base.has(name) || theme.changed.has(name) ? toColor(theme.resolve.override(`var(${name})`)) : null;
    if (color?.a === 1) return color;
  }
  for (const { entries } of styles) {
    for (const entry of entries.filter((e) => /^(body|html|:root|html body)$/.test(e.base) && e.theme === theme.override)) {
      const found = entry.rule.declarations.findLast((d) => /^background(-color)?$/.test(d.prop));
      const color = found && toColor(theme.resolve.override(found.value));
      if (color?.a === 1) return color;
    }
  }
  return null;
}

/** Would this colour be wrong in the overriding theme? Returns a reason or null. */
function clash(role, color, page, target) {
  if (color.a < 0.6) return null;
  const { l, c } = rgbToOklch(color);
  if (role === 'surface') {
    // A saturated yellow is light too, but it is an accent, not a page surface.
    if (target === 'dark' ? l > 0.82 && c < 0.1 : l < 0.35) return `stays ${target === 'dark' ? 'light' : 'dark'} (${toHex(color)})`;
    return null;
  }
  if (page) {
    const ratio = contrast(color, page);
    return ratio < 3 ? `${toHex(color)} on the ${target} background ${toHex(page)} is ${formatRatio(ratio)}:1` : null;
  }
  return (target === 'dark' ? l < 0.4 : l > 0.88) ? `stays ${target === 'dark' ? 'dark' : 'light'} (${toHex(color)})` : null;
}

/** Variables that have a value in the default theme only. */
export function checkVariables(styles, theme) {
  const { override, base, themed, resolve } = theme;
  if (!theme.changed.size) return [];
  const page = pageColor(styles, theme);
  const findings = [];
  for (const [name, def] of base) {
    if (themed.has(name)) continue;
    const color = toColor(resolve.base(`var(${name})`));
    if (!color || color.a === 0) continue;
    const plain = name.slice(2).replace(/^color-/, '');
    // Tailwind re-exports --x as --color-x; one report is enough.
    if (name.startsWith('--color-') && base.has(`--${plain}`)) continue;
    const role = PRIMITIVE.test(plain) ? null : roleOf(plain);
    const reason = role && !hasSteadyPartner(plain, base, themed) ? clash(role, color, page, override) : null;
    const at = { file: def.path, start: def.start, name };
    if (reason) findings.push({ ...at, rule: 'variable', message: `${name} has no ${override} value: ${reason}` });
    else if (!PRIMITIVE.test(plain)) findings.push({ ...at, rule: 'variable', note: true, message: `${name} is the same in both themes (${toHex(color)})` });
  }
  return findings;
}

/** --warning-foreground belongs on --warning. If neither changes, the pair is as readable as before. */
function hasSteadyPartner(plain, base, themed) {
  const partner = /^(.+)-(foreground|fg|text|content)$/.exec(plain)?.[1] ?? /^on-(.+)$/.exec(plain)?.[1];
  if (!partner) return false;
  const names = [`--${partner}`, `--color-${partner}`, `--${partner}-bg`, `--${partner}-background`].filter((n) => base.has(n));
  return names.length > 0 && names.every((n) => !themed.has(n));
}

/** The same theme written twice, for the system setting and for a switch: do both say the same? */
export function checkSync({ override, overrides: { media, selector } }) {
  if (!media.size || !selector.size) return [];
  const findings = [];
  const where = { media: `prefers-color-scheme: ${override}`, selector: `the ${override} theme selector` };
  const normal = (value) => value.toLowerCase().replace(/\s+/g, ' ');
  for (const [from, own, other, to] of [['media', media, selector, 'selector'], ['selector', selector, media, 'media']]) {
    for (const [name, def] of own) {
      const at = { file: def.path, start: def.start, name, rule: 'sync' };
      if (!other.has(name)) findings.push({ ...at, message: `${name} is set for ${where[from]}, but not for ${where[to]}` });
      else if (from === 'selector' && normal(def.value) !== normal(other.get(name).value)) {
        findings.push({ ...at, message: `${name} is ${def.value} here, but ${other.get(name).value} for ${where.media} (line ${other.get(name).line})` });
      }
    }
  }
  return findings;
}

export function checkColorScheme(styles, { override }) {
  const wanted = new RegExp(`color-scheme["']?\\s*[:=,][^;}]*\\b${override}\\b|colorScheme[^;\\n]*${override}|(?<![\\w-])scheme-(${override}|light-dark)\\b|name=["']color-scheme["'][^>]*${override}`, 'i');
  // @media (prefers-color-scheme: dark) is a question, not an answer.
  if (styles.some((s) => wanted.test(s.text.replace(/prefers-color-scheme/gi, '')))) return [];
  const themed = styles.flatMap((s) => s.entries).filter((e) => e.theme === override);
  const first = themed.find((e) => isGlobal(e.base)) ?? themed[0];
  if (!first) return [];
  return [{ file: first.path, start: first.rule.start, rule: 'color-scheme', message: `no "color-scheme: ${override}": scrollbars, form fields and the page before CSS loads keep the other theme` }];
}

// Small parts that are often white on purpose, and elements that only exist on paper.
const DECORATIVE = /::?(before|after|selection|marker|backdrop|-webkit-|-moz-)|thumb|knob|handle|(^|[.\s_-])dot|slider|spinner|indicator|toggle|switch|qr|print/i;

/** Literal light backgrounds and dark text in ordinary rules that the dark theme never overrides. */
export function checkRules(styles, theme) {
  if (theme.override !== 'dark') return [];
  const page = pageColor(styles, theme);
  const findings = [];
  for (const { path, entries } of styles) {
    const overridden = new Map();
    const backgrounds = new Map();
    for (const { base, theme: t, rule } of entries) {
      for (const { prop, value } of rule.declarations) {
        const family = /^background/.test(prop) ? 'background' : prop === 'color' ? 'color' : null;
        if (!family) continue;
        if (t === 'dark') overridden.set(`${family} ${base}`, true);
        else if (t === null && family === 'background' && !/^(none|transparent|inherit|initial|unset)$/i.test(value)) backgrounds.set(base, value);
      }
    }
    const seen = new Set();
    for (const { base, theme: t, condition, rule } of entries) {
      if (t !== null || /\bprint\b/.test(condition) || DECORATIVE.test(base) || seen.has(`${rule.start}`)) continue;
      const literal = (pattern) => {
        const decl = rule.declarations.findLast((d) => pattern.test(d.prop));
        const color = decl && !/(var|gradient|url|light-dark)\(/i.test(decl.value) ? splitTop(decl.value, ' ').map(toColor).find(Boolean) : null;
        return color ? { decl, color } : null;
      };
      const report = (found, reason) => {
        seen.add(`${rule.start}`);
        findings.push({ file: path, start: found.decl.start, rule: 'hard-coded', message: `${base} ${reason}` });
      };
      const background = literal(/^background(-color)?$/);
      if (background && !overridden.has(`background ${base}`)) {
        const reason = clash('surface', background.color, page, 'dark');
        if (reason) { report(background, `has a fixed background that ${reason}`); continue; }
      }
      const text = literal(/^color$/);
      if (!text || overridden.has(`color ${base}`) || sitsOnSteadyBackground(base, backgrounds, overridden, theme)) continue;
      const reason = clash('text', text.color, page, 'dark');
      if (reason) report(text, `has a fixed text colour: ${reason}`);
    }
  }
  return findings;
}

/** Dark text is fine on a yellow badge that stays yellow. Looks at the element, its classes and its ancestors in the selector. */
function sitsOnSteadyBackground(base, backgrounds, overridden, { themed }) {
  const gaps = [...base.matchAll(/\s*[ >+~]\s*(?![^([]*[)\]])/g)];
  const last = gaps.length ? base.slice(gaps.at(-1).index + gaps.at(-1)[0].length) : base;
  const keys = [base, base.replace(/:[\w-]+$/, ''), ...(last.match(/[.#][\w-]+/g) ?? []), ...gaps.reverse().map((gap) => base.slice(0, gap.index))];
  const nearest = keys.find((key) => backgrounds.has(key));
  return nearest !== undefined && !isGlobal(nearest) && !overridden.has(`background ${nearest}`) && !dependsOn(backgrounds.get(nearest), themed);
}
