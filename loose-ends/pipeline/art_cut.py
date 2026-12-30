"""full-frame cutaway illustrations and props"""
import json
R='/tmp/claude-0/s/580219458783/scratchpad'; pick=json.load(open(f'{R}/art/design_pick.json')); d=lambda c:f'{R}/art/design2/{pick[c]}.png'
INK=" Weird indie adult animated TV show frame drawn by an underground comic artist, characters with thick wobbly black brush-pen outlines and flat colors, background painted in loose messy gouache. Wide shot, no text."
same="The same character from the reference image, same design: "
F={
'alvarez':(same+"the purple man in the white shirt is slow dancing romantically at a prom under a disco ball, tenderly holding the stiff corpse of a dead old lady with grey skin, X-shaped eyes, tongue hanging out and purple evening dress, her feet dragging on the floor. He has his eyes closed and smiles happily. Pink and purple lights, balloons, streamers."+INK,['wendell']),
'henderson':(same+"the purple man in the white shirt stands in the foreground on the left, splattered all over with red, smiling proudly at the viewer and giving a thumbs up. Behind him at night a suburban house is burning in huge orange flames, and a terrified screaming horse is standing on the roof of the house."+INK,['wendell']),
'toddler':("A serious two year old toddler with a big bald head wearing a tiny black business suit and tie sits behind the steering wheel of a parked black car, seen through the side window, smoking a cigar, looking at the viewer with contempt. In front of the car is a parking sign that says \"DENISE\"."+INK.replace(', no text',''),[]),
'olives':("Photorealistic close-up photograph inside a dark old refrigerator: a glass jar full of green olives, and every olive has a realistic wet human eyeball in its center staring straight into the camera. Cold blue light, black background, horror film still, 35mm film grain, extremely detailed, disturbing.",[]),
'fridge':("Black and white photograph from a bleak 1960s European art film: view into an open old refrigerator in darkness, one lonely glass casserole dish covered with foil stands at the very back of the empty shelf, one jar of olives next to it, a single bare light bulb, frost, high contrast, melancholic, heavy film grain.",[]),
'barbgross':("The same old lady from the reference image, extreme close-up of only her face filling the whole frame, drawn in disgusting hyper-detailed grotesque style with thousands of tiny ink hatching lines, open pores, chin hairs, deep wrinkles, bloodshot bulging eyes with tiny pupils behind thick glasses, yellow dentures with strings of saliva and smeared red lipstick, sickly purple and green shading, threatening stare. Dark background, no text.",['barb']),
'barbhell':("The same old lady from the reference image, now a giant demonic monster towering over the viewer, seen from below, glasses glowing pure white, her enormous pink hairdo burning like flames, mouth wide open screaming with rows of dentures, holding up huge pink rubber gloves with foam dripping, blood red light, black smoke."+INK,['barb']),
'leap':("Dramatic baroque oil painting in the style of an old master: a heroic living casserole made of tuna noodles with a noble bearded face made of noodles flies through the air with arms spread like an angel, golden divine light rays breaking through dark clouds, green peas and noodles swirling around it like stars, epic, sublime, museum masterpiece, cracked varnish.",['craig']),
'throat':("View straight into the gigantic wide open mouth of an old lady, huge yellow dentures above and below, smeared red lipstick, pink tongue, uvula, a deep black throat in the center, thick glasses visible at the top edge."+INK,['barb']),
'dishwasher':("An open dishwasher seen from the front like the mouth of hell, the racks are full of sharp knives like teeth, glowing blood red and orange light and boiling steam pouring out from inside, dark kitchen around it."+INK,[]),
'book':(same+"the purple man in the white shirt proudly hands a completely burnt smoking library book over the counter to a horrified old librarian in a library."+INK,['wendell']),
'wife':(same+"the tall teal-grey woman in the black blazer stands bored at an open front door holding a small bunch of dead flowers, next to a furious old woman in a bathrobe with hair curlers who is crying and screaming at her."+INK,['denise']),
'snake':(same+"the purple man in the white shirt smiles happily at the viewer while an enormous green python has swallowed his entire right arm up to the shoulder, in a living room with an empty terrarium."+INK,['wendell']),
'shelf':("Close-up of a pastel mint wooden kitchen shelf with a neat row of identical clean glass casserole dishes, each dish has a strip of masking tape with a handwritten name on it: \"KOWALSKI\", \"ALVAREZ\", \"HENDERSON\"."+INK.replace(', no text',''),[]),
'gap':("Close-up of a pastel mint wooden kitchen shelf with a neat row of identical clean glass casserole dishes with masking tape labels, in the middle there is one empty dusty gap between the dishes with a strip of masking tape on the shelf that says \"PINKUS\"."+INK.replace(', no text',''),[]),
'todd':("Amateur flash photograph from 2015, slightly blurry: an ordinary smug man with a goatee, a fedora and wraparound sunglasses holding up a very small fish at a lake, red date stamp in the corner, photorealistic, faded print.",[]),
'holy':("Glorious divine golden light rays bursting out from the center of the picture, clouds, tiny fat cherubs with trumpets around the edges, religious ceiling painting, thick gouache brush strokes, empty bright white center. No text.",[]),
}
P={
'dish':"a clean empty clear glass casserole baking dish with two small handles, seen from the front",
'foil':"a glass casserole baking dish with two small handles completely covered with crumpled silver tin foil, seen from the front",
'lemonbar':"one single square yellow lemon bar with powdered sugar and one bite taken out of it",
'tray':"a big white plate piled high with square yellow lemon bars with powdered sugar",
'ladle':"a big metal soup ladle",
'book':"an old worn red library book with a stamp card sticking out",
'pillow':"a big plain white hospital pillow",
'flamingo':"a pink plastic garden flamingo on a metal stick, side view",
'casket':"an open shiny brown wooden coffin with white satin lining seen from the side, the lid open and standing up, empty",
'burst':"a cheap yellow and red spiky starburst price sticker from a used car commercial that says \"DEAD?\"",
'burst2':"a cheap red and yellow spiky starburst price sticker from a used car commercial that says \"$99*\"",
'monitor':"an old hospital heart rate monitor machine on a wheeled stand, black screen",
'hearse':"an old long black hearse car with a dented door, exact side view facing right",
'closed':"a closed shiny brown wooden coffin with brass handles, side view",
'body':"a dead body completely covered by a white sheet lying on a steel morgue table with wheels, side view, only two old bare feet sticking out with a toe tag",
'noodles':"a splat of beige tuna noodle casserole with green peas and noodles flying in all directions",
}
jobs=[dict(id=k,prompt=p,refs=[d(c) for c in r],refsize=448,w=1152,h=640,seed=4) for k,(p,r) in F.items()]
props=[dict(id=k,prompt=v[0].upper()+v[1:]+". Drawn by an underground comic artist with thick wobbly uneven black brush-pen outlines and completely flat solid colors, no shading. Single object centered on a plain solid flat bright magenta background, no shadow"+(".","" )[ '"' in v]+(" No text." if '"' not in v else "."),w=448,h=448,seed=4) for k,v in P.items()]
if __name__=='__main__':
    json.dump(jobs,open(f'{R}/art/jobs/cut.json','w'),indent=1); json.dump(props,open(f'{R}/art/jobs/props.json','w'),indent=1); print(len(jobs),len(props)); print(props[0]['prompt'],props[9]['prompt'],sep='\n')
