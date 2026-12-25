"""Print the species list at known localities so a herpetologist can eyeball it."""
import numpy as np, json, sys
from grid import *
z=np.load(ROOT/'data/raw/ranges.npz'); nm=z['names']; off=z['off']; ix=z['ix']; st=z['st']; sp=np.repeat(np.arange(len(nm)),np.diff(off))
A={r['sci']:r for r in json.load(open(ROOT/'data/derived/ssar_names.json'))}
sites={'Highlands NC':(35.05,-83.2),'Mt Mitchell NC':(35.76,-82.27),'Clingmans Dome':(35.56,-83.5),'Grandfather Mtn':(36.1,-81.83),'Athens GA':(33.95,-83.37),'Apalachicola NF FL':(30.2,-84.8),'De Soto NF MS':(31.05,-89.0),'Portal AZ':(31.9,-109.2),'San Diego':(32.85,-117.1),'Ouachita AR':(34.6,-94.2),'Minneapolis':(45.0,-93.3),'Olympic WA':(47.9,-123.8)}
only=[a[2:] for a in sys.argv if a.startswith('g=')]   # g=Genus filters the printout
for k in ([a for a in sys.argv[1:] if '=' not in a] or sites):
    y,x=sites[k]; c=int((N-y)/D)*NX+int((x-W)/D); m=ix==c
    for lab,t in(('EXP',2),('poss',1),('intro',3)):
        l=[nm[i] for i in sp[m&(st==t)]]; g={}
        for n in l: a,b=n.split(' ',1); g.setdefault(a+('*' if A[n].get('alien') else ''),[]).append(b)
        print(f'{k} {lab} {len(l)}:', '; '.join(a+' '+','.join(b) for a,b in sorted(g.items()) if not only or a.strip('*') in only))
