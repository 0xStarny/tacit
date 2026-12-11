"""Assemble site/index.html from src/page.html and src/sections/<key>.html, and bundle section CSS and JS.

Run from anywhere: python site/build.py
"""
import re
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
SECTIONS = ["hero", "actions", "privacy", "assets", "how", "verify", "build", "footer"]
# app pages, each one <section class="page" data-page="<key>"> in src/pages/<key>.html (+ optional .css and .js)
PAGES = ["portfolio", "swap", "shield", "bridge", "defi", "borrow", "tac", "etch", "addresses", "build", "assets", "help", "missing"]


def main() -> None:
    page = (SRC / "page.html").read_text(encoding="utf-8")
    html, css, js = [], [], []
    for key in SECTIONS:
        base = SRC / "sections" / key
        h, c, j = base.with_suffix(".html"), base.with_suffix(".css"), base.with_suffix(".js")
        if h.exists():
            html.append(f"<!-- section: {key} -->\n" + h.read_text(encoding="utf-8").strip())
        else:
            html.append(f"<!-- section: {key} (missing) -->")
        if c.exists():
            css.append(f"/* ---- {key} ---- */\n" + c.read_text(encoding="utf-8").strip())
        if j.exists():
            js.append(f"/* ---- {key} ---- */\n" + j.read_text(encoding="utf-8").strip())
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
