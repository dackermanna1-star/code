S=", black and white cinematic film still, natural film grain, deep blacks, soft window light, melancholic, quiet, understated, no text"
N=", black and white cinematic film still, low key, deep blacks, heavy atmosphere, natural film grain, cinematic wide shot, no text"
P={ # name: (w,h,prompt)
"cottage":(1280,720,"A small 17th century stone farmhouse alone in flat English countryside on a freezing winter night, a single window faintly lit by candlelight, bare trees, frost on the fields, thin mist"+N),
"quartpot":(1280,720,"A single old dented pewter quart tankard with a handle standing on a rough oak table beside a single burning candle, 17th century, almost everything in darkness"+N),
"cradle":(1280,720,"A small empty 17th century wooden baby cradle with a hooded end and low curved rockers standing on a stone floor in front of a large stone hearth where a low fire is dying, a folded wool blanket, bare stone walls, nothing else in the room"+N),
"stile":(1280,720,"A simple old wooden step stile, two plank steps over a low wooden fence rail in a gap in a hedgerow beside a narrow country lane, hard frost, dark dawn, mist over empty fields, nobody there"+N),
"runner":(1280,720,"Seen from far behind, a lone woman in a long 17th century dress and shawl running away down a narrow frozen country lane between bare hedgerows into thick fog, motion blur"+N),
"graves":(1280,720,"A row of very small old unmarked headstones in a country churchyard, hoarfrost on the grass, fog, bare tree"+N),
"sickbed":(1280,720,"An empty iron bed with crumpled white sheets beside a tall window with thin curtains, 1870s provincial house in the Balkans, a wooden chair next to it, dim morning"+N),
"rummage":(1280,720,"A rummage sale in a school gymnasium in 1968, long folding tables covered with old coats, table lamps, books and boxes, empty of people, late afternoon light"+S),
"terminal":(1280,720,"A Teletype Model 33 computer terminal from the 1960s, a bulky plastic teleprinter with a keyboard standing on its own metal pedestal, a big roll of paper feeding out of the top and a paper tape reader on its left side, in the corner of an empty school room, two empty wooden chairs in front of it, light from a window"+S),
"phone":(1280,720,"A black rotary dial telephone on a small hallway table beneath a window at dusk, 1970s family house, long shadows, nobody there"+N),
"contract":(1280,720,"A fountain pen lying on a typed legal contract on a dark desk under a small desk lamp, 1980, shallow depth of field"+N),
"piano":(1280,720,"A small 18th century wooden fortepiano with thin straight tapered legs and no pedals, narrow keyboard, its thin lid open, standing alone in a bare plastered room around 1800, one candle, moonlight coming through one tall window with wooden shutters, dust in the air"+N),
"cave":(1280,720,"Deep inside a dark limestone cave, a low ring built from broken stalagmites on the cave floor, small fires burning on the ring, light flickering on the cave walls, nobody there"+N),
"cavemoon":(1280,720,"A lone Neanderthal man wearing furs, seen from behind in silhouette, standing at the edge of a cliff looking up at an enormous full moon, night, thin clouds"+N),
"crowd":(1280,720,"A dense crowd of ordinary people in 1910s clothes walking toward the camera on a wide city street, women in shawls and wide hats, children, old women, young men, workers in caps, many different faces, long lens"+S),
"moonbase":(1280,720,"A riveted iron spacecraft shaped like a diving bell standing on the surface of the Moon, brass portholes, footprints in grey dust, black sky, a lone explorer in a canvas and brass pressure suit"+N),
"loom":(1280,720,"A vast 1950s computing hall where the machine is made of thousands of hanging knotted cords stretched between tall wooden frames, technicians in white coats walking between the cords reading knots with their fingers"+S),
"bronze":(1280,720,"A gigantic ancient bronze machine made of hundreds of interlocking gear wheels filling a marble hall with Greek columns, robed people operating it, shafts of sunlight and dust"+N),
"altcity":(1280,720,"An unfamiliar river city at night from another history, tall tapering terraced towers of carved stone with spiral ramps winding around them and hundreds of small lamp-lit windows, rope bridges and hanging gardens between the towers, a long silent glass tram on a stone viaduct, reflections in black water, no skyscrapers, no modern buildings"+N),
"altstatue":(1280,720,"A tall weathered stone statue of an unknown middle-aged woman holding a coil of rope, standing in a rainy empty city square with unfamiliar round architecture, pigeons"+N),
"altclass":(1280,720,"A 1930s school classroom seen from the back row, children at wooden desks listening to a teacher pointing at a large wall painting of an unknown queen, unfamiliar uniforms"+S),
"altmemorial":(1280,720,"An enormous curved stone war memorial wall in fog covered with rows of small carved circular symbols, one old man standing in front of it with his hat in his hands"+N),
"altfilm":(1280,720,"Seen from behind, a person sitting alone at a desk late at night in a dark room, faint glow of a small round screen, papers pinned on the wall, window with rain"+N),
}
PT=", black and white studio portrait, looking into the lens, plain dark backdrop, sharp eyes, natural skin texture, period accurate, slight film damage, no text"
F={
"f01":"1860s wet plate collodion portrait of a stern woman about 50 with grey hair in a bun, high collared dark dress",
"f02":"1890s cabinet card portrait of a thin man about 35 with a crooked nose, dark side parting and a worn wool suit",
"f03":"1920s portrait of a young Black woman aviator in a leather flying coat, short hair, faint smile",
"f04":"1930s portrait of an elderly West African mathematician man with white beard, embroidered robe and round spectacles",
"f05":"1950s portrait of a Polynesian man about 45 in a navy captain style uniform with unfamiliar insignia, calm expression",
"f06":"1960s portrait of a South Asian woman engineer about 40, sari and laboratory coat, tired kind eyes",
"f07":"1970s portrait of a long haired man about 28 with a large moustache holding an unfamiliar stringed instrument",
"f08":"1940s portrait of a heavyset man about 60, bald, scar on the cheek, military coat with unfamiliar round medals",
"f09":"1900s portrait of an Andean woman about 30 with two long braids and a patterned shawl, proud expression",
"f10":"1880s portrait of a freckled teenage girl about 17 in a plain school dress, serious expression",
"f11":"1910s portrait of a Japanese man about 50 with thin moustache, western suit, white hair",
"f12":"1980s portrait of an ordinary middle aged woman with glasses and a knitted jumper, gentle expression",
}
for k,v in F.items(): P[k]=(768,960,v+PT)
