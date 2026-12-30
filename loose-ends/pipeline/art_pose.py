"""Key poses for every character, drawn from the approved design sheet."""
import json,sys
R='/tmp/claude-0/s/580219458783/scratchpad'; pick=json.load(open(f'{R}/art/design_pick.json'))
T="The same character from the reference image, {tr}. Same face, same body, same clothes, same colors, same drawing style: thick wobbly uneven black brush-pen outlines, completely flat solid colors, no shading. New pose: {d} Full body visible, plain solid flat bright green background, no shadow, no text."
TR={'wendell':"a lilac purple potato-shaped man, bald with one wavy brown hair on top, tiny pupils, white shirt, red tie with a yellow duck, brown shorts",
'denise':"a tall skinny woman with green-teal skin and an extremely long droopy pointed witch-like nose that hangs down past her chin, a very long thin bent neck, black hair bun with a yellow pencil, dark bags under half-closed eyes, black wrinkled blazer, thin black legs",
'craig':"a glass casserole dish full of beige noodle casserole with a face: left eye a bloodshot human eyeball, right eye a green olive, breadcrumb eyebrows, noodle moustache",
'gary':"a pale grey bald man with a few thin hairs sticking up, one giant round bright red eye and the other eye squeezed shut into a wrinkled slit, a very wide smile full of teeth, mustard yellow cardigan, grey trousers, bare feet, long fingers",
'barb':"a short old lady with a gigantic perfectly round bright pink hairdo, small wrinkly face, round black glasses, red lipstick, white dentures, pearl necklace, blue flower dress, yellow frilly apron, pink rubber gloves and pink boots",
'harold':"a tiny ancient bald old man with brown wrinkled skin, gigantic pointy drooping ears, two white hair tufts, light blue shirt, in a big white bed with a light blue blanket",
'doctor':"an extremely tall man with a very narrow tall rectangular beige head, tiny half-closed eyes, white doctor coat with huge square shoulders, stethoscope, bare thin legs and bare feet",
'coffin':"a very wide man with salmon red sweaty skin, black flat-top hat, thick black moustache, giant chin, black suit, gold chain with a white flower",
'karen':"a woman with pink skin, huge curly orange hair, big nose, green cardigan, black shorts, bare feet"}
TC="The same subject from the reference image, {tr}. Same design, same colors, same drawing style: thick wobbly uneven black brush-pen outlines, completely flat solid colors, no shading. Change: {d} Plain solid flat bright green background, no shadow, no text."
P={
'wendell':{
 'joy':"jumping with both arms thrown straight up in the air, overjoyed, ecstatic open-mouthed smile.",
 'confused':"head tilted, scratching his forehead with one finger, dumb confused face, one eyebrow up, small open mouth.",
 'cry':"both hands pressed on his cheeks, sobbing, huge wobbling tears in the eyes, quivering frown.",
 'panic':"screaming in terror, arms stretched out stiff, eyes bulging hugely, enormous open mouth.",
 'hold':"standing and holding both forearms out in front of his belly as if carrying a wide tray, proud gentle smile.",
 'eat':"greedily eating a yellow lemon bar held in one hand, holding two more yellow lemon bars in the other hand, cheeks stuffed full, crumbs everywhere, happy.",
 'wave':"waving hello cheerfully with one hand raised high, big friendly smile.",
 'run':"running away in panic, side view facing right, legs a blur, arms flailing behind him, terrified.",
 'whisper':"leaning to one side with one hand cupped next to his mouth, telling a proud secret, smug smile."},
'denise':{
 'vape':"holding the vape pen up to her mouth and looking away bored, a small puff of white vapor.",
 'cross':"arms crossed tightly, extremely unimpressed flat stare, closed frowning mouth.",
 'pinch':"pinching the bridge of her nose with two fingers, eyes shut in pain, exhausted.",
 'yell':"furiously yelling and pointing one finger to the side, eyes wide open with rage, mouth wide open.",
 'shock':"horrified, eyes wide open for the first time, shoulders raised, both hands up in front of her, mouth slightly open.",
 'sad':"looking down softly with a single tear, one hand on her chest, vulnerable small mouth.",
 'drive':"both arms stretched forward gripping an invisible steering wheel, hunched, tired flat stare ahead.",
 'run':"sprinting away in panic, side view facing right, long legs, blazer flapping, neck stretched forward.",
 'dish':"holding up an empty clean blue glass casserole dish in one hand and looking at it, mildly impressed."},
'gary':{
 'cradle':"tenderly cradling a blue glass casserole dish covered with tin foil wrapped in a dirty pink baby blanket in both arms like a newborn baby, loving smile.",
 'awe':"kneeling with long spidery hands clasped together, weeping with joy, tears streaming from the one big eye, enormous smile.",
 'stare':"standing perfectly straight and stiff, arms hanging, leaning his head forward uncomfortably close to the viewer, staring, unnerving wide closed-teeth smile.",
 'propose':"down on one knee, holding up a tiny ring made of twisted tin foil, hopeful smile.",
 'flamingo':"holding a pink plastic garden flamingo with both hands and biting its head off, chewing calmly, staring at the viewer.",
 'broken':"his neck twisted completely around like a wrung towel, head tilted upside-down sideways, white bandage wrapped around the head, still smiling politely."},
'barb':{
 'clasp':"hands clasped together next to her cheek, head tilted, adorable sweet smile, eyes closed happily.",
 'tray':"proudly holding out a plate full of yellow lemon bars with both hands, sweet hostess smile.",
 'glare':"completely still, arms down, smile gone, dark terrifying glare over the top of her glasses, thin tight mouth, shadow over the eyes.",
 'gloves':"raising both hands in tight pink rubber gloves like a surgeon, fingers spread, evil grin, glasses glowing white.",
 'rage':"lunging forward with both gloved hands like claws, screaming with rage, enormous open mouth full of dentures, pink hair exploding outward like flames, veins on forehead.",
 'full':"both hands over her stuffed bulging mouth with noodles hanging out, cheeks huge, eyes watering, shocked.",
 'sick':"swaying dizzy, face turning bright green, eyes pointing different ways, tongue out, one hand on her belly.",
 'dying':"lying flat on her back on the floor, seen from the side, face green, one weak hand reaching up, glasses crooked, dying dramatically."},
'coffin':{
 'point':"shouting and pointing straight at the viewer with one stubby finger, aggressive salesman grin.",
 'folder':"holding out a brown paper folder with one hand, other hand on hip, impatient.",
 'wide':"both arms spread wide open like a showman, huge fake salesman smile with one gold tooth.",
 'nervous':"sweating heavily, pulling at his collar with one finger, looking sideways, nervous.",
 'scream':"screaming in terror, both hands on his head, his black hat flying high up off his bald sweaty head."},
'doctor':{
 'watch':"looking down at his wristwatch, arm raised, bored.",
 'pillow':"holding a big white pillow flat in front of him with both hands, deadpan face.",
 'press':"side view facing left, leaning over and pressing a white pillow straight down with both stiff arms, blank bored face looking at the viewer.",
 'sit':"sitting down with legs crossed, hands on knee, checking his wristwatch, blank bored face."},
'karen':{
 'confused':"stopped crying, staring blankly in confusion, one eyebrow raised, mouth hanging slightly open, mascara streaks.",
 'plead':"leaning forward with both hands clasped begging, sobbing loudly, tears flying.",
 'scream':"screaming in horror with both hands on her cheeks, eyes popping, enormous open mouth."},
}
C={
'craig':{
 'noble':"the casserole face looks up to the sky nobly with an inspired poetic expression, mouth slightly open.",
 'sad':"the casserole face looks down sadly, drooping noodle moustache, wet eye, small frown.",
 'smug':"the casserole face has a smug raised breadcrumb eyebrow and an irritating little smirk.",
 'scream':"the casserole face is screaming in fear, both mismatched eyes bulging, mouth wide open.",
 'leap':"the living casserole monster leaps out of the empty dish into the air, long noodle arms spread wide like a flying superhero, heroic determined face, peas flying, no glass dish."},
'harold':{
 'yell':"the old man sits bolt upright in the bed, yelling furiously, pointing one bony finger, eyes popping out, toothless mouth wide open.",
 'dead':"the old man lies flat, dead, eyes shut like two crosses, long tongue hanging out, arms flopped off the bed.",
 'casket':"instead of a hospital bed, the old man sits upright inside an open brown wooden coffin with white satin lining, yelling furiously and pointing one bony finger, wearing a black funeral suit.",
 'finger':"the old man lies flat with his head on the pillow, one bony arm raised straight up with the index finger pointing up, mouth open."},
}
jobs=[]
for d,tt in ((P,T),(C,TC)):
    for c,ps in d.items():
        for p,desc in ps.items():
            w,h=512,512
            if c=='harold': w,h=640,512
            if c=='craig' and p!='leap': w,h=576,448
            if c in('denise','doctor') and p not in('run','press'): w,h=448,640
            jobs.append(dict(id=f'{c}_{p}',prompt=tt.format(tr=TR[c],d=desc),refs=[f'{R}/art/design2/{pick[c]}.png'],refsize=512 if c=='denise' else 448,w=w,h=h,seed=3))
order=['denise','wendell','craig','gary','barb','harold','doctor','coffin','karen']
jobs.sort(key=lambda j:order.index(j['id'].split('_')[0]))
if __name__=='__main__': json.dump(jobs,open(f'{R}/art/jobs/pose.json','w'),indent=1); print(len(jobs))
