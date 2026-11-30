# Makes a Comix language pack from an official Gecko language pack (.xpi).
# Developed by rotexit (rotexit.com)
#
# usage: python tools/make-langpack.py <in.xpi> <out.xpi>
#
# - brand files say Comix / rotexit
# - every "Mozilla Firefox" / "Firefox" -> Comix and "Mozilla" -> rotexit in visible
#   strings (Latin and Bangla spellings), except "Mozilla Public License" and the
#   web-standard "Mozilla/5.0" user-agent token
# - signature files are dropped (the pack is changed, so the old signature is void;
#   Comix sets extensions.langpacks.signatures.required = false)
import json
import re
import sys
import zipfile

src, out = sys.argv[1], sys.argv[2]

BRAND_FTL = """# Comix brand names. Developed by rotexit (rotexit.com)
-brand-shorter-name = Comix
-brand-short-name = Comix
-brand-shortcut-name = Comix
-brand-full-name = Comix
-brand-product-name = Comix
-vendor-short-name = rotexit
trademarkInfo = Comix — rotexit দ্বারা তৈরি।
"""
BRAND_PROPS = """# Comix brand names. Developed by rotexit (rotexit.com)
brandShorterName=Comix
brandShortName=Comix
brandFullName=Comix
vendorShortName=rotexit
"""

RULES = [
    (re.compile(r"Mozilla Firefox"), "Comix"),
    (re.compile(r"\bFirefox\b"), "Comix"),
    (re.compile(r"\bMozilla(?! Public License)(?!/\d)\b"), "rotexit"),
    (re.compile("মোজিলা ফায়ারফক্স|মজিলা ফায়ারফক্স"), "Comix"),
    (re.compile("ফায়ারফক্স|ফায়ারফক্স|ফায়ারফক্স"), "Comix"),
    (re.compile("মোজিলা|মজিলা"), "rotexit"),
]
COMMENT = re.compile(r"^\s*(#|<!--)")


def rewrite(text):
    lines = []
    for line in text.split("\n"):
        if not COMMENT.match(line):
            for rx, rep in RULES:
                line = rx.sub(rep, line)
        lines.append(line)
    return "\n".join(lines)


changed = 0
with zipfile.ZipFile(src) as zin, zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as zout:
    for item in zin.infolist():
        name = item.filename
        if name.startswith("META-INF/"):
            continue  # old signature
        data = zin.read(name)
        if name.endswith("/branding/brand.ftl"):
            data = BRAND_FTL.encode("utf-8")
        elif name.endswith("/branding/brand.properties"):
            data = BRAND_PROPS.encode("utf-8")
        elif name == "manifest.json":
            m = json.loads(data.decode("utf-8"))
            lang = next(iter(m.get("languages", {})), "")
            m["description"] = f"Comix language pack ({lang}). Developed by rotexit."
            m["author"] = "rotexit"
            data = json.dumps(m, ensure_ascii=False, indent=2).encode("utf-8")
        elif name.endswith((".ftl", ".properties", ".dtd")):
            text = data.decode("utf-8")
            new = rewrite(text)
            if new != text:
                changed += 1
            data = new.encode("utf-8")
        zout.writestr(item, data)
print(f"langpack written: {out} ({changed} files rewritten)")
