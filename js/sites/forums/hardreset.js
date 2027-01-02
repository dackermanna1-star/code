// HardReset Forums. Ron's closet, Tucson. Threads: hardreset-hw (hardware), -sw (software), -fun (community). People and repliers: -people.
import { makeForum } from '../../net/forum.js';
import { db, esc } from '../../net/server.js';
import { HW } from './hardreset-hw.js';
import { SW } from './hardreset-sw.js';
import { FUN } from './hardreset-fun.js';
import { USERS, BOTS, PMS } from './hardreset-people.js';

const store = db('hr-extra');
const TH = (id, t) => `<a href="showthread.php?t=${id}">${t}</a>`;
const box = (title, body) => `<table class=tb width="100%" cellspacing=1 cellpadding=6 border=0><tr><td class=th>${title}</td></tr><tr><td class=a1>${body}</td></tr></table><br>`;

const header = `<table width="100%" cellpadding=0 cellspacing=0 border=0 background="hr_hdbg.gif" style="border:1px solid #16212d;border-bottom:0"><tr><td width=470><a href="index.php"><img src="hr_logo.gif" width=470 height=84 border=0 alt="HardReset Forums"></a></td><td align=right valign=bottom style="padding:0 10px 6px 0"><font size=1 color="#9fc0de" face="Tahoma,Verdana">est. March 2001 &nbsp;|&nbsp; server temp: <b><span id=hrtemp>38&deg;C</span></b> &nbsp;|&nbsp; closet door: <b>open</b></font></td></tr></table>
<table width="100%" cellpadding=0 cellspacing=0 border=0 style="border:1px solid #16212d;border-top:0;margin-bottom:8px"><tr bgcolor="#22303f">${[['Forums', 'index.php'], ['Rig Gallery', 'gallery.php'], ['PSU Calculator', 'wattage.php'], ['Threads of Legend', 'legends.php'], ['FileBarn', 'http://www.filebarn.com/'], ['FragPete.net', 'http://www.fragpete.net/']].map(([t, u]) => `<td align=center style="border-right:1px solid #3c5068;padding:4px 10px" nowrap><a href="${u}"${/^http/.test(u) ? ' target=_blank' : ''} class=hn>${t}</a></td>`).join('')}<td width="100%">&nbsp;</td></tr></table>`;

