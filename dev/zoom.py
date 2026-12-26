import sys; from PIL import Image
S='/tmp/claude-0/s/413936977211/scratchpad/fit/'; a=Image.open(S+'match.png'); r=Image.new('RGB',(1600,2700)); y=0
for (x0,y0,x1,y1,off) in ((330,20,630,330,810),(260,260,560,740,810),(250,980,600,1180,810),(1840,40,2140,310,850),(1840,240,2140,720,850)):
    h=round(800*(y1-y0)/(x1-x0)); h=min(h,int(520*1.1)) if y1-y0>400 else round(h*.62); w=round(h*(x1-x0)/(y1-y0)); 
    for k in (0,1): r.paste(a.crop((x0+off*k,y0,x1+off*k,y1)).resize((w,h),3),(k*800+(800-w)//2,y))
    y+=h+6
r.crop((0,0,1600,y)).save(S+'zoom.png')
