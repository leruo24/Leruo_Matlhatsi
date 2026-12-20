"""Give every local script and stylesheet in the HTML pages a ?v=<version> query, so a browser
never mixes an old cached file with new ones after a push (GitHub Pages lets browsers cache files
for up to 10 minutes). Run before committing:  python3 tools/stamp.py"""
import re, subprocess, time, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
ver = time.strftime("%Y%m%d%H%M")
pages = ["index.html", "photo.html", "os/index.html", "tablet/index.html", "404.html"]
pat = re.compile(r'((?:src|href)=")((?!https?:|//|data:|#)[^"?]+\.(?:js|css))(?:\?v=\w+)?(")')
for p in pages:
    f = root / p
    if not f.exists(): continue
    s = f.read_text(encoding="utf-8")
    n = pat.sub(lambda m: f"{m.group(1)}{m.group(2)}?v={ver}{m.group(3)}", s)
    if n != s: f.write_text(n, encoding="utf-8"); print("stamped", p)

# Modules imported by other modules (import ... from './pano-view.js') are not in the HTML, so the
# pass above can't stamp them, and a browser could pair a new look-around.js with an old cached
# pano-view.js: one missing export and the whole 3D site fails to start. The import map fixes that:
# every file in js/ is mapped to its stamped URL, and browsers apply the map to relative imports too.
import json
imp = re.compile(r'(<script type="importmap">)(.*?)(</script>)', re.S)
mods = sorted(f.name for f in (root / "js").glob("*.js"))
for p in ["index.html", "photo.html"]:
    f = root / p
    s = f.read_text(encoding="utf-8"); m = imp.search(s)
    if not m: continue
    data = json.loads(m.group(2)); imports = data.setdefault("imports", {})
    for k in [k for k in imports if k.startswith("./js/")]: del imports[k]
    for name in mods: imports[f"./js/{name}"] = f"./js/{name}?v={ver}"
    n = s[:m.start(2)] + json.dumps(data, separators=(",", ":")) + s[m.end(2):]
    if n != s: f.write_text(n, encoding="utf-8"); print("import map", p, len(mods), "modules")
