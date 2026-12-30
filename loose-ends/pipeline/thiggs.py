import sys; sys.path.insert(0,'/tmp/claude-0/s/580219458783/scratchpad/tools')
from higgs import *
h=Higgs()
L=["<|emotion:enthusiasm|><|prosody:expressive_high|>Denise! Guess what today is!",
"<|style:shouting|>I WENT to the light! I came BACK! About the LID!"]
w=h.gen([(t,None,None) for t in L],max_new=200)
for i,x in enumerate(w): sf.write(f'/tmp/claude-0/s/580219458783/scratchpad/probe/v{i}.wav',x,24000)
