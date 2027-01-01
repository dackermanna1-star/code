"""What to cut from which recording.  Keys are fs:<freesound id> or in:<inaturalist sound id>.

t   start, end in seconds      hp, lp  high / low pass in Hz       nr   max noise reduction in dB
fi, fo  fade in / out (s)      ch      channel (default: best)     gain extra manifest gain
"""

BEDS = {
 'bed_night_1': dict(src='fs:473570', t=(88, 150), hp=120, desc='Night, Tambopata (Peru): dense, very steady wall of crickets and katydids, 3-12 kHz'),
 'bed_night_2': dict(src='fs:868734', t=(8, 70), hp=150, desc='Night, Tresor reserve (French Guiana): crickets with irregular tree-frog chirps and drips, more spacious than night_1'),
 'bed_night_3': dict(src='fs:450536', t=(44, 106), hp=260, order=4, desc='Night, Amazon interior: bright high insect layers with a slow pulsing cricket at 4 kHz'),
 'bed_night_frogs': dict(src='fs:420919', t=(4, 66), hp=90, desc='Frog and toad chorus on the bank of the Tefe river (Amazonas, Brazil), swelling in waves, few insects'),
 'bed_day_1': dict(src='fs:473569', t=(110, 172), hp=130, desc='Day, Tambopata (Peru): steady insect shimmer, 4-10 kHz, hardly any birds'),
 'bed_day_2': dict(src='fs:658098', t=(62, 124), hp=420, order=4, desc='Day, Amazonas (Brazil): light insects with scattered mid-distance forest birds'),
 'bed_dawn': dict(src='fs:408048', t=(200, 262), hp=130, desc='Dawn near Tauary (Amazonas, Brazil): birds, distant toucans and crickets'),
 'bed_dusk': dict(src='fs:659691', t=(132, 194), hp=180, desc='Dusk, Anavilhanas (Amazonas, Brazil): cicadas and crickets taking over'),
 'bed_rain_light': dict(src='fs:578067', t=(0.5, 46), hp=260, order=4, desc='Drizzle and drips on leaves, no wildlife'),
 'bed_rain_medium': dict(src='fs:183162', t=(22, 84), hp=90, desc='Steady rain in rainforest foliage, no wildlife'),
 'bed_rain_heavy': dict(src='fs:410078', t=(156, 218), hp=170, order=3, desc='Tropical downpour at night near Tauary (Amazonas, Brazil); thunder rumble filtered out'),
 'bed_rain_water': dict(src='fs:248282', t=(22, 84), hp=100, desc='Rain on the surface of a lake: fine drops and plinks'),
 'bed_rain_ground': dict(src='fs:673946', t=(46, 108), hp=300, order=4, desc='Rain on mud, puddles and soil, recorded in the Amazon rainforest'),
 'bed_stream': dict(src='fs:559955', t=(1, 57), hp=250, desc='Close small forest stream, bubbling'),
 'bed_river': dict(src='fs:674672', t=(34, 96), hp=60, desc='Wide distant water: waterfall and river through the forest (Venezuela)'),
 'bed_wind_light': dict(src='fs:346106', t=(122, 184), hp=90, desc='Leaves and fronds moving in a light wind'),
 'bed_wind_strong': dict(src='fs:826772', t=(12, 74), hp=70, desc='Gusts building in a grove of trees'),
 'bed_fire': dict(src='fs:204348', t=(24, 84), hp=60, desc='Small fire: soft flame flutter and crackle'),
}

SHOTS = {}
