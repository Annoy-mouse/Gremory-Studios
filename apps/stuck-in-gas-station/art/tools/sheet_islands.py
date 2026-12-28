import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
def islands(path):
    im = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    R,G,B = im[...,0],im[...,1],im[...,2]
    a = np.clip(1-((np.minimum(R,B)-G)/255-0.25)/0.55,0,1)
    grp,_ = nd.label(nd.binary_dilation(a>0.3, iterations=14))
    out=[]
    for i,sl in enumerate(nd.find_objects(grp)):
        ys,xs=sl; area=(grp[sl]==i+1).sum()
        if area<1500: continue
        out.append([xs.start+14,ys.start+14,xs.stop-14,ys.stop-14])
    # reading order: rows by centre y within 120 px
    out.sort(key=lambda b:(b[1]+b[3])/2)
    rows=[]
    for b in out:
        cy=(b[1]+b[3])/2
        if rows and abs(cy-rows[-1][0])<130: rows[-1][1].append(b)
        else: rows.append([cy,[b]])
    return [b for _,r in rows for b in sorted(r,key=lambda b:b[0])]
if __name__=='__main__':
    for p in sys.argv[1:]:
        bs=islands(p); print(p.split('/')[-1], len(bs), [tuple(b) for b in bs])
