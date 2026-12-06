#!/usr/bin/env python3
"""Build the ManorInheritance mod zip and a test copy of the game with the mod embedded.

The Lyra APK embeds mods as base64 zips inside `window.modDataValueZipList` in
assets/www/index.html.  We reuse exactly that mechanism for tests and for the
final repacked APK, so what we test is what ships.

Usage:
  python tools/build.py            # build zip + test/www/mo.html
  python tools/build.py --no-html  # build zip only
"""
import base64
import io
import json
import os
import re
import shutil
import sys
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, "src")
BUILD = os.path.join(ROOT, "build", "ManorInheritance")
OUT = os.path.join(ROOT, "out")
BASE_HTML = os.path.join(ROOT, "test", "www", "index.html")
TEST_HTML = os.path.join(ROOT, "test", "www", "mo.html")

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")


def stage():
    if os.path.isdir(BUILD):
        shutil.rmtree(BUILD)
    os.makedirs(os.path.join(BUILD, "game", "ManorInheritance", "js"))
    os.makedirs(os.path.join(BUILD, "game", "ManorInheritance", "twee"))
    shutil.copy2(os.path.join(SRC, "boot.json"), os.path.join(BUILD, "boot.json"))
    for name in sorted(os.listdir(os.path.join(SRC, "js"))):
        if name.endswith(".js"):
            shutil.copy2(os.path.join(SRC, "js", name),
                         os.path.join(BUILD, "game", "ManorInheritance", "js", name))
    for name in sorted(os.listdir(os.path.join(SRC, "twee"))):
        if name.endswith(".twee"):
            shutil.copy2(os.path.join(SRC, "twee", name),
                         os.path.join(BUILD, "game", "ManorInheritance", "twee", name))
    return os.path.join(BUILD, "boot.json")


def pack(boot_path):
    os.makedirs(OUT, exist_ok=True)
    zip_path = os.path.join(OUT, "ManorInheritance.zip")
    try:
        zf = zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED, compresslevel=9)
    except PermissionError:
        # Windows 上文件可能被杀软/预览占用：退回备用文件名
        zip_path = os.path.join(OUT, "ManorInheritance.new.zip")
        zf = zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED, compresslevel=9)
        print("warning: ManorInheritance.zip 被占用，已写入", zip_path)
    with zf as z:
        for base, _dirs, files in os.walk(BUILD):
            for name in sorted(files):
                full = os.path.join(base, name)
                rel = os.path.relpath(full, BUILD).replace("\\", "/")
                z.write(full, rel)
    return zip_path


def embed(zip_path):
    with open(zip_path, "rb") as f:
        b64 = base64.b64encode(f.read()).decode("ascii")
    with open(BASE_HTML, "rb") as f:
        html = f.read()
    marker = b"window.modDataValueZipList = ["
    i = html.find(marker)
    if i < 0:
        raise SystemExit("modDataValueZipList not found in base html")
    j = html.find(b"];", i)
    if j < 0:
        raise SystemExit("end of modDataValueZipList not found")
    if b"ManorInheritance" in html[i:j]:
        raise SystemExit("base html already contains the mod; refusing to double-embed")
    html = html[:j] + b',"' + b64.encode("ascii") + b'"' + html[j:]
    with open(TEST_HTML, "wb") as f:
        f.write(html)
    return len(html)


def main():
    boot = stage()
    with open(boot, encoding="utf-8") as f:
        info = json.load(f)
    zip_path = pack(boot)
    size = os.path.getsize(zip_path)
    print("zip  %s  %d bytes" % (zip_path, size))
    print("boot %s v%s" % (info.get("name"), info.get("version")))
    if "--no-html" not in sys.argv:
        total = embed(zip_path)
        print("html %s  %d bytes" % (TEST_HTML, total))


if __name__ == "__main__":
    main()
