// Texture-array layer ids. Alpha convention for solid layers: 1 = takes the vertex tint, .5 = keeps its own colour, 0 = glass.
// Layers from CUT up are cut-outs: alpha is coverage and the whole texel takes the tint.
const names = `plain brick brick2 stone clap shingle tar stucco metal asphalt walk grass sand gravel plank concrete cmu glasswall bark steel ac door doorglass storeglass store2 store3 gate pool hedge stained cobble carside carglass carfront
win_dh win_blind win_curtain win_loft win_modern win_dark win_small
f_brick f_brown f_tene f_apt f_nycha f_siding f_loft f_modern f_store f_garage f_base f_church f_side f_ware f_glass f_school f_blank
f_late brick3 soldier
subway rooftop litstrip rubber psign rubble pedsig
CUT ties grating bars chain leafA leafB leafC leafD dash dyel zebra xline pave0 pave1 pave2 pave3 ventgrate wheel wheel2 wheel3 scrawl bikecut picket razor solidpaint branch people lid humpmark`.split(/\s+/);
export const L = {}; let k = 0;
for (const n of names) { if (n === 'CUT') { L.CUT = k; continue; } L[n] = k++; }
export const NL = k;
