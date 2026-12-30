import json
R='/tmp/claude-0/s/580219458783/scratchpad'
ST="A character from a weird indie adult animated TV show drawn by an underground comic artist. Thick wobbly uneven black brush-pen outlines, completely flat solid colors, absolutely no shading, no gradients, no highlights. Crude simple lumpy shapes, awful proportions, ugly-cute, deadpan, very funny. The character: "
FB=" Full body, standing awkwardly, facing the viewer, on a plain solid flat bright green background, no shadow."
D={
'wendell':"a huge potato-shaped lilac purple man with an enormous lumpy completely bald head, exactly one long curly hair standing on top, tiny round googly eyes set extremely far apart and looking in different directions, no nose, an enormous stupid delighted open smile with only two teeth, a tight short-sleeved white dress shirt, a red necktie with a yellow rubber duck on it, tiny brown shorts, skinny arms, small bare feet.",
'denise':"a very tall skinny teal-grey woman with an absurdly long bent neck, a long droopy pointed nose hanging down, heavy dark bags under half-closed bored eyes, tiny sour frown, messy black hair bun with a yellow pencil stuck in it, slouching in a huge wrinkled black blazer and thin black trousers, holding a small silver vape pen.",
'gary':"a horrible hunched skinny pale grey bald man-creature with extremely long thin arms and long spidery fingers hanging to the floor, five greasy hairs, one gigantic bulging bloodshot eye while the other eye is just an empty wrinkled closed slit, a far too wide polite smile full of tiny square human teeth, a dirty mustard yellow cardigan with one button, saggy long grey underpants, bare feet.",
'barb':"a short squat elderly suburban lady with a gigantic perfectly round pink hairdo three times bigger than her face, tiny wrinkly face in the middle, thick round glasses making her pupils tiny, a very wide false-teeth smile with smeared red lipstick, pearl necklace, floral blue dress with a frilly yellow apron, big pink rubber dish gloves.",
'coffin':"a short extremely wide sweaty man with a gigantic square stubbly chin that is bigger than the rest of his head, tiny close-together eyes, a crooked shiny black toupee, a thick black moustache, reddish-pink skin, a tight black undertaker suit with a white flower, a gold chain, tiny feet in shiny black shoes.",
'doctor':"an enormously tall rectangular man with gigantic square shoulders and a very tiny long beige head, dead half-closed dot eyes, a tiny flat straight mouth, a long white doctor coat, a stethoscope, holding a clipboard, very thin short legs.",
'karen':"a weeping middle-aged woman with a swollen puffy pink face, enormous frizzy orange hair, black mascara streaming down her cheeks, big wobbly lips, a lumpy green cardigan, thick ankles, holding a crumpled tissue.",
'timmy':"a small eerie boy with a perfect brown bowl haircut, a very long pale rectangular face, two tiny black dot eyes, a tiny flat mouth, a red and white striped shirt, grey shorts, holding the string of a single black balloon.",
}
C={
'craig':ST.replace('The character: ','')+"The character is a glass casserole baking dish with two small handles, seen straight from the front, piled high with an old lumpy mound of beige tuna noodle casserole with green peas and hanging noodles. The mound has the noble dignified face of an old philosopher: one eye is a big bloodshot human eyeball, the other eye is a green olive with a red pimento, thick breadcrumb eyebrows, a drooping moustache made of noodles, a small mouth. On a plain solid flat bright green background, no shadow.",
'harold':ST.replace('The character: ','')+"The character is a tiny ancient dying old man sitting up in a big white hospital bed, seen from the front at a slight angle, leaning on a huge pillow. His head is a wrinkled raisin with gigantic drooping ears, three white hairs, big watery eyes, toothless mouth, pale blue hospital gown, thin arms on top of the pale blue blanket. The whole bed is visible. On a plain solid flat bright green background, no shadow.",
}
jobs=[]
order=['wendell','denise','gary','barb','craig','coffin','doctor','harold','karen','timmy']
for s in (1,2):
    for k in order:
        jobs.append(dict(id=f'{k}_{s}',prompt=ST+D[k]+FB if k in D else C[k],w=704 if k in('craig','harold') else 576,h=512 if k=='craig' else 576,seed=s*7))
json.dump(jobs,open(f'{R}/art/jobs/design2.json','w'),indent=1); print(len(jobs))
