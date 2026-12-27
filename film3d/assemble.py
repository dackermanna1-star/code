"""python3 film3d/assemble.py picturesdir score.wav out.mp4 [preset]   the shots in the order of edit.json, black where it says so; a missing shot stands in as grey, so a half-finished film can be watched
On top of the pictures: a little glow round the lights, darker corners, deeper shadows, film grain that is new in every picture (none in the black). Each shot is finished by itself, then all are joined as they are."""
import glob,json,os,shutil,struct,subprocess,sys,tempfile
from concurrent.futures import ThreadPoolExecutor
D,wav,out=sys.argv[1:4]; F=24; W,H=1920,804; T=tempfile.mkdtemp(dir=os.path.dirname(os.path.abspath(out))); V=T+'/corners.pgm'; r2=lambda x,y:((x/W-.5)/.62)**2+((y/H-.5)/.72)**2
open(V,'wb').write(b'P5 %d %d 65535\n'%(W,H)+b''.join(struct.pack('>H',round(65535*max(.3,1-.52*r2(x,y)))) for y in range(H) for x in range(W)))
CUT=json.load(open(os.path.dirname(os.path.abspath(__file__))+'/edit.json')); S=CUT['shots']; DEEP="curves=all='0/0 .12/.085 .3/.25 .65/.65 1/1'"; lack=[]
def shade(name): # a lamp turned down on the side of the lens: from picture a on, the left edge is left at l of its light, the right half at r
    a,l,r=CUT['shade'][name]; f=f'{T}/{name}.pgm'; e=lambda x:(lambda u:u*u*(3-2*u))(min(1,max(0,(x/W-.05)/.45))); row=b''.join(struct.pack('>H',round(65535*(l+(r-l)*e(x)))) for x in range(W)); open(f,'wb').write(b'P5 %d %d 65535\n'%(W,H)+row*H); return a,f
def one(i):
    q=S[i]; k=round(q[-1]*F); name=q[0] if len(q)>1 else None; have=len(glob.glob(f'{D}/{name}/[0-9]*.png')) if name else 0; o=f'{T}/{i:02d}.mp4'
    if name and have:
        if have<k: lack.append(f'{name} {have}/{k}')
        a=['-framerate',str(F),'-start_number','1','-i',f'{D}/{name}/%04d.png','-loop','1','-framerate',str(F),'-i',V]
        g=f'[0]format=gbrp16le,scale={W}:{H}:flags=lanczos,setsar=1,tpad=stop_mode=clone:stop=-1,trim=end_frame={k},split[a][b];[b]scale=480:-2,colorlevels=rimin=.62:gimin=.62:bimin=.62,gblur=14,scale={W}:{H}:flags=bilinear,format=gbrp16le,setsar=1[c];[a][c]blend=all_mode=screen:all_opacity=.45,format=gbrp16le[e];[1]format=gbrp16le,setsar=1[m];[e][m]blend=all_mode=multiply:shortest=1,{DEEP},format=gbrp,noise=c0s=7:c0f=t+u:c1s=6:c1f=t+u:c2s=7:c2f=t+u:all_seed={i*977+5},format=yuv420p[v]'
        if name in CUT.get('shade',{}): n0,f=shade(name); a+=['-loop','1','-framerate',str(F),'-i',f]; g=g.replace(',split[a][b]',f"[r];[2]format=gbrp16le,setsar=1[s];[r][s]blend=all_mode=multiply:shortest=1:enable='gte(n,{n0-1})',format=gbrp16le,split[a][b]",1)
    else:
        if name: lack.append(name+' none')
        a=['-f','lavfi','-i',f'color={"gray" if name else "black"}:s={W}x{H}:r={F}']; g='[0]setsar=1,format=yuv420p[v]'
    subprocess.run(['ffmpeg','-v','error','-y',*a,'-filter_complex',g,'-map','[v]','-frames:v',str(k),'-r',str(F),'-c:v','libx264','-crf','16','-preset',(sys.argv[4:] or ['medium'])[0],'-tune','grain','-threads','2','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-video_track_timescale','12288',o],check=True); return k
n=sum(ThreadPoolExecutor(int(os.environ.get('JOBS','3'))).map(one,range(len(S)))); open(T+'/l','w').write(''.join(f"file '{T}/{i:02d}.mp4'\n" for i in range(len(S)))); print(n,'pictures',round(n/F,2),'s; missing:',', '.join(lack) or 'nothing')
subprocess.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i',T+'/l','-i',wav,'-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','320k','-movflags','+faststart','-shortest',out],check=True); shutil.rmtree(T)
