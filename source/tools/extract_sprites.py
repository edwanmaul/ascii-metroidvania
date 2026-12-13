# Cuts Edwan's Ink-Wraith sprite sheet into frames with a transparent background and packs them into
# assets/inkwraith.png + inkwraith.json (anchor = feet centre). Run from source/: python3 tools/extract_sprites.py <sheet.jpg>
import sys
from PIL import Image
import numpy as np, json
from collections import deque
src = Image.open(sys.argv[1] if len(sys.argv) > 1 else 'Sang_Inquisitor.jpg').convert('RGB')
A = np.asarray(src).astype(int)
S = 1.36
boxes = {'idle': [((60,150),(560,612)),((560,150),(1040,612)),((1040,150),(1520,612)),((1520,150),(1975,612))],
         'attack': [((40,680),(545,1095)),((545,680),(1000,1095)),((1000,680),(1520,1095)),((1520,680),(1975,1095))]}
def bgmask(c):
    r,g,b = c[...,0],c[...,1],c[...,2]
    lum = (r+g+b)/3
    return ((b - r) >= 9) & ((g - r) >= 4) & (lum < 92) | ((lum < 12) & ((b - r) >= 3))
frames = []
for name, lst in boxes.items():
    for i,((x0,y0),(x1,y1)) in enumerate(lst):
        X0,Y0,X1,Y1 = int(x0*S),int(y0*S),int(x1*S),int(y1*S)
        c = A[Y0:Y1, X0:X1]
        h,w,_ = c.shape
        bg = bgmask(c)
        seen = np.zeros((h,w),bool); q = deque()
        for x in range(w):
            for y in (0,h-1):
                if bg[y,x]: seen[y,x]=True; q.append((y,x))
        for y in range(h):
            for x in (0,w-1):
                if bg[y,x] and not seen[y,x]: seen[y,x]=True; q.append((y,x))
        while q:
            y,x = q.popleft()
            for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)):
                ny,nx=y+dy,x+dx
                if 0<=ny<h and 0<=nx<w and not seen[ny,nx] and bg[ny,nx]:
                    seen[ny,nx]=True; q.append((ny,nx))
        op = ~seen
        def shift_or(m, n):
            out = m.copy()
            for dy in range(-n, n+1):
                for dx in range(-n, n+1):
                    out |= np.roll(np.roll(m, dy, 0), dx, 1)
            return out
        def shift_and(m, n):
            out = m.copy()
            for dy in range(-n, n+1):
                for dx in range(-n, n+1):
                    out &= np.roll(np.roll(m, dy, 0), dx, 1)
            return out
        op = shift_and(shift_or(op, 2), 2)  # close small holes in the coat
        alpha = op.astype(np.uint8)*255
        # remove specks: drop isolated small components? keep simple: erode 1px noise
        rgba = np.dstack([c.astype(np.uint8), alpha])
        img = Image.fromarray(rgba, 'RGBA')
        bb = img.getbbox()
        img = img.crop(bb)
        a = np.asarray(img)[...,3] > 0
        hh = a.shape[0]
        # feet: lowest row with a decent count of pixels; body centre: centroid of the bottom 12%
        rows = np.where(a.sum(1) > 6)[0]
        feet = rows.max()
        band = a[int(feet - hh*0.14):feet+1]
        ys, xs = np.nonzero(band)
        cx = float(np.median(xs))
        # head top: first row with pixels in the column window around cx
        win = a[:, max(0,int(cx-60)):int(cx+60)]
        top = np.where(win.sum(1) > 3)[0].min()
        frames.append(dict(name=name, i=i, img=img, cx=cx, feet=int(feet), top=int(top)))
        print(name, i, img.size, 'cx', round(cx), 'feet', feet, 'top', top)
# scale so body height (top->feet) of idle ~ 112 px
bodyh = np.median([f['feet']-f['top'] for f in frames if f['name']=='idle'])
k = 180 / bodyh
cells = []; W = 0; H = 0
scaled = []
for f in frames:
    im = f['img'].resize((max(1,round(f['img'].width*k)), max(1,round(f['img'].height*k))), Image.LANCZOS)
    scaled.append((f, im)); W += im.width + 2; H = max(H, im.height)
atlas = Image.new('RGBA', (W, H), (0,0,0,0))
x = 0; meta = []
for f, im in scaled:
    atlas.paste(im, (x, 0))
    meta.append(dict(name=f['name'], x=x, y=0, w=im.width, h=im.height, ax=round(f['cx']*k,1), ay=round(f['feet']*k,1)))
    x += im.width + 2
atlas.save('assets/inkwraith.png', optimize=True)
# body centre picked by eye where the weapon pulls the automatic guess off (atlas px at bodyH 180)
for i, v in {0: 82, 1: 50, 2: 50, 4: 118, 5: 68, 6: 75, 7: 56}.items(): meta[i]['ax'] = v
json.dump(dict(bodyH=180, frames=meta), open('assets/inkwraith.json','w'))
print(atlas.size)
