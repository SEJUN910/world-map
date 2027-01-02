"""Original, typography-led share postcards. No real place is depicted or invented."""
import json, os, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT=Path(__file__).resolve().parents[1]/'public/assets/play/trip-share/v2'
FONT_DIR=Path(os.environ.get('LUKEMAP_CARD_FONT_DIR','/usr/share/fonts/opentype/noto'))
SANS='NotoSansCJK-Regular.ttc'; BOLD='NotoSansCJK-Bold.ttc'
INDEX={'ko':1,'en':0,'zh-TW':3}

def font(locale,size,bold=False):
    return ImageFont.truetype(str(FONT_DIR/(BOLD if bold else SANS)),size,index=INDEX[locale])

def wrap(draw,text,f,width,locale):
    tokens=list(text) if locale=='zh-TW' else text.split(' ')
    glue='' if locale=='zh-TW' else ' '
    rows=[]; line=''
    for token in tokens:
        trial=line+glue+token if line else token
        if draw.textlength(trial,font=f)>width and line:rows.append(line);line=token
        else:line=trial
    return rows+[line]

for card in json.load(sys.stdin):
    mood,locale=card['id'],card['locale']
    im=Image.new('RGB',(1200,630),'#fafbf9');d=ImageDraw.Draw(im)
    ink='#202a25';green='#315e3d';muted='#526259';line='#d7ded6'
    # Margin, heavy wordmark, little route mark and single contrasting edge.
    d.rectangle((0,0,1200,13),fill=green)
    d.text((70,57),'LukeMap',font=font('en',37,True),fill=ink,anchor='lt')
    cx,cy=270,79
    for dx,dy in ((18,0),(0,18),(13,13),(13,-13)):
        d.line((cx-dx,cy-dy,cx+dx,cy+dy),fill='#76a54d',width=5)
    d.text((70,174),card['kicker'],font=font(locale,32,True),fill=green,anchor='lt')
    # Quiet abstract curved trail in the opposite corner; no map coordinates.
    d.arc((938,-194,1294,162),210,342,fill='#d2e0d0',width=5)
    d.arc((920,-212,1312,180),210,342,fill='#dfebdf',width=4)
    for x,y,r in ((1010,76,8),(1081,120,11),(1151,147,8)):
        d.ellipse((x-r,y-r,x+r,y+r),fill=green if r==11 else '#a9c6a9')
    size=76
    while size>=42:
        f=font(locale,size,True);rows=wrap(d,card['title'],f,1060,locale)
        if len(rows)<=2 and max(d.textlength(v,font=f) for v in rows)<=1060:break
        size-=2
    assert len(rows)<=2,(locale,card['title'])
    y=237
    for row in rows:
        d.text((70,y),row,font=f,fill=ink,anchor='lt');y+=int(size*1.27)
    assert y<475,(locale,card['title'],y)
    d.line((70,492,1130,492),fill=line,width=2)
    cta=font(locale,34,True);d.text((70,530),card['cta']+' →',font=cta,fill=green,anchor='lt')
    d.text((1130,544),'lukearound.com',font=font('en',25),fill=muted,anchor='rt')
    target=ROOT/locale/(mood+'.jpg');target.parent.mkdir(parents=True,exist_ok=True)
    im.save(target,'JPEG',quality=89,optimize=True,subsampling=0)
print('Rendered',len(list(ROOT.glob('*/*.jpg'))),'share cards')
