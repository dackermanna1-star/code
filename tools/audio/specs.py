"""What to cut from which recording.  Keys are fs:<freesound id> or in:<inaturalist sound id>.

t   start, end in seconds      hp, lp  high / low pass in Hz       nr   max noise reduction in dB
fi, fo  fade in / out (s)      ch      channel (default: best)     gain extra manifest gain
ride    slow level riding window (s)  peak  bed limiter ceiling (dB)
"""

BEDS = {
 'bed_night_1': dict(src='fs:473570', t=(88, 140), hp=120, desc='Night, Tambopata (Peru): dense, very steady wall of crickets and katydids, 3-12 kHz'),
 'bed_night_2': dict(src='fs:868734', t=(8, 60), hp=150, desc='Night, Tresor reserve (French Guiana): crickets with irregular tree-frog chirps and drips, more spacious than night_1'),
 'bed_night_3': dict(src='fs:450536', t=(44, 96), hp=260, order=4, desc='Night, Amazon interior: bright high insect layers with a slow pulsing cricket at 4 kHz'),
 'bed_night_frogs': dict(src='fs:420919', t=(4, 56), hp=90, desc='Frog and toad chorus on the bank of the Tefe river (Amazonas, Brazil), swelling in waves, few insects'),
 'bed_day_1': dict(src='fs:473569', t=(110, 162), hp=130, desc='Day, Tambopata (Peru): steady insect shimmer, 4-10 kHz, hardly any birds'),
 'bed_day_2': dict(src='fs:658098', t=(62, 114), hp=420, order=4, desc='Day, Amazonas (Brazil): light insects with scattered mid-distance forest birds'),
 'bed_dawn': dict(src='fs:408048', t=(200, 252), hp=130, desc='Dawn near Tauary (Amazonas, Brazil): birds, distant toucans and crickets'),
 'bed_dusk': dict(src='fs:868748', t=(465, 517), hp=130, desc='Dusk, Tresor reserve (French Guiana): thick layered insects swelling, with some small frogs'),
 'bed_rain_light': dict(src='fs:578067', t=(0.5, 46), hp=260, order=4, desc='Drizzle and drips on leaves, no wildlife'),
 'bed_rain_medium': dict(src='fs:183162', t=(22, 70), hp=90, desc='Steady rain in rainforest foliage, no wildlife'),
 'bed_rain_heavy': dict(src='fs:410078', t=(156, 204), hp=170, order=3, desc='Tropical downpour at night near Tauary (Amazonas, Brazil); thunder rumble filtered out'),
 'bed_rain_water': dict(src='fs:248282', t=(22, 70), hp=100, desc='Rain on the surface of a lake: fine drops and plinks'),
 'bed_rain_ground': dict(src='fs:673946', t=(46, 94), hp=300, order=4, desc='Rain on mud, puddles and soil, recorded in the Amazon rainforest'),
 'bed_stream': dict(src='fs:559955', t=(1, 49), hp=250, desc='Close small forest stream, bubbling'),
 'bed_river': dict(src='fs:674672', t=(34, 82), hp=60, desc='Wide distant water: waterfall and river through the forest (Venezuela)'),
 'bed_wind_light': dict(src='fs:346106', t=(122, 170), hp=90, desc='Leaves and fronds moving in a light wind'),
 'bed_wind_strong': dict(src='fs:826772', t=(12, 60), hp=70, desc='Gusts building in a grove of trees'),
 'bed_fire': dict(src='fs:414767', t=(2, 50), hp=70, peak=-5.5, desc='Small wood fire: close crackle and pops over a low soft flame sound'),
}


def cuts(src, times, pre=0.02, post=0.06, **kw):
    """Several takes cut from one recording; pre/post pad the detected event."""
    return [dict(src=src, t=(round(max(0, a - pre), 3), round(b + post, 3)), **kw) for a, b in times]


