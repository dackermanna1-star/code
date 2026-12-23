// Who visits, what they drive and how they move. noCam: never recorded by the security system.
export const PEOPLE = {
  frank: { walk: 'walk_normal', idle: 'idle_strong', talk: 'talk_a', car: 'old', mood: { browDown: .35, frown: .15 } },
  emily: { walk: 'walk_sad', idle: 'idle_lady', talk: 'talk_a', noCam: true, mood: { browUp: .3 } },
  dale: { walk: 'walk_strong', idle: 'idle', talk: 'talk_a', car: 'truck' },
  kyle: { walk: 'walk_teen', idle: 'idle_teen', talk: 'talk_a', car: 'compact', mood: { smile: .3 } },
  denise: { walk: 'walk', idle: 'idle_lady', talk: 'talk_a', car: 'red', mood: { smile: .15 } },
  marisol: { walk: 'walk_rushed', idle: 'idle_lady', talk: 'talk_a', car: 'wagon', mood: { browUp: .35 } },
  lang: { walk: 'walk_rushed', idle: 'idle_strong', talk: 'talk_b', car: 'lang', mood: { browDown: .6, frown: .3 } },
  kessler: { walk: 'walk_normal', idle: 'idle', talk: 'talk_a', car: 'police' },
  pike: { walk: 'walk_slow', idle: 'still', talk: 'still', mood: {} },
  whitcomb: { walk: 'walk_old', idle: 'still', talk: 'talk_a', car: 'sedan', mood: { smile: .35, browUp: .2 } },
  tess: { walk: 'walk_relaxed', idle: 'idle_lady', talk: 'talk_b', car: 'van', mood: { smile: .4 } },
  earl: { walk: 'walk_strong', idle: 'idle_strong', talk: 'talk_a', car: 'pickup', mood: { browDown: .4 } },
  hale: { walk: 'walk_sad', idle: 'still', talk: 'talk_a', mood: { smile: .4 } },
  silent: { walk: 'walk_slow', idle: 'still', mood: {} }, boy: { walk: 'walk_child', idle: 'still', talk: 'still', mood: { browUp: .2 } }, daniel: { walk: 'walk', idle: 'still' }, ruth: { walk: 'walk_old', idle: 'still' },
};
