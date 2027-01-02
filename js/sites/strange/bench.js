// The Daily Bench. Arthur Bellweather, Port Ellery, Maine. One bench, one photograph, every day since January 1, 2002.
import { guestbook, hash, ringUrl, b88, counter, pick } from '../../net/server.js';
const M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const W = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const two = n => String(n).padStart(2, '0');
const key = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const FIRST = new Date(2002, 0, 1, 12), LAST = new Date(2004, 10, 19, 12);
const at = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const add = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
const inside = d => d >= FIRST && d <= LAST;
const href = d => `/${d.getFullYear()}/${two(d.getMonth() + 1)}/${two(d.getDate())}.html`;

// date: [caption, photograph (optional)]
const CAP = {
  '2002-01-01': ['First one. I have told Carol at the bait shop that I will do this every day, so now I have to. Three inches of old snow and somebody has walked through it already. Nobody sitting.', 's_first'],
  '2002-01-02': ['Second one. It is the same bench. I can see this is going to be a test of character.', 'a_win_over'],
  '2002-01-03': ['A man stopped his truck and asked what I was taking a picture of. I said the bench. He looked at it for quite some time.'],
  '2002-01-06': ['Blowing. I held the camera with one hand and the bench with the other.'],
  '2002-01-13': ['My nephew Paul has put a counter on the web page. Three people have been to see it. One was me. One was Paul.'],
  '2002-01-20': ['The Pelletier boys have been here.', 's_snowman'],
  '2002-01-21': ['Snowman has lost an arm in the night but is otherwise in good order.', 's_snowman'],
  '2002-01-28': ['Fifty-one degrees in January. Snowman is a carrot.', 'a_win_melt'],
  '2002-02-02': ['Groundhog Day. No groundhog. There was a skunk, but he did not seem to have an opinion.'],
  '2002-02-14': ['Somebody has scratched D + R on the left arm. It was not there yesterday. I have my suspicions, but one of them is married.'],
  '2002-02-22': ['Took eleven pictures this morning to get one without my thumb. This is the one without my thumb.'],
  '2002-03-04': ['First song sparrow. You can\'t see him. He was behind me and to the left, going on about it.'],
  '2002-03-20': ['First day of spring.', 'a_win_snowing'],
  '2002-03-21': ['Second day of spring.', 'a_win_snow'],
  '2002-04-01': ['No bench today. (April fool.)', 'a_spr_over'],
  '2002-04-14': ['Gull. He was there when I came and there when I left. I had the feeling it was me being photographed.', 'a_spr_gull'],
  '2002-04-27': ['Snow. I have nothing to say about it.', 'a_win_melt'],
  '2002-05-09': ['Peg\'s birthday. They let her out for the afternoon and I brought two coffees. She told me the blanket was for old people, and then she took it. This was taken just before we sat down.', 's_peg'],
  '2002-05-18': ['A red umbrella. It stopped raining at six, and I suppose so did whoever it was.', 's_umbrella'],
  '2002-05-19': ['Umbrella has been collected.'],
  '2002-06-05': ['Lupins are out along the bank. Every year somebody from away asks me who plants them.', 'a_sum_clear'],
  '2002-06-21': ['Longest day. I went back in the evening to use up some of it.', 'a_sum_dusk'],
  '2002-07-04': ['Fireworks tonight if the fog lifts. It won\'t lift.', 'a_sum_fog'],
  '2002-07-05': ['It lifted at midnight.', 'a_sum_puffy'],
  '2002-07-12': ['A library book, left open and face down, which is hard on the spine. It was <i>Moby-Dick</i>. They had got to page 41. I took it back to the library for them. It was due in 1998.', 's_book'],
  '2002-07-15': ['Family of five on the bench when I came. They asked me to take their picture and I did, with their camera. Then they got up and I took mine.'],
  '2002-07-29': ['A good straw hat. If it is yours, it is on the nail inside the door at the bait shop.', 's_hat'],
  '2002-08-13': ['Came up at two in the morning to see the meteors, lay down on the bench, and woke up at half past five. So this one is a bit earlier than usual, or later.', 'a_sum_dusk'],
  '2002-08-16': ['Ninety-one degrees. The seat was too hot to sit on. I can report this with confidence.', 'a_sum_haze'],
  '2002-09-02': ['Labor Day. They have all gone home and you can hear the bell buoy again.'],
  '2002-09-11': ['Clear, same as last year. Flag at the Coast Guard station was at half staff. Nobody said much at the bait shop and I didn\'t stay.', 'a_fal_clear'],
  '2002-09-24': ['I have been asked what kind of camera it is. It is a grey one.'],
  '2002-10-08': ['Nor\'west 14. A fellow who minds a weather station out west of here writes to me in the night, and he had this same wind about three hours ago. He said to keep an eye out for it. Here it is.', 'a_fal_puffy'],
  '2002-10-17': ['Nor\'easter. The ferry did not run. I still get up and look whether it is running, and I have been retired four years.', 'a_fal_rain'],
  '2002-10-27': ['Clocks went back. I was an hour early and so was the bench.', 'a_fal_dawn'],
  '2002-10-31': ['Somebody is ready.', 's_pumpkin'],
  '2002-11-01': ['Pumpkin is in the road. Raccoon, I think. Or a Pelletier.'],
  '2002-11-11': ['Armistice Day. My father called it that and so I do too. Two fellows from the Legion sat here a good half hour, and I came back later.'],
  '2002-11-21': ['A thermos, still warm. I waited twenty minutes to see who would come back for it. Then I felt I was prying, and went home.', 's_thermos'],
  '2002-11-22': ['Thermos gone. Cup washed and left on the arm. I don\'t know what to make of that, but I liked it.'],
  '2002-11-28': ['Thanksgiving. Took the picture, took it up the hill, had turkey off a tray with Peg. The cranberry sauce still had the rings on it from the can, and she saluted it.'],
  '2002-12-06': ['Six inches. The Garden Club has hung the wreath.', 's_wreath'],
  '2002-12-15': ['There was a ring on the seat this morning from a wet glass. Just the one glass.'],
  '2002-12-21': ['Shortest day. I did not waste any of it.', 'a_win_dawn'],
  '2002-12-25': ['Merry Christmas. Nobody about. I sat down myself for a while, which I don\'t usually.', 's_wreath'],
  '2002-12-31': ['Three hundred and sixty-five. Paul asked me had I learned anything. I said it is in about the same place.'],
  '2003-01-01': ['Well, I\'m here, so I suppose we\'re doing another year.'],
  '2003-01-04': ['Foot of snow on top of a foot of snow. I followed a fox\'s tracks up. He had come the same way, stopped about where I stand, and gone home.', 'a_win_snow'],
  '2003-01-18': ['Eleven below. The camera would not go. I put it inside my shirt for ten minutes and then it would. I made a noise Peg could have heard from up the hill.', 'a_win_dawn'],
  '2003-01-26': ['Sea smoke all across the harbor, so thick I could hear the Coast Guard boat and never saw it.', 'a_win_fog'],
  '2003-02-06': ['Took the picture through the windshield today. I have a cold. I know it isn\'t the same.'],
  '2003-02-12': ['Ice in the slip and the ferry is tied up. I ran her forty-one years and lost nine days to ice. I can tell you every one of them.', 'a_win_snow'],
  '2003-02-13': ['A fellow with a duffel bag was sitting here when I came up, before it was light. He got up and stood out of the way without being asked, which I appreciated. He said the bench was smaller than he\'d pictured. Most people say that.', 'a_win_melt'],
  '2003-02-14': ['Someone left a note. I read it and put it back, as one does. It said: <i>6959, a quarter past. bring a pencil.</i>', 's_note'],
  '2003-02-15': ['Note is gone, and so is the stone that was on it.', 'a_win_over'],
  '2003-02-18': ['Eighteen inches since yesterday. You will have to take my word for it that there is a bench.', 'a_win_snowing'],
  '2003-02-20': ['Two letters asking about the note. I don\'t know any more than I put down. It was in pencil. A tidy hand.'],
  '2003-03-16': ['Forty-four degrees. A woman was sitting here with her shoes off and her eyes shut and her face up. I took the long way round and came back.'],
  '2003-03-29': ['Mud.', 'a_spr_rain'],
  '2003-04-01': ['They have taken the bench away and replaced it with an identical bench. (April fool.)', 'a_spr_clear'],
  '2003-04-20': ['Easter. Sunrise service on the Point, and I could hear them from here. The wind took every other word and it was none the worse.', 'a_spr_clear'],
  '2003-05-09': ['Peg\'s birthday. Two coffees. She held both of them while I took the picture, then put them down so it would look natural. She says to tell you all hello, and that I slouch.', 's_peg'],
  '2003-05-26': ['Memorial Day. The band stopped here to empty their spit valves. I am told that is what they were doing.'],
  '2003-06-07': ['Foghorn since Thursday. You stop hearing it about the second day, and then it quits and wakes you up.', 'a_sum_fog'],
  '2003-06-14': ['Well.', 'y_wet'],
  '2003-06-15': ['I suppose I should say more about yesterday. Somebody painted it in the night. Both sides, neatly, and they went around the brass plate. The sign is theirs too. There was a moth stuck on the second slat. I got her loose with a matchstick and she flew off all right, somewhat yellow.', 'y_clear'],
  '2003-06-16': ['Forty-one e-mails. Paul says something has happened called being linked.', 'y_over'],
  '2003-06-19': ['The selectmen met. It was moved that the bench is an eyesore, and it was moved that it is the best looking thing in town. Both motions were seconded by the same man. Tabled.', 'y_clear'],
  '2003-06-22': ['People have been driving over from Ellsworth to sit on it. I had to wait for eleven of them.', 'y_clear'],
  '2003-06-24': ['Thick fog, and you can see it from the road. I\'ll say that for it.', 'y_over'],
  '2003-06-28': ['Peg wants it left as it is. She has asked me to put that in writing, and this is the only writing I do.', 'y_clear'],
  '2003-07-01': ['Last day of yellow. The town is coming tomorrow with green.', 'y_clear'],
  '2003-07-02': ['Green. "Harbor Green," it says on the can. They did a fair job. If you get down on your knees and look at the underside of the seat it is still yellow. I don\'t plan to tell them.', 'b_sum_clear'],
  '2003-07-04': ['No fog. I had a whole remark ready about the fog.', 'b_sum_puffy'],
  '2003-07-19': ['There was a wedding. They had their pictures taken on the bench and it held all six of them. These were left behind. I put them in water and took them up the hill.', 's_bouquet'],
  '2003-08-14': ['They say the lights are out from New York to Detroit. We have ours. Went up after supper to see if there were more stars on account of it. There were about the same.', 'b_sum_haze'],
  '2003-08-27': ['Mars is the closest it has been in sixty thousand years. I stayed up for it. It\'s orange. I have seen it and now you don\'t need to.', 'b_sum_dawn'],
  '2003-09-07': ['A boy asked was I the bench man. I said I was. He said "cool" and then there was nothing further.'],
  '2003-09-29': ['That hurricane went by to the east of us in the night and straight into Nova Scotia. A young lady in Halifax writes to me about birds. I hope she is all right. We had forty knots and a lot of leaves.', 'b_fal_rain'],
  '2003-10-03': ['She\'s all right. No power, a tree across the car, and a purple sandpiper in the parking lot. She was mostly telling me about the sandpiper.', 'b_fal_puffy'],
  '2003-10-12': ['These two again. I\'d say they\'re married.', 's_gulls'],
  '2003-10-25': ['Game in progress. Whoever is red is losing, and has gone for more coffee.', 's_checkers'],
  '2003-11-15': ['First skim of ice on the puddle. I am sixty-seven and I still have to put my heel through it.', 'b_fal_dawn'],
  '2003-12-06': ['Forecast is poor. I put my hand on the back of it before I left. I don\'t know why I did that.', 'b_win_snowing'],
  '2003-12-07': ['The storm. They had seventy at the Point. About four this morning the sea came over the bank. This is where it was.', 's_gone'],
  '2003-12-08': ['Found it. Two hundred yards down, by the Pelletiers\' boathouse, full of weed, with one arm cracked. It took five of us to turn it over. Nobody had been asked. They were just there.', 's_tipped'],
  '2003-12-09': ['It is at the town garage. I wasn\'t sure whether to take the picture. I have had thirty letters today saying take the picture.', 's_gone'],
  '2003-12-10': ['Four bolts.', 's_gone'],
  '2003-12-11': ['A lady had brought a folding chair and set it where the bench goes, and was sitting in it. She didn\'t want to be in the picture so she took the chair away. I thought that was worth writing down.', 's_gone'],
  '2003-12-12': ['Back. New arm, new bolts, and long ones. I sat on it to be sure.', 'b_win_clear'],
  '2003-12-14': ['Garden Club came out in the snow with a second wreath. They said the first one had gone to sea.', 's_wreath2'],
  '2003-12-25': ['Merry Christmas. I told Peg about the lady with the chair. She has asked me to tell it to her three times now and it isn\'t that she forgets.', 's_wreath2'],
  '2003-12-31': ['Seven hundred and thirty.', 'b_win_blue'],
  '2004-01-10': ['A child\'s mitten, red, right hand. It was on the path and somebody has put it up where it can be seen. I have written to the glove man in Duluth.', 's_mitten'],
  '2004-01-14': ['He wrote back. It has a number now.', 's_mitten'],
  '2004-01-16': ['Nineteen below with the wind. This is the whole report.', 'b_win_dawn'],
  '2004-01-24': ['Mitten is still here. So is the cold.', 's_mitten'],
  '2004-02-14': ['A year since the note, and people still ask. I looked this morning, I will admit it. Frost.', 'b_win_dawn'],
  '2004-02-29': ['Leap day. This one is free.', 'b_win_clear'],
  '2004-03-11': ['There was a dog lying under it out of the wind. He looked as if he had paid for the spot. I let him be and he let me be.'],
  '2004-04-01': ['The bench is facing the right way around. (April fool. It faces the road. It has always faced the road.)', 'b_spr_over'],
  '2004-04-19': ['The ospreys are back on the channel marker. Same pair. He\'s brought her a piece of a lawn chair.', 'b_spr_clear'],
  '2004-05-09': ['Peg\'s birthday, and it has fallen on Mother\'s Day. She wore the blue coat. We stayed until the coffee was cold and then we stayed a bit longer.', 's_peg2'],
  '2004-05-22': ['Lobster buoy, orange band. That is one of Dickie Alley\'s. I phoned Dickie, and Dickie said keep it.', 's_buoy'],
  '2004-06-08': ['Venus went across the front of the sun this morning while it was coming up. I had the loan of a welder\'s mask. It was a dot. I passed the mask down the line, there were nine of us here by then, and everybody said the same thing, which was "huh."', 'b_sum_dawn'],
  '2004-06-14': ['A year since the yellow. Somebody has left a crayon on the seat. You won\'t be able to see it in the picture. It\'s a yellow one.', 'b_sum_clear'],
  '2004-07-04': ['Tied to the arm, no note. It was gone by noon, and I would like to think it was let go and didn\'t just get away.', 's_balloon'],
  '2004-07-18': ['The tide is out, the shovel is here, and there is a hole on the beach you could lose a cow in.', 's_bucket'],
  '2004-08-02': ['Cat. Not ours. Not anybody\'s, judging from the look I got.', 's_cat'],
  '2004-08-15': ['The tail end of a storm that was all over the news down south. Here it was a warm rain and a smell of somewhere else.', 'b_sum_rain'],
  '2004-08-31': ['Nine hundred and seventy-four, if anyone is counting. I am.'],
  '2004-09-12': ['A man from Duluth has written me four times now about the mitten, and it turns out he drives a bus. I told him I drove a boat. We have agreed it is the same job.', 'b_fal_clear'],
  '2004-09-27': ['Camera was making a noise. Paul says it is dust. I have bought a second camera, the same kind, in case.'],
  '2004-10-09': ['Leaf peepers. One wanted to know where the good bench was.', 'b_fal_puffy'],
  '2004-10-27': ['Took this one at half past ten at night, for the eclipse. You can\'t see the moon because it was behind me, and also because it had gone out. Around midnight every car horn in town went off. Boston won.', 's_eclipse'],
  '2004-10-28': ['Somebody\'s paper. I don\'t follow it closely myself, but I saw two grown men at the bait shop who couldn\'t finish a sentence.', 's_paper'],
  '2004-10-31': ['Third pumpkin. I missed last year\'s on account of a dentist. This is a good heavy one.', 's_pumpkin2'],
  '2004-11-04': ['Couple sitting here, not talking, one at each end. I went for a walk. When I came back they were both in the middle.', 'b_fal_over'],
  '2004-11-11': ['Armistice Day. One fellow from the Legion this year.', 'b_fal_clear'],
  '2004-11-14': ['Peg says the pictures are getting better. I told her I haven\'t changed anything. She said, I know.', 'b_fal_dawn'],
  '2004-11-17': ['Snow in the air but it didn\'t mean it.', 'b_fal_over'],
  '2004-11-18': ['Nobody. A cup ring on the left arm. Bell buoy going.', 'b_fal_fog'],
  '2004-11-19': ['A lady from Ohio pulled over and asked me was this the bench. I said it was a bench. She said no, <i>the</i> bench. I said well then, yes.', 'b_fal_puffy'],
};
const era = d => (d < at('2003-06-14') ? 'a' : d < at('2003-07-02') ? 'y' : 'b');
const season = d => { const n = (d.getMonth() + 1) * 100 + d.getDate(); return n >= 1210 || n < 318 ? 'win' : n < 601 ? 'spr' : n < 908 ? 'sum' : 'fal'; };
// the sky goes by in runs of two or three days, the way it does
function sky(d) {
  const n = Math.round(d / 864e5), s = season(d), r = hash('sky' + Math.floor(n / 2.4)) * .7 + hash('s' + n) * .3, q = hash('q' + n);
  const T = { win: [['clear', .36], ['dawn', .46], ['snow', .58], ['over', .70], ['snowing', .80], ['melt', .88], ['rain', .95], ['fog', 1]], spr: [['clear', .42], ['over', .66], ['rain', .84], ['fog', 1]], sum: [['clear', .30], ['puffy', .48], ['haze', .62], ['fog', .78], ['rain', .88], ['dawn', 1]], fal: [['clear', .30], ['puffy', .50], ['over', .68], ['dawn', .80], ['rain', .92], ['fog', 1]] }[s];
  let k = T.find(x => r * .55 + q * .45 <= x[1] * .62 + .19)?.[0] || T[T.length - 1][0];
  if (s === 'win' && d.getMonth() === 11 && k === 'snow' && d.getDate() < 18) k = 'clear';
  return k;
}
function shot(d) {
  const c = CAP[key(d)]; if (c && c[1]) return c[1];
  const e = era(d), s = season(d), k = sky(d), q = hash('im' + key(d));
  if (e === 'y') return k === 'clear' || k === 'puffy' || k === 'dawn' ? 'y_clear' : 'y_over';
  const have = { a: { spr: { clear: ['clear', 'clear', 'gull'] }, win: { clear: ['clear', 'clear2'] }, sum: { dawn: ['dusk'] } }, b: { win: { dawn: ['dawn', 'blue'], fog: ['over'], rain: ['melt'] } } }[e][s]?.[k] || [k];
  return `${e}_${s}_${have[Math.floor(q * have.length)]}`;
}
const TEMP = [24, 26, 34, 43, 53, 62, 68, 67, 59, 48, 38, 28];
const DIR = { clear: ['northwest', 'west', 'northwest', 'north'], puffy: ['west', 'southwest', 'northwest'], haze: ['southwest', 'south'], over: ['east', 'southeast', 'south', 'northeast'], dark: ['east'], rain: ['southeast', 'east', 'northeast'], snowing: ['northeast', 'northeast', 'east'], snow: ['northwest', 'north'], melt: ['southwest', 'south'], fog: ['south', 'southeast', 'light and variable'], dawn: ['west', 'northwest'] };
const SAY = { clear: ['clear', 'clear', 'clear as a bell', 'not a cloud'], puffy: ['fair, some cloud', 'broken cloud', 'bright between clouds'], haze: ['hazy', 'hazy and close', 'haze, can\'t see the island well'], over: ['overcast', 'grey', 'low cloud', 'overcast, flat light'], rain: ['rain', 'rain, steady', 'rain on and off', 'showers'], snowing: ['snow', 'light snow', 'snowing'], snow: ['clear, snow on the ground', 'bright, old snow'], melt: ['thawing', 'some snow left'], fog: ['fog', 'thick fog', 'fog, lifting a little'], dawn: ['clear, sun just up', 'clear at sunup'] };
function tide(d) { // high water nearest to breakfast, from the age of the moon
  const age = (d - new Date(2002, 0, 13, 12)) / 864e5, m = (((11.4 + age * .8412) % 12.42) + 12.42) % 12.42, t = m < 3.2 ? m + 12.42 : m, h = Math.floor(t), mi = Math.floor((t - h) * 60); return `${h % 12 || 12}:${two(mi)}`;
}
function sunup(d) { const n = (d - new Date(d.getFullYear(), 0, 1)) / 864e5, dst = d >= new Date(d.getFullYear(), 3, 7) && d < new Date(d.getFullYear(), 9, 27) ? 60 : 0; const t = 356 + 76 * Math.cos((n + 12) / 365 * 2 * Math.PI) + dst + 14 + hash('t' + key(d)) * 24; return `${Math.floor(t / 60)}:${two(Math.floor(t % 60))} a.m.`; }
const wx = d => { const k = key(d), s = sky(d), a = TEMP[d.getMonth()] * (1 - d.getDate() / 62) + TEMP[(d.getMonth() + 1) % 12] * d.getDate() / 62 + (hash('T' + k) - .5) * 20 + ({ clear: -3, snow: -7, dawn: -7, melt: 10, rain: 4, haze: 9, fog: 3 }[s] || 0), t = Math.round(s === 'snowing' ? Math.min(31, a) : s === 'rain' ? Math.max(36, a) : s === 'snow' ? Math.min(29, a) : s === 'haze' ? Math.max(66, a) : a), D = DIR[s], w = D[Math.floor(hash('w' + k) * D.length)], v = Math.round(3 + hash('v' + k) ** 2 * 24), y = SAY[s]; return `${t < 0 ? `${-t} below` : `${t} degrees`}, wind ${w}${/light/.test(w) ? '' : ' ' + v}, ${y[Math.floor(hash('y' + k) * y.length)]}. High water ${tide(d)}.`; };
// what he says when there is nothing to say
const PLAIN = {
  any: ['Nobody.', 'Nobody sitting.', 'Same as yesterday, near enough.', 'Two gulls.', 'One gull.', 'Bell buoy going.', 'Mail truck went by.', 'School bus went by and some of them waved.', 'Carol waved from the bait shop.', 'Ferry on time.', 'Ferry four minutes late. I noticed.', 'A woman walking two dogs. The dogs were going at different speeds.', 'Somebody had been sitting here. The seat was dry where they were.', 'Coffee was good.', 'Knee is bad.', 'Took two. This is the other one.', 'Somebody\'s gum under the arm. I dealt with it.', 'Crows having a meeting.', 'Tanker on the horizon, going east.', 'I had nothing in mind.', 'Good morning.', 'Quiet.', 'A man fishing. Nothing doing, he said.', 'Plane, very high up.'],
  win: ['Ice on the arms.', 'Wore both hats.', 'Plow has been.', 'Eiders rafted up off the ledge.', 'The seat creaked.', 'Shoveled around the legs.', 'Sea smoke.', 'Salt on the road.'],
  spr: ['Peepers last night.', 'Grass is thinking about it.', 'Frost heaves.', 'They are painting the boats.', 'Loon, in the harbor, in his good suit.', 'Alewives running.', 'Blackflies.', 'Forsythia at the Alleys\'.'],
  sum: ['Out-of-state plates.', 'Ice cream on the seat. Strawberry.', 'Line at the clam shack by eleven.', 'Kids jumping off the pier, one at a time and then all together.', 'Sailboats.', 'Mosquitoes.', 'The roses are out.', 'Somebody\'s towel.'],
  fal: ['Leaves on the seat. I left them.', 'Boats coming out of the water.', 'Woodsmoke.', 'Geese, going over high.', 'Smells like apples, don\'t ask me why.', 'Shop on the wharf has shut for the year.', 'Somebody is burning brush.', 'Got my gloves out. Both of them.'],
};
const plain = d => { const k = key(d), r = hash('p' + k); if (r < .42) return ''; const l = [...PLAIN.any, ...PLAIN[season(d)], ...PLAIN[season(d)]]; return l[Math.floor(hash('pl' + k) * l.length)]; };
const count = d => Math.round((d - FIRST) / 864e5) + 1;
const ALT = d => `The bench, ${M[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;

const shell = (title, body, extra = '') => `<html>
<head>
<title>${title}</title>
<style>body,td{font:16px/22px 'Times New Roman',Times,serif;color:#222}a:link{color:#2a4a6a}a:visited{color:#6a5a7a}.s,.s td{font-size:13px;line-height:17px;color:#666}h2{font-size:20px;font-weight:bold;margin:26px 0 8px}.cal td{border:1px solid #ddd}</style>${extra}
</head>
<body bgcolor="#ffffff" text="#222222" link="#2a4a6a" vlink="#6a5a7a">
<center>
<table width=620 border=0 cellpadding=0 cellspacing=0>
<tr><td height=46 valign=bottom><a href="/"><img src="title.gif" border=0 alt="The Daily Bench"></a></td><td align=right valign=bottom class=s>Port Ellery, Maine</td></tr>
<tr><td colspan=2 style="border-top:1px solid #999;padding:5px 0 0 0" class=s><a href="/">Today</a> &nbsp; <a href="/2004/11/">Calendar</a> &nbsp; <a href="/particular.html">A few particular days</a> &nbsp; <a href="/about.html">About</a> &nbsp; <a href="/questions.html">Questions people ask</a> &nbsp; <a href="/letters.html">Letters</a></td></tr>
<tr><td colspan=2 style="padding-top:10px">
${body}
</td></tr>
<tr><td colspan=2 height=50></td></tr>
</table>
</center>
</body>
</html>`;

function dayBody(d, home) {
  const c = CAP[key(d)], p = plain(d), prev = add(d, -1), next = add(d, 1);
  const same = [2002, 2003, 2004].map(y => new Date(y, d.getMonth(), d.getDate(), 12)).filter(x => inside(x) && x.getFullYear() !== d.getFullYear() && x.getDate() === d.getDate());
  return `<center>
<table width=420 border=0 cellpadding=0 cellspacing=0>
<tr><td><b>${W[d.getDay()]}, ${M[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}</b></td><td align=right class=s>no. ${count(d)}</td></tr>
<tr><td colspan=2 style="padding:8px 0"><img src="${shot(d)}.jpg" width=400 height=300 alt="${ALT(d)}" style="border:1px solid #888;padding:9px;background:#fff"></td></tr>
<tr><td colspan=2>${c ? c[0] + '<br>' : p ? p + '<br>' : ''}<span class=s>${wx(d)} ${sunup(d) && !(/eclipse/.test(shot(d))) ? 'Taken ' + sunup(d) : 'Taken 10:31 p.m.'}</span></td></tr>
<tr><td colspan=2 height=14></td></tr>
<tr><td class=s>${inside(prev) ? `<a href="${href(prev)}">day before</a>` : 'the first one'}</td><td align=right class=s>${inside(next) ? `<a href="${href(next)}">day after</a>` : 'the most recent one'}</td></tr>
<tr><td colspan=2 align=center class=s><a href="/${d.getFullYear()}/${two(d.getMonth() + 1)}/">${M[d.getMonth()]} ${d.getFullYear()}</a> &nbsp; <a href="/any">any day</a>${same.length ? `<br>Same day: ${same.map(x => `<a href="${href(x)}">${x.getFullYear()}</a>`).join(', ')}` : ''}</td></tr>
</table></center>`;
}
const months = [2002, 2003, 2004].flatMap(y => M.map((_, m) => [y, m])).filter(([y, m]) => y < 2004 || m <= 10);
function month(y, m) {
  const f = new Date(y, m, 1, 12), n = new Date(y, m + 1, 0).getDate(), i = months.findIndex(x => x[0] === y && x[1] === m), P = months[i - 1], N = months[i + 1], u = ([a, b]) => `/${a}/${two(b + 1)}/`; let cells = Array(f.getDay()).fill(null).concat(Array.from({ length: n }, (_, k) => new Date(y, m, k + 1, 12))); while (cells.length % 7) cells.push(null);
  let rows = ''; for (let k = 0; k < cells.length; k += 7) rows += `<tr>${cells.slice(k, k + 7).map(d => (d && inside(d) ? `<td width=82 height=78 align=center valign=top><a href="${href(d)}"><img src="${shot(d)}.jpg" width=72 height=54 border=0 vspace=3 alt="${d.getDate()}"></a><br><a href="${href(d)}">${CAP[key(d)] ? `<b>${d.getDate()}</b>` : d.getDate()}</a></td>` : `<td width=82 height=78 bgcolor="#f6f6f4" align=center valign=bottom>${d ? `<font color="#aaaaaa">${d.getDate()}</font>` : '&nbsp;'}</td>`)).join('')}</tr>\n`;
  return shell(`The Daily Bench: ${M[m]} ${y}`, `<table width="100%" border=0><tr><td class=s>${P ? `<a href="${u(P)}">${M[P[1]]}</a>` : ''}</td><td align=center><b style="font-size:20px">${M[m]} ${y}</b></td><td align=right class=s>${N ? `<a href="${u(N)}">${M[N[1]]}</a>` : ''}</td></tr></table>
<table class="s cal" border=0 cellpadding=1 cellspacing=3 align=center><tr>${W.map(w => `<td align=center style="border:0">${w.slice(0, 3)}</td>`).join('')}</tr>
${rows}</table>
<p class=s align=center>The days in <b>bold</b> have something written under them. The other days only have the weather, which is also something.</p>
<p class=s align=center>${[2002, 2003, 2004].map(Y => `<b>${Y}</b> &nbsp; ${M.map((q, j) => (Y === 2004 && j > 10 ? '' : Y === y && j === m ? q.slice(0, 3) : `<a href="/${Y}/${two(j + 1)}/">${q.slice(0, 3)}</a>`)).join(' ')}`).join('<br>')}</p>`);
}
const ring = `<table border=0 cellpadding=6 cellspacing=0 align=center class=s style="border:1px solid #ccc"><tr><td>${b88('night', null, 'Up Past Three')}</td><td>Up Past Three: <a href="${ringUrl('night', 'bench', 'prev')}">last one</a> &nbsp;<a href="${ringUrl('night', 'bench', 'next')}">next one</a> &nbsp;<a href="${ringUrl('night', 'bench', 'rand')}">any</a></td></tr><tr><td>${b88('homely', null, 'Ring of Homely Pages')}</td><td>Ring of Homely Pages: <a href="${ringUrl('homely', 'bench', 'prev')}">last one</a> &nbsp;<a href="${ringUrl('homely', 'bench', 'next')}">next one</a> &nbsp;<a href="${ringUrl('homely', 'bench', 'rand')}">any</a></td></tr></table>`;
const gb = guestbook('bench', [
  { name: 'Ruth', from: 'Zanesville, Ohio', date: 'November 19, 2004', msg: 'It was me this morning. You were very kind about it. I sat for ten minutes after you had gone. I don\'t have anything to report. It was windy.' },
  { name: 'glove_gary', from: 'Duluth, MN', url: 'http://www.geoplots.com/MuseumMile/Annex/88/', date: 'September 12, 2004', msg: 'Mr. Bellweather, the mitten is in the catalogue as No. 1,158. Thank you for sending it on. I have put "gift of A. Bellweather, by post." I agree that it is the same job.' },
  { name: 'mkessler', from: 'Northfield State University', date: 'July 2, 2004', msg: 'In 2003 you have photographs for December 9, 10 and 11, in which the bench is absent. I use these in a lecture on null values. Thank you.' },
  { name: 'moth_', from: '', date: 'June 15, 2004', msg: 'thank you for the matchstick.' },
  { name: 'joanne t.', from: 'Tacoma WA', date: 'April 3, 2004', msg: 'I look at this before I open my work e-mail. It is not that it cheers me up exactly. It is that the bench is there and then I go and do my work.' },
  { name: 'webmaster_ray', from: 'Moncton, New Brunswick', url: 'http://www.rayswebworkshop.com/', date: 'January 28, 2004', msg: 'Nice page! Keep up the good work! Visit mine! - Ray<br><br>Doreen and I are only across the bay from you and a bit to the left. We had your snow about four hours after you did.' },
  { name: 'tomasz_w', from: 'Chicago', url: 'http://www.tomaszwieczorek.com/', date: 'December 10, 2003', msg: 'The photograph of four bolts is the best one. I am sorry about the circumstances.' },
  { name: 'quietkate', from: 'Halifax', date: 'October 2, 2003', msg: 'I\'m fine! Power\'s out on our street so I am typing this at the library. There was a purple sandpiper in the parking lot behind the Superstore and he looked exactly as confused as everybody else.' },
  { name: 'yellow', from: 'none of your business', date: 'July 2, 2003', msg: 'it was nice while it lasted though wasnt it' },
  { name: 'BobHenderson', from: 'Eau Claire, WI', url: 'http://www.geoplots.com/Heartland/Meadows/5150/', date: 'June 17, 2003', msg: 'We love the yellow bench!! You could say we\'re real SITTERS for it. (Megan told me not to write that.) Bob, Carol, Tyler, Megan and Brett the dog' },
  { name: 'n00b_slayer_x', from: 'ur moms house', date: 'March 9, 2003', msg: 'WHERES THE GAME' },
  { name: 'quietkate', from: 'Halifax', date: 'February 14, 2003', msg: 'Mr. Bellweather, this is a strange question. What kind of pencil?' },
  { name: 'nightjar_', from: '', url: 'http://www.geoplots.com/Observatory/Dome/1138/', date: 'March 1, 2002', msg: 'how long will you do this for?' },
  { name: 'Paul B.', from: 'Port Ellery', date: 'January 13, 2002', msg: 'test. ok uncle art it works' },
], { owner: 'Arthur', replies: ['Thank you, %n. I read it out to Peg.', 'Thank you for writing, %n. It was windy here too.', 'Got your letter, %n. I don\'t type fast but I read all of them.', 'Much obliged, %n. If you are ever up this way, it\'s the one on the left past the bait shop.'] });

const SPECIAL = [['The first one', '2002-01-01'], ['Snowman', '2002-01-20'], ['Peg\'s birthday', '2002-05-09', '2003-05-09', '2004-05-09'], ['The library book', '2002-07-12'], ['The thermos', '2002-11-21', '2002-11-22'], ['The note', '2003-02-14'], ['The day somebody painted it', '2003-06-14', '2003-06-15', '2003-06-19'], ['The day they painted it back', '2003-07-02'], ['The wedding', '2003-07-19'], ['The storm', '2003-12-07', '2003-12-08', '2003-12-10', '2003-12-12'], ['The mitten', '2004-01-10'], ['Venus', '2004-06-08'], ['The eclipse', '2004-10-27']];

const pages = {
  '/': () => shell('The Daily Bench', `${dayBody(LAST, true)}
<p align=center class=s style="margin-top:34px">One bench. One photograph. Every day since January 1, 2002.<br>${counter('bench', 88127, 'plain')} people have come to look.</p>
<br>${ring}`),
  '/any': () => ({ redirect: href(add(FIRST, Math.floor(Math.random() * count(LAST)))), noindex: true }),
  '/about.html': () => shell('The Daily Bench: About', `<h2>About</h2>
<p>This is a bench in Port Ellery, Maine, on the bank above the old ferry landing. I take a photograph of it each morning and my nephew Paul showed me how to put it here. My name is Arthur Bellweather. I ran the ferry from 1957 until 1998, and before that I was a boy.</p>
<p>I stand in the same place every day. There is a flat rock. I don't arrange anything, and if there are people sitting I go for a walk and come back. Now and then somebody has left something behind, and if so I leave it where it is and it goes in the picture.</p>
<p>I take it every morning. It goes up on the computer when Paul comes by with the cable, so some weeks you will get several at once.</p>
<h2>Why</h2>
<p>My wife Peg had a stroke in November of 2001 and she lives at Bayview now, which is up the hill and does not have a view of the bay. For forty-one years she used to walk down and wait for the last boat on that bench. The first week she was up there she asked me what it looked like today. I told her, and I made a poor job of it. So the next day I borrowed a camera.</p>
<p>I bring her the picture at lunch. Paul said as long as I was going to take it anyhow, I might as well put it where other people could see it. I didn't think there would be other people.</p>
<h2>Prints</h2>
<p>If there is a day you would like, write to me and I will mail you one. There is no charge. People ask for birthdays, mostly. One man asked for an ordinary Tuesday in March, and would not say why, and I sent him two.</p>
<p class=s>Arthur Bellweather, 11 Landing Road, Port Ellery, Maine</p>`),
  '/questions.html': () => shell('The Daily Bench: Questions people ask', `<h2>Questions people ask</h2>
<p><b>Why does it face the road?</b><br>It was the waiting bench for the ferry, and when it was put in the road was the thing to watch, because that was where the bus would come from. They moved the landing in 1971 and nobody moved the bench. There have been two votes about turning it around. I voted against, both times. You have the sea behind you and you can hear it, and you get to see who's coming.</p>
<p><b>What does the brass plate say?</b><br>It says FOR THOSE WAITING. 1926. There was a committee. I am told there was a longer version.</p>
<p><b>Have you ever missed a day?</b><br>No. Carol from the bait shop took three of them in February 2002 when I had the flu, and two in 2003 when I had my eye done. I won't say which, but hers are straighter.</p>
<p><b>Is that a real lighthouse on the left?</b><br>That is Gull Ledge. It is real. There was a family on it until 1974 and now it runs itself. It does a good job, but it doesn't wave.</p>
<p><b>Did they ever find out who painted it?</b><br>The town didn't. I know, because she told me, and I said I wouldn't say. She is not who you think. She's nobody's idea of it.</p>
<p><b>What about the note?</b><br>This is the one I get most. <a href="/2003/02/14.html">That day's picture</a> is all there is. I wrote down what it said and I put it back, because it wasn't to me. I have had letters from people who think it is a phone number, and a hymn number, and a combination. One man has figured out that it's the number of a locomotive. I only know that somebody meant it for somebody.</p>
<p><b>Did the person it was for ever get it?</b><br>I think more than one of them did. People write to ask about it, and then once in a while one of them stops asking. They don't say why they've stopped. They just start talking about the weather.</p>
<p><b>Don't you get bored?</b><br>I crossed the same two miles of water eleven times a day for forty-one years. It was never the same two miles.</p>
<p><b>Would you take a picture of something else?</b><br>I did once. It was Paul's graduation. I had the bench in mind the whole time.</p>
<p><b>How long will you keep it up?</b><br>I've been asked that before, and I gave a smart answer. The true answer is that Peg likes to see it.</p>`),
  '/particular.html': () => shell('The Daily Bench: A few particular days', `<h2>A few particular days</h2>
<p>Paul says there ought to be a list. I said they are all particular. He said, Uncle Art.</p>
<table border=0 cellpadding=6 cellspacing=0>${SPECIAL.map(([t, ...k]) => `<tr><td><a href="${href(at(k[0]))}"><img src="${shot(at(k[0]))}.jpg" width=100 height=75 border=0 alt=""></a></td><td><b>${t}</b><br><span class=s>${k.map(x => `<a href="${href(at(x))}">${M[at(x).getMonth()]} ${at(x).getDate()}, ${at(x).getFullYear()}</a>`).join('<br>')}</span></td></tr>`).join('\n')}</table>
<p>There is also a page with <a href="/written.html">everything I have written under the pictures</a>, without the pictures. It was a lady in Tacoma's idea. She reads it to her mother.</p>`),
  '/written.html': () => shell('The Daily Bench: Everything written down', `<h2>Everything written down</h2>${[2002, 2003, 2004].map(y => `<h2>${y}</h2><table border=0 cellpadding=4 cellspacing=0>${Object.keys(CAP).filter(k => k.startsWith(y + '-')).map(k => { const d = at(k); return `<tr><td valign=top nowrap class=s><a href="${href(d)}">${M[d.getMonth()].slice(0, 3)} ${d.getDate()}</a></td><td>${CAP[k][0]}</td></tr>`; }).join('\n')}</table>`).join('\n')}`),
  '/letters.html': req => {
    if (req.method === 'POST') { const e = gb.add(req.form); return e ? shell('The Daily Bench: Letters', `<p>It came through with nothing in it. <a href="/letters.html">Try once more</a>.</p>`) : { redirect: '/letters.html' }; }
    return shell('The Daily Bench: Letters', `<h2>Letters</h2><p>You can leave a letter here. I read them on Sundays, or if Paul is over.</p>
${gb.form({ action: '/letters.html', fields: ['name', 'from', 'msg'], labels: { from: 'Where from:', msg: 'Letter:' }, button: 'Leave it', reset: false, cols: 46 })}<br>
${gb.entries().map(e => `<p style="border-top:1px solid #ddd;padding-top:8px"><b>${e.url ? `<a href="${e.url}">${e.name}</a>` : e.name}</b>${e.from ? ', ' + e.from : ''} <span class=s>${e.date}</span><br>${e.msg}${e.reply ? `<br><i>${e.reply} - ${e.owner}</i>` : ''}</p>`).join('\n')}<br>${ring}`);
  },
};
export default {
  assets: 'assets/sites/bench', pages,
  route(req) {
    let m = req.path.match(/^\/(200[234])\/?$/); if (m) return { redirect: `/${m[1]}/${m[1] === '2004' ? '11' : '01'}/` };
    m = req.path.match(/^\/(200[234])\/(\d\d)\/?$/); if (m && +m[2] >= 1 && +m[2] <= 12 && (m[1] !== '2004' || +m[2] <= 11)) return month(+m[1], m[2] - 1);
    m = req.path.match(/^\/(200[234])\/(\d\d)\/(\d\d)\.html?$/); if (m) { const d = new Date(+m[1], m[2] - 1, +m[3], 12); if (inside(d) && d.getDate() === +m[3]) return { html: shell(`The Daily Bench: ${M[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`, dayBody(d)), noindex: !CAP[key(d)] }; }
    return null;
  },
  crawl: () => [...Object.keys(CAP).map(k => href(at(k))), '/2004/11/', '/2003/02/'],
  notFound: () => shell('The Daily Bench', '<p>There isn\'t a picture at this address. I started on January 1, 2002. Anything before that you will have to ask somebody else.</p><p><a href="/">Go to the most recent one</a></p>'),
};
