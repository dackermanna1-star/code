"""Lip-sync drawings: each character's own face redrawn with six mouth shapes."""
import json,cv2,os
R='/tmp/claude-0/s/580219458783/scratchpad'; pick=json.load(open(f'{R}/art/design_pick.json'))
CROP=dict(wendell=(170,130,410,370),denise=(200,80,370,250),gary=(180,70,390,280),barb=(200,135,385,320),craig=(190,130,510,450),coffin=(170,80,410,320),doctor=(215,75,360,220),harold=(235,90,485,340),karen=(190,95,375,280),timmy=(205,140,365,300))
SH=dict(closed="the mouth is closed, only a simple short flat line",small="the mouth is slightly open while talking, a small opening with a bit of teeth",open="the mouth is open while talking, saying 'ah'",wide="the mouth is wide open, shouting loudly, a big black opening with tongue",round="the mouth forms a small round 'O' shape, saying 'oh'",teeth="the mouth is stretched to the sides showing clenched teeth, saying 'eee'")
EX=dict(craig=' The mouth is below the noodle moustache.',coffin=' The mouth is below the black moustache.',harold=' The mouth is toothless.',gary=' Many tiny square teeth.',barb=' Red lipstick and white dentures.',denise=' The small mouth is under the long nose.',doctor=' The mouth is tiny.',timmy=' The mouth is tiny.')
if __name__=='__main__':
    os.makedirs(f'{R}/art/face',exist_ok=True); jobs=[]
    for c,(x0,y0,x1,y1) in CROP.items():
        im=cv2.imread(f'{R}/art/design2/{pick[c]}.png')[y0:y1,x0:x1]; cv2.imwrite(f'{R}/art/face/{c}.png',cv2.resize(im,(384,384),interpolation=cv2.INTER_CUBIC))
    for v in ('closed','open','wide','small','round','teeth'):
        for c in CROP: 
            jobs.append(dict(id=f'{c}_{v}',prompt=f"The same cartoon face from the reference image, exactly the same drawing, same eyes, same colors, same thick wobbly black outlines, same framing. Only the mouth is changed: {SH[v].replace(' with a bit of teeth','') if c=='harold' else SH[v]}.{EX.get(c,'')} Flat colors, plain background.",refs=[f'{R}/art/face/{c}.png'],w=384,h=384,seed=2))
    json.dump(jobs,open(f'{R}/art/jobs/mouth.json','w'),indent=1); print(len(jobs))
