# darkgap

![darkgap: что забыли в тёмной теме](docs/cover.svg)

**Включаете тёмную тему: одна карточка осталась белой, заголовок исчез, а полоса прокрутки будто с другого сайта.**

[English version](README.md)

Тёмную тему обычно добавляют после светлой, и новый код о ней постоянно забывает. darkgap сравнивает две темы прямо в исходниках и показывает, что пропущено.

```console
$ npx github:cacawaca/darkgap src
src/Card.tsx
     2  tailwind      hover:bg-zinc-50 has no dark:hover:bg-... next to it

src/page.css
     1  hard-coded    .panel has a fixed background that stays light (#ffffff)
     2  hard-coded    .note has a fixed text colour: #333333 on the dark background #0f1115 is 1.50:1

src/theme.css
     6  variable      --heading has no dark value: #0b0c0f on the dark background #0f1115 is 1.04:1
    13  color-scheme  no "color-scheme: dark": scrollbars, form fields and the page before CSS loads keep the other theme
    15  sync          --surface is #1a1d24 here, but #16181d for prefers-color-scheme: dark (line 13)
```

(Вывод сокращён, полный есть в английской версии.) Настройка не нужна, зависимостей нет, в сеть программа не ходит и ваши файлы не меняет.

## Запуск

Нужен Node.js 20 или новее.

```bash
npx github:cacawaca/darkgap src
```

Читаются `.css`, блоки `<style>` в `.html`, `.vue`, `.svelte` и `.astro`, а также классы Tailwind в этих файлах и в `.jsx`, `.tsx`.

## Правила

| Правило | О чём сообщает | Что не трогает |
| :- | :- | :- |
| `variable` | у переменной фона или текста есть только светлое значение, и на тёмной странице оно не годится | акценты вроде `--brand`, сырую палитру вроде `--gray-100`, пары, где не меняются обе половины (`--warning` и `--warning-foreground`), ссылки на переменные, которые меняются |
| `sync` | `prefers-color-scheme` и переключатель темы (`.dark`, `[data-theme=dark]`) задают разные переменные или значения | проекты, где есть только что-то одно |
| `hard-coded` | светлый фон или тёмный текст вписан прямо в правило, и тёмная тема его не меняет | тёмный текст на плашке со своим цветом, градиенты, `::before`, ползунки переключателей, стили для печати |
| `tailwind` | `bg-white`, `text-gray-900`, `border-gray-200` и подобные без пары `dark:`, отдельно для каждого `hover:` | `bg-yellow-300 text-black`, полупрозрачный `bg-white/10`; классы внутри одного `cn(...)` или `className={...}` считаются вместе |
| `color-scheme` | тёмная тема не задаёт `color-scheme`, и браузер рисует свои элементы светлыми | |

Тёмная тема распознаётся в `@media (prefers-color-scheme: dark)`, `.dark`, `.theme-dark`, `[data-theme="dark"]`, `[data-bs-theme=dark]` и похожих, в `@variant dark` и `light-dark()`. Если сайт тёмный по умолчанию, а переопределяется светлая тема, переменные сравниваются в обратную сторону.

## Параметры

| Параметр | Что делает |
| :- | :- |
| `/* darkgap: same */` | на строке или в комментарии над ней: так задумано (`darkgap: ignore` тоже работает) |
| `darkgap: ignore-file` | пропустить файл |
| `--only variable,sync` | запустить только эти правила |
| `--all` | показать и переменные, которые одинаковы в обеих темах, похоже, намеренно |
| `--json` | вывод для программ |

Коды возврата: 0 пропусков нет или тема одна, 1 есть пропуски, 2 неверный вызов или файл не читается.

## Ограничения

- Читаются исходники, а не страница. Белая панель внутри блока, который всегда светлый намеренно, попадёт в отчёт. Отметьте её комментарием.
- Назначение переменной угадывается по имени (`--card`, `--text-muted`, `--heading`). Цвет, чьё имя ни о чём не говорит, виден только с `--all`.
- Правила сопоставляются по селектору: `.dark .panel` покрывает `.panel`, а переопределение через другой селектор того же элемента не заметно.
- У сайтов, тёмных по умолчанию, проверяются только переменные, `sync` и `color-scheme`.
- Картинки, файлы SVG, атрибуты `style`, Sass и Less не проверяются.
- «No gaps found» не значит, что тёмная тема хороша. Посмотрите на неё сами.

<!-- family -->
## Другие инструменты

Маленькие, без зависимостей, каждый делает одно дело.

| | |
| :- | :- |
| **Экономия токенов** | [bigreads](https://github.com/cacawaca/bigreads) · [cachebreak](https://github.com/cacawaca/cachebreak) · [codeskim](https://github.com/cacawaca/codeskim) · [ctxbill](https://github.com/cacawaca/ctxbill) · [jsonslim](https://github.com/cacawaca/jsonslim) · [schemabrief](https://github.com/cacawaca/schemabrief) · [abbench](https://github.com/cacawaca/abbench) |
| **Дизайн** | [a11ypeek](https://github.com/cacawaca/a11ypeek) · [contrastfix](https://github.com/cacawaca/contrastfix) · [design-direction](https://github.com/cacawaca/design-direction) · [huekit](https://github.com/cacawaca/huekit) · [offgrid](https://github.com/cacawaca/offgrid) · [sloplook](https://github.com/cacawaca/sloplook) · [spriteproof](https://github.com/cacawaca/spriteproof) |
| **Безопасность** | [hiddenink](https://github.com/cacawaca/hiddenink) · [redactpipe](https://github.com/cacawaca/redactpipe) · [skillguard](https://github.com/cacawaca/skillguard) · [staylane](https://github.com/cacawaca/staylane) |
| **Код и агенты** | [shiftbook](https://github.com/cacawaca/shiftbook) · [agentsync](https://github.com/cacawaca/agentsync) · [diffdesk](https://github.com/cacawaca/diffdesk) · [envgap](https://github.com/cacawaca/envgap) · [ghostimport](https://github.com/cacawaca/ghostimport) · [handoff](https://github.com/cacawaca/handoff) · [lazyscan](https://github.com/cacawaca/lazyscan) · [realapi](https://github.com/cacawaca/realapi) · [truexit](https://github.com/cacawaca/truexit) · [winwise](https://github.com/cacawaca/winwise) |
| **Разработка ИИ-приложений** | [anytoken](https://github.com/cacawaca/anytoken) · [fakellm](https://github.com/cacawaca/fakellm) · [jsonmend](https://github.com/cacawaca/jsonmend) · [mcpcheck](https://github.com/cacawaca/mcpcheck) · [mdchunk](https://github.com/cacawaca/mdchunk) · [minieval](https://github.com/cacawaca/minieval) · [sturdyfetch](https://github.com/cacawaca/sturdyfetch) |
| **Тексты и данные** | [csvpeek](https://github.com/cacawaca/csvpeek) · [deslop](https://github.com/cacawaca/deslop) · [i18ngap](https://github.com/cacawaca/i18ngap) · [keepaccents](https://github.com/cacawaca/keepaccents) · [readmeproof](https://github.com/cacawaca/readmeproof) · [texttraps](https://github.com/cacawaca/texttraps) · [srtcheck](https://github.com/cacawaca/srtcheck) |
<!-- /family -->

Лицензия: MIT