def wild(species, takes, hp, lp, nr=14, fi=0.03, fo=0.12, **kw):
    """Animal calls: takes are (source, start, end); band-limited to the call and gently denoised."""
    return [dict(src=k, t=(a, b), hp=hp, lp=lp, nr=nr, fi=fi, fo=fo, species=species, **kw) for k, a, b in takes]


SHOTS = {
 # ---- weather
 'thunder_close': [
  dict(src='fs:717907', t=(0.45, 13.5), hp=25, fi=0.005, fo=3, desc='single close clap, dry'),
  dict(src='fs:717909', t=(3.3, 14.5), hp=25, lp=9000, fi=0.01, fo=3, desc='single close crack')],
 'thunder_mid': [
  dict(src='fs:446753', t=(0.6, 15), hp=25, fi=0.05, fo=4, desc='heavy strike and long roll, no rain'),
  dict(src='fs:581125', t=(3.3, 14.5), hp=25, lp=2600, fi=0.3, fo=3, desc='crackling clap with roll'),
  dict(src='fs:559804', t=(0.9, 15), hp=25, lp=2200, fi=0.3, fo=4, desc='booming roll')],
 'thunder_far': [
  dict(src='fs:567728', t=(69, 82), hp=25, lp=1800, fi=1.5, fo=3, desc='distant roll'),
  dict(src='fs:567728', t=(86, 101), hp=25, lp=1800, fi=1.5, fo=4, desc='distant roll, two swells'),
  dict(src='fs:584946', t=(2, 17), hp=25, lp=1200, fi=2, fo=3, desc='very distant rumble'),
  dict(src='fs:584946', t=(37, 52), hp=25, lp=1200, fi=1.5, fo=3, desc='very distant rumble'),
  dict(src='fs:486557', t=(3.5, 17), hp=25, lp=900, fi=2, fo=4, desc='low far rumble')],

 # ---- footsteps, one file per step
 'step_leaf': cuts('fs:218305', [(4.08, 4.38), (6.25, 6.69), (7.38, 7.91), (9.70, 10.17), (11.13, 11.52), (20.0, 20.55),
   (28.03, 28.36), (31.62, 32.08), (33.84, 34.34), (53.40, 53.70)], hp=70, nr=10),
 'step_mud': cuts('fs:726826', [(2.66, 2.97), (3.47, 3.83), (9.54, 9.96), (12.18, 12.64), (15.23, 15.70), (16.80, 17.21),
   (20.14, 20.62), (21.84, 22.28), (27.62, 28.09), (33.22, 33.73)], hp=70, nr=8),
 'step_water': cuts('fs:342932', [(4.87, 5.48), (5.88, 6.70), (12.45, 13.14), (13.50, 14.21), (14.52, 15.38), (16.62, 17.02),
   (18.91, 19.37), (21.57, 22.09)], hp=80, nr=6),
 'step_twig': cuts('fs:552006', [(0.17, 0.60), (1.92, 2.23), (3.06, 3.27), (4.83, 5.31), (6.05, 6.27), (7.98, 8.17),
   (10.97, 11.24), (13.02, 13.51)], pre=0.01, hp=90, fi=0.004),
 'step_soil': cuts('fs:208102', [(6.59, 6.78), (7.05, 7.25), (8.00, 8.23), (8.96, 9.14), (9.40, 9.62), (10.34, 10.57)], hp=50),

 # ---- foliage
 'brush': cuts('fs:594774', [(4.00, 4.71), (4.89, 5.43), (7.08, 7.79), (11.95, 12.51), (12.68, 13.54)], hp=200, nr=8, fi=0.04, fo=0.15)
   + cuts('fs:635053', [(2.42, 3.12), (3.28, 4.00), (5.10, 5.62)], hp=200, nr=6, fi=0.03, fo=0.12),
 'rustle': cuts('fs:874461', [(4.05, 4.62), (5.63, 6.51), (7.71, 8.71)], hp=350, nr=10, fi=0.04, fo=0.2, desc='something moving in a bush')
   + cuts('fs:628400', [(6.46, 7.55), (29.34, 30.98)], hp=350, nr=8, fi=0.03, fo=0.15, desc='animal steps on dry leaves'),
 'wing': [
  dict(src='fs:689998', t=(0.4, 3.2), hp=90, fo=0.5, species='Columba livia', desc='pigeon-sized bird bursting away'),
  dict(src='fs:655322', t=(4.9, 6.6), hp=120, nr=6, fi=0.05, fo=0.3, desc='wing beats close by')],

 # ---- drips
 'drip_leaf': cuts('fs:836411', [(6.73, 6.77), (7.08, 7.12), (8.75, 8.78), (9.71, 9.77), (12.56, 12.60), (17.41, 17.44),
   (19.00, 19.02), (27.68, 27.71)], pre=0.006, post=0.06, hp=350, nr=14, nfft=512, fi=0.003, fo=0.045),
 'drip_water': cuts('fs:12654', [(2.12, 2.29), (9.60, 9.77), (16.53, 16.70), (18.87, 19.05), (28.41, 28.59), (35.73, 35.93)],
   pre=0.01, post=0.12, hp=300, nr=12, fi=0.003, fo=0.08),

 # ---- wood
 'creak': [
  dict(src='fs:441041', t=(6.42, 7.2), hp=250, nr=14, fo=0.1),
  dict(src='fs:441041', t=(10.95, 11.8), hp=250, nr=14, fo=0.1),
  dict(src='fs:95264', t=(14.84, 15.45), hp=300, nr=12, fo=0.08),
  dict(src='fs:608345', t=(1.7, 3.45), hp=120, nr=6, fo=0.1)],
 'crack': [
  dict(src='fs:608344', t=(3.17, 4.45), hp=60, fi=0.004, fo=0.15),
  dict(src='fs:695978', t=(7.0, 7.5), hp=60, fi=0.004, fo=0.1),
  dict(src='fs:695978', t=(9.38, 10.0), hp=60, fi=0.004, fo=0.15)],
 'treefall': [dict(src='fs:867720', t=(0.6, 6.3), hp=35, fo=0.8, desc='dead tree splitting and hitting the forest floor')],

 # ---- flying insects near the ear
 'buzz': [
  dict(src='fs:75191', t=(0.05, 0.46), hp=150, fi=0.08, fo=0.12, desc='fly passing'),
  dict(src='fs:75191', t=(0.58, 1.0), hp=150, fi=0.12, fo=0.1, desc='fly passing'),
  dict(src='fs:662970', t=(3.2, 6.0), hp=300, lp=6000, nr=14, fi=0.5, fo=0.6, desc='mosquito')],

 # ---- gear
 'flash_click': cuts('fs:154656', [(4.50, 4.64), (7.55, 7.66)], pre=0.01, post=0.04, hp=120, fi=0.002, fo=0.03),
 'torch_ignite': [dict(src='fs:462111', t=(0.37, 1.22), hp=60, fi=0.01, fo=0.3, desc='match strike and flare')],
 'torch_out': [dict(src='fs:879957', t=(0.28, 2.6), hp=80, fi=0.01, fo=1.4, desc='fire doused, hiss')],
 'cloth': cuts('fs:555307', [(1.72, 2.60), (3.39, 4.04), (4.58, 5.16), (12.86, 13.75)], hp=100, fi=0.04, fo=0.12),

 # ---- day birds
 'piha': wild('Lipaugus vociferans', [('in:78724', 2.75, 4.75), ('fs:789765', 1.85, 3.65), ('in:1851757', 0.65, 2.45)], 900, 6000),
 'toucan': wild('Ramphastos tucanus', [('in:1315660', 21.4, 25.3), ('in:2258800', 3.5, 5.3)], 700, 5000)
   + wild('Ramphastos sp.', [('fs:404114', 40.4, 44.9)], 700, 5200),
 'macaw': wild('Ara ararauna', [('in:355469', 8.5, 11.5), ('in:338814', 2.1, 3.9)], 350, 8000)
   + wild('Ara chloropterus', [('in:2271938', 0.9, 4.6)], 350, 8000),
 'parrot': wild('Amazona farinosa', [('in:2258314', 1.8, 5.3)], 500, 9000) + wild('Pionus menstruus', [('in:2217527', 12.0, 14.6)], 700, 9000)
   + wild('Amazona amazonica', [('in:1290788', 3.2, 7.0)], 600, 9000),
 'oropendola': wild('Psarocolius decumanus', [('in:30509', 1.9, 3.4), ('in:2276208', 0.15, 1.45)], 250, 9000)
   + wild('Psarocolius angustifrons', [('in:577729', 3.7, 5.7)], 250, 9000),
 'antbird': wild('Myrmoborus myotherinus', [('in:1499238', 2.3, 5.3)], 1900, 5200) + wild('Hypocnemis peruviana', [('in:577224', 26.6, 29.9)], 1500, 6000)
   + wild('Percnostola rufifrons', [('in:998620', 4.6, 7.4)], 1600, 4000) + wild('Thamnophilus praecox', [('in:593795', 2.1, 5.4)], 650, 2400),
 'tinamou': wild('Tinamus major', [('in:338820', 8.4, 16.9)], 800, 1900) + wild('Crypturellus cinereus', [('in:1772509', 1.0, 2.7)], 900, 2200)
   + wild('Crypturellus undulatus', [('in:1699682', 2.1, 4.6)], 600, 1800) + wild('Crypturellus variegatus', [('in:1287434', 0.7, 6.7)], 1100, 2200),
 'trogon': wild('Trogon viridis', [('in:2258862', 0.7, 6.5)], 650, 2600) + wild('Trogon melanurus', [('in:538797', 0.25, 5.9)], 450, 3000),
 'wren': wild('Cyphorhinus arada', [('in:576347', 17.4, 22.1)], 800, 5000) + wild('Henicorhina leucosticta', [('in:835306', 3.8, 5.5)], 1600, 5000)
   + wild('Cyphorhinus sp.', [('in:1502689', 10.7, 12.9)], 800, 6000),
 'woodpecker': wild('Campephilus melanoleucos', [('in:834004', 0.45, 1.35)], 110, 2600, fo=0.1) + wild('Dryocopus lineatus', [('in:1556157', 0.5, 1.7)], 250, 3500, fo=0.1),
 'songbird': wild('Turdus lawrencii', [('in:2241713', 1.3, 3.6)], 1400, 8000) + wild('Laniocera hypopyrra', [('in:1611076', 3.8, 11.0)], 1900, 4200)
   + wild('Patagioenas plumbea', [('in:835827', 0.3, 2.0)], 330, 1500) + wild('Xiphorhynchus guttatus', [('in:1188009', 1.7, 7.4)], 900, 6000),

 # ---- night birds
 'potoo': wild('Nyctibius grandis', [('in:857966', 0.8, 2.8), ('in:123988', 21.65, 23.2)], 250, 2500)
   + wild('Nyctibius griseus', [('in:338679', 1.8, 5.9), ('in:167504', 0, 2.8)], 450, 1900),
 'owl': wild('Megascops watsonii', [('in:1281233', 0.9, 6.6)], 420, 1100) + wild('Lophostrix cristata', [('in:1284047', 0.6, 1.9)], 220, 1100)
   + wild('Pulsatrix perspicillata', [('in:1543809', 2.8, 5.9)], 180, 900) + wild('Glaucidium hardyi', [('in:1187980', 1.7, 5.1)], 700, 1900),
 'nightjar': wild('Nyctidromus albicollis', [('in:2258758', 1.1, 2.1), ('in:1682299', 3.7, 4.7)], 700, 3500)
   + wild('Nyctiphrynus ocellatus', [('in:833998', 0.5, 1.9)], 700, 3500),

 # ---- frogs
 'frog_boana_boans': wild('Boana boans', [('in:340439', 0.5, 2.3), ('in:515747', 0.25, 3.2)], 250, 3000),
 'frog_leptodactylus_pentadactylus': wild('Leptodactylus pentadactylus', [('in:338817', 0.3, 1.7), ('in:577374', 0.3, 1.8)], 250, 1600),
 'frog_osteocephalus_oophagus': wild('Osteocephalus oophagus', [('in:403424', 0.02, 1.6), ('in:403424', 2.3, 4.5)], 500, 5000),
 'frog_trachycephalus_cunauaru': wild('Trachycephalus cunauaru', [('in:834000', 0.5, 3.9), ('in:577412', 1.7, 3.7)], 300, 3500),
 'frog_rhinella_margaritifera': wild('Rhinella margaritifera', [('in:1535901', 1.4, 3.8), ('in:1535901', 4.8, 7.3)], 700, 4500),
 'frog_rhinella_marina': wild('Rhinella marina', [('in:405221', 1.2, 7.0)], 350, 1500),
 'frog_scinax_ruber': wild('Scinax ruber', [('in:1358032', 2.1, 5.7)], 500, 6000),
 'frog_adenomera_sp': wild('Adenomera sp.', [('in:2025052', 0.55, 1.6), ('in:2025052', 2.05, 3.2)], 1500, 7000),
 'frog_dendropsophus_minutus': wild('Dendropsophus minutus', [('in:1855759', 2.8, 5.8), ('in:1855759', 8.1, 11.3)], 1500, 7500),
 'frog_allobates_femoralis': wild('Allobates femoralis', [('in:359228', 3.8, 8.3), ('in:1355219', 2.8, 6.4)], 2000, 5500, desc='diurnal'),

 # ---- insects
 'katydid': wild('katydid/cricket', [('in:852007', 1.0, 4.0)], 5200, 12000)
   + wild('katydid/cricket', [('in:192942', 7.9, 11.4)], 3300, 4900) + wild('katydid/cricket', [('in:1980103', 2.0, 4.2)], 4500, 6600)
   + wild('katydid/cricket', [('in:331103', 5.15, 6.1)], 1800, 14000)
   + wild('unidentified insect', [('in:327489', 2.5, 5.3), ('in:327489', 9.6, 11.9)], 4000, 14000, fi=0.1, fo=0.2),
 'cicada': wild('cicada', [('fs:410434', 2.8, 10.2), ('fs:410434', 18.7, 25.2), ('fs:410434', 33.8, 40.2)], 1500, 16000, fi=0.3, fo=0.5)
   + wild('cicada', [('fs:871623', 165, 175)], 1500, 16000, fi=0.8, fo=1.2),

 # ---- mammals
 'howler': wild('Alouatta seniculus', [('in:1238979', 0.2, 3.9)], 120, 3500, fi=0.3, fo=0.6) + wild('Alouatta belzebul', [('in:2113644', 8.05, 16)], 350, 3500, fi=0.5, fo=0.8)
   + wild('Alouatta sp.', [('in:569841', 6, 16)], 120, 3500, fi=0.5, fo=0.8),
 'monkey': wild('Ateles paniscus', [('in:569842', 0.7, 4.0)], 450, 6000) + wild('Plecturocebus toppini', [('in:1527634', 7.4, 15.6)], 450, 5000, fi=0.2, fo=0.4)
   + wild('Sapajus apella', [('in:2137782', 2.3, 5.1)], 500, 9000),
 'nightmammal': wild('Potos flavus', [('in:576276', 3.9, 12.1), ('in:575848', 2.4, 6.4)], 400, 7000, desc='kinkajou, observer identification'),
 'bigcat': wild('Panthera onca', [('in:582602', 0.3, 2.6)], 70, 800, nr=16, desc='jaguar, two low grunts')
   + wild('Caiman sp.', [('fs:403373', 6.3, 9.1)], 80, 3000, desc='small caiman screaming at night, not a cat: use as the mysterious animal'),
}
