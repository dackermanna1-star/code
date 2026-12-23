// Who walks these halls, what they carry and how good they are with it.
export const EGUNS = {
  pistol: { rig: 'pistol', rpm: 260, burst: [1, 3], mag: 12, reload: 2.0, spread: 0.022, dmg: 13, range: 26, vel: 380, pen: 0.3, k: 0.8, snd: 'p9', name: 'P9', give: 'p9' },
  revolver: { rig: 'pistol', rpm: 105, burst: [1, 2], mag: 6, reload: 2.8, spread: 0.018, dmg: 22, range: 30, vel: 420, pen: 0.45, k: 1.2, snd: 'revolver', name: '.44', give: 'p9' },
  smg: { rig: 'smg', rpm: 780, burst: [3, 7], mag: 30, reload: 2.4, spread: 0.030, dmg: 9.5, range: 24, vel: 390, pen: 0.3, k: 0.75, snd: 'kv9', name: 'KV-9', give: 'kv9' },
  mp5: { rig: 'mp5', rpm: 760, burst: [3, 6], mag: 30, reload: 2.3, spread: 0.024, dmg: 10.5, range: 26, vel: 400, pen: 0.32, k: 0.7, snd: 'mp5', name: 'MP5', give: 'mp5' },
  shotgun: { rig: 'remington', rpm: 62, burst: [1, 1], mag: 6, reload: 3.4, spread: 0.028, pellets: 8, cone: 0.055, dmg: 7.5, range: 13, vel: 390, pen: 0.12, k: 1.5, snd: 'm870', pump: true, name: 'M870', give: 'm870' },
  saiga: { rig: 'saiga', rpm: 150, burst: [1, 3], mag: 8, reload: 2.9, spread: 0.034, pellets: 8, cone: 0.06, dmg: 6.5, range: 13, vel: 390, pen: 0.12, k: 1.4, snd: 'saiga', name: 'Saiga-12', give: 'saiga' },
  rifle: { rig: 'ak74', rpm: 620, burst: [2, 5], mag: 30, reload: 2.6, spread: 0.016, dmg: 16, range: 40, vel: 880, pen: 0.7, k: 1, snd: 'ak74', name: 'AK-74M', give: 'ak74' },
  carbine: { rig: 'acr', rpm: 740, burst: [2, 5], mag: 30, reload: 2.4, spread: 0.014, dmg: 15, range: 40, vel: 900, pen: 0.66, k: 0.95, snd: 'acr', name: 'ACR', give: 'acr' },
  lmg: { rig: 'ak74', rpm: 640, burst: [8, 18], mag: 90, reload: 4.6, spread: 0.026, dmg: 13.5, range: 40, vel: 900, pen: 0.75, k: 1.1, snd: 'rpk', name: 'RPK-74', give: 'rpk' },
  sniper: { rig: 'm24', rpm: 40, burst: [1, 1], mag: 5, reload: 3.2, spread: 0.0025, dmg: 58, range: 70, vel: 850, pen: 0.95, k: 1.4, snd: 'sr10', bolt: true, laser: true, aim: 1.35, name: 'M24', give: 'sr10' },
};
const STREET = ['male_adult_01', 'male_adult_02', 'male_adult_03', 'male_adult_05', 'male_adult_06', 'male_adult_08', 'male_adult_09', 'male_adult_10', 'male_adult_14', 'male_adult_17'];
const GUARDS = ['security_male_01', 'police_male_01', 'police_male_02', 'police_male_03', 'police_male_04'], SOLDIERS = ['military_male_01', 'military_male_02', 'military_male_03', 'military_male_04', 'military_male_05', 'military_male_06'];
const LOST = [...STREET, 'delivery_male_01', 'construction_male_01', 'construction_male_05', 'gardener_male_01', 'wood_male_01', 'business_male_01', 'business_male_03', 'medical_male_02', 'pilot_male_01', 'sports_male_02', 'security_male_01'];
// hp, skill 0..1, react [min, max] s, speed (run, m/s), role, cash, score, vest (share of torso damage kept out), helmet (head hits it stops)
export const TYPES = {
  scavenger: { name: 'Scavenger', hp: 70, skill: 0.3, react: [0.64, 0.98], speed: 3.0, role: 'skirmish', cash: 45, score: 100, guns: ['pistol', 'pistol', 'revolver', 'shotgun'], looks: STREET, tone: [0.72, 0.70, 0.66], dirt: 0.75, voice: 'street' },
  bandit: { name: 'Bandit', hp: 85, skill: 0.4, react: [0.51, 0.81], speed: 3.3, role: 'skirmish', cash: 65, score: 150, guns: ['smg', 'smg', 'pistol', 'shotgun'], looks: STREET, tone: [0.55, 0.53, 0.52], dirt: 0.55, voice: 'street' },
  rusher: { name: 'Rusher', hp: 110, skill: 0.5, react: [0.34, 0.59], speed: 4.6, role: 'rush', cash: 85, score: 200, guns: ['shotgun', 'saiga', 'smg'], looks: ['sports_male_02', 'male_adult_08', 'male_adult_14', 'construction_male_05'], tone: [0.5, 0.42, 0.40], dirt: 0.5, voice: 'street' },
  merc: { name: 'Mercenary', hp: 115, skill: 0.58, react: [0.42, 0.68], speed: 3.5, role: 'skirmish', cash: 110, score: 250, vest: 0.45, guns: ['mp5', 'rifle', 'mp5', 'carbine'], looks: GUARDS, tone: [0.62, 0.62, 0.66], dirt: 0.3, voice: 'merc' },
  soldier: { name: 'Soldier', hp: 135, skill: 0.68, react: [0.34, 0.55], speed: 3.7, role: 'skirmish', cash: 150, score: 320, helmet: 1, vest: 0.6, frag: 0.3, guns: ['rifle', 'carbine', 'carbine'], looks: SOLDIERS, tone: [0.8, 0.8, 0.76], dirt: 0.4, voice: 'merc' },
  sniper: { name: 'Marksman', hp: 90, skill: 0.85, react: [0.77, 1.02], speed: 3.0, role: 'sniper', cash: 200, score: 400, helmet: 1, guns: ['sniper'], looks: SOLDIERS, tone: [0.52, 0.55, 0.45], dirt: 0.6, voice: 'merc' },
  heavy: { name: 'Heavy', hp: 260, skill: 0.5, react: [0.47, 0.72], speed: 2.4, role: 'suppress', cash: 280, score: 600, helmet: 2, vest: 0.82, tough: 1.8, warp: 'heavy', scale: 1.04, guns: ['lmg'], looks: SOLDIERS, tone: [0.42, 0.42, 0.40], dirt: 0.5, voice: 'heavy' },
  elite: { name: 'Elite', hp: 190, skill: 0.85, react: [0.26, 0.42], speed: 4.2, role: 'flank', cash: 360, score: 800, helmet: 2, vest: 0.75, frag: 0.5, tough: 1.35, guns: ['carbine', 'carbine', 'saiga'], looks: SOLDIERS, tone: [0.20, 0.20, 0.23], dirt: 0.1, voice: 'merc' },
  juggernaut: { name: 'Juggernaut', hp: 1100, skill: 0.6, react: [0.38, 0.51], speed: 1.9, role: 'push', boss: true, cash: 1500, score: 3000, helmet: 8, vest: 0.95, tough: 4.5, warp: 'heavy', scale: 1.1, guns: ['lmg'], looks: ['military_male_03', 'military_male_05', 'military_male_02'], tone: [0.16, 0.15, 0.15], dirt: 0.35, voice: 'heavy' },
  contractor: { name: 'Contractor', hp: 230, skill: 0.72, react: [0.28, 0.42], speed: 3.8, role: 'skirmish', cash: 0, score: 0, helmet: 2, vest: 0.6, guns: ['carbine'], looks: ['military_male_03', 'military_male_01'], tone: [0.62, 0.66, 0.50], dirt: 0.3, voice: 'merc', mask: true },
  hollow: { name: 'Hollowed', kind: 'hollow', hp: 75, speed: 3.4, cash: 38, score: 100, dmg: 16, looks: LOST, sets: ['hollow_zombie', 'hollow_drunk', 'hollow_limpleft'], warp: 'thin', tone: [0.62, 0.60, 0.55], dirt: 0.85, voice: 'hollow' },
  crawler: { name: 'Crawler', kind: 'hollow', quad: true, hp: 48, speed: 4.3, cash: 45, score: 130, dmg: 13, looks: LOST, sets: ['hollow_zombie'], warp: 'spider', tone: [0.42, 0.40, 0.37], dirt: 1, voice: 'crawler' },
  brute: { name: 'Brute', kind: 'hollow', hp: 430, speed: 3.0, cash: 170, score: 480, dmg: 38, tough: 5, looks: ['wood_male_01', 'construction_male_05', 'construction_male_01', 'gardener_male_01'], sets: ['hollow_zombie'], warp: 'brute', scale: 1.14, tone: [0.45, 0.42, 0.38], dirt: 1, voice: 'brute' },
};
// roster weight by wave (n), as in the first descent
export const ROSTER = [['scavenger', 1, (n) => Math.max(0.6, 6 - 0.45 * n)], ['bandit', 1, (n) => 3 + 0.25 * (n - 1)], ['rusher', 3, (n) => 1.2 + 0.15 * (n - 3)], ['merc', 4, (n) => 1.5 + 0.3 * (n - 4)], ['soldier', 6, (n) => 1.2 + 0.35 * (n - 6)], ['sniper', 5, (n) => 0.45 + 0.06 * (n - 5)], ['heavy', 8, (n) => 0.4 + 0.08 * (n - 8)], ['elite', 11, (n) => 0.3 + 0.1 * (n - 11)]];
