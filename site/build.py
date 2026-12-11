"""Assemble site/index.html from src/page.html and src/sections/<key>.html, and bundle section CSS and JS.

Run from anywhere: python site/build.py
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
SECTIONS = ["hero", "actions", "privacy", "assets", "how", "verify", "build", "footer"]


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
    out = page.replace("<!-- sections -->", "\n\n".join(html))
    (ROOT / "index.html").write_text(out, encoding="utf-8")
    (ROOT / "assets" / "sections.css").write_text("\n\n".join(css) + "\n", encoding="utf-8")
    (ROOT / "assets" / "sections.js").write_text("\n\n".join(js) + "\n", encoding="utf-8")
    print(f"index.html: {len(html)} sections, {sum(len(x) for x in css)} chars css, {sum(len(x) for x in js)} chars js")


if __name__ == "__main__":
    main()
