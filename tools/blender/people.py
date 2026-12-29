"""Who Adrian and Lauren are, physically."""
PEOPLE = {
 'adrian': dict(
  macro=dict(gender=1.0, age=0.56, muscle=0.56, weight=0.47, proportions=0.72, height=0.60, cupsize=0.5, firmness=0.5,
             race=dict(asian=0.08, caucasian=0.84, african=0.08)),
  targets={'head-oval':0.25,'head-rectangular':0.35,'chin-width-incr':0.25,'chin-prominent-incr':0.30,'chin-height-incr':0.15,
           'nose-hump-incr':0.25,'nose-scale-vert-incr':0.15,'nose-width2-decr':0.25,'l-cheek-bones-incr':0.35,'r-cheek-bones-incr':0.35,
           'l-cheek-inner-decr':0.25,'r-cheek-inner-decr':0.2,'l-eye-height2-decr':0.15,'r-eye-height2-decr':0.15,
           'mouth-scale-horiz-incr':0.12,'mouth-upperlip-height-decr':0.1,'l-eye-bag-incr':0.15,'r-eye-bag-incr':0.2},
  skin='middleage_caucasian_male', eyes='brown', brows='eyebrow008', lashes='eyelashes01',
  hair='short02', clothes=['male_casualsuit01','mindfront_shoes_oxford_male'], keys=['top','shoes'], make=[]),
 'lauren': dict(
  macro=dict(gender=0.0, age=0.52, muscle=0.47, weight=0.44, proportions=0.80, height=0.52, cupsize=0.42, firmness=0.6,
             race=dict(asian=0.16, caucasian=0.68, african=0.16)),
  targets={'head-oval':0.55,'chin-width-decr':0.42,'head-scale-horiz-decr':0.30,'head-fat-decr':0.22,'chin-triangle':0.18,'neck-scale-horiz-decr':0.2,'chin-prominent-incr':0.12,'nose-scale-vert-decr':0.1,'nose-point-width-decr':0.2,
           'nose-hump-incr':0.12,'l-cheek-bones-incr':0.35,'r-cheek-bones-incr':0.35,'mouth-upperlip-volume-incr':0.08,'mouth-lowerlip-volume-incr':0.15,
           'l-eye-scale-incr':0.15,'r-eye-scale-incr':0.15,'l-eye-corner2-up':0.2,'r-eye-corner2-up':0.2},
  skin='onlytheghosts_young_eurasian_female', eyes='green', brows='eyebrow010', lashes='eyelashes04',
  hair='toigo_curled_under_bob', clothes=['mindfront_f_dress_02'], keys=['top'], make=['jacket','boots']),
}
