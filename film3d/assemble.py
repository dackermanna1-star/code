"""python3 film3d/assemble.py picturesdir score.wav out.mp4   the shots in the order of edit.json, black where it says so; a missing shot stands in as grey, so a half-finished film can be watched
On top of the pictures: a little glow round the lights, darker corners, film grain that is new in every picture (none in the black)."""
import glob,json,os,struct,subprocess,sys
D,wav,out=sys.argv[1:4]; F=24; W,H=1920,804; DEEP="curves=all='0/0 .12/.085 .3/.25 .65/.65 1/1'"; a=[]; g=[]; n=0; lack=[]
V=out+'.corners.pgm'; r2=lambda x,y:((x/W-.5)/.62)**2+((y/H-.5)/.72)**2; open(V,'wb').write(b'P5 %d %d 65535\n'%(W,H)+b''.join(struct.pack('>H',round(65535*max(.3,1-.52*r2(x,y)))) for y in range(H) for x in range(W)))
for i,q in enumerate(json.load(open(os.path.dirname(os.path.abspath(__file__))+'/edit.json'))['shots']):
    k=round(q[-1]*F); n+=k; name=q[0] if len(q)>1 else None; have=len(glob.glob(f'{D}/{name}/[0-9]*.png')) if name else 0
    end=f'settb=1/{F},setpts=N,setsar=1,format=gbrp10le[s{i}]'
    if name and have:
        a+=['-framerate',str(F),'-start_number','1','-i',f'{D}/{name}/%04d.png']; lack+=[f'{name} {have}/{k}']*(have<k)
        g.append(f'[{i}]format=gbrp16le,scale={W}:{H}:flags=lanczos,tpad=stop_mode=clone:stop=-1,trim=end_frame={k},split[a{i}][b{i}];[b{i}]scale=480:-2,colorlevels=rimin=.62:gimin=.62:bimin=.62,gblur=14,scale={W}:{H}:flags=bilinear,format=gbrp16le,setsar=1[c{i}];[a{i}]format=gbrp16le,setsar=1[d{i}];[d{i}][c{i}]blend=all_mode=screen:all_opacity=.45,format=gbrp16le[e{i}];movie={V},format=gbrp16le,setsar=1,loop=-1:1,setpts=N/{F}/TB[m{i}];[e{i}][m{i}]blend=all_mode=multiply:shortest=1,{DEEP},format=gbrp,noise=c0s=7:c0f=t+u:c1s=6:c1f=t+u:c2s=7:c2f=t+u,{end}')
    else:
        if name: lack.append(name+' none')
        a+=['-f','lavfi','-i',f'color={"gray" if name else "black"}:s={W}x{H}:r={F}']; g.append(f'[{i}]trim=end_frame={k},{end}')
N=len(g); g.append(''.join(f'[s{i}]' for i in range(N))+f'concat=n={N}:v=1,format=yuv420p[v]'); print(n,'pictures',round(n/F,2),'s; missing:',', '.join(lack) or 'nothing')
subprocess.run(['ffmpeg','-v','error','-y',*a,'-i',wav,'-filter_complex',';'.join(g),'-map','[v]','-map',f'{N}:a','-c:v','libx264','-crf','16','-preset','medium','-tune','grain','-threads',os.environ.get('TH','4'),'-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:a','aac','-b:a','320k','-movflags','+faststart','-shortest',out],check=True); os.unlink(V)
