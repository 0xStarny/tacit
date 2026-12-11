# Tacit redesign proposal

A new identity and front end for tacit.finance: landing page, app, docs and brand page. Static files, no build
tooling beyond one Python script.

```sh
python site/build.py                                   # assemble the landing and the app pages from src/
python -m http.server 4933 --directory site            # http://localhost:4933
```

| Page | Path |
| --- | --- |
| Landing, three proposals per section | `index.html` at `#/` (sources in `src/sections/`) |
| App, every page of tacit.finance | `index.html` at `#/<section>/<view>`, e.g. `#/tac/shield` (sources in `src/pages/`, see [`APP.md`](./APP.md)) |
| Docs, generated from the repository's markdown | `docs/` (`python site/docs/build_docs.py`) |
| Brand | `brand/` |

On the landing, each section carries a small 1 / 2 / 3 control; the "Proposals" button lists them all and copies a
link with the current picks (`?hero=2&privacy=3`). Keys 1, 2 and 3 switch the section in view, H hides the controls.

The design system, the rules every page follows and the facts the copy may use are in [`BRIEF.md`](./BRIEF.md).
Fonts load from Fontshare and Google Fonts here; a production merge would vendor them as woff2 under `dapp/fonts/`
to keep the CSP at `default-src 'self'`.
