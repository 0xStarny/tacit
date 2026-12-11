# The app inside the site

Landing and app are one page (`index.html`). `#/` is the landing; every other `#/<page>/<view>` shows one app page.
How the pages are grouped, and where each page of tacit.finance went, is in [`IA.md`](./IA.md). House rules and the
facts the copy may use are in `BRIEF.md`.

## The rule

One box per page. The box holds the action; its tabs are the page's views. Labels are one or two words. Every
explanation lives in a `?` bubble next to the thing it explains. No figure that is not fixed by the code or live
from the network; live figures read "Live on tacit.finance".

## Files

- `src/pages/<key>.html`: `<section class="page" data-page="<key>" data-title="..." data-default-view="..." hidden>`.
- `src/pages/<key>.css` (optional): rules nested under `.page[data-page="<key>"]`.
- `src/pages/<key>.js` (optional): an IIFE that finds its page and listens to the kit's events.
- `python build.py` assembles everything (order in `PAGES`). Never edit `index.html` or `assets/pages.*` by hand.

## Frame

```
h1.vh                       the page name, for screen readers
.stage                      480 px, centred   (.stage.wide 820 px for lists, .stage.split for the TAC chart)
  .box
    .box-head               nav.box-tabs > a[href][data-view]   or   span.box-t   (+ .box-end, a .seg, a .qi)
    [data-view]             one per tab, the router shows one
      .box-body             the fields, rows and main button
    .box-sub                one or two secondary links (lists open in dialogs)
  .stage-links              at most three quiet links under the box
```

## Parts

| Part | Markup | Behaviour (from `assets/app.js`) |
|---|---|---|
| Bubble | `button.qi[data-tip="..."][aria-label]` | hover, focus or tap shows the tip |
| Amount field | `.fld > .fld-top (.fld-l, .fld-chips) + .fld-row (input.fld-amt + button.ab) + .fld-bot` | `.ab[data-pick="eth,tac"]` opens the asset picker, `.ab.static` does not; `[data-fill]` chips fill |
| Text field | `.fld.sm > .fld-top + input.fld-to` (address) or `input.fld-txt` | |
| Rows | `dl.rows > div > dt + dd` | `dd.mute` for live values |
| Pick in a row | `button.rp[data-title][data-value][data-choices='[[v, name, line, icon]]'] > span.rp-v` | opens a list; fires `tacit:choose` |
| Two chains | `.pair > button.rp.chain + button.flip[data-flip="chains"] + button.rp.chain` | the flip swaps them |
| Switch fields | `button.flip` between two `.fld` | swaps assets and amounts; fires `tacit:flip` |
| Segments | `.seg > button[data-v][aria-pressed]` (`.seg.full` fills the row) | fires `tacit:seg` |
| Main button | `button.btn.btn-signal.go[data-out][data-in][data-review-title][data-action][data-note]` | signed out: sign in; signed in: a review built from the visible fields and rows |
| Lists | `.list > .li(.cols) > .who + .li-v + .li-acts > .mini` | |
| Empty state | `.empty > .empty-art[data-ascii="mark"] + b + p` | |
| By session | `[data-when="in"]`, `[data-when="out"]` | shown signed in, or signed out |

JS kit, `window.Tacit`: `assets`, `icon(id, size)`, `session`, `signIn()`, `pick()`, `review()`, `dialog(title, html)`,
`toast(text)`, `setChoice(rpButton, value)`, `assetBtn(abButton, id)`, `quantum()`.
Events on `document`: `tacit:view` `{ page, view, parts, q }` after each route, `tacit:session` on sign in or out.
Old addresses of tacit.finance (`#/tac/shield`, `#/defi/swap`, `#/chains/fast`...) are redirected by `ALIAS` in
`app.js`.
