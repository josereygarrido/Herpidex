import re
class T:
    __slots__=('n','bl','ch','p','lab')
    def __init__(s): s.n=None; s.bl=0.; s.ch=[]; s.p=None; s.lab=None
def parse(t):
    """Newick/NEXUS-annotation tolerant parser"""
    t=re.sub(r'\[[^\]]*\]','',t.strip()); t=t[t.index('('):]
    root=cur=T()
    for tok in re.findall(r"\(|\)|,|;|:[^,();]+|'[^']*'|[^,():;]+",t):
        if tok=='(': c=T(); c.p=cur; cur.ch.append(c); cur=c
        elif tok==',': c=T(); c.p=cur.p; cur.p.ch.append(c); cur=c
        elif tok==')': cur=cur.p
        elif tok==';': break
        elif tok[0]==':': cur.bl=float(tok[1:])
        else: cur.n=tok.strip().strip("'") or None
    return root
def leaves(r):
    s=[r]; o=[]
    while s:
        x=s.pop()
        if x.ch: s.extend(x.ch)
        else: o.append(x)
    return o
