"""The still pictures: prompts, and a slow, memory-careful way of making them with FLUX.2-klein on a processor.   stills.py embed | stills.py make [names]"""
import sys, os, time, gc
WORK = os.environ.get("FILM_WORK", "/tmp/claude-0/s/257400448162/scratchpad"); SZ = (1536, 864)
B = " Cinematic film still, very minimal composition, large areas of empty dark space, one soft light source, muted earth colours, realistic texture, shallow haze, fine film grain. No text."
W = " Cinematic film still, very minimal composition, almost monochrome, cold grey light, huge empty space, falling snow, realistic, quiet, fine film grain. No text."
R = " Cinematic film still, minimal composition, low warm sunlight, long shadows, dusty air, realistic weathered plaster and stone, muted ochre and off-white, fine film grain. No text."
S = " Early black and white photograph, minimal composition, thick fog, soft grey tones, grain, large empty space. No text."
N = " Contemporary cinematic photograph, minimal composition, blue hour, cool muted colours with a few warm lights, realistic, 50mm lens, shallow depth of field. No text."
P = dict(
    bronze=("Close view of glowing orange molten bronze being poured in a thin bright stream from a small clay crucible into a stone mould on dark earth, in a dark prehistoric workshop hut, sparks, only the rough hands and the wooden tongs of the metalworker at the edge of the light." + B, 11),
    blade=("One newly made prehistoric bronze sickle blade, golden and polished, lying alone on a dark coarse wool cloth, raking light from the left, seen from above." + B, 3),
    ice=("Seen from high above: a wide frozen lake covered in snow, one small jagged black hole broken in the ice, and a single line of footprints leading away from the hole across the empty snow to the edge of the frame. No people." + W, 5),
    shore=("A snowy lake shore in winter fog. A man in a dark wool cloak walks away from the camera, seen from behind. Far behind him, several steps back, follows a small old woman with white hair in a grey cloak, also seen from behind. Tiny figures in a huge white emptiness, bare reeds." + W, 8),
    hands=("Extreme close-up in firelight: the wrinkled, thin hand of a very old woman resting in the smooth hand of a man in his thirties, on a dark woollen blanket, warm glow from one side, everything else black." + B, 4),
    lane=("An empty muddy lane between low thatched timber houses in an Iron Age village at dawn, grey mist. In the dark doorways on both sides villagers stand still and stare toward the camera, their faces lost in shadow. Uneasy, silent." + B, 7),
    harbour=("An ancient Mediterranean harbour in thick morning fog, silhouettes of wooden sailing ships with furled square sails, ropes, one man carrying a wooden beam on his shoulder along the empty quay, seen from behind, still pale water." + B, 9),
    camp=("Night on a bare hillside: dozens of small campfires of an ancient army scattered across a dark valley far below, faint tents, a huge black sky, one spear standing in the ground in the foreground." + B, 13),
    scaffold=("A half-built ancient Greek temple of pale stone under construction, tall fluted columns wrapped in wooden scaffolding, ropes and a timber crane, tiny workers, low angle, dust in the late sunlight, dark sky." + B, 6),
    door=("Inside an unfinished ancient stone building: a new plain wooden door standing in a tall stone doorway, slightly open, a blade of white daylight falling through the gap onto the dusty floor. No people." + B, 2),
    workshop=("A dim ancient carpenters' workshop full of wood shavings and dust, four men planing long planks at benches in a shaft of light, and at the back of the room, apart, one man standing almost completely in shadow with his head bowed over his work." + B, 12),
    ferry=("A small flat wooden ferry boat moored at a river bank in dense blue-grey dusk fog, one tiny oil lantern glowing on a post, an old woman wrapped in a dark shawl sitting on the bank seen from behind, the far bank invisible, still water." + B, 10),
    street1=("A quiet street in a Roman provincial town, red-tiled roofs, plastered white and dark red walls, a paved road, a colonnade, a covered walkway, wooded hills behind, early morning sun, one man in a plain tunic walking away from the camera." + R, 21),
    walnut=("The courtyard garden of a modest Roman house, plastered walls painted dark red, and in the middle a single very small young walnut sapling tied to a stick, newly planted in dark watered earth, warm evening sun, a wooden spade leaning on the wall. No people." + R, 14),
    street2=("The same kind of Roman provincial street long abandoned: roofs fallen in, plaster peeling, grass and young birch trees growing between the paving stones, broken columns, cold grey fog, no people." + " Cinematic film still, minimal composition, cold flat light, desaturated green and grey, realistic, fine film grain. No text.", 22),
    goats=("Goats grazing inside a ruined Roman bath house with no roof, wet moss on broken walls, grass on a cracked mosaic floor, a boy with a stick sitting far away, thick fog." + " Cinematic film still, minimal composition, cold flat light, desaturated green and grey, realistic, fine film grain. No text.", 15),
    window=("Seen from inside a dark abandoned stone room: one small arched window with broken old greenish glass, snow blowing in and lying on the sill and the floor, pale winter daylight outside. No people." + W, 16),
    spring=("A small dark forest spring between mossy rocks, clear black water, a few bronze pins and a clay cup lying under the surface as offerings, one thin ray of light, ferns, mist. No people." + B, 17),
    bull=("An old carved stone relief of a bull's head on the wall of an underground cave temple, lit from below by one oil lamp, deep shadows, everything else black." + B, 18),
    emperor=("A colossal weathered marble head of a Roman emperor, broken nose, lying on its side in darkness, lit from one side, cracks and dust. Only the statue." + B, 19),
    cross=("One very small plain cross made of two pieces of rough wood, hanging alone on a bare whitewashed wall, soft window light from the side, a long shadow. No people." + B, 20),
    things=("A woman's belongings folded neatly on a plain wooden bench in an empty medieval room: a folded linen dress, a wooden comb, a pair of worn leather shoes side by side, soft grey window light. No people." + B, 23),
    basel=("A medieval town on a wide dark river in deep winter seen from the far bank, steep snowy roofs, two unfinished cathedral towers of red stone, a long wooden bridge, thin smoke, heavy grey sky, fourteenth century, tiny and quiet." + W, 24),
    well=("An old stone well with a wooden bucket and rope standing alone in the middle of an empty snow-covered medieval square at dusk, dark houses with closed shutters all around, no people, no footprints near the well." + W, 25),
    island=("A flat snowy river island in a broad dark river in winter fog, and on it the bare timber frame of a large unfinished wooden building, posts and rafters like a skeleton against the grey sky, a few tiny workmen, a small boat at the shore." + W, 26),
    tools=("Medieval carpenter's tools lying on a rough plank seen from above: a broad axe, a mallet, an auger, iron nails, fresh pale wood shavings, light frost, cold side light, deep shadows. No people." + W, 27),
    house=("A large plain windowless wooden barn-like building of new pale planks standing alone on a flat snowy island at night, its one door closed, heavy snow falling, black river behind, no light anywhere, no people." + W, 28),
    pit=("Summer dusk outside a medieval town wall: the dark silhouette of one lone man pushing an empty wooden handcart along a track across a bare field, town towers small in the distance, a dull orange strip of sky, crows, haze." + B, 29),
    rider=("One rider on a horse, very small, crossing an endless flat snow-covered plain in fog, a row of bare trees along the road, seen from far away from the side." + W, 30),
    rails=("Two straight railway tracks running away into thick white fog in winter, seen from low between the rails, frost on wooden sleepers, a dim round light of an approaching old steam locomotive far away, a cloud of steam, 1840s." + S, 31),
    codex=("Extreme close-up of an old leather-bound diary lying open in the dark, thick stained yellow pages covered in dense faded brown ink handwriting, unreadable strokes, curled edges, candlelight from the side." + B, 32),
    zurich=("A rainy street in a modern Swiss city at blue hour, a blue and white tram passing with motion blur, wet asphalt reflecting lights, people with umbrellas as soft blurred shapes, one man in a dark coat standing still in the middle seen from behind." + N, 33),
    children=("Children running and playing on a city square in evening sunlight, only as soft motion-blurred silhouettes with long shadows, pigeons flying up, a fountain, seen from far away, no recognisable faces." + " Contemporary cinematic photograph, minimal composition, soft low golden light, cool shadows, realistic, long exposure, fine grain. No text.", 34),
    museum=("The dark interior of a modern museum hall, long empty room with black walls, one small brightly lit glass display case in the distance with a tiny object inside, and one man in a dark coat standing in front of it, seen from behind, his reflection on the polished floor." + N, 35),
    walk=("A wide empty avenue of bare trees in a modern Swiss lakeside town at blue hour after rain, leading down to the large lit arched windows of a grand old railway station, one man in a dark coat walking toward it seen from behind." + N, 36),
    oakwinter=("One enormous old bare oak tree standing alone on a snow-covered field in white fog, perfectly still, seen from far away, centred, nothing else." + W, 37),
    tropical=("The trunk of a gigantic tropical rainforest tree rising into warm green mist, wet leaves, moss, hanging vines, soft diffuse light, rain drops in the air, no people." + " Cinematic film still, minimal composition, deep green, humid haze, realistic, fine film grain. No text.", 38),
)
if __name__ == "__main__":
    import torch; from diffusers import Flux2KleinPipeline
    torch.set_num_threads(4); M = f"{WORK}/models/klein"; os.makedirs(f"{WORK}/emb", exist_ok=True); os.makedirs(f"{WORK}/img", exist_ok=True); names = sys.argv[2:] or list(P)
    if sys.argv[1] == "embed":
        p = Flux2KleinPipeline.from_pretrained(M, transformer=None, vae=None, torch_dtype=torch.bfloat16)
        with torch.no_grad():
            for n in [n for n in names if not os.path.exists(f"{WORK}/emb/{n}.pt")]: t = time.time(); e = p.encode_prompt(prompt=P[n][0], device="cpu", max_sequence_length=256)[0]; torch.save(e.clone(), f"{WORK}/emb/{n}.pt"); print("emb", n, tuple(e.shape), f"{time.time() - t:.1f}s", flush=True)
    else:
        p = Flux2KleinPipeline.from_pretrained(M, text_encoder=None, tokenizer=None, torch_dtype=torch.bfloat16)
        for n in names:
            n, _, seed = n.partition(":"); f = f"{WORK}/img/{n}.png"
            if os.path.exists(f) and not seed: continue
            t = time.time(); im = p(prompt_embeds=torch.load(f"{WORK}/emb/{n}.pt"), width=SZ[0], height=SZ[1], num_inference_steps=4, guidance_scale=1.0, generator=torch.Generator().manual_seed(int(seed or P[n][1]))).images[0]; im.save(f + ".tmp.png"); os.replace(f + ".tmp.png", f); print(n, f"{time.time() - t:.0f}s", flush=True)
