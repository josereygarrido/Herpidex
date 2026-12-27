"""Where is the animal in a photo? Runs focus.swift (Apple Vision, on this Mac only) and remembers the answer in data/derived/focus.json."""
import json, subprocess
from grid import ROOT
LOG = ROOT/'data/derived/focus.json'; BIN = ROOT/'data/raw/focus'; SRC = ROOT/'pipeline/focus.swift'
def boxes(files):
    """{photo id: path} -> {photo id: [x, y, w, h] as fractions, or None}"""
    have = json.load(open(LOG)) if LOG.exists() else {}; todo = {str(i): str(p) for i, p in files.items() if str(i) not in have}
    if todo:
        if not BIN.exists() or BIN.stat().st_mtime < SRC.stat().st_mtime: subprocess.run(['swiftc', '-O', str(SRC), '-o', str(BIN)], check=True, stderr=subprocess.DEVNULL)
        back = {p: i for i, p in todo.items()}; L = list(back)
        for k in range(0, len(L), 60):
            for l in subprocess.run([str(BIN), *L[k:k+60]], capture_output=True, text=True).stdout.splitlines():
                p, *v = l.rsplit(' ', 1 if l.endswith(' none') else 4); have[back[p]] = [float(x) for x in v] if len(v) == 4 else None
        json.dump(have, open(LOG, 'w'), separators=(',', ':'))
    return have
def cut(im, box, ar, pad=1.12, least=.42):
    """Crop to one shape with the subject in the middle. `least`: never go closer than this share of the photo."""
    w, h = im.size; x, y, bw, bh = box or (.1, .1, .8, .8); W = max(bw*w*pad, bh*h*pad*ar, least*min(w, h*ar)); k = min(1, w/W, h*ar/W); W *= k; H = W/ar
    a, b = min(max((x+bw/2)*w-W/2, 0), w-W), min(max((y+bh/2)*h-H/2, 0), h-H); return im.crop((round(a), round(b), round(a+W), round(b+H)))
