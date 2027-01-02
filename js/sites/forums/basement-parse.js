// Threads for The Basement are kept as plain text and unpacked here.
//   === id | forum | title | views | flags (sticky announce locked)
//   ?? poll question | option:votes | option:votes
//   @who 2004-11-17 21:04        (or 11-17 21:04 = 2004, or +5m / +3h / +2d after the previous post; a trailing "e" = edited later)
//   >>who: one line of quoted text
export const WHO = {
  dee: 'dialtone_dee', marge: 'marge_in_tulsa', n00b: 'n00b_slayer_x', moth: 'moth_', kate: 'quietkate', modem: 'modemgirl', mim: 'gloomcookie_', pete: 'FragMaster_Pete', quark: 'Captain_Quark', linda: 'mothra_mom', phil: 'lurker_no_more', bob: 'BobHenderson', crys: 'AngelCrystal77', ray: 'webmaster_ray', bill: 'bandwidth_bill', dave: 'dave_betweenjobs', gary: 'glove_gary', tom: 'tomasz_w', jenna: 'satellite_heart', lisa: 'xo_stargrrl', rick: 'hansolo_mp3', grim: 'GrimnirOfDuluth', tan: 'dj_tanuki', lars: 'TechnoViking_Lars', raven: 'xX_RavenTears_Xx', snark: 'snarkivore', vince: 'projectionist_vince', theo: 'cubesquid_theo', molly: 'molly_abroad', walt: 'K8WLT', bit: 'bitmonk', orv: 'OrvilleTSpackman', zero: 'zerocool_jr', njar: 'nightjar_', josh: 'joshh_182', ines: 'ines_k',
  carpet: 'captain_carpet', jen: 'tollbooth_jen', ferret: 'ferret_bueller', soap: 'hotel_soap', al: 'beekeeper_al', dana: 'princess_tetanus', pan: 'Sgt_Pancake', kev: 'not_that_kevin', lib: 'library_paste', mong: 'doctor_mongoose', brian: 'teh_brian', mary: 'ContraryMary', gherk: 'gherkin', oboe: 'oboe_wan_kenobi', snack: 'SnackMachineSteve', viv: 'aunt_viv', paper: 'papercut', zam: 'zamboni_ken', worm: 'half_a_worm', kern: 'kernel_sanders', elbow: 'elbow_macaroni', toast: 'midnight_toast', spork: 'spork_of_destiny', drac: 'polite_dracula', deb: 'deb_from_accounting', eddie: 'eightball_eddie', holly: 'lemonpledge', tim: 'theremin_tim', fish: 'fishstickz', dan: 'NewGuy_Dan', fahr: 'mister_fahrenheit', jinx: 'jinxed_again', pterri: 'pterri', lorr: 'lorraine_b', cement: 'wet_cement', gene: 'BasementDry_Gene', tnn: 'TOTALLY_NOT_N00B', nsjr: 'n00b_slayer_x2', spam: 'REFINANCE_NOW_77',
};
const z = n => String(n).padStart(2, '0');
const str = d => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`;
const UNIT = { m: 6e4, h: 36e5, d: 864e5 };
export function parse(src) {
  const out = []; let t = null, p = null, at = null;
  for (const line of src.split('\n')) {
    let m;
    if (line.startsWith('=== ')) {
      const [id, f, title, views, flags = ''] = line.slice(4).split(' | ').map(s => s.trim());
      t = { id, f, title, views: Number(views) || 20, posts: [] }; for (const k of flags.split(/\s+/).filter(Boolean)) t[k] = 1; out.push(t); p = null; at = null;
    } else if (t && line.startsWith('?? ')) {
      const [q, ...o] = line.slice(3).split(' | '); t.poll = { q, o: o.map(x => { const i = x.lastIndexOf(':'); return [x.slice(0, i).trim(), Number(x.slice(i + 1))]; }) };
    } else if (t && (m = line.match(/^@(\w+) (?:\+(\d+)([mhd])|(?:(\d{4})-)?(\d\d)-(\d\d) (\d\d):(\d\d))( e)?$/)) && WHO[m[1]]) {
      at = m[2] ? new Date(at.getTime() + m[2] * UNIT[m[3]]) : new Date(+(m[4] || 2004), m[5] - 1, +m[6], +m[7], +m[8]);
      p = { by: WHO[m[1]], at: str(at), t: '' }; if (m[9]) p.edited = str(new Date(at.getTime() + 54e4)); t.posts.push(p); if (!t.by) t.by = p.by;
    } else if (p) {
      const q = line.match(/^>>(\w+): (.*)$/);
      p.t += q ? `[quote="${WHO[q[1]] || q[1]}"]${q[2]}[/quote]\n` : line + '\n';
    }
  }
  for (const t of out) for (const p of t.posts) p.t = p.t.trim();
  return out;
}
