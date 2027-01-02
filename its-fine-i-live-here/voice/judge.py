import sys,glob,re; from check import *
sys.path.insert(0,"/root/nyc"); import ast
src=open("design.py").read(); T=ast.literal_eval(src[src.index("T=(")+2:src.index("D=[")].strip())
for f in sorted(glob.glob(sys.argv[1])):
    r=listen(f,T); p=f0(f); print("%s err %.2f dur %.1f wpm %d f0 %.0fHz spread %.1fst | %s"%(f,r["err"],r["dur"],r["wpm"],p[0],p[1],r["heard"][:230]),flush=True)
