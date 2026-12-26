"""Every painted picture in the film. "after" keeps the composition of an earlier picture, so that one place can grow old."""
STYLE = " Masterful landscape photograph, crisp and clean, smooth sky, natural light, rich but muted colours, vast sense of scale, quiet and majestic."
NOBODY = " Nobody there."
HILL = "Wide view from the top of a grassy hill. On the left in the foreground, a simple wooden bench seen from behind, beside one old spreading lime tree. Below, a broad river winds across the valley. On the far bank, "
KEEP = "Keep the camera position, the hill in the foreground, the river and the horizon exactly where they are. "

P = {
# ---- this evening
"hill_now": dict(p=HILL + "a modern European city with a few towers, church spires and many apartment blocks, at dusk, hundreds of small warm lit windows, the last orange light on the horizon, blue hour." + NOBODY),
"icecore": dict(p="Close view of a long clear cylinder of ancient glacier ice, an ice core, lying on a cold steel tray and lit from behind, fine horizontal layers and thousands of tiny trapped air bubbles glowing pale blue, dark laboratory." + NOBODY),
"strata": dict(p="A towering canyon wall of layered sedimentary rock, hundreds of thin bands of ochre, rust, cream and grey, late raking sunlight, a tiny lone juniper tree at the top for scale." + NOBODY),
# ---- ten, a hundred
"hill_100": dict(after="hill_now", p="Two old people sit close together on the bench, seen from behind. It is golden sunset. Replace the apartment blocks with slender pale towers covered in hanging gardens and trees. Add a few white sails on the river. " + KEEP),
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
"hill_1000a": dict(after="hill_now", p="Remove the bench. Remove every building, every road and every light. Replace the whole city with dense wild autumn forest in red, orange and gold that covers the far bank all the way to the horizon. A few broken overgrown concrete stumps and one ruined church tower stick out of the trees. Golden misty morning light. " + KEEP),
"hill_1000": dict(after="hill_1000a", p="Replace the distant town, all houses and all lights on the plain behind the church with unbroken autumn forest and soft low mist, all the way to the horizon. No houses, no roofs, no lamps. The church is now a roofless ruin covered in ivy, only broken walls and one broken tower. " + KEEP),
"leaves": dict(p="Looking straight down from high above at a dense autumn forest that has grown over a vanished city, the old street grid still visible as perfectly straight crossing lines of bright golden trees among dark green ones, morning light." + NOBODY),
"street_leaves": dict(p="Inside an old autumn forest, a perfectly straight avenue of fallen golden leaves runs between the trees into the mist, one leaning rusted street lamp half covered in ivy, faint sun." + NOBODY),
# ---- ten thousand
"dam": dict(p="An enormous ancient concrete dam in a mountain gorge, thousands of years old, broken in the middle, a huge white waterfall pouring through the gap, trees growing along the top, rainbow in the spray." + NOBODY),
"cathedral": dict(p="A ruined gothic cathedral standing alone in an ancient forest, roof gone, buried in ivy and wild roses up to its tall empty windows, deer grazing in the nave, beams of morning sun through the mist."),
"rushmore": dict(seed=3, p="The Mount Rushmore memorial in South Dakota, four carved granite presidents in a row on one mountain, Washington, Jefferson, Roosevelt and Lincoln, all four faces clearly visible, now ancient and abandoned, streaked with lichen, wild pine forest growing up over the rubble below them, thin mist, early morning light." + NOBODY),
"sahara_dry": dict(p="The Sahara desert, wide golden sand dunes to the horizon with a flat basin in the middle distance and a few dark rock outcrops, hard clear light, blue sky." + NOBODY),
"sahara_green": dict(after="sahara_dry", p="Cover all the sand dunes in bright green grass and wild flowers. Turn the flat basin into a great blue lake with reeds and hippos. Add acacia trees, and zebras and giraffes far away. Towering rain clouds with sunbeams. Keep the shape of the land, the rocks and the horizon exactly where they are."),
"pyramids": dict(p="The three great pyramids of Giza, ancient and eroded, standing in an endless green meadow of tall grass and red poppies, a wide slow river with reeds, a herd of antelope far away, soft clouds after rain, golden morning light."),
# ---- a hundred thousand
"icefront": dict(p="A gigantic wall of blue white glacier ice, a kilometre high, standing over a dark pine forest, broken trees at its foot, snow blowing off the top, low winter sun, tiny birds for scale." + NOBODY),
"hill_ice": dict(after="hill_now", p="Remove the tree, the bench and every building. Fill the entire valley with an immense blue white glacier with long dark curving stripes and deep crevasses. Cover the hill in snow. Cold pale sunrise, frozen air. " + KEEP),
"ice_cave": dict(p="Inside a vast glowing blue cave beneath a glacier, smooth scalloped ice ceiling, a meltwater stream running over ground rock and boulders, light coming through the ice." + NOBODY),
"hill_lake": dict(after="hill_now", p="Remove the tree, the bench and every building and all the grass. Replace the city and the river with one huge perfectly clear turquoise blue glacial lake that reflects distant snowy mountains. The hill is bare pale gravel with a few tiny yellow flowers. Crisp spring light. " + KEEP),
"brick": dict(p="Looking down through perfectly clear shallow turquoise lake water at a bed of smooth round pebbles, and among the grey and white stones a few worn rounded pieces of red brick and one of blue glazed tile, rippling light patterns." + NOBODY),
# ---- a million
"million_night": dict(p="Night over a wild untouched river valley with braided shining channels, black silhouettes of strange flat-topped trees at the edges, a wide smooth dark blue sky without any stars filling most of the picture." + NOBODY),
"fox": dict(p="A graceful wild animal descended from the fox, a million years from now, longer legs, silver and rust striped coat, large ears and a very long tail, standing alert on a grassy hilltop at dawn, mist in the valley behind, looking into the distance."),
"crows": dict(p="A small group of very large glossy black crow-like birds with thick beaks and violet sheen, sitting together on a bare rock on a hill at blue dusk, one of them holding a carefully made hooked twig, a wild valley behind."),
# ---- ten million
"f_hall": dict(p="A forest ten million years in the future, trees as tall as cathedrals with smooth pale trunks branching like ribs, huge translucent crimson and amber leaves glowing like stained glass, soft shafts of light, violet ferns on the forest floor." + NOBODY),
"f_flowers": dict(p="A valley of gigantic unknown flowers taller than trees, translucent petals in coral, cream and deep blue, unfolding in the first sunlight, dew, hummingbird-like creatures hovering, mist behind."),
"f_canopy": dict(p="Above an endless unknown rainforest at sunrise, crowns of trees in teal, copper and pink, thousands of glowing floating seeds like small lanterns rising through the mist." + NOBODY),
"f_herd": dict(p="A herd of tall gentle unknown animals with long necks, pale striped fur and branching antlers like coral, wading through a shallow mirror lake in a forest of willow-like blue trees, golden mist."),
"hill_10ma": dict(after="hill_now", p="Remove the bench and every building. Replace the tree with an unknown umbrella-shaped tree with glowing crimson leaves. Cover the hill in strange luminous violet and gold flowers. Replace the city with a lush alien jungle in teal and copper colours, with waterfalls and flocks of white birds. Sunrise. " + KEEP),
"hill_10m": dict(after="hill_10ma", p="Remove the distant town, the church towers and every lamp and light behind the jungle. The jungle in teal and copper colours continues unbroken into morning mist all the way to the horizon. No houses, no roofs, no lamps, no lights. " + KEEP),
"f_night": dict(p="An unknown forest at night ten million years from now, giant mushrooms, vines and flowers glowing softly in turquoise and violet, reflected in a still black pool, fireflies, a large moon behind the branches." + NOBODY),
"f_falls": dict(p="Dozens of waterfalls pouring from hanging gardens on towering green rock pillars into a turquoise lagoon, unknown pink and orange blossoming trees on the ledges, rainbow mist, tiny white birds." + NOBODY),
"f_birds": dict(p="Thousands of unknown long-winged birds, white with scarlet wing tips, rising from a shallow rose coloured lake at sunrise, mountains covered in blossoming forest behind, reflections."),
"f_reef": dict(p="Under the clear surface of a warm tropical sea ten million years from now, a reborn coral reef in extraordinary shapes and colours, towers, fans and spirals, shoals of unknown silver and violet fish, sunbeams from above."),
# ---- a hundred million
"cliff": dict(p="A long high pale limestone sea cliff seen straight on from the water, built of perfectly level horizontal layers like the pages of a closed book. Exactly one thin horizontal layer, halfway up, is dark rust red, a single straight level line that runs across the whole cliff from the left edge of the picture to the right edge. Calm sea at the foot, tiny seabirds, soft morning light." + NOBODY),
"cliff_close": dict(p="Extreme close up of a layered rock face, a thin dark band between pale stone layers, inside the band crushed flecks of rust, brick red dust, green glass and small flattened pieces of coloured plastic turned to stone, raking light." + NOBODY),
# ---- two hundred and fifty million
"dunes": dict(p="Mountain-high red sand dunes with razor sharp curving crests stretching to the horizon, deep violet shadows, low burning sun, wind blowing sand from the ridges, no plants." + NOBODY),
"volcano": dict(p="A vast volcanic plain at dusk, long glowing rivers of lava from a line of low erupting fissures, black rock, huge ash clouds lit red from below, heat haze." + NOBODY),
"dunes_night": dict(p="Enormous smooth sand dunes at night under starlight, dark blue and silver, the top two thirds of the picture a smooth clear dark blue sky without any stars, faint pale glow along the horizon." + NOBODY),
"burrow": dict(p="A tiny shrew-like mammal with very large dark eyes and round ears at the entrance of its burrow in the sand at night, lit by starlight, looking up, out of focus dunes behind."),
"dunes_dawn": dict(p="Dawn over endless sculpted dunes in apricot, rose and lilac, one thin line of fog lying in the valleys between them, a perfectly clear sky, silence." + NOBODY),
# ---- six hundred million
"eclipse_land": dict(p="A shallow sea at low tide with strange dark rock pools and low purple plants under a deep twilight sky in the middle of the day, orange glow all around the horizon like a sunset in every direction, smooth dark blue sky above without sun or moon." + NOBODY),
# ---- a billion
"hill_billion": dict(after="hill_now", p="Remove the tree, the bench, every building and every plant. Everything is bare cracked yellow earth. The river is completely dry, a winding bed of white stones. A huge fierce white sun in a pale hazy sky, heat haze. " + KEEP),
"forest_dead": dict(p="A whole forest of bleached white dead trees standing in pale dust to the horizon, long shadows, a huge bright white sun in a washed out sky." + NOBODY),
"moss": dict(p="Close up of one tiny cushion of bright green moss with a single drop of water, in the shade of a crack in a bare grey mountain rock, hot empty desert far below out of focus." + NOBODY),
"sea_pale": dict(p="An empty rocky coast and a calm grey green sea under a pale colourless white sky, no plants, no birds, thin haze, a large bright sun." + NOBODY),
"sea_orange": dict(after="sea_pale", p="Turn the sky into a deep hazy orange, thick orange haze, the sun is a blurred amber disc, the sea turns dark green and still. Keep the coast, the rocks and the horizon exactly where they are."),
"sea_steam": dict(p="An endless ocean slowly turning into cloud, vast columns of white vapour rising from calm steaming water into gigantic towering clouds many kilometres high, pearl coloured light." + NOBODY),
"seabed": dict(p="The dry floor of the Atlantic ocean, a vast white salt valley kilometres deep, and rising out of it gigantic dark jagged mountains that were once under the sea, hazy amber light, incredible scale." + NOBODY),
"deep_rock": dict(p="A hidden cave deep underground, wet black rock covered with glistening mats of living microbes in orange, turquoise and purple, a small clear pool, faint light." + NOBODY),
# ---- billions
"galaxy_salt": dict(p="Night over a flat white salt desert with a thin mirror of water, an enormous spiral galaxy tilted across the whole sky with a bright golden core and blue dusty arms, reflected in the water, stars." + NOBODY),
"sun_half": dict(p="Dawn on a barren salt plain, a gigantic swollen deep red sun fills half of the sky above the horizon, its surface mottled with slow dark convection cells, black rocks in the foreground, red light on everything." + NOBODY),
# ---- trillions
"ember_land": dict(p="The surface of a dead frozen dark planet, black rock and blue white ice, lit only by one tiny intensely bright white star no larger than a point high in a black sky, long hard shadows." + NOBODY),
"red_dwarf": dict(p="An alien ocean at night. A big round dim deep red sun, dark enough to look into, hangs just above the horizon of a perfectly still black sea, and a long smooth red reflection of it lies on the water. Low dark rocks on the left. A black sky with four or five faint stars. Minimal, silent." + NOBODY),
"last_window": dict(p="A dark sleeping city at night in winter, row after row of black apartment buildings and dark roofs with a little snow, and exactly one single small warm lit window in the middle of it all." + NOBODY),
# ---- and back
"city_lights": dict(p="A living European city from the air just after sunset, thousands of warm windows, street lamps and moving car lights, bridges over a river, deep blue sky with a last orange band, trams, life everywhere."),
"bench_close": dict(p="An empty old wooden bench on a grassy hill at blue dusk seen from behind, soft glowing out of focus city lights far below, a few lime leaves on the seat, warm and quiet." + NOBODY),
}

# the big views are painted large; close views, dark ones and ones that are only seen briefly a little smaller, which saves a quarter of the time
for _n in "icecore strata city_tall city_green city_drowned door table metro gutter bank birch ice_cave brick million_night fox crows icefront cliff_close volcano dunes_night burrow eclipse_land forest_dead moss deep_rock red_dwarf last_window bench_close rushmore".split(): P[_n]["size"] = (1360, 768)
SKIP = ("root", "sun_half", "ember_land", "f_reef")      # drawn or modelled instead
