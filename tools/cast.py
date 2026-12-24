# Cast list for tools/build_chars_blender.py. Keys: macro body dials, skin, hair and wardrobe (MakeHuman CC0 packs, a few CC-BY).
SYS='makehuman_system_assets'
def m(gender,age,muscle,weight,height,race='caucasian',prop=0.5):
    r={'asian':0.0,'caucasian':0.0,'african':0.0}; r[race]=1.0
    return dict(gender=gender,age=age,muscle=muscle,weight=weight,height=height,proportions=prop,cupsize=0.45,firmness=0.4,race=r)
CAST={
 # --- the survivor (two playable looks)
 'player_m':dict(macro=m(1,.52,.72,.5,.62),skin='middleage_caucasian_male',hair='hair01/hair/cortu_short_messy_hair',top='suitless',grip=True,
    clothes=[('shirts02/clothes/elvs_hooded_sweat_jacket1','top'),('pants01/clothes/cortu_cargo_pants','legs'),('shoes03/clothes/mindfront_shoes_biker_boots_male','shoes'),('gloves01/clothes/toigo_gloves_short','extra')]),
 'player_f':dict(macro=m(0,.48,.62,.46,.55),skin='young_caucasian_female',hair=SYS+'/hair/ponytail01',grip=True,
    clothes=[('shirts01/clothes/toigo_basic_tucked_t-shirt','top'),('pants02/clothes/mindfront_male_trousers_1','legs'),('shoes03/clothes/mindfront_shoes_biker_boots_female','shoes'),('gloves01/clothes/toigo_gloves_short','extra')]),
 # --- the neighbours
 'dad':dict(macro=m(1,.62,.42,.66,.55),skin='middleage_caucasian_male',hair=SYS+'/hair/short02',
    clothes=[('shirts01/clothes/namuhekam_male_polo_shirt','top'),('pants02/clothes/punkduck_male_classic_jeans','legs'),(SYS+'/clothes/shoes05','shoes')]),
 'mom':dict(macro=m(0,.58,.4,.56,.45),skin='middleage_caucasian_female',hair='hair01/hair/toigo_curled_under_bob',
    clothes=[('shirts01/clothes/toigo_fisherman_sweater','top'),('pants02/clothes/punkduck_female_tight_jeans','legs'),('shoes01/clothes/toigo_flats','shoes')]),
 'teen':dict(macro=m(1,.36,.45,.38,.5,'african'),skin='young_african_male',hair=SYS+'/hair/afro01',
    clothes=[('shirts02/clothes/elvs_hooded_sweat_jacket1','top'),('pants02/clothes/mindfront_male_trousers_1','legs'),('shoes02/clothes/culturalibre_sneakers','shoes')]),
 'grandpa':dict(macro=m(1,.93,.25,.45,.45),skin='old_caucasian_male',hair=None,
    clothes=[('shirts02/clothes/mindfront_lusekofta','top'),('pants01/clothes/toigo_wool_pants','legs'),(SYS+'/clothes/shoes01','shoes')]),
 'office':dict(macro=m(1,.55,.45,.5,.6,'asian'),skin='middleage_asian_male',hair=SYS+'/hair/short04',
    clothes=[('shirts02/clothes/elvs_male_shirt_tie_tucked1','top'),('pants02/clothes/elvs_male_trouser','legs'),('shoes02/clothes/mindfront_shoes_oxford_male','shoes')]),
 'jogger':dict(macro=m(0,.45,.62,.36,.55),skin='young_caucasian_female2',hair=SYS+'/hair/ponytail01',
    clothes=[('shirts03/clothes/mindfront_tank_top_01','top'),('pants02/clothes/elvs_disco_pants_skinny','legs'),('shoes02/clothes/punkduck_running_shoes_01','shoes')]),
 'mechanic':dict(macro=m(1,.5,.66,.55,.58,'african'),skin='middleage_african_male',hair=None,
    clothes=[(SYS+'/clothes/male_worksuit01','top'),('shoes03/clothes/mindfront_shoes_biker_boots_male','shoes')]),
 'nightgown':dict(macro=m(0,.5,.3,.22,.6),skin='young_caucasian_female',hair=SYS+'/hair/long01',jaw=1.0,
    clothes=[('dress01/clothes/toigo_halter_dress_midi','top')]),
 'suit':dict(macro=m(1,.66,.42,.52,.58),skin='middleage_caucasian_male',hair=SYS+'/hair/short01',
    clothes=[(SYS+'/clothes/male_elegantsuit01','top'),('shoes02/clothes/mindfront_shoes_oxford_male','shoes')]),
 'bloater':dict(macro=m(1,.6,.35,1.0,.5),skin='middleage_caucasian_male',hair=None,jaw=.8,bloat=True,
    clothes=[('shirts03/clothes/elvs_male_tankshirt1','top'),('pants02/clothes/elvs_male_trouser','legs')]),
 'brute':dict(macro=m(1,.5,1.0,.8,.95,prop=.3),skin='middleage_african_male',hair=None,jaw=.8,
    clothes=[('pants02/clothes/mindfront_male_trousers_2','legs'),('shoes03/clothes/mindfront_shoes_biker_boots_male','shoes')]),
 'spitter':dict(macro=m(1,.7,.35,.05,.7),skin='old_caucasian_male',hair=None,jaw=1.0,
    clothes=[('pants03/clothes/elvs_male_trouser_short_1','legs')]),
 # --- the raiders: masks, vests and packs are added by tools/raid_gear.py
 'raider_a':dict(macro=m(1,.5,.68,.48,.6),skin='middleage_caucasian_male',hair=None,grip=True,gear=dict(mask='balaclava',vest='rig',col='black'),
    clothes=[('shirts02/clothes/elvs_hooded_sweat_jacket1','top'),('pants01/clothes/cortu_cargo_pants','legs'),('shoes03/clothes/mindfront_shoes_biker_boots_male','shoes'),('gloves01/clothes/toigo_gloves_short','gloves')]),
 'raider_b':dict(macro=m(1,.56,.6,.58,.52,'african'),skin='middleage_african_male',hair=None,grip=True,gear=dict(mask='bandana',pack=True,vest='belt',col='olive'),
    clothes=[('shirts03/clothes/drednicolson_short-tail_camo_tee','top'),('pants02/clothes/elvs_jeans_straight_leg','legs'),('shoes03/clothes/mindfront_shoes_biker_boots_male','shoes'),('gloves01/clothes/toigo_gloves_short','gloves'),('hats01/clothes/toigo_maga_hat','hat')]),
 'raider_c':dict(macro=m(1,.52,.90,.62,.64),skin='middleage_caucasian_male',hair=None,grip=True,gear=dict(mask='balaclava',vest='plate',helmet=True,col='olive'),
    clothes=[('shirts02/clothes/mindfront_knitted_sweater_01','top'),('pants01/clothes/cortu_cargo_pants','legs'),('shoes03/clothes/mindfront_shoes_biker_boots_male','shoes'),('gloves01/clothes/toigo_gloves_short','gloves')]),
 'raider_d':dict(macro=m(0,.5,.62,.46,.55),skin='young_caucasian_female',hair=SYS+'/hair/ponytail01',grip=True,gear=dict(mask='bandana',vest='rig',pack=True,col='tan'),
    clothes=[('shirts01/clothes/toigo_fisherman_sweater','top'),('pants02/clothes/mindfront_male_trousers_1','legs'),('shoes03/clothes/mindfront_shoes_biker_boots_female','shoes'),('gloves01/clothes/toigo_gloves_short','gloves')]),
}
