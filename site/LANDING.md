# Landing: five art directions

The landing has 8 sections: hero, actions (label "Product"), privacy, assets, how ("How it works"), verify, build,
footer. Each section has **five proposals**. Proposal N of every section belongs to **direction N**, so "Whole page 3"
in the switcher shows a coherent landing in direction 3, and the client can also mix.

**The landing speaks the app's visual language, in all five directions.** The directions differ in layout, story and
motion, never in look. Concretely, reuse what the app pages already use (read `assets/app.css` and `src/pages/*.html`):
- surfaces: the app's `.box` (20px radius, the soft `--card-top` to `--white` shade, the 1px line), fields like `.fld`
  (12px radius, `--field`, the glyph texture of the live app, the dashed outline for a private value), `.rows` for
  label and value lines, `.seg` and `.box-tabs` for switches, `.btn-signal` / `.btn-ink` / `.btn-line` buttons;
- drawings: art is rendered in characters like the app's menu art and empty states (`window.TacitAscii`: `post()` to
  turn any canvas or WebGL frame into glyphs, `data-ascii="flow|mark|hatch|micro"`), never as smooth airbrushed
  graphics, photos or 3D renders shown as is;
- type: the app's scale and weights (Schibsted Grotesk 500 to 600 for titles, tight; IBM Plex Mono for amounts);
- colour: Graphite surfaces in clear steps, orange only for what is yours or the main action.
Someone moving from the landing into `#/portfolio` or `#/swap` must feel it is the same product.

The theme is fixed: the live app's **Graphite** palette and faces (see `assets/tokens.css`, BRIEF.md "Tokens"). Dark
is the default; the light theme must keep working, so use the CSS variables (`--paper`, `--white`, `--field`,
`--raise`, `--ink`, `--ink-2`, `--ink-3`, `--line`, `--signal` and the night set), never hard-coded greys. The orange
`--signal` is the only accent. Fonts: Schibsted Grotesk (words, `var(--sans)`), IBM Plex Mono (amounts, ids, code,
`var(--mono)`). The logo is Tacit's own ring with an orange t (markup in `src/page.html`, the `.mark` SVG).

## The five directions

1. **Product first.** The product is the hero: the app's own boxes (swap, bridge, send) shown large, working, typing
   their own amounts, next to a strong left-aligned headline. Sections show the product doing each thing, with live
   public data where it exists. References: Linear, Stripe, Mercury. Motion answers what the UI does.
2. **Security print.** Banknote craft: guilloché rosettes and security tint drawn in WebGL (raw, no library), the seal
   as the memorable thing. Art lives in "windows" and bands with no text on them; text sits on solid sheets. Ink and
   orange only, flat surfaces. References: banknote and passport design, Stripe Press.
3. **One note, two chains.** A scroll story: one note (a coin, drawn in WebGL or canvas, 3D feel) moves from Bitcoin
   to Ethereum and back; sections are pinned scenes with the drawing in a sticky panel and the text in its own column.
   References: Apple product pages, lusion.co, igloo.inc. Scroll drives the drawing, never fades text in.
4. **Swiss ledger.** Typography and grid only: very large type, a strict 12-column grid, hairline rules, tables and
   ledgers, flat orange blocks as the only colour fields. No illustration. References: Vercel, Swiss posters,
   Experimental Jetset. The client liked an earlier "Read the papers" treatment of Build (the whitepapers shown as light
   paper sheets); this direction may bring that idea back in its own style.
5. **Live network.** An instrument built on public live data: the Bitcoin chain as a moving strip of blocks
   (mempool.space), the fee rate, TAC and BTC prices, farm rates from tacit.finance's public API; Tacit notes ride in
   the blocks with their amounts sealed. Dense, precise, mono-forward, calm motion. References: Bloomberg terminal
   done with taste, mempool.space, Vercel's dashboard.

6. **Arcium** (shown by that name in the switcher). The layout of https://www.arcium.com/ : how its hero and
   sections place their boxes, panels, columns and media, their proportions, rhythm and spacing. Only the layout:
   everything else is ours (Graphite, ASCII art, our type, our content). Never copy its text, images, logo or colours.
7. **Zama** (shown by that name in the switcher). The same idea with the layout of https://www.zama.org/ .

