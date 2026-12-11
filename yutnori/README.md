# Yutnori Classic

**The Korean traditional board game as a self-contained HTML5 Canvas game.**
Two to four teams, a computer opponent in three strengths, English and Korean
wording, three board themes, synthesised sound — and not a single dependency.

Open `index.html` in any modern browser. That is the whole installation.

---

## What is Yutnori?

윷놀이 (yunnori / yut nori) is the board game Korean families play at Lunar New
Year and Chuseok. Four wooden sticks are thrown instead of dice, and each team
races four pieces around a 29-station board and back home. Landing exactly on a
corner opens a diagonal shortcut through the centre; landing on an opponent sends
that opponent back to the start; landing on your own piece stacks them into one
faster, riskier group.

The game is short (5–15 minutes), easy to teach in one sentence, and completely
unknown to most of your visitors — which makes it a strong fit for culture,
education and event sites.

## Highlights

- **Authentic rules engine** — 29 stations, entry by throw, corner shortcuts
  through the centre, stacking (업기), capture (잡기), extra throws for 윷/모 and
  for captures, optional back-do (빽도) with the marked stick, optional
  exact-finish variant.
- **Three computer strengths** — the hard player reads the real stick
  probabilities and avoids stations a 개 or 걸 can reach.
- **One to four human players** — play the computer, or pass one device around.
- **English and Korean** — full interface, board labels and how-to-play text in
  both languages, switchable at runtime; add a third language in one file.
- **Three board themes** — Hanji paper, Indigo night, Dancheong. Colours live in
  `assets/js/config.js` and in CSS variables.
- **Canvas rendering** — device-pixel-ratio aware, fluid layout, wood-textured
  sticks, animated throws, sliding pieces, flying captures.
- **No libraries, no build step, no network calls** — plain ES modules; ships
  offline; nothing to install, no CDN, no tracking.
- **Sound without audio files** — every effect is synthesised with the Web Audio
  API, so there is nothing to license and nothing extra to download.
- **Keyboard and screen-reader friendly** — space throws, 1–4 choose, H hints,
  N restarts; live status announcements; reduced-motion respected.
- **Tested** — 31 rule assertions and two full-game simulations run in the
  browser (`tests/rules-tests.html`) and from the command line
  (`tests/run-rules.py`).

## Files

```
index.html                 the game (open this)
assets/css/app.css         interface styles, three themes
assets/js/config.js        brand, seats, rules, themes, timing, links
assets/js/i18n.js          English + Korean strings
assets/js/rules.js         rules engine (pure functions, no DOM)
assets/js/ai.js            computer player
assets/js/render.js        canvas renderer
assets/js/game.js          turn driver (throws, animation, computer turns)
assets/js/audio.js         synthesised sound
assets/js/ui.js            interface wiring
assets/js/main.js          entry point
docs/index.html            this documentation as a web page
docs/board-map.md          station table (for developers)
tests/rules-tests.html     run the rule tests in a browser
tests/rules-tests.js       the assertions
tests/run-rules.py         same tests, headless with quickjs
tools/preview.py           screenshot / smoke helpers (Playwright, optional)
tools/pose.py              renders scripted positions for screenshots
tools/smoke.py             plays a whole game through the interface
```

## Getting started

1. Unzip and open `index.html` — double-clicking works, no server needed.
2. To host it, upload the folder to any static host (GitHub Pages, Netlify,
   S3, your own Apache/Nginx). There is no server-side code.

> ES modules are used, and browsers refuse to load modules from `file://` in
> some versions. If a double-click shows a blank board, serve the folder:
> `python3 -m http.server 8000` and visit `http://localhost:8000`.

## Make it yours

Everything below lives in `assets/js/config.js`; no build step, just reload.

```js
brand.name        // shown in the header and the browser tab
locale            // 'auto' | 'en' | 'ko'
players           // 2, 3 or 4 seats
seats[]           // name, Korean name and three colours per team
ai.seats[]        // true = that seat is played by the computer
ai.difficulty     // 'easy' | 'normal' | 'hard'
rules.backDo      // one marked stick: one step backwards
rules.exactFinish // a piece must stop exactly on the last station
rules.captureBonus// extra throws for a capture
rules.stickBias   // 0.5 = fair sticks; try 0.55 for a "wooden" bias
theme             // 'hanji' | 'indigo' | 'dancheong'
themes{}          // every colour the canvas draws with
timing{}          // throw, step, capture and thinking speed in milliseconds
links.author      // your site, shown in the footer when filled in
```

The interface already reads these values at start-up; there is nothing else to
wire. To drop the game into an existing page, copy the `.app` markup from
`index.html` (or only the `<section class="stage">` with the canvas) and load
`assets/js/main.js` as a module. `window.YutnoriGame` exposes the game, the
renderer and the translator for custom buttons.

### Adding a language

1. Copy the `en` block in `assets/js/i18n.js`, rename it (`ja`, `es`, …).
2. Translate the values; missing keys fall back to English.
3. Set `locale: 'ja'` in the config, or let visitors switch at runtime.

### Adjusting the board artwork

The board is drawn, not photographed. `NODES` in `assets/js/rules.js` holds the
normalised coordinates of the 29 stations, so moving a station moves both the
picture and the rules. Station radius, line weight and label placement are in
`render.js` (`drawBoard`, `drawLabels`).

## Rules implemented

| Rule | Default | Switch |
| --- | --- | --- |
| Do / Gae / Geol / Yut / Mo = 1 / 2 / 3 / 4 / 5 steps | on | fixed |
| Yut and Mo earn an extra throw | on | fixed |
| Capture sends every enemy piece on the station home | on | fixed |
| A capture earns an extra throw (bonuses add up) | on | `rules.captureBonus` |
| Stacking, stacks move as one unit | on | fixed |
| Stop exactly on Mo / Dwit-mo / Jji-mo to take the centre shortcut | on | fixed |
| From the centre a piece heads straight home | on | fixed |
| Passing the last station finishes a piece | on | `rules.exactFinish` |
| Back-do with the marked stick | on | `rules.backDo` |

See `docs/board-map.md` for the station table and the exact route model.

## Browser support

Chrome, Edge, Firefox and Safari, current and previous versions, desktop and
mobile. The game needs Canvas 2D, ES modules and Web Audio; it degrades
gracefully when audio is blocked (silent) or when the visitor prefers reduced
motion (animations collapse to instant moves).

## Credits and licence

All code, artwork and sound in this item were written for it. There are no
third-party libraries, fonts, images or audio files, no CDN requests and no
tracking. See `LICENSE-NOTICE.md`. Your rights to use, modify and redistribute
the item are defined by the licence you bought it under on Codester.

The rules follow the common Korean family ruleset; regional variations exist and
two of them are switchable above. "Yutnori Classic" is a product name, not an
official trademark of any organisation.
