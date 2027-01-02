"""Reads the app's packed rasters: ranges (0.05 degree) and counties (0.01 degree)."""
import json, numpy as np
from grid import *
A = ROOT/'app/public/data'
def reader(b, o=0):
    def f():
        nonlocal o; v = s = 0
        while True:
            x = b[o]; o += 1; v |= (x & 127) << s; s += 7
            if x < 128: return v
    return f
def varint(o, v):
    while v > 127: o.append(v & 127 | 128); v >>= 7
    o.append(v)
def counties():
    """Grid of county numbers (0 is water or abroad), and the list of [code, name, state]."""
    j = json.load(open(A/'county.json')); b = open(A/'county.bin', 'rb').read(); G = np.zeros((len(j['off']), 5800), np.int16)
    for r, o in enumerate(j['off']):
        f = reader(b, o); n, x = f(), 0
        for _ in range(n):
            l, i = f(), f(); G[r, x:x+l] = i; x += l
    return G, j['u']
def spot(la, lo):
    return ((49.5 - np.asarray(la)) / .01).astype(int), ((np.asarray(lo) + 124.9) / .01).astype(int)
