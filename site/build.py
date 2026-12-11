"""Assemble site/index.html from src/page.html and src/sections/<key>.html, and bundle section CSS and JS.

Run from anywhere: python site/build.py
"""
import re
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
SECTIONS = ["hero", "actions", "privacy", "assets", "how", "verify", "build", "footer"]
LABELS = {"hero": "Hero", "actions": "Product", "privacy": "Privacy", "assets": "Assets", "how": "How it works", "verify": "Verify", "build": "Build", "footer": "Footer"}
# five art directions: variant N of every section belongs to direction N (src/sections/<key>/v<N>.*, src/directions/d<N>.*)
DIRECTIONS = 9
# the client keeps only these two (2026-12-11); the other proposals stay in the repo, out of the page
KEEP = (6, 7)
# sections that show other proposals than KEEP (new rounds asked by the client; older files stay in the repo)
SHOW = {"hero": (6, 7, 10, 11), "actions": (6, 7, 10, 11, 12), "how": (10, 11), "verify": (10, 11)}
# the proposal each section opens on (the client's picks)
DEFAULTS = {"hero": 6, "actions": 11, "privacy": 6, "assets": 7, "how": 11, "verify": 10, "build": 6, "footer": 6}
# directions shown by name in the switcher (layouts after these sites, in the app's own look)
NAMES = {6: "Arcium", 7: "Zama"}
# app pages, each one <section class="page" data-page="<key>"> in src/pages/<key>.html (+ optional .css and .js)
PAGES = ["portfolio", "swap", "shield", "bridge", "defi", "borrow", "tac", "etch", "addresses", "build", "assets", "help", "missing"]


def main() -> None:
    page = (SRC / "page.html").read_text(encoding="utf-8")
    html, css, js = [], [], []
    for n in KEEP:
        for ext, out in ((".css", css), (".js", js)):
            f = SRC / "directions" / f"d{n}{ext}"
            if f.exists():
                out.append(f"/* ---- direction {n} ---- */\n" + f.read_text(encoding="utf-8").strip())
    for key in SECTIONS:
        folder = SRC / "sections" / key
        parts = []
        for n in SHOW.get(key, KEEP):
            h, c, j = folder / f"v{n}.html", folder / f"v{n}.css", folder / f"v{n}.js"
            if h.exists():
                t = h.read_text(encoding="utf-8").strip()
                if n in NAMES and "data-name=" not in t.split(">", 1)[0]:
                    t = t.replace(f'data-v="{n}"', f'data-v="{n}" data-name="{NAMES[n]}"', 1)
                parts.append(f"<!-- {key} v{n} -->\n" + t)
            if c.exists():
                css.append(f"/* ---- {key} v{n} ---- */\n" + c.read_text(encoding="utf-8").strip())
            if j.exists():
                js.append(f"/* ---- {key} v{n} ---- */\n" + j.read_text(encoding="utf-8").strip())
        if not parts:
            # nothing new yet: the earlier proposals stand in, so the page is never empty
            old = SRC / "_old" / key
            for ext, out in ((".css", css), (".js", js)):
                if old.with_suffix(ext).exists():
                    out.append(f"/* ---- {key} (earlier) ---- */\n" + old.with_suffix(ext).read_text(encoding="utf-8").strip())
            if old.with_suffix(".html").exists():
                html.append(f"<!-- section: {key} (earlier) -->\n" + old.with_suffix(".html").read_text(encoding="utf-8").strip())
            continue
        html.append(f'<!-- section: {key} -->\n<section class="sec" id="{key}" data-section="{key}" data-label="{LABELS[key]}" data-default="{DEFAULTS.get(key, 1)}">\n'
                    + "\n\n".join(parts) + "\n</section>")
    phtml, pcss, pjs = [], [], []
    for key in PAGES:
        base = SRC / "pages" / key
        h, c, j = base.with_suffix(".html"), base.with_suffix(".css"), base.with_suffix(".js")
        if h.exists():
            phtml.append(f"<!-- page: {key} -->\n" + h.read_text(encoding="utf-8").strip())
        if c.exists():
            pcss.append(f"/* ---- {key} ---- */\n" + c.read_text(encoding="utf-8").strip())
        if j.exists():
            pjs.append(f"/* ---- {key} ---- */\n" + j.read_text(encoding="utf-8").strip())
    out = page.replace("<!-- sections -->", "\n\n".join(html)).replace("<!-- pages -->", "\n\n".join(phtml))
    stamp = str(int(time.time()))
    out = re.sub(r'((?:href|src)="assets/[\w./-]+\.(?:css|js))"', lambda m: m.group(1) + "?v=" + stamp + '"', out)
    (ROOT / "index.html").write_text(out, encoding="utf-8")
    (ROOT / "assets" / "sections.css").write_text("\n\n".join(css) + "\n", encoding="utf-8")
    (ROOT / "assets" / "sections.js").write_text("\n\n".join(js) + "\n", encoding="utf-8")
    (ROOT / "assets" / "pages.css").write_text("\n\n".join(pcss) + "\n", encoding="utf-8")
    (ROOT / "assets" / "pages.js").write_text("\n\n".join(pjs) + "\n", encoding="utf-8")
    print(f"pages: {len(phtml)} of {len(PAGES)}")
    print(f"index.html: {len(html)} sections, {sum(len(x) for x in css)} chars css, {sum(len(x) for x in js)} chars js")


if __name__ == "__main__":
    main()
