"""clip.py out.mp4 [--half] prefix... : join + mix a stretch of the show"""
import sys; sys.path.insert(0,'/tmp/claude-0/s/580219458783/scratchpad/tools'); import episode,subprocess; from kit import *; from mix import mix
A=[a for a in sys.argv[1:] if a!='--half']; D=f'{R}/out/'+('half' if '--half' in sys.argv else 'full'); S=[s for s in ALL if any(s.name.startswith(p) for p in A[1:])]
w=A[0][:-4]+'.wav'; mix(S,w); open(w+'.txt','w').write(''.join(f"file '{D}/{s.name}.mp4'\n" for s in S))
subprocess.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i',w+'.txt','-i',w,'-c:v','copy','-af','loudnorm=I=-16:TP=-1.5:LRA=11','-ar','48000','-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart',A[0]],check=True)
print(A[0],round(sum(s.frames for s in S)/24,1),'s')
