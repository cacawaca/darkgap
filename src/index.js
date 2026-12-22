import { checkColorScheme, checkRules, checkSync, checkVariables } from './css-rules.js';
import { checkTailwind, usesDarkVariant } from './tailwind.js';
import { readStyles, readTheme } from './theme.js';

/**
 * files: [{ path, text }]. Returns { theme: 'dark' | 'light' | null, findings: [{ file, line, rule, message, note? }] }.
 * `theme` is the one written as an override of the default; null means there is nothing to compare.
 */
export function check(files) {
  const styles = files.map(readStyles);
  // A page that defines its own :root is a project of its own; other files share their variables.
  const alone = styles.filter((s) => /\.html?$/i.test(s.path) && s.entries.some((e) => e.rule.declarations.some((d) => d.prop.startsWith('--')) || e.theme));
  const shared = styles.filter((s) => !alone.includes(s));
  const results = [shared, ...alone.map((s) => [s])].filter((group) => group.length).map(checkProject);
  const texts = new Map(files.map((f) => [f.path, f.text]));
  return {
    theme: results.map((r) => r.theme).find(Boolean) ?? null,
    findings: files.flatMap(({ path }) => withoutIgnored(texts.get(path), results.flatMap((r) => r.findings).filter((f) => f.file === path))),
  };
}

function checkProject(styles) {
  const theme = readTheme(styles);
  const tailwind = styles.some((s) => usesDarkVariant(s.text));
  if (!theme.override && !tailwind) return { theme: null, findings: [] };
  const findings = theme.override ? [
    ...checkVariables(styles, theme), ...checkSync(theme), ...checkRules(styles, theme), ...checkColorScheme(styles, theme),
  ] : [];
  if (tailwind || theme.override === 'dark') findings.push(...styles.flatMap(checkTailwind));
  return { theme: theme.override ?? 'dark', findings };
}

const IGNORE = /darkgap:\s*(same|ignore)\b(?!-file)/;
const COMMENT_LINE = /^\s*(\/\*|\/\/|<!--|\{\/\*)/;

/** Adds line numbers, sorts, and drops findings marked on their line or on a comment line above. */
function withoutIgnored(text, findings) {
  if (/darkgap:\s*ignore-file/.test(text)) return [];
  const lines = text.split('\n');
  let row = 0;
  let offset = 0;
  return findings.sort((x, y) => x.start - y.start).flatMap(({ start, ...finding }) => {
    while (row < lines.length - 1 && offset + lines[row].length < start) offset += lines[row++].length + 1;
    const above = lines[row - 1] ?? '';
    if (IGNORE.test(lines[row]) || (COMMENT_LINE.test(above) && IGNORE.test(above))) return [];
    return [{ ...finding, line: row + 1 }];
  });
}
