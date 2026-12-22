#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { listFiles, readText } from '../src/files.js';
import { check } from '../src/index.js';

const USAGE = `darkgap - find what the dark theme forgot

Usage:
  darkgap [paths...]    check files and folders (default: the current folder)

Reads .css, <style> blocks in .html, .vue, .svelte and .astro, and Tailwind classes in those and in .jsx and .tsx.

Rules:
  variable      a CSS variable has a light value only, and it would clash
  sync          prefers-color-scheme and the theme switch define different things
  hard-coded    a light background or dark text written into a rule, with no dark override
  tailwind      bg-white, text-gray-900 and the like without a dark: partner
  color-scheme  the dark theme does not set color-scheme

Options:
  --only <rules>    comma-separated list of rules to run
  --all             also list variables that are simply the same in both themes
  --json            machine-readable output
  --help, --version

Put /* darkgap: same */ (or "darkgap: ignore") on the line, or on a comment line above it.

Exit codes: 0 no gaps or only one theme, 1 gaps found, 2 bad usage or unreadable input.
`;

const EXTENSIONS = new Set(['.css', '.pcss', '.html', '.htm', '.vue', '.svelte', '.astro', '.jsx', '.tsx']);
const RULES = ['variable', 'sync', 'hard-coded', 'tailwind', 'color-scheme'];

class UsageError extends Error {}

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      only: { type: 'string' }, all: { type: 'boolean' }, json: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' }, version: { type: 'boolean', short: 'v' },
    },
  });
  if (values.help) { process.stdout.write(USAGE); return 0; }
  if (values.version) {
    console.log(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version);
    return 0;
  }
  const rules = values.only?.split(',').map((r) => r.trim()) ?? RULES;
  const unknown = rules.find((r) => !RULES.includes(r));
  if (unknown !== undefined) throw new UsageError(`--only: unknown rule "${unknown}"`);
  const files = listFiles(positionals.length ? positionals : ['.'], EXTENSIONS).map((path) => ({ path, text: readText(path) }));
  if (!files.length) throw new UsageError('no .css, .html, .vue, .svelte, .astro, .jsx or .tsx files found');

  const { theme, findings: all } = check(files);
  const findings = all.filter((f) => rules.includes(f.rule) && (values.all || !f.note));
  const gaps = findings.filter((f) => !f.note);
  if (values.json) console.log(JSON.stringify({ theme, findings }, null, 2));
  else if (!theme) console.log(`No second theme found in ${files.length} file${files.length === 1 ? '' : 's'}, so there is nothing to compare.`);
  else printReport(findings, gaps, theme, all.filter((f) => f.note).length, values.all);
  return gaps.length ? 1 : 0;
}

function printReport(findings, gaps, theme, notes, all) {
  let file = null;
  for (const f of findings) {
    if (f.file !== file) console.log(`${file === null ? '' : '\n'}${file = f.file}`);
    console.log(`  ${String(f.line).padStart(4)}  ${(f.note ? 'note' : f.rule).padEnd(12)}  ${f.message}`);
  }
  if (findings.length) console.log('');
  const byRule = RULES.map((rule) => [rule, gaps.filter((f) => f.rule === rule).length]).filter(([, n]) => n).map(([rule, n]) => `${rule} ${n}`);
  console.log(gaps.length ? `${gaps.length} gap${gaps.length === 1 ? '' : 's'} in the ${theme} theme (${byRule.join(', ')}).` : `No gaps found in the ${theme} theme.`);
  if (notes && !all) console.log(`${notes} variable${notes === 1 ? ' is' : 's are'} the same in both themes and look${notes === 1 ? 's' : ''} intentional (--all lists them).`);
}

try {
  process.exitCode = main();
} catch (error) {
  process.exitCode = 2;
  if (error instanceof UsageError || error.code?.startsWith('ERR_PARSE_ARGS')) console.error(`${error.message}\n\n${USAGE}`);
  else if (error.syscall) console.error(`darkgap: ${error.code === 'ENOENT' ? `no such file or folder: ${error.path}` : error.message}`);
  else console.error(error);
}
