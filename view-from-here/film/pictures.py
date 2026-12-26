"""Every painted picture in the film. "after" keeps the composition of an earlier picture, so that one place can grow old."""
STYLE = " Photographed on large format film by a master landscape photographer, natural light, rich but muted colours, clean sky, vast sense of scale, quiet and majestic, no text."
NOBODY = " Nobody there."
HILL = "Wide view from the top of a grassy hill. On the left in the foreground, a simple wooden bench seen from behind, beside one old spreading lime tree. Below, a broad river winds across the valley. On the far bank, "
SAME = "The same view from exactly the same camera position, with the same shape of hill, river and horizon, but "

P = {
# ---- this evening
"hill_now": dict(p=HILL + "a modern European city with a few towers, church spires and many apartment blocks, at dusk, hundreds of small warm lit windows, the last orange light on the horizon, blue hour." + NOBODY),
"hill_night": dict(after="hill_now", p=SAME + "late at night: deep blue darkness, the city full of warm lights reflected in the river, a clear starry sky. The bench and the tree are dark silhouettes." + NOBODY),
"icecore": dict(p="Close view of a long clear cylinder of ancient glacier ice, an ice core, lying on a cold steel tray and lit from behind, fine horizontal layers and thousands of tiny trapped air bubbles glowing pale blue, dark laboratory." + NOBODY),
"strata": dict(p="A towering canyon wall of layered sedimentary rock, hundreds of thin bands of ochre, rust, cream and grey, late raking sunlight, a tiny lone juniper tree at the top for scale." + NOBODY),
# ---- ten, a hundred
"hill_10": dict(after="hill_now", p=SAME + "ten years later, on a bright spring morning: the bench freshly painted dark green, the lime tree a little larger and covered in fresh light green leaves, daisies in the grass, soft morning sun over the same city." + NOBODY),
"hill_100": dict(after="hill_now", p=SAME + "a hundred years later at golden sunset: two old people sit close together on the bench, seen from behind. The city across the river has changed, slender new towers covered with hanging gardens, trees on every roof, white sails on the river."),
"city_tall": dict(p="A future city of immensely tall slender pale towers rising out of low morning clouds, linked by thin bridges, warm sunrise light, seen from the air." + NOBODY),
"city_green": dict(p="A future European city turned into a garden, apartment buildings overflowing with trees and climbing plants, canals instead of streets, storks nesting on the roofs, soft afternoon light, seen from a low rooftop." + NOBODY),
"city_drowned": dict(p="A half flooded European city at dusk, calm sea water up to the third floor windows of old stone apartment buildings, small boats moored to balconies, a few lamps lit, the water like a mirror, pink sky." + NOBODY),
# ---- a thousand
"door": dict(p="A quiet hallway of an abandoned old apartment, a coat still hanging on a hook, one key on a nail beside a closed front door, thick dust, a single beam of sunlight from the side." + NOBODY),
"table": dict(p="An abandoned kitchen, a wooden table with two cups and a bowl covered in pale dust, a chair pushed back, curtains moving in an open window, ivy beginning to come in over the sill, soft light." + NOBODY),
"metro": dict(p="An abandoned underground metro station completely flooded with still dark green water up to the platform edge, the vaulted tiled ceiling reflected perfectly, a shaft of daylight falling from the stairs, ferns growing on the steps." + NOBODY),
"gutter": dict(p="Old city rooftops seen from the roof edge in the second spring after everybody left, long grass, dandelions and small poppies growing out of the gutters and between the tiles, silent streets below, clear morning." + NOBODY),
"bank": dict(p="The grand marble hall of an abandoned bank, broken glass dome letting in a shaft of sunlight, dead leaves drifting across the floor, a pair of white storks standing in a huge nest of sticks built on the brass counter."),
"birch": dict(p="A wide street of concrete apartment blocks, abandoned for forty years, hundreds of slender white birch trees growing straight through the cracked asphalt, rusted cars sunk in moss, soft rain." + NOBODY),
"root": dict(p="Extreme close up of a thick tree root forcing apart a crack in wet concrete, raindrops, bright green moss, tiny ferns, shallow depth of field." + NOBODY),
"rust": dict(p="Looking up inside the broken shell of a concrete skyscraper, rusted steel bars hanging like vines, whole floors fallen away, sky visible through the top, trees growing on the ledges, birds circling." + NOBODY),
"towers": dict(p="The leaning broken remains of a few skyscrapers standing in a sea of dense forest at sunrise, mist between them, ivy up to the top floors, one tower half collapsed, a great flock of birds." + NOBODY),
"hill_1000": dict(after="hill_now", p=SAME + "a thousand years later on a golden autumn morning: the bench has rotted away, the city has been swallowed by a dense autumn forest, only broken stumps of towers and one church spire rise out of the red and golden trees, mist over the river, no lights." + NOBODY),
"leaves": dict(p="Looking straight down from high above at a dense autumn forest that has grown over a vanished city, the old street grid still visible as perfectly straight crossing lines of bright golden trees among dark green ones, morning light." + NOBODY),
"street_leaves": dict(p="Inside an old autumn forest, a perfectly straight avenue of fallen golden leaves runs between the trees into the mist, one leaning rusted street lamp half covered in ivy, faint sun." + NOBODY),
# ---- ten thousand
"dam": dict(p="An enormous ancient concrete dam in a mountain gorge, thousands of years old, broken in the middle, a huge white waterfall pouring through the gap, trees growing along the top, rainbow in the spray." + NOBODY),
"cathedral": dict(p="A ruined gothic cathedral standing alone in an ancient forest, roof gone, buried in ivy and wild roses up to its tall empty windows, deer grazing in the nave, beams of morning sun through the mist."),
"rushmore": dict(p="The four giant granite faces of Mount Rushmore, weathered and streaked with lichen, tall wild pine forest grown up to their chins, mist, an eagle gliding past, early morning light." + NOBODY),
"sahara_dry": dict(p="The Sahara desert, wide golden sand dunes to the horizon with a flat basin in the middle distance and a few dark rock outcrops, hard clear light, blue sky." + NOBODY),
"sahara_green": dict(after="sahara_dry", p=SAME + "ten thousand years later the rains have returned: the dunes are covered in bright green grass and wild flowers, the basin is a great blue lake with reeds, acacia trees, hippos in the water, zebras and giraffes far away, towering rain clouds with sunbeams."),
"pyramids": dict(p="The three great pyramids of Giza, ancient and eroded, standing in an endless green meadow of tall grass and red poppies, a wide slow river with reeds, a herd of antelope far away, soft clouds after rain, golden morning light."),
# ---- a hundred thousand
"pines_night": dict(p="A clear moonless night, the black silhouettes of tall pine trees along the very bottom of the picture, and above them an enormous empty smooth dark blue sky without any stars, faint glow at the horizon." + NOBODY),
"icefront": dict(p="A gigantic wall of blue white glacier ice, a kilometre high, standing over a dark pine forest, broken trees at its foot, snow blowing off the top, low winter sun, tiny birds for scale." + NOBODY),
"hill_ice": dict(after="hill_now", p=SAME + "a hundred thousand years later in an ice age: no tree, no bench, no city, the whole valley is filled by an immense glacier with long dark curving stripes and deep blue crevasses, snow on the hill, cold pale sunrise." + NOBODY),
"ice_cave": dict(p="Inside a vast glowing blue cave beneath a glacier, smooth scalloped ice ceiling, a meltwater stream running over ground rock and boulders, light coming through the ice." + NOBODY),
"hill_lake": dict(after="hill_now", p=SAME + "after the ice has melted: bare hills of pale gravel with the first yellow flowers, and where the city was, a huge perfectly clear turquoise blue glacial lake, distant snowy mountains reflected in it, crisp spring light." + NOBODY),
"brick": dict(p="Looking down through perfectly clear shallow turquoise lake water at a bed of smooth round pebbles, and among the grey and white stones a few worn rounded pieces of red brick and one of blue glazed tile, rippling light patterns." + NOBODY),
# ---- a million
"hill_million": dict(after="hill_now", p=SAME + "a million years later at dusk: untouched wilderness, wind-blown silver grass on the hill, strange flat-topped trees, the river has moved and split into many shining channels, new sharp mountains on the horizon, first stars." + NOBODY),
"million_night": dict(p="Night over a wild untouched river valley with braided shining channels, black silhouettes of strange flat-topped trees at the edges, a wide smooth dark blue sky without any stars filling most of the picture." + NOBODY),
"fox": dict(p="A graceful wild animal descended from the fox, a million years from now, longer legs, silver and rust striped coat, large ears and a very long tail, standing alert on a grassy hilltop at dawn, mist in the valley behind, looking into the distance."),
"crows": dict(p="A small group of very large glossy black crow-like birds with thick beaks and violet sheen, sitting together on a bare rock on a hill at blue dusk, one of them holding a carefully made hooked twig, a wild valley behind."),
# ---- ten million
"f_hall": dict(p="A forest ten million years in the future, trees as tall as cathedrals with smooth pale trunks branching like ribs, huge translucent crimson and amber leaves glowing like stained glass, soft shafts of light, violet ferns on the forest floor." + NOBODY),
"f_flowers": dict(p="A valley of gigantic unknown flowers taller than trees, translucent petals in coral, cream and deep blue, unfolding in the first sunlight, dew, hummingbird-like creatures hovering, mist behind."),
"f_canopy": dict(p="Above an endless unknown rainforest at sunrise, crowns of trees in teal, copper and pink, thousands of glowing floating seeds like small lanterns rising through the mist." + NOBODY),
"f_herd": dict(p="A herd of tall gentle unknown animals with long necks, pale striped fur and branching antlers like coral, wading through a shallow mirror lake in a forest of willow-like blue trees, golden mist."),
"hill_10m": dict(after="hill_now", p=SAME + "ten million years later at sunrise: the hill is covered in strange luminous flowers in violet and gold, an unknown umbrella-shaped tree with crimson leaves stands on the left, the valley is a lush alien-looking jungle in teal and copper colours with waterfalls, flocks of unknown birds." + NOBODY),
"f_night": dict(p="An unknown forest at night ten million years from now, giant mushrooms, vines and flowers glowing softly in turquoise and violet, reflected in a still black pool, fireflies, a large moon behind the branches." + NOBODY),
"f_falls": dict(p="Dozens of waterfalls pouring from hanging gardens on towering green rock pillars into a turquoise lagoon, unknown pink and orange blossoming trees on the ledges, rainbow mist, tiny white birds." + NOBODY),
"f_birds": dict(p="Thousands of unknown long-winged birds, white with scarlet wing tips, rising from a shallow rose coloured lake at sunrise, mountains covered in blossoming forest behind, reflections."),
"f_reef": dict(p="Under the clear surface of a warm tropical sea ten million years from now, a reborn coral reef in extraordinary shapes and colours, towers, fans and spirals, shoals of unknown silver and violet fish, sunbeams from above."),
# ---- a hundred million
"beach_100m": dict(after="hill_now", p=SAME + "a hundred million years later: the valley is a warm shallow sea, long white waves come in to a wide sandy beach below the hill, sharp young mountains across the bay, strange palm-like trees, enormous clouds." + NOBODY),
"cliff": dict(p="A huge sea cliff of layered pale limestone and grey shale at low sun, one single thin dark rust coloured line running perfectly straight through the whole length of the cliff, waves at its foot, seabirds." + NOBODY),
"cliff_close": dict(p="Extreme close up of a layered rock face, a thin dark band between pale stone layers, inside the band crushed flecks of rust, brick red dust, green glass and small flattened pieces of coloured plastic turned to stone, raking light." + NOBODY),
# ---- two hundred and fifty million
"coast_250": dict(p="The single endless coast of a future supercontinent from a great height, a rust red desert meeting one immense dark blue ocean, long white surf, thin clouds, curved horizon, low sun." + NOBODY),
"dunes": dict(p="Mountain-high red sand dunes with razor sharp curving crests stretching to the horizon, deep violet shadows, low burning sun, wind blowing sand from the ridges, no plants." + NOBODY),
"sandstorm": dict(p="A colossal wall of red dust, kilometres high, rolling across an empty flat red desert towards the camera, lightning inside it, the sun a dim white disc." + NOBODY),
"volcano": dict(p="A vast volcanic plain at dusk, long glowing rivers of lava from a line of low erupting fissures, black rock, huge ash clouds lit red from below, heat haze." + NOBODY),
"dunes_night": dict(p="Enormous smooth sand dunes at night under starlight, dark blue and silver, the top two thirds of the picture a smooth clear dark blue sky without any stars, faint pale glow along the horizon." + NOBODY),
"burrow": dict(p="A tiny shrew-like mammal with very large dark eyes and round ears at the entrance of its burrow in the sand at night, lit by starlight, looking up, out of focus dunes behind."),
"dunes_dawn": dict(p="Dawn over endless sculpted dunes in apricot, rose and lilac, one thin line of fog lying in the valleys between them, a perfectly clear sky, silence." + NOBODY),
# ---- six hundred million
"eclipse_land": dict(p="A shallow sea at low tide with strange dark rock pools and low purple plants under a deep twilight sky in the middle of the day, orange glow all around the horizon like a sunset in every direction, smooth dark blue sky above without sun or moon." + NOBODY),
# ---- a billion
"hill_billion": dict(after="hill_now", p=SAME + "a billion years later: the hill is bare cracked yellow earth, the river is a dry winding bed of white stones, the plain is empty and shimmering with heat, a fierce white sun in a pale hazy sky." + NOBODY),
"forest_dead": dict(p="A whole forest of bleached white dead trees standing in pale dust to the horizon, long shadows, a huge bright white sun in a washed out sky." + NOBODY),
"grass_last": dict(p="The last dry golden grass on Earth, a few thin tufts bending in the wind on a cracked plain, a huge hazy sun behind, dust in the air." + NOBODY),
"moss": dict(p="Close up of one tiny cushion of bright green moss with a single drop of water, in the shade of a crack in a bare grey mountain rock, hot empty desert far below out of focus." + NOBODY),
"sea_pale": dict(p="An empty rocky coast and a calm grey green sea under a pale colourless white sky, no plants, no birds, thin haze, a large bright sun." + NOBODY),
"sea_orange": dict(after="sea_pale", p=SAME + "the sky has turned a deep hazy orange, thick methane haze, the sun is a blurred amber disc, the sea is dark green and still like the young Earth." + NOBODY),
"sea_steam": dict(p="An endless ocean slowly turning into cloud, vast columns of white vapour rising from calm steaming water into gigantic towering clouds many kilometres high, pearl coloured light." + NOBODY),
"clouds_top": dict(p="Above an unbroken white ocean of clouds covering the entire planet, soft gigantic cloud towers and valleys, blinding golden sunrise, deep dark sky above, curved horizon." + NOBODY),
"salt": dict(p="An endless plain of white salt with perfect polygon patterns where an ocean used to be, a thin film of water reflecting a pale peach sky, a huge low sun, no life." + NOBODY),
"seabed": dict(p="The dry floor of the Atlantic ocean, a vast white salt valley kilometres deep, and rising out of it gigantic dark jagged mountains that were once under the sea, hazy amber light, incredible scale." + NOBODY),
"whale": dict(p="The dry white salt floor of a vanished ocean, the curved ribs of a rock formation like an enormous stone whale skeleton half buried in salt, long blue shadows, pale hazy sun." + NOBODY),
"deep_rock": dict(p="A hidden cave deep underground, wet black rock covered with glistening mats of living microbes in orange, turquoise and purple, a small clear pool, faint light." + NOBODY),
# ---- billions
"galaxy_salt": dict(p="Night over a flat white salt desert with a thin mirror of water, an enormous spiral galaxy tilted across the whole sky with a bright golden core and blue dusty arms, reflected in the water, stars." + NOBODY),
"galaxy_two": dict(p="Night over dark mountains, the entire sky filled by two merging galaxies, long glowing streams of stars, pink and blue nebula clouds, two golden cores, breathtaking." + NOBODY),
"sun_half": dict(p="Dawn on a barren salt plain, a gigantic swollen deep red sun fills half of the sky above the horizon, its surface mottled with slow dark convection cells, black rocks in the foreground, red light on everything." + NOBODY),
"hill_molten": dict(after="hill_now", p=SAME + "seven billion years later: the whole landscape is glowing molten rock, the river is a river of lava, the hill is black glass with bright orange cracks, and an immense red giant sun covers the entire sky." + NOBODY),
"lava_sea": dict(p="An ocean of slowly moving lava with thin black crust plates and bright glowing orange cracks under a sky completely filled by a gigantic red star." + NOBODY),
# ---- trillions
"ember_land": dict(p="The surface of a dead frozen dark planet, black rock and blue white ice, lit only by one tiny intensely bright white star no larger than a point high in a black sky, long hard shadows." + NOBODY),
"red_dwarf": dict(p="A quiet rocky world with a still dark sea under a small dim deep red star low on the horizon, a red glittering path on the water, a black sky with only four or five faint stars." + NOBODY),
"last_window": dict(p="A dark sleeping city at night in winter, row after row of black apartment buildings and dark roofs with a little snow, and exactly one single small warm lit window in the middle of it all." + NOBODY),
# ---- and back
"city_lights": dict(p="A living European city from the air just after sunset, thousands of warm windows, street lamps and moving car lights, bridges over a river, deep blue sky with a last orange band, trams, life everywhere."),
"bench_close": dict(p="An empty old wooden bench on a grassy hill at blue dusk seen from behind, soft glowing out of focus city lights far below, a few lime leaves on the seat, warm and quiet." + NOBODY),
}
