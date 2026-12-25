import skia,glob,random
H=[skia.Typeface.MakeFromFile(f) for f in sorted(glob.glob('/opt/assets/fonts/hand*.ttf'))]; C=skia.Typeface.MakeFromFile('/opt/assets/fonts/CourierPrime-400.ttf')
def page(out,lines,w=900,h=1270,tf=H[0],size=44,x=90,y=170,ink=0xFF20242E,jit=5,lead=1.9):
    s=skia.Surface(w,h); c=s.getCanvas(); c.clear(0xFFE6E0D2); r=random.Random(3)
    for l in lines:
        c.save(); c.translate(x+r.uniform(-jit,jit)*2,y+r.uniform(-jit,jit)); c.rotate(r.uniform(-.8,.8) if jit else 0); c.drawString(l,0,0,skia.Font(tf,size),skia.Paint(Color=ink,AntiAlias=True)); c.restore(); y+=size*lead
    s.makeImageSnapshot().save(out)

STROKES = {      # signs the handwriting face does not have, as pen strokes in units of the type size
    'λ': (.62, [[(.10, -.74), (.18, -.80), (.25, -.70), (.36, -.34), (.47, -.04), (.55, .00), (.60, -.05)], [(.32, -.44), (.22, -.22), (.06, .01)]]),
    '≤': (.62, [[(.52, -.56), (.10, -.36), (.53, -.17)], [(.09, -.06), (.32, -.045), (.54, -.05)]]),
    '≥': (.62, [[(.10, -.57), (.53, -.37), (.11, -.17)], [(.09, -.05), (.32, -.06), (.54, -.045)]])}
def signed(out, lines, w=900, h=1270, tf=H[0], size=47, x=88, y=170, ink=0xFF20242E, lead=1.62):
    """Everett's multiplier argument, in an invented hand."""
    s = skia.Surface(w, h); c = s.getCanvas(); c.clear(0xFFE6E0D2); r = random.Random(3); f = skia.Font(tf, size); f.setEdging(skia.Font.Edging.kAntiAlias); q = skia.Paint(Color=ink, AntiAlias=True); pen = skia.Paint(Color=ink, AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=size * .062, StrokeCap=skia.Paint.kRound_Cap, StrokeJoin=skia.Paint.kRound_Join)
    for l in lines:
        c.save(); c.translate(x + r.uniform(-9, 9), y + r.uniform(-4, 4)); c.rotate(r.uniform(-.8, .6)); u = 0.
        for part in __import__('re').split('([λ≤≥])', l):
            if part in STROKES:
                adv, st = STROKES[part]
                for pts in st:
                    P = [(u + (a + r.uniform(-.012, .012) - .10 * b) * size, (b + r.uniform(-.012, .012)) * size) for a, b in pts]; k = skia.Path(); k.moveTo(*P[0])
                    for i in range(1, len(P) - 1): k.quadTo(*P[i], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2) if part == 'λ' else k.lineTo(*P[i])
                    k.lineTo(*P[-1]); c.drawPath(k, pen)
                u += adv * size
            elif part: c.drawString(part, u, 0, f, q); u += f.measureText(part)
        c.restore(); y += size * lead
    s.makeImageSnapshot().save(out)
signed('/opt/assets/tex/hand1.png', ['max   H(x)', '    s.t.   C(x)  ≤  c', '', '    H(x)  -  λ C(x)', '', 'x*  maximises  it,  any  λ  ≥  0', '', 'then   c  =  C(x*)', '', '...  sweep  λ'])

page('/opt/assets/tex/hand2.png',['ψ  =  Σ  a φ','','  observer  →  | O ;  a₁  a₂ … ⟩','','  each  element  –','       an  observer ?','','no  collapse.'])
r=random.Random(9); W='strategic allocation of resources under constraint yields expected values for each cell of the matrix where lambda is the multiplier and the solution set remains bounded for all feasible points considered in the analysis of alternatives'.split()
page('/opt/assets/tex/type1.png',[' '.join(r.choice(W) for _ in range(9))[:58] if i%7!=6 else '' for i in range(34)],tf=C,size=22,jit=0,lead=1.45,ink=0xFF2A2A2A)
