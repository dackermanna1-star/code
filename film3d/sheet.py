"""python3 -I sheet.py lookdir out.png name,name   three pictures of each shot, a row each"""
import glob,subprocess,sys
d,o,n=sys.argv[1:4]; fs=[f for k in n.split(',') for f in sorted(glob.glob(f"{d}/{k}_*.png"))[:3]]; a=[]
for f in fs: a+=['-i',f]
subprocess.run(['ffmpeg','-v','error','-y',*a,'-filter_complex',f'concat=n={len(fs)}:v=1,scale=480:-2,format=rgb24,tile=3x{(len(fs)+2)//3}','-frames:v','1',o])
