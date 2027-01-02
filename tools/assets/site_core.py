from lib import *
S = 'assets/sites/'
t = text('WebRinger', 'Georgia Bold', 42, '#ffd890', shadow='#200800', pad=4); im = canvas(300, 60, '#602000'); put(im, t, 52, 'c'); d = ImageDraw.Draw(im)
k = 4; r = canvas(48, 48, k=k); rd = ImageDraw.Draw(r); rd.ellipse((4 * k, 4 * k, 44 * k, 44 * k), outline=(255, 176, 64, 255), width=5 * k); [rd.ellipse(((24 + math.cos(a) * 17.5 - 6) * k, (24 + math.sin(a) * 17.5 - 6) * k, (24 + math.cos(a) * 17.5 + 6) * k, (24 + math.sin(a) * 17.5 + 6) * k), fill=c, outline=(40, 10, 0, 255), width=k) for a, c in zip(np.linspace(0, 2 * math.pi, 7)[:-1], ((220, 60, 30, 255), (255, 210, 60, 255), (90, 170, 60, 255), (60, 120, 220, 255), (160, 80, 200, 255), (240, 240, 230, 255)))]
put(im, down(r, k), 4, 6); gif(im, S + 'webringer/ringlogo.gif', transparent=False, colors=64)
def wheel(f):
    k = 3; im = canvas(120, 120, k=k); d = ImageDraw.Draw(im); cs = ['#c83020', '#f0c040', '#3a8a3a', '#3060c0', '#8a3aa0', '#f4ecd8', '#e07020', '#40a0a0']
    for i in range(8): d.pieslice((6 * k, 6 * k, 114 * k, 114 * k), i * 45 + f * 15, i * 45 + 45 + f * 15, fill=rgb(cs[i]) + (255,), outline=(40, 10, 0, 255), width=k)
    d.ellipse((50 * k, 50 * k, 70 * k, 70 * k), fill=rgb('#602000') + (255,)); d.polygon([(54 * k, 0), (66 * k, 0), (60 * k, 16 * k)], fill=(20, 10, 0, 255)); return down(im, k)
gif([wheel(f) for f in range(3)], S + 'webringer/wheel.gif', ms=110, colors=64)
