#!/bin/bash
# engine render of the fitted stances beside the reference crops: dev/match.sh out.png
S=/tmp/claude-0/s/413936977211/scratchpad; O=$S/fit; cd "$(dirname "$0")/.."
Q="ch=0&x=10&sim=1.2&n=14&ev=KEY.k=1;g.lights.forEach(l=>l.k=l===KEY?1:l.k);setRef(1,620)"
(W=800 H=1240 P=1 SH=2048 QX="&studio=1" timeout 60 node dev/shots.cjs $O/e1.png "$Q" | grep -v '"err":0') &
Q2="ch=0&x=10&face=-1&sim=1.2&n=14&ev=REF2();setRef(2,250)"
(W=840 H=1250 P=1 SH=2048 QX="&studio=1" timeout 60 node dev/shots.cjs $O/x/e2.png "$Q2" | grep -v '"err":0') & wait
python3 -I - $O $1 <<'P'
import sys, re, json; from PIL import Image
O, out = sys.argv[1:]; D = '/tmp/claude-0/-home-user-code/4dc5711c-8c1c-58e7-a966-4cc6f00cae34/images/'; J = json.loads(re.search(r'REF = (.*);', open('/home/user/code/src/poses.js').read()).group(1)); r = []
for n, img, W, H, k, e in ((1, '1.png', 400, 620, 2, O + '/e1.png'), (2, '2.png', 168, 250, 5, O + '/x/e2.png')):
    c = J['r%d' % n]['cam']; a = Image.open(D + img).convert('RGB'); b = (c['px'] - W / 2, c['py'] - H / 2, c['px'] + W / 2, c['py'] + H / 2); q = Image.new('RGB', (W * k, H * k)); q.paste(a.resize((a.size[0] * k, a.size[1] * k), 3), (round(-b[0] * k), round(-b[1] * k))); r += [q, Image.open(e).convert('RGB')]
Hh = max(i.size[1] for i in r); o = Image.new('RGB', (sum(i.size[0] for i in r) + 30, Hh)); x = 0
for i in r: o.paste(i, (x, 0)); x += i.size[0] + 10
o.save(out)
P
