# -*- coding: utf-8 -*-
"""Generate src/boot.json from the patch table."""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from patches import PATCHES  # noqa: E402

twee = []
for name in sorted(os.listdir(os.path.join(ROOT, "src", "twee"))):
    if name.endswith(".twee"):
        twee.append("game/ManorInheritance/twee/" + name)

boot = {
    "name": "ManorInheritance",
    "version": "1.1.2",
    "styleFileList": [],
    "scriptFileList": ["game/ManorInheritance/js/mo.js"],
    "tweeFileList": twee,
    "imgFileList": [],
    "additionFile": [],
    "addonPlugin": [
        {
            "modName": "ReplacePatcher",
            "addonName": "ReplacePatcherAddon",
            "modVersion": "^1.3.0",
            "params": {
                "js": [
                    {
                        "_comment1": "以资抵债且未承担罗宾债务时，冻结租金倒计时",
                        "fileName": "time.js",
                        "from": "function passRentTick() {\n\tV.renttime--;",
                        "to": "function passRentTick() {\n\tif (window.MO && MO.rentPaused()) return;\n\tV.renttime--;",
                    }
                ]
            },
        },
        {
            "modName": "TweeReplacer",
            "addonName": "TweeReplacerAddon",
            "modVersion": "^1.7.0",
            "params": [
                {"_comment1": p["c"], "passage": p["p"], "findString": p["f"], "replace": p["r"]}
                for p in PATCHES
            ],
        },
    ],
    "dependenceInfo": [
        {"modName": "ModLoader", "version": ">=2.0.0"},
        {"modName": "GameVersion", "version": ">=0.5.12"},
        {"modName": "TweeReplacer", "version": ">=1.7.0"},
        {"modName": "ReplacePatcher", "version": ">=1.3.0"},
    ],
}

with open(os.path.join(ROOT, "src", "boot.json"), "w", encoding="utf-8") as f:
    json.dump(boot, f, ensure_ascii=False, indent="\t")
    f.write("\n")
print("boot.json written: %d twee patches, %d files" % (len(PATCHES), len(twee)))
