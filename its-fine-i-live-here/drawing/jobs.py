import sys; from q import add
from poses import H,MED,CU; from plates import I,BG,RED
ART="/root/nyc/art"; REFSHEET=ART+"/ref_red.png"
LINE=("Gritty observational graphite pencil drawing by a master draughtsman: nervous expressive contour line of varying weight, dense black cross-hatching, smudged graphite, visible construction lines, rough cream paper tooth. ")
def pose_prompt(n):
    fr,d=H[n]
    return (f"The same young ginger-haired woman from the reference image, identical face, hair, freckles, blue denim jacket, charcoal t-shirt and blue jeans, redrawn in a completely new pose and expression: {d}. "
            f"Framing: {fr}. Anatomically correct hands with five fingers. "+LINE+
            "Strong side light. Only two muted colours: burnt ginger in the hair and faded denim blue in the jacket; her skin is uncoloured graphite and bare paper. Plain empty cream paper background, no signature, no text.")
def plate_prompt(n):
    refs,col,sc=I[n]
    return sc+" "+LINE+f"Atmospheric chiaroscuro, deep blacks, cinematic composition, drawn to the edges of the paper. Mostly monochrome graphite with selective muted coloured pencil accents only: {col}. No signature, no caption."
def bg_prompt(n):
    col,sc=BG[n]
    return sc+" "+LINE+f"Atmospheric, cinematic perspective, richly observed details, drawn to the edges of the paper. Mostly monochrome graphite with selective muted coloured pencil accents only: {col}. No signature, no caption."
def refpath(r): return [REFSHEET,[0,0,832,1040,512,640]] if r=="red" else [f"{ART}/raw/plates/{r}.png",[0,0,1344,768,896,512]]
def q_pose(n,seed=1,tag="",pri="10"): add(pri,f"pose_{n}{tag}",pose_prompt(n),f"{ART}/raw/poses/{n}{tag}.png",*((960,1040) if n.startswith("cu_") else (832,1040)),seed,[[REFSHEET,[176,20,676,562,640,688] if n.startswith("cu_") else [0,0,832,1040,576,720]]])
def q_plate(n,seed=1,tag="",pri=None): add(pri or ("20" if not [r for r in I[n][0] if r!="red"] else "21"),f"plate_{n}{tag}",plate_prompt(n),f"{ART}/raw/plates/{n}{tag}.png",1344,768,seed,[refpath(r) for r in I[n][0]])
def q_bg(n,seed=1,tag=""): add("15",f"bg_{n}{tag}",bg_prompt(n),f"{ART}/raw/bg/{n}{tag}.png",1344,768,seed)
if __name__=="__main__":
    k=sys.argv[1]; names=sys.argv[2].split(",") if len(sys.argv)>2 else None
    for n in (names or {"pose":H,"plate":I,"bg":BG}[k]): {"pose":q_pose,"plate":q_plate,"bg":q_bg}[k](n)
