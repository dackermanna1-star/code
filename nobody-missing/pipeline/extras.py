"""walking background students from one drawing each; EDGE = outline of the near shoe, so the far one doesn't come along"""
from cut import *
EDGE=dict(stu1=[(134,0),(145,8),(185,20),(200,29),(214,43),(218,60)],stu2=[(100,0),(112,9),(150,22),(178,36),(184,50),(188,60)],stu3=[(120,0),(150,16),(180,28),(198,38),(206,50),(209,60)],stu4=[(128,0),(145,10),(190,24),(203,38),(210,50)],stu5=[(136,0),(150,8),(185,20),(205,29),(215,42),(218,56)])
for n,c in (('stu1',.64),('stu2',.795),('stu3',.65),('stu4',.73),('stu5',.64)):
    cutx(n,f'{R}/art/design/x_{n}.png',c); e=EDGE[n]
    for q in 'LR':
        f=f'{R}/art/rig/{n}_side_shoe{q}.png'; a=cv2.imread(f,-1); m=poly(a.shape[:2],[(-9,-9),(e[0][0],-9)]+e+[(e[-1][0]+3,300),(-9,300)])>0; a[...,3]=(a[...,3]*cv2.GaussianBlur(m.astype(np.float32),(0,0),.8)).astype(np.uint8); cv2.imwrite(f,a)
    f=f'{R}/art/rig/{n}_side.json'; d=json.load(open(f)); d['knee']=dict(L=-1,R=-1); json.dump(d,open(f,'w')); print(n,flush=True)
