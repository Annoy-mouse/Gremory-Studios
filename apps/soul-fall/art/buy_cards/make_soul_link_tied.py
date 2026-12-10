from PIL import Image, ImageDraw, ImageFont, ImageFilter
plate=Image.open('/mnt/user-data/uploads/e44a9c1a-image.jpg').convert('RGBA'); W,H=plate.size
scat=Image.open('src/assets/symbols/S.png').convert('RGBA')
TITLE=ImageFont.truetype('/tmp/cards/CinzelDecorative-Bold.ttf',190)
BODY=ImageFont.truetype('/tmp/cards/Cinzel.ttf',84)
def text(im, y, s, font, fill, stroke):
    d=ImageDraw.Draw(im); w=d.textlength(s,font=font); x=(W-w)/2
    sh=Image.new('RGBA',im.size,(0,0,0,0)); ImageDraw.Draw(sh).text((x,y),s,font=font,fill=(0,0,0,220),stroke_width=stroke+10,stroke_fill=(0,0,0,220))
    im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(10)))
    d.text((x,y),s,font=font,fill=fill,stroke_width=stroke,stroke_fill=(70,35,10,255))
def card(n, title, lines):
    im=plate.copy()
    size=380 if n==3 else 330; gap=size*0.92; y=760
    x0=W/2-gap*(n-1)/2
    for i in range(n):
        s=scat.resize((size,size),Image.LANCZOS)
        im.alpha_composite(s,(round(x0+i*gap-size/2), round(y-size/2)))
    # a soft dark band behind the words so they read on the floor
    band=Image.new('RGBA',im.size,(0,0,0,0)); ImageDraw.Draw(band).rectangle((0,1640,W,2272),fill=(10,6,12,170))
    im.alpha_composite(band.filter(ImageFilter.GaussianBlur(60)))
    text(im,140,title,TITLE,(255,222,140,255),5)
    for i,l in enumerate(lines): text(im,1775+i*120,l,BODY,(245,232,205,255),3)
    return im.convert('RGB')
card(3,'SOUL  LINK',['3 SCATTERS · 5 SPINS','SOULS LAND AND STAY','THEIR VALUES ARE COLLECTED']).save('art/buy_cards/soul_link.png')
card(4,'SOUL  TIED',['4 SCATTERS · 7 SPINS','MORE SOULS EVERY SPIN','SCATTERS CAN UPGRADE IT']).save('art/buy_cards/soul_tied.png')
