import sys; from PIL import Image
o=sys.argv[1]; a=[Image.open(f).convert('RGB') for f in sys.argv[2:]]; h=max(i.height for i in a); W=sum(i.width for i in a); r=Image.new('RGB',(W,h)); x=0
for i in a: r.paste(i,(x,0)); x+=i.width
r.save(o)
