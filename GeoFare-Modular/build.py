#!/usr/bin/env python3
"""Assemble the modular GeoFare source into a deployable static site."""
from pathlib import Path
import re, shutil, sys

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "dist"
SHELL = ROOT / "app-shell.html"

def include_view(match):
    rel = match.group(1).strip()
    path = ROOT / rel
    if not path.is_file():
        raise FileNotFoundError(f"Missing included view: {rel}")
    return path.read_text(encoding="utf-8")

def main():
    if not SHELL.is_file():
        raise FileNotFoundError("app-shell.html is missing")
    html = SHELL.read_text(encoding="utf-8")
    html = re.sub(r"<!--\s*@include:\s*([^>]+?)\s*-->", include_view, html)
    if "@include:" in html:
        raise RuntimeError("An unresolved include directive remains.")
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir(parents=True)
    shutil.copytree(ROOT / "assets", OUT / "assets")
    (OUT / "index.html").write_text(html, encoding="utf-8")
    print(f"Built GeoFare successfully: {OUT / 'index.html'}")
    print(f"Views assembled: {len(list((ROOT / 'views').glob('*.html')))}")
    print(f"JavaScript modules: {len(list((ROOT / 'assets/js').glob('*.js')))}")
    print("Deploy the contents of the dist/ folder.")

if __name__ == "__main__":
    main()
