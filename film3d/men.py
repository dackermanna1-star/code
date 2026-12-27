"""python3 film3d/men.py recdir   where the eight soldiers of the chase run: x behind each other, z across the road, no two at the same speed"""
import json,os,subprocess,sys
at=[(0,-.9),(-1.5,.5),(-2.6,-1.7),(-3.4,1.3),(-4.6,-.4),(-5.6,-2.1),(-6.2,.9),(-7.4,-1.2)]
m=[dict(x=x,z=z,v=round(5+.12*(i*3%4),2)) for i,(x,z) in enumerate(at)]
subprocess.run(['node',os.path.dirname(os.path.abspath(__file__))+'/squad.mjs',sys.argv[1]+'/squad_run.json','3.2',json.dumps(m)],check=True)
