# Station map

The engine and the renderer share one table, so this is the single source of
truth for the board. All ids are plain strings; coordinates are normalised to
0..1 with **y pointing down** (see `NODES` in `assets/js/rules.js`).

## The 29 stations

```
        o10 dwit-mo ───────────────────────── o5 mo
            │ ╲                              ╱ │
            │   n1 ╲                    e1 ╱   │
            │        n2 ╲          ╱  e2       │
            │              ╲   c ╱             │
            │              ╱   ╲               │
            │        w2 ╱         ╲  s1        │
            │   w1 ╱                  ╲ s2     │
        o15 jji-mo ───────────────────────── o0 cham-meogi
```

| Id | Name | Notes |
| --- | --- | --- |
| `o0` | 참먹이 cham-meogi | start and finish; pieces enter on `o1`, leave after `o0` |
| `o1`–`o4` | – | four stations on the right side |
| `o5` | 모 mo | first shortcut corner |
| `o6`–`o9` | – | top side |
| `o10` | 뒷모 dwit-mo | second shortcut corner |
| `o11`–`o14` | – | left side |
| `o15` | 찌모 jji-mo | third shortcut corner |
| `o16`–`o19` | – | bottom side |
| `e1`,`e2` | – | east half of the 모 diagonal |
| `n1`,`n2` | – | north half of the 뒷모 diagonal |
| `w1`,`w2` | – | west half of the 찌모 diagonal |
| `s1`,`s2` | – | exit half: centre to home |
| `c` | 방 bang | the centre, where the diagonals meet |

## Routes

* **Around the square:** `o0 → o1 → … → o19 → o0 → HOME`.
* **Shortcut from a corner:** a piece that *stops* on `o5`, `o10` or `o15` may
  take its diagonal on the next move: `o5 → e1 → e2 → c → s1 → s2 → HOME`
  (six steps; the same six from `o10` and `o15`). Round the square from `o5`
  takes sixteen.
* **From the centre:** every diagonal route leaves through `s1`, `s2` and then
  home. A piece on `c` is three steps from finishing.
* **Passing a corner** never opens the shortcut; only stopping on it does.
* **Back-do** walks the same graph backwards: `o1 → YARD`, `c →` the last node
  of the half it came through, and so on.

## Distances to home

| From | Shortcut | Around |
| --- | --- | --- |
| `o5` mo | 6 | 16 |
| `o10` dwit-mo | 6 | 11 |
| `o15` jji-mo | 6 | 6 |
| `c` centre | 3 | – |
| `o0` cham-meogi | 1 | 1 |

`distanceToHome(node)` in `rules.js` returns the shorter of the two routes.

## Throw probabilities (four fair sticks)

| Result | Sticks flat | Steps | Odds |
| --- | --- | --- | --- |
| 도 do | 1 (not the marked stick) | 1 | 3/16 |
| 빽도 back-do | 1 (the marked stick only) | −1 | 1/16 |
| 개 gae | 2 | 2 | 6/16 |
| 걸 geol | 3 | 3 | 4/16 |
| 윷 yut | 4 | 4 (+1 throw) | 1/16 |
| 모 mo | 0 | 5 (+1 throw) | 1/16 |

`rules.stickBias` changes the chance one stick lands flat side up (default 0.5).
Real sticks are slightly biased towards the rounded side; 0.55 is a good
"wooden" setting.
