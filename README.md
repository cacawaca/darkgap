# darkgap

![darkgap: What your dark theme forgot](docs/cover.svg)

**You switch to the dark theme, and one card stays white, a heading disappears, and the scrollbar is from another world.**

[Русская версия](README.ru.md)

A dark theme is usually added after the light one, and new code keeps forgetting it. darkgap compares the two themes in your source and lists what was left behind.

```console
$ npx github:cacawaca/darkgap src
src/Card.tsx
     2  tailwind      text-zinc-900 has no dark:text-... next to it
     2  tailwind      hover:bg-zinc-50 has no dark:hover:bg-... next to it
     5  tailwind      border-gray-200 has no dark:border-... next to it

src/page.css
     1  hard-coded    .panel has a fixed background that stays light (#ffffff)
     2  hard-coded    .note has a fixed text colour: #333333 on the dark background #0f1115 is 1.50:1
     5  hard-coded    .tip has a fixed text colour: #1f2937 on the dark background #0f1115 is 1.29:1

src/theme.css
     4  variable      --card has no dark value: stays light (#ffffff)
     6  variable      --heading has no dark value: #0b0c0f on the dark background #0f1115 is 1.04:1
    13  color-scheme  no "color-scheme: dark": scrollbars, form fields and the page before CSS loads keep the other theme
    15  sync          --surface is #1a1d24 here, but #16181d for prefers-color-scheme: dark (line 13)
    15  sync          --border is set for the dark theme selector, but not for prefers-color-scheme: dark

11 gaps in the dark theme (variable 2, sync 2, hard-coded 3, tailwind 3, color-scheme 1).
3 variables are the same in both themes and look intentional (--all lists them).
```

No configuration, no dependencies, no network. Your files are never changed.

## Usage

Needs Node.js 20 or newer.

```bash
npx github:cacawaca/darkgap src
```

It reads `.css`, `<style>` blocks in `.html`, `.vue`, `.svelte` and `.astro`, and Tailwind classes in those files and in `.jsx` and `.tsx`.

## Rules

| Rule | What it reports | What it leaves alone |
| :- | :- | :- |
| `variable` | a surface or text variable with a light value only, when that value clashes with the dark page | accents like `--brand`, raw palettes like `--gray-100`, pairs where both halves stay (`--warning` and `--warning-foreground`), aliases of variables that do change |
| `sync` | `prefers-color-scheme` and the theme switch (`.dark`, `[data-theme=dark]`) define different variables or values | projects with only one of the two |
| `hard-coded` | a light background or dark text written into a rule that no dark rule overrides | dark text on a badge that keeps its own colour, gradients, `::before`, toggle knobs, print styles |
| `tailwind` | `bg-white`, `text-gray-900`, `border-gray-200` and the like without a `dark:` partner, also for each `hover:` | `bg-yellow-300 text-black`, translucent `bg-white/10`; classes in one `cn(...)` or `className={...}` count together |
| `color-scheme` | the dark theme never sets `color-scheme`, so the browser draws its own parts light | |

Dark themes are recognised in `@media (prefers-color-scheme: dark)`, `.dark`, `.theme-dark`, `[data-theme="dark"]`, `[data-bs-theme=dark]` and similar, `@variant dark` and `light-dark()`. If the site is dark by default and the light theme is the override, variables are compared the other way round.

## Options

| Option | Effect |
| :- | :- |
| `/* darkgap: same */` | on the line or on a comment line above: this is meant to be the same (`darkgap: ignore` works too) |
| `darkgap: ignore-file` | skip the file |
| `--only variable,sync` | run only these rules |
| `--all` | also list variables that are the same in both themes and look intentional |
| `--json` | machine-readable output |

Exit codes: 0 no gaps or only one theme, 1 gaps found, 2 bad usage or unreadable input.

## Limits

- It reads source, not the page. A white panel inside a section that is always light on purpose will be reported; mark it.
- What a variable is for is guessed from its name (`--card`, `--text-muted`, `--heading`). A colour with a name that says nothing is only listed by `--all`.
- Rules are matched by selector: `.dark .panel` covers `.panel`, but an override written for a different selector of the same element is not seen.
- For sites that are dark by default, only variables, `sync` and `color-scheme` are checked.
- Images, SVG files, inline styles, Sass and Less are not checked.
- "No gaps found" does not mean the dark theme looks good. Look at it.

<!-- family -->
## More tools

Small, no dependencies, one job each.

| | |
| :- | :- |
| **Saving tokens** | [bigreads](https://github.com/cacawaca/bigreads) · [cachebreak](https://github.com/cacawaca/cachebreak) · [codeskim](https://github.com/cacawaca/codeskim) · [ctxbill](https://github.com/cacawaca/ctxbill) · [jsonslim](https://github.com/cacawaca/jsonslim) · [schemabrief](https://github.com/cacawaca/schemabrief) · [abbench](https://github.com/cacawaca/abbench) |
| **Design** | [a11ypeek](https://github.com/cacawaca/a11ypeek) · [contrastfix](https://github.com/cacawaca/contrastfix) · [design-direction](https://github.com/cacawaca/design-direction) · [huekit](https://github.com/cacawaca/huekit) · [offgrid](https://github.com/cacawaca/offgrid) · [sloplook](https://github.com/cacawaca/sloplook) · [spriteproof](https://github.com/cacawaca/spriteproof) |
| **Safety** | [hiddenink](https://github.com/cacawaca/hiddenink) · [redactpipe](https://github.com/cacawaca/redactpipe) · [skillguard](https://github.com/cacawaca/skillguard) · [staylane](https://github.com/cacawaca/staylane) |
| **Code and agents** | [shiftbook](https://github.com/cacawaca/shiftbook) · [agentsync](https://github.com/cacawaca/agentsync) · [diffdesk](https://github.com/cacawaca/diffdesk) · [envgap](https://github.com/cacawaca/envgap) · [ghostimport](https://github.com/cacawaca/ghostimport) · [handoff](https://github.com/cacawaca/handoff) · [lazyscan](https://github.com/cacawaca/lazyscan) · [realapi](https://github.com/cacawaca/realapi) · [truexit](https://github.com/cacawaca/truexit) · [winwise](https://github.com/cacawaca/winwise) |
| **Building AI apps** | [anytoken](https://github.com/cacawaca/anytoken) · [fakellm](https://github.com/cacawaca/fakellm) · [jsonmend](https://github.com/cacawaca/jsonmend) · [mcpcheck](https://github.com/cacawaca/mcpcheck) · [mdchunk](https://github.com/cacawaca/mdchunk) · [minieval](https://github.com/cacawaca/minieval) · [sturdyfetch](https://github.com/cacawaca/sturdyfetch) |
| **Text and data** | [csvpeek](https://github.com/cacawaca/csvpeek) · [deslop](https://github.com/cacawaca/deslop) · [i18ngap](https://github.com/cacawaca/i18ngap) · [keepaccents](https://github.com/cacawaca/keepaccents) · [readmeproof](https://github.com/cacawaca/readmeproof) · [texttraps](https://github.com/cacawaca/texttraps) · [srtcheck](https://github.com/cacawaca/srtcheck) |
<!-- /family -->

## License

MIT
