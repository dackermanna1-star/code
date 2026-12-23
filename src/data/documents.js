// Readable papers. `evidence` ones count toward the truth; the rest are texture. `kind` picks the paper stock in css/docs.css.
export const DOCS = {
  list: { title: "Frank's list", kind: 'legal', html: `<p class="hand">NIGHT MAN —</p><ol class="hand"><li>Punch in (break room)</li><li>LOCK THE BACK DOOR</li><li>Coffee. Never let it go cold.</li><li>Fill the chip rack, boxes are in Storage</li><li>Mop. Front first.</li><li>Trash out to the dumpster</li><li>Wipe the front glass</li></ol><p class="hand">Blackwood Rd is <u>CLOSED</u>.</p><p class="hand" style="text-align:right">— F.M.</p>` },
  flyer: { evidence: 1, title: 'Missing flyer, 1996', kind: 'flyer', where: 'Under the newer flyers on the bulletin board', img: 'flyer_emily',
    html: `<h1>MISSING</h1><div class="photo" data-photo="emily"></div><h2>EMILY ANN CARTER</h2><p>Age 21 &nbsp;·&nbsp; 5'3" &nbsp;·&nbsp; Brown hair, blue-green eyes</p><p>Last seen <b>October 19, 1996</b>, Route 9 near Miller's Last Stop. Car found on shoulder, mile 9, keys in ignition. Wearing a denim jacket and carrying a backpack.</p><p class="big">Harlan Co. Sheriff 555-0110</p>`,
    note: "Three years ago. She bought gum from me tonight." },
  receipt: { evidence: 1, title: "Emily's receipt", kind: 'receipt', where: 'Printed by the register',
    html: `<pre>  MILLER'S LAST STOP
  RT 9  HARLAN CO  PA
------------------------
 POLAR GUM         0.35
------------------------
 TOTAL             0.35
 CASH              0.35
 CHANGE            0.00

 10/19/96     11:52 PM
 CLERK 04  LUCY H

 THANK YOU COME AGAIN
 THANK YOU COME AGAIN
 THANK YOU COME AGAIN
 THANK YOU COME AG</pre>`, note: "The register thinks it's 1996. The clerk isn't me." },
  clipping: { evidence: 1, title: 'Newspaper clipping, 1974', kind: 'news', where: 'Folded behind the break room television',
    html: `<h3>The Harlan Ledger</h3><h1>Search Ends for Pruitt Boy, 10</h1><p class="by">October 27, 1974</p><p>HARLAN — Volunteers have called off the search for Samuel Pruitt, 10, who vanished the night of October 19 while his father paid for gasoline at a Route 9 filling station.</p><p>The boy had been using the pay telephone to call his mother. Ruth Pruitt told deputies the line stayed open for “almost an hour” with no one on it but “a lot of people breathing.”</p><p>Proprietor Walter Miller said there had been no boy. His son Frank, 33, said the same.</p><p>The father, Alan Pruitt, has not been located.</p>`, note: "Red raincoat. The article doesn't say what he was wearing. How do I know that?" },
  note: { evidence: 1, title: "Lucy's note", kind: 'notebook', where: 'Taped inside locker 3',
    html: `<p class="hand">Whoever has this locker next —</p><p class="hand">1. The man with the peaches is harmless. His name is Raymond. His tag is in the lost & found. I think it would help.</p><p class="hand">2. The tall one only moves when you aren't looking. In the light he can't stay. IN THE DARK DON'T TURN YOUR BACK.</p><p class="hand">3. If you hear the back door, don't look out of it.</p><p class="hand">4. Emily asked me the way and I SAID IT WAS CLOSED and Frank came in after and gave her the map anyway. It was supposed to be me that night. He traded.</p><p class="hand">5. Don't let him tell you it's only one night</p><p class="hand">Lucy H. — Oct '96</p>`, note: "Lucy Harmon. Clerk 04." },
  wallet: { evidence: 1, title: "Tyler Boone's wallet", kind: 'plain', where: 'On the seat of the car at pump three',
    html: `<p><b>Pennsylvania driver's license</b><br>BOONE, TYLER JAMES<br>DOB 03-11-77</p><p>Eleven dollars. A punch card for a car wash. A receipt from this store, dated last Saturday:</p><p class="hand">Regular $10 — pump 3<br>1 ROAD MAP</p><p>On the back, in someone else's handwriting, a line drawn off Route 9 and into the trees. Beside it: <i>“Quicker this way. — F.”</i></p>`, note: "Frank gave him directions." },
  logbook: { evidence: 1, title: "Dale's logbook", kind: 'log', where: 'In the cab of the empty truck',
    html: `<p class="hand">10/21 &nbsp; 2350 &nbsp; Miller's. Coffee, smokes. New kid. Told him.</p><p class="hand">10/22 &nbsp; 0110 &nbsp; Rain. Somebody in the road at mile 9. Didn't stop.</p><p class="hand">0125 &nbsp; Same fella, mile 9. Didn't stop.</p><p class="hand">0140 &nbsp; Mile 9.</p><p class="hand">0155 &nbsp; Mile 9.</p><p class="hand">0205 &nbsp; It's Bobby. It's my brother Bobby standing there in his work clothes. He's been dead since '71</p><p class="hand">0206 &nbsp; I'm going to stop</p>`, note: "He told me not to. He told everybody not to." },
  map: { evidence: 1, title: 'County road map, 1958', kind: 'map', where: 'In the locked drawer of the office desk', img: 'map',
    html: `<div class="mapart"></div><p>Harlan County Highway Dept., 1958. A road leaves Route 9 directly behind the station and runs north-west into the woods. <b>BLACKWOOD RD.</b> It does not reach a town. It does not reach anything. It has been drawn over an older line, and that one over an older one still.</p><p class="hand">Pencilled: “NOT ON ANY MAP AFTER '62. Dad says it was never on any map before '57 either.”</p>`, note: "The road came after the light." },
  ledger: { evidence: 1, title: "The Millers' ledger", kind: 'ledger', where: 'The room behind the storage shelves',
    html: `<table class="hand"><tr><th>Night man</th><th>From</th><th>To</th></tr><tr><td>T. Alvarez</td><td>1961</td><td>10/19/62</td></tr><tr><td>Carol Whitcomb</td><td>1969</td><td>10/19/71</td></tr><tr><td><i>the Pruitts (2)</i></td><td colspan=2>10/19/74 — not ours. Counter was empty 5 min.</td></tr><tr><td>Raymond Pike</td><td>1977</td><td>10/19/79</td></tr><tr><td>Thomas Delgado</td><td>1984</td><td>10/19/86</td></tr><tr><td>Lucy Harmon</td><td>1993</td><td>10/22/96</td></tr><tr><td><i>E. Carter</i></td><td colspan=2>10/19/96 — traded. Didn't take.</td></tr><tr><td><i>T. Boone</i></td><td colspan=2>10/16/99 — traded. Didn't take.</td></tr><tr><td><b>Daniel Mercer</b></td><td>10/22/99</td><td>&nbsp;</td></tr></table>`, note: "My name was already written down. The ink is old." },
  photo: { title: 'Opening day, 1957', kind: 'photo', html: `<div class="photo wide" data-photo="opening"></div><p class="hand">Miller's Last Stop — Oct. 5, 1957</p><p>Walter Miller at the pump, a boy of sixteen beside him squinting at the sun. Eleven customers. A twelfth stands at the back by the tree line, a head taller than the rest, in a dark raincoat. It was not raining.</p>`, note: "He was here first." },
  boone: { title: 'Missing flyer, 1999', kind: 'flyer', html: `<h1>MISSING</h1><div class="photo" data-photo="boone"></div><h2>TYLER JAMES BOONE</h2><p>Age 22. Last seen Saturday, <b>October 16, 1999</b>, Route 9. Driving a gray four-door sedan.</p><p class="big">Harlan Co. Sheriff 555-0110</p>` },
  nametag: { title: 'Old name tag', kind: 'plain', html: `<div class="tag"><small>MILLER'S LAST STOP</small><b>RAYMOND</b></div><p>From the lost and found box. The pin has rusted shut.</p>`, note: 'The man with the peaches.' },
  back: { title: 'Employee notice', kind: 'legal', html: `<p><b>TO ALL NIGHT STAFF</b></p><p>The rear door is to remain locked between 11 PM and 6 AM. Deliveries do not come at night. <u>If someone knocks, it is not a delivery.</u></p><p style="text-align:right">W. Miller, 1963</p>` },
};
export const EVIDENCE = Object.keys(DOCS).filter(k => DOCS[k].evidence);