// ── the picture wall ──
const RIGS = [
  ['toaster2.jpg', 'The Toaster', 'dr_dremel', 'Mini-ITX in a 1950s two-slot. Lever powers it on. Goes DING.', 102, 412, 9.7],
  ['lars_rig.jpg', 'Freja', 'TechnoViking_Lars', 'P4 @ 3.61 on water. This was taken in the good times.', 30, 377, 9.1],
  ['agnes.jpg', 'Agnes', 'BeigeIsBest', '1996 full tower found in a skip. Turbo button restored.', 103, 298, 8.8],
  ['talon.jpg', 'TALON', 'FragMaster_Pete', 'The owl took two tries. Window number one is in the garage.', 100, 241, 8.2],
  ['oilpc.jpg', 'Deep Six', 'PCI_Slot_Machine', 'P3 in eight gallons of horse laxative. It is not a deep fryer.', 33, 330, 8.9],
  ['nates_build.jpg', 'Three Hundred Over Budget', 'newbuild_nate', 'First build. Look at the cables.', 100, 64, 8.5],
  ['wrong_window.jpg', 'Portrait of a Zip Tie', 'thermal_paste_eater', 'Window, wrong side. Lit from below.', 104, 519, 9.9],
  ['lars_radiator.jpg', 'Little Mouth', 'TechnoViking_Lars', 'Not a rig. Included by request. 3 cm, minus four degrees, 5% glycol.', 30, 188, 7.4],
];
function gallery(req, T) {
  if (req.method === 'POST') { const i = Number(req.form.rig), v = Number(req.form.score); if (RIGS[i] && v > 0 && v < 11 && store.get('r' + i) == null) store.set('r' + i, v); return { redirect: 'gallery.php#r' + i }; }
  const cell = (r, i) => { const v = store.get('r' + i), n = r[5] + (v != null ? 1 : 0), a = ((r[5] * r[6] + (v || 0)) / n).toFixed(2); return `<td class=a${i % 2 + 1} width="50%" valign=top align=center><a name="r${i}"></a><b>${r[1]}</b><br><span class=sm>by <a href="member.php?u=${r[2]}">${r[2]}</a></span><br><a href="showthread.php?t=${r[4]}"><img src="${r[0]}" border=1 alt="${esc(r[1])}" style="margin:6px;border-color:#2b3a4a"></a><br>${r[3]}<br><br>${v != null ? `<span class=sm>You gave it <b>${v}</b>.</span><br>` : `<form method=post action="gallery.php" style="margin:0"><input type=hidden name=rig value=${i}><select name=score class=b>${[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map(x => `<option>${x}`).join('')}</select> <input type=submit value="Rate it" class=b></form>`}<span class=sm>Rating: <b>${a}</b> / 10 from ${n} votes</span><br>&nbsp;</td>`; };
  let rows = ''; for (let i = 0; i < RIGS.length; i += 2) rows += `<tr>${cell(RIGS[i], i)}${RIGS[i + 1] ? cell(RIGS[i + 1], i + 1) : '<td class=a1></td>'}</tr>`;
  return T('Rig Gallery', `${box('Rig Gallery', `Pulled out of the threads by hand by gantry, whenever he has an evening. Want yours here? Post it in ${TH(100, 'POST YOUR RIG')} and keep it under 100K. Click a picture for its thread.`)}<table class=tb width="100%" cellspacing=1 cellpadding=8 border=0>${rows}</table>`, ' &gt; Rig Gallery');
}
// ── watts ──
const W = {
  cpu: [['Pentium III / Duron / anything with a slot', 30], ['Athlon XP (Palomino, T-bred)', 68], ['Athlon XP (Barton)', 74], ['Athlon 64 (Newcastle, Clawhammer)', 89], ['Athlon 64 (Winchester, 90nm)', 67], ['Pentium 4 (Northwood)', 82], ['Pentium 4 (Prescott)', 115], ['Pentium 4 (Prescott), overclocked, please stop', 165]],
  gpu: [['Onboard / MX440 / something quiet', 15], ['Radeon 9500-9600 / FX 5200', 25], ['GeForce4 Ti / Radeon 9700-9800', 48], ['GeForce 6600 GT', 48], ['Radeon X800', 65], ['GeForce 6800 GT / Ultra', 80]],
};
function watts(req, T) {
  const q = req.query, n = (k, a, b) => Math.max(a, Math.min(b, parseInt(q[k], 10) || 0)), go = q.cpu != null, sel = (k) => `<select name=${k} class=b>${W[k].map(([t], i) => `<option value=${i}${Number(q[k]) === i ? ' selected' : ''}>${t}`).join('')}</select>`, num = (k, d) => `<input type=text name=${k} size=3 class=b value="${go ? n(k, 0, 20) : d}">`;
  let res = '';
  if (go) { const c = W.cpu[n('cpu', 0, 7)], g = W.gpu[n('gpu', 0, 5)], hd = n('hd', 0, 20), cd = n('cd', 0, 20), ram = n('ram', 0, 20), fans = n('fans', 0, 20), pump = q.water ? 18 : 0, lights = q.lights ? 11 : 0; const parts = [['Processor', c[1]], ['Video card', g[1]], ['Motherboard', 28], ['Memory', ram * 9], ['Hard drives', hd * 14], ['Optical drives', cd * 18], ['Fans', fans * 3], ['Pump', pump], ['Lights', lights]].filter(x => x[1]); const t = parts.reduce((a, b) => a + b[1], 0), rec = Math.ceil(t / .65 / 10) * 10; res = box('Result', `<table border=0 cellpadding=2>${parts.map(([a, b]) => `<tr><td>${a}</td><td align=right><b>${b} W</b></td><td><img src="lib/f_poll0.gif" height=10 width=${b * 2}></td></tr>`).join('')}<tr><td colspan=3><hr size=1></td></tr><tr><td>Everything flat out</td><td align=right><b>${t} W</b></td><td></td></tr></table><br>Get a <b>real</b> ${Math.max(300, rec)} W supply, from a brand that weighs something. ${t > 330 ? 'Also consider a hobby that happens outdoors.' : t > 240 ? 'The 12V line wants 18 amps or better. It is on the sticker.' : 'You are fine. Honestly, you were fine before you came here.'}<br><br><span class=sm><b>Captain_Quark:</b> The number on the label of a cheap supply describes an aspiration. Divide by two.${pump ? ' And if there is a pump in it, forty percent glycol.' : ''}${hd > 1 ? ' With ' + hd + ' drives I trust that at least one of them is a backup.' : ''}</span>`); }
  return T('PSU Calculator', `${res}<form method=get action="wattage.php"><table class=tb width="100%" cellspacing=1 cellpadding=6 border=0><tr><td class=th colspan=2>How many watts do I need? (rev. 6, now with Prescott)</td></tr><tr><td class=a1 width="35%"><b>Processor</b></td><td class=a2>${sel('cpu')}</td></tr><tr><td class=a1><b>Video card</b></td><td class=a2>${sel('gpu')}</td></tr><tr><td class=a1><b>Sticks of memory</b></td><td class=a2>${num('ram', 2)}</td></tr><tr><td class=a1><b>Hard drives</b></td><td class=a2>${num('hd', 1)}</td></tr><tr><td class=a1><b>CD / DVD drives</b></td><td class=a2>${num('cd', 1)}</td></tr><tr><td class=a1><b>Fans</b> <span class=sm>(count the one on the northbridge)</span></td><td class=a2>${num('fans', 3)}</td></tr><tr><td class=a1><b>Other</b></td><td class=a2><label><input type=checkbox name=water value=1${q.water ? ' checked' : ''}> water pump</label> &nbsp; <label><input type=checkbox name=lights value=1${q.lights ? ' checked' : ''}> cold cathodes, UV, an owl</label></td></tr><tr><td class=ct colspan=2 align=center><input type=submit value="Add it up" class=b></td></tr></table></form><br><span class=sm>Written by lan_before_time in one evening in 2003. Numbers by solder_sue with an actual clamp meter. See also: ${TH(44, 'Post your worst power supply')}.</span>`, ' &gt; PSU Calculator');
}
const LEG = [[41, 'Random reboots, but only at night', 'The bakery. If you read one thread on this board in your life.'], [40, 'HOW DO I DOWNLOAD MORE RAM', 'Where it all began. Ends better than it starts.'], [43, 'KT266A + SB Live', '"nvm fixed it." Annual meeting February 11th, 7:14 PM.'], [51, "my father's hard drive", 'Bring a tissue. Then make a backup.'], [30, 'There is water on the floor', 'Live coverage. Ongoing.'], [61, 'I switched my mom to Linux', 'Day 75 and counting.'], [80, 'STOP STEALING MY WIFI STEVE', 'He was.'], [91, '41 toolbars', 'The record stands.'], [102, 'The Toaster', 'Ding.'], [112, 'ISA slot for an embroidery machine', 'How we got the shirts.'], [71, 'IW vs FireFerret containment thread', 'Gord installed it. For eleven hours.']];
const legends = (req, T) => T('Threads of Legend', `${box('Threads of Legend', 'Nominated by PM, picked by gantry. Three per year, except 2004, which got away from us.')}<table class=tb width="100%" cellspacing=1 cellpadding=6 border=0><tr><td class=th>#</td><td class=th>Thread</td><td class=th>Why</td></tr>${LEG.map(([id, t, w], i) => `<tr><td class=a2 align=center>${i + 1}</td><td class=a1><b>${TH(id, t)}</b></td><td class=a2>${w}</td></tr>`).join('')}</table>`, ' &gt; Threads of Legend');

const site = makeForum({
  id: 'hardreset', name: 'HardReset Forums', tagline: 'Turn it off. Turn it on. Then post your specs.', skin: 'vb', header,
  css: `.hn{font:bold 11px Tahoma,Verdana;color:#bcd4ea!important;text-decoration:none}a.hn:hover{color:#fff!important;text-decoration:underline}.bl{background:#eef1f5;border:1px solid #16212d}.bl>tbody>tr>td{padding:8px}.qb,.qc{font-style:normal}body{scrollbar-face-color:#4a5f78;scrollbar-arrow-color:#cfe0f0;scrollbar-track-color:#8c99a8;scrollbar-highlight-color:#7d93ac;scrollbar-shadow-color:#22303f}.pb img{max-width:420px}`,
  colors: { bg: '#6e7c8c', a1: '#f4f6f9', a2: '#e2e8ef', line: '#2b3a4a', head1: '#5d7a9a', head2: '#2a3d54', ct1: '#d3dce6', ct2: '#b3c1d0', nav: '#44607f', link: '#1b4b80', hover: '#d85a00', ctxt: '#1c2a38' },
  ads: true,
  notice: `<b>Nov 14:</b> New server is in. If something is broken, tell gantry. If something is <i>faster</i>, also tell gantry, he could use it. &nbsp;|&nbsp; <b>Nov 17:</b> Lars has water on the floor: ${TH(30, 'live thread')}. &nbsp;|&nbsp; First time here? ${TH(1, 'Rules')}, then ${TH(90, 'the nine steps')}.`,
  cats: [
    { name: 'The Closet', forums: [{ id: 1, name: 'Announcements & Rules', desc: 'From Ron. Short, usually.', mods: ['gantry'], readonly: true, topics: 61, posts: 412 }] },
    { name: 'Hardware', forums: [
      { id: 2, name: 'CPUs & Overclocking', desc: 'Faster than it says on the box. For a while.', mods: ['TechnoViking_Lars'], topics: 6120, posts: 71204 },
      { id: 3, name: 'Video Cards', desc: 'AGP, PCI Express, and the smell.', mods: ['Captain_Quark'], topics: 5411, posts: 66903 },
      { id: 4, name: 'Cooling & Silence', desc: 'Air, water, oil, weather.', mods: ['TechnoViking_Lars'], topics: 2208, posts: 25117 },
      { id: 5, name: 'Motherboards, Memory & Power', desc: 'It is the power supply.', mods: ['solder_sue'], topics: 7719, posts: 80322 },
      { id: 6, name: 'Storage', desc: 'Hard drives, burners, the clicking.', mods: ['Captain_Quark'], topics: 3025, posts: 28840 }] },
    { name: 'Software', forums: [
      { id: 7, name: 'Casement & Other Operating Systems', desc: 'XP, 2000, 98 (we understand), Linux, BeOS (we understand).', mods: ['Captain_Quark'], topics: 4802, posts: 40118 },
      { id: 8, name: 'Browsers & The Web', desc: 'There is one thread for the war. Use it.', mods: ['gantry'], topics: 1377, posts: 19022 },
      { id: 9, name: 'Networking & Broadband', desc: 'Routers, switches, wireless, neighbors.', mods: ['lan_before_time'], topics: 2970, posts: 24411 },
      { id: 10, name: 'Viruses, Spyware & Other Guests', desc: 'Read the sticky. He can tell if you did not.', mods: ['Captain_Quark'], topics: 3814, posts: 41060 }] },
    { name: 'The Anti-Static Mat', forums: [
      { id: 11, name: 'Rigs, Desktops & Case Mods', desc: 'Show us.', mods: ['FragMaster_Pete', 'dr_dremel'], topics: 2211, posts: 37702 },
      { id: 12, name: 'Buy / Sell / Trade', desc: 'Your name on a piece of paper next to the thing.', mods: ['gantry'], topics: 3390, posts: 14408 },
      { id: 13, name: 'Off Topic', desc: 'Beer, food, first computers, counting.', mods: ['solder_sue'], topics: 4106, posts: 90233 }] },
  ],
  topics: [...HW, ...SW, ...FUN], users: USERS, bots: BOTS, pmReplies: PMS,
  regulars: ['Captain_Quark', 'prescott_hotplate', 'solder_sue', 'TechnoViking_Lars', 'hexdumpling', 'raid_zero_hero', 'fps_or_die', 'gantry', 'overclocked_otter', 'cat_on_keyboard', 'FragMaster_Pete', 'n00b_slayer_x', 'lan_before_time', 'BeigeIsBest', 'thermal_paste_eater', 'newbuild_nate', 'modemgirl', 'bandwidth_bill', 'ph34rb0t', 'IWTeamFan_Gord', 'gus_from_accounting'],
  ranks: [[0, 'Unformatted'], [50, 'Jumper Pin'], [250, 'Socketed'], [1000, 'Overclocked'], [3000, 'Unstable'], [6000, 'Needs Ventilation']],
  members: 30412, newest: 'mr_kettering', postTotal: 540752, record: [611, 'Mon Aug 11, 2003 10:22 PM (the worm)'],
  welcome: { by: 'Captain_Quark', subject: 'Welcome. Please read this.', text: 'Hello %n,\n\nI send this to every new member. I do type it each time.\n\n1. The [url=http://forums.hardreset.org/showthread.php?t=1]rules[/url] are short and were written by people who had been through something.\n2. Put your hardware in your signature (User CP, Signature). People answer faster when they do not have to ask.\n3. If your question is about spyware, there are [url=http://forums.hardreset.org/showthread.php?t=90]nine steps[/url].\n4. Nobody here will laugh at a beginner for not knowing something. They may laugh at the way you put it. It passes.\n\nIf you ever fix a thing by yourself at two in the morning and there is nobody awake to tell, post it. That is most of what this place is for.\n\nDoug (Captain_Quark)' },
  rules: '<b>The short version.</b> Search first. Post your specs. No warez, and no asking about warez in an innocent voice. Pictures under 100K. No elections. If you fix it, come back and say how. Do not put "HELP!!!!" in a title. gantry decides what a jerk is. By registering you agree that a power supply weighs what it weighs.',
  faq: `<b>Why did nobody answer my question?</b><br>Did you post your specs? Is the title "HELP"?<br><br><b>What are "specs"?</b><br>CPU, motherboard (with revision), memory, video card, power supply BRAND, operating system. Turn the computer around, there are stickers.<br><br><b>How do I post a picture?</b><br>Put it on a free web host (GeoPlots works if nobody looks at it too often) and use the Img button. Under 100K. Ron's closet is on DSL.<br><br><b>What do the titles under people's names mean?</b><br>Unformatted, Jumper Pin, Socketed, Overclocked, Unstable, Needs Ventilation. It goes by post count. It is not a compliment.<br><br><b>Captain_Quark corrected my spelling.</b><br>Yes.<br><br><b>Can I advertise my store here?</b><br>No.<br><br><b>Can I download more RAM?</b><br>${TH(40, 'This has come up.')}<br><br><b>Who is mrpibb77?</b><br>If you find out, tell ${'<a href="member.php?u=gus_from_accounting">gus</a>'} first.<br><br><b>Where do donations go?</b><br>The server, the DSL line, and one (1) floppy drive.`,
  footer: 'HardReset is run by one man and a closet. Opinions belong to whoever typed them.',
  extra: { '/gallery.php': gallery, '/wattage.php': watts, '/legends.php': legends },
  mount(doc, env) { const t = doc.getElementById('hrtemp'); if (t) { let v = 38; env.every(4000, () => { v = Math.max(35, Math.min(43, v + Math.round(Math.random() * 2 - 1))); t.innerHTML = v + '&deg;C'; }); } },
});
export default { ...site, crawl: () => [...site.crawl(), '/gallery.php', '/wattage.php', '/legends.php', '/faq.php'] };