Each direction must look clearly different from the others at first glance. The names Arcium and Zama appear only in
the switcher, never in the page itself.

## Files

- Section variant N: `src/sections/<key>/v<N>.html`, optional `v<N>.css`, `v<N>.js`.
- Shared code for direction N only: `src/directions/d<N>.css` and `d<N>.js` (loaded before the sections' scripts).
- `v<N>.html` holds exactly one root: `<div class="v" data-v="N" data-tone="paper|white|night"> ... </div>`.
  `build.py` wraps the five in `<section class="sec" id="<key>" data-section="<key>">`. Do not write the section tag.
- CSS: scope every rule under `#<key> > .v[data-v="N"]` with native nesting (direction CSS under `.v[data-v="N"]`).
  Never restyle shared classes globally.
- JS: one IIFE per file. `assets/switcher.js` fires `tacit:show` with `{section, v, el}` when a variant becomes visible
  (also on load, and `{section: '*'}` when the visitor comes back from the app). Start animations there, stop them
  when another variant of the section is shown or the element leaves the viewport (IntersectionObserver), cap the
  pixel ratio at 2, honour `prefers-reduced-motion` (a still frame).
- `python build.py` (from `site/`) rebuilds `index.html`, `assets/sections.css`, `assets/sections.js`.
- The old three proposals are in `src/_old/` for their content only: what each section says. Do not copy their design.
- Only edit your own direction's files. Never edit `assets/`, `src/page.html`, `src/pages/`, `build.py`, other
  directions' files, brand/ or docs/. No git commands.

## Content

Facts only from BRIEF.md "Facts you may use". No invented figures, users, TVL, quotes, logos or activity. Live
numbers only from these public endpoints, with a quiet fallback when they fail:
- prices: `window.Tacit.px()` after the `tacit:prices` event (keys tac, eth, btc, wsteth, spx, satvb), or
  `https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd`
- Bitcoin: `https://mempool.space/api/v1/fees/recommended`, `https://mempool.space/api/blocks/tip/height`,
  `https://mempool.space/api/v1/blocks` (recent blocks)
- farms: `https://api.tacit.finance/farm/program?network=mainnet`
Links into the app: `#/portfolio`, `#/swap`, `#/shield`, `#/bridge`, `#/defi`, `#/borrow/btc`, `#/borrow/tac`, `#/tac`,
`#/assets`, `#/etch`, `#/build/prove`; also `docs/`, `brand/`, `https://github.com/src-company/tacit`.

Headings are short labels or plain sentences; no needless line breaks (a title that fits stays on one line on desktop;
`text-wrap: balance` on titles, `pretty` on paragraphs; paragraphs up to about 52rem). Plain English, active voice.

## The client's rules (all non-negotiable)

Never: arrows or chevrons in buttons and links; dot grids or dotted patterns; small uppercase eyebrow labels above
titles; cream, beige or warm paper backgrounds; one italic or serif word in a headline; sparkles; everything in
rounded bordered cards (vary the layout: rows, splits, bands, tables); the words simple, simply, real, really,
authentic; 01 / 02 / 03 numbered sections; green or status dots; blurred blobs, glow, aurora; Instrument Serif; a
coloured bar on the left edge of a card, quote or alert; a row of three feature columns (icon, title, text); pills,
badges, chips; invented numbers; choppy two-word slogans; fade-in or slide-up on scroll; pixel effects, dithering.
No em dash or en dash in visible text. Never "crypto", "Web3" or "DeFi" as an audience label.
Also: reading text never sits on an animated background (no veil or blur as a fix: separate the zones); flat colour
surfaces, a gradient only as a rare accent; no box inside a box inside a box.

The bar is high: the client compares with Awwwards sites of the day. The first screen must make an impression on its
own, and every section must have a clear idea, not a template.

## Checks before you report

Open your own tab in the built-in browser (`mcp__Claude_Browser__tabs_create`, then navigate to
`http://localhost:4933/?hero=N&actions=N&privacy=N&assets=N&how=N&verify=N&build=N&footer=N` with your N; the dev
server is already running). At 375 px wide, `document.documentElement.scrollWidth` must be 375. Look at 1440 and
2560 too: no tiny column lost in a large void. No console errors. Close your tab at the end.
