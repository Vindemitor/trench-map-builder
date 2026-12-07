"""Build portable files alongside the source tree. Requires only Python 3."""
import base64
import re
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parent
SITE = ROOT / "dist"
OUT = ROOT.parent
NAME = "trench-map-builder"


def data_uri(filename, kind):
    payload = base64.b64encode((SITE / filename).read_bytes()).decode("ascii")
    return f"data:{kind};base64,{payload}"


def portable_html():
    html = (SITE / "index.html").read_text(encoding="utf-8")
    html = re.sub(r'  <link rel="(manifest|apple-touch-icon)"[^>]+>\n', "", html)
    html = html.replace('href="icon.svg"', 'href="' + data_uri("icon.svg", "image/svg+xml") + '"')
    css = (SITE / "style.css").read_text(encoding="utf-8")
    for font in (SITE / "fonts").glob("*.woff2"):
        filename = font.relative_to(SITE).as_posix()
        css = css.replace(filename, data_uri(filename, "font/woff2"))
    for license_file in sorted((SITE / "fonts").glob("*-LICENSE.txt")):
        css += "\n/* " + license_file.read_text(encoding="utf-8") + " */"
    html = html.replace('<link rel="stylesheet" href="style.css">', f"<style>{css}</style>")

    def inline(match):
        js = (SITE / match.group(1)).read_text(encoding="utf-8")
        if match.group(1) == "app.js":
            js = js.replace("'serviceWorker' in navigator", "false")
        return "<script>\n" + js.replace("</script>", r"<\/script>") + "\n</script>"

    html = re.sub(r'<script src="([a-z]+\.js)"></script>', inline, html)
    (OUT / f"{NAME}.html").write_text(html, encoding="utf-8")


if __name__ == "__main__":
    portable_html()
    with ZipFile(OUT / f"{NAME}.zip", "w", compression=ZIP_DEFLATED) as archive:
        for path in sorted(SITE.rglob("*")):
            if path.is_file():
                archive.write(path, path.relative_to(SITE).as_posix())
