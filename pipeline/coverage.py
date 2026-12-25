"""Richness sanity check: species per cell stats and per-state lists size."""
import numpy as np, json
from grid import *
z=np.load(ROOT/'data/raw/ranges.npz'); s=np.repeat(np.arange(len(z['names'])),np.diff(z['off'])); ST=np.load(ROOT/'data/raw/base_grid.npz')['state'].ravel()
m=z['st']==2; ct=np.bincount(z['ix'][m],minlength=NX*NY); L=ST!=''
print('cells',L.sum(),'zero-species land cells',(ct[L]==0).sum(),'median',np.median(ct[L]),'max',ct.max())
for st in ('NC','TX','CA','FL','VT','ND','AZ','OH'): print(st,len(set(s[m & (ST[z['ix']]==st)])),end='; ')
