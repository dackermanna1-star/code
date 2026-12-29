"""Hand-composed 32px surfaces for objects: doors, appliances, screens, signage, paper."""
import numpy as np

import materials as mt
from texlib import N, Tex, blur, fbm, grid, hexrgb, ramp, rng, smooth, tones, vnoise, white

FONT = {
    'A': '010101111101101', 'B': '110101110101110', 'C': '011100100100011', 'D': '110101101101110', 'E': '111100110100111',
    'F': '111100110100100', 'G': '011100101101011', 'H': '101101111101101', 'I': '111010010010111', 'J': '001001001101010',
    'K': '101101110101101', 'L': '100100100100111', 'M': '101111111101101', 'N': '110101101101101', 'O': '010101101101010',
    'P': '110101110100100', 'Q': '010101101110011', 'R': '110101110101101', 'S': '011100010001110', 'T': '111010010010010',
    'U': '101101101101111', 'V': '101101101101010', 'W': '101101111111101', 'X': '101101010101101', 'Y': '101101010010010',
    'Z': '111001010100111', '0': '010101101101010', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110',
    '4': '101101111001001', '5': '111100110001110', '6': '011100110101010', '7': '111001010010010', '8': '010101010101010',
    '9': '010101011001110', '-': '000000111000000', '.': '000000000000010', '!': '010010010000010', '+': '000010111010000', ' ': '0' * 15,
}


class Pad:
    """Small drawing helper over a Tex: rectangles, lines, lettering, all with height so normals follow."""

    def __init__(self, base=None):
        self.t = base if base is not None else Tex()

    def rect(self, x0, y0, x1, y1, col, h=None, noise=0.06, lit=True):
        x0, y0, x1, y1 = (int(round(v)) for v in (x0, y0, x1, y1))
        s = (slice(max(y0, 0), y1 + 1), slice(max(x0, 0), x1 + 1))
        c = hexrgb(col)
        n = white(f'{x0}{y0}{x1}{y1}{col}')[s][..., None]
        self.t.rgb[s] = np.clip(c * (1 + (n - 0.5) * noise * 2), 0, 1)
        self.t.a[s] = 1
        if h is not None:
            self.t.h[s] = h
        if lit and x1 - x0 > 1 and y1 - y0 > 1:
            self.t.rgb[max(y0, 0), s[1]] = np.clip(c * 1.16 + 0.02, 0, 1)
            self.t.rgb[s[0], max(x0, 0)] = np.clip(c * 1.10 + 0.01, 0, 1)
            self.t.rgb[min(y1, N - 1), s[1]] = c * 0.74
            self.t.rgb[s[0], min(x1, N - 1)] = c * 0.80
        return self

    def frame(self, x0, y0, x1, y1, col, h=None):
        for a in ((x0, y0, x1, y0), (x0, y1, x1, y1), (x0, y0, x0, y1), (x1, y0, x1, y1)):
            self.rect(*a, col, h, lit=False)
        return self

    def dot(self, x, y, col, h=None, glow=0):
        self.t.rgb[y, x] = hexrgb(col)
        self.t.a[y, x] = 1
        if h is not None:
            self.t.h[y, x] = h
        if glow:
            self.t.glow[y, x] = glow
        return self

    def circle(self, cx, cy, r, col, h=None, ring=None):
        x, y = grid()
        d = np.hypot(x - cx, y - cy)
        m = d <= r
        c = hexrgb(col)
        shade = 1 - 0.14 * ((x - cx) + (y - cy)) / (r + 1)
        self.t.rgb[m] = np.clip(c * shade[..., None], 0, 1)[m]
        self.t.a[m] = 1
        if h is not None:
            self.t.h[m] = h
        if ring:
            self.t.rgb[m & (d > r - 1)] = hexrgb(ring)
        return self

    def text(self, s, x, y, col, scale=1):
        for i, ch in enumerate(s.upper()):
            g = FONT.get(ch, FONT[' '])
            for k, bit in enumerate(g):
                if bit == '1':
                    for a in range(scale):
                        for b in range(scale):
                            px, py = x + i * 4 * scale + (k % 3) * scale + a, y + (k // 3) * scale + b
                            if 0 <= px < N and 0 <= py < N:
                                self.t.rgb[py, px] = hexrgb(col)
        return self

    def center(self, s, y, col, scale=1):
        return self.text(s, (N - (len(s) * 4 - 1) * scale) // 2, y, col, scale)

    def lines(self, x0, y0, x1, y1, col, step=2, seed='l', fill=0.8):
        r = rng(seed)
        for y in range(y0, y1 + 1, step):
            end = x0 + int((x1 - x0) * r.uniform(1 - fill * 0.6, 1))
            for x in range(x0, end + 1):
                if r.random() < 0.86:
                    self.t.rgb[y, x] = hexrgb(col) * r.uniform(0.9, 1.25)
        return self

    def glow(self, x0, y0, x1, y1, v=1.0):
        self.t.glow[y0:y1 + 1, x0:x1 + 1] = v
        return self


def aged(p, seed, amount=0.25, col='5a4a34'):
    mt.grime(p.t, seed, amount, col, drip=0.6)
    return p.t


# ---------------------------------------------------------------- doors (top, bottom)

def door(kind, seed):
    top, bot = Pad(), Pad()
    if kind == 'panelled':
        for p in (top, bot):
            p.t = mt.planks('7a5434', f'{seed}', 4, True, joints=False, nails=False)
        for p, ys in ((top, ((4, 14), (18, 31))), (bot, ((0, 10), (15, 27)))):
            for y0, y1 in ys:
                for x0, x1 in ((4, 14), (17, 27)):
                    p.rect(x0, y0, x1, y1, '5f3f26', 0.2)
                    p.rect(x0 + 2, y0 + 2, x1 - 2, y1 - 2, '8a623f', 0.5)
        bot.rect(27, 1, 29, 3, 'd2a94a', 0.9)
        bot.dot(28, 5, '2a211a')
    elif kind == 'boarded':
        for p in (top, bot):
            p.t = mt.planks('84603c', f'{seed}', 5, True, joints=False)
        for p, y in ((top, 6), (bot, 24)):
            p.rect(0, y, 31, y + 3, '6b4a2c', 0.8)
            p.rect(0, y + 1, 21, y + 2, '3b3a3c', 0.95)
            for x in (3, 9, 15):
                p.dot(x, y + 1, '8a8a8e')
        bot.rect(26, 4, 28, 5, '3b3a3c', 0.9)
        bot.rect(28, 2, 29, 9, '3b3a3c', 0.9)
        for a in range(4):
            top.rect(12, 14 + a, 19, 14 + a, '2a3038' if a in (1, 2) else '6b4a2c')
    elif kind == 'cottage':
        for p in (top, bot):
            p.t = mt.planks('7a5a3a', f'{seed}', 5, True, joints=False, nails=False, paint='4f7a72', peel=0.12)
        for a, b in ((4, 13), (16, 26)):
            top.rect(a + (0 if a < 10 else 1), 5, b, 13, '9cc0c4', 0.1)
            top.rect(a + (0 if a < 10 else 1), 16, b, 24, 'a9c9ca', 0.1)
        top.rect(14, 4, 16, 25, '446a62', 0.7)
        top.rect(3, 14, 27, 15, '446a62', 0.7)
        bot.rect(27, 1, 29, 3, 'c9a24a', 0.9)
        bot.rect(5, 12, 26, 24, '436b64', 0.6)
        bot.rect(7, 14, 24, 22, '4f7a72', 0.4)
        bot.rect(10, 5, 20, 7, 'b9924a', 0.9)
        bot.rect(11, 6, 19, 6, '2a221a')
    elif kind == 'steel':
        for p in (top, bot):
            p.t = mt.panel('7d868c', f'{seed}', 1, 1, metal=1, rough=0.45, bolts=True)
        top.rect(10, 7, 21, 17, '3c444a', 0.7)
        top.rect(11, 8, 20, 16, '7d989c', 0.1)
        for k in range(11, 21, 3):
            top.rect(k, 8, k, 16, '59696d')
        for k in range(8, 17, 3):
            top.rect(11, k, 20, k, '59696d')
        bot.rect(24, 1, 29, 4, 'b4babd', 0.9)
        bot.rect(2, 22, 29, 29, '69727a', 0.7)
        mt.rust(bot.t, f'{seed}r', 0.22)
        mt.grime(top.t, f'{seed}g', 0.3, drip=0.7)
    elif kind == 'ward':
        for p in (top, bot):
            p.t = mt.flat('8fb0a6', f'{seed}', 0.6)
            p.t.rgb[:, 0] *= 0.7
            p.t.rgb[:, 31] *= 0.7
        top.rect(17, 6, 26, 24, '4d5d5a', 0.7)
        top.rect(18, 7, 25, 23, 'b9d3cf', 0.1)
        bot.rect(0, 18, 31, 29, 'a6adae', 0.6)
        bot.rect(24, 0, 28, 12, 'b9c0c1', 0.8)
        mt.grime(top.t, f'{seed}g', 0.3, drip=0.8)
        mt.grime(bot.t, f'{seed}h', 0.4, rise=0.5)
    elif kind == 'glazed':
        for p in (top, bot):
            p.t = mt.glass('9fc4cc', f'{seed}', 0.42)
            p.rect(0, 0, 2, 31, '6b747a', 0.8)
            p.rect(29, 0, 31, 31, '6b747a', 0.8)
        top.rect(0, 0, 31, 2, '6b747a', 0.8)
        bot.rect(0, 26, 31, 31, '6b747a', 0.8)
        bot.rect(24, 0, 26, 10, 'cfd5d8', 0.9)
        top.rect(24, 24, 26, 31, 'cfd5d8', 0.9)
    elif kind == 'blast':
        for p in (top, bot):
            p.t = mt.panel('5f6a58', f'{seed}', 1, 1, metal=1, rough=0.6)
            p.rect(0, 0, 31, 3 if p is top else 0, '4a5344', 0.9)
        for k in range(0, 32, 8):
            for q in range(4):
                for w in range(4):
                    if k + q + w < 32:
                        top.t.rgb[27 + w, (k + q + w)] = hexrgb('d6b23a')
                        top.t.rgb[27 + w, (k + q + w + 4) % 32] = hexrgb('26272a')
        bot.circle(15, 10, 7, '6e7866', 0.9, '3a4236')
        bot.circle(15, 10, 4, '5a6450', 0.5)
        bot.rect(14, 3, 16, 17, '7e8a74', 1)
        bot.rect(8, 9, 22, 11, '7e8a74', 1)
        mt.rust(bot.t, f'{seed}r', 0.25)
    return top.t, bot.t


# ---------------------------------------------------------------- posters and paper

def poster(k):
    p = Pad()
    p.t.a[:] = 0
    x0, x1 = 3, 28
    r = rng(f'poster{k}')
    bg = ['e8dcc0', '2f5a72', 'd9b04a', 'f0e6d2', 'a83a2c', '3a5a44', 'e6e0d0', '24344a'][k]
    p.rect(x0, 1, x1, 30, bg, 0.3, 0.05)
    if k == 0:      # civil notice
        p.center('NOTICE', 4, '9a2f24')
        p.lines(6, 12, 25, 26, '6b5f50', 2, 'n0')
    elif k == 1:    # travel poster: mountains over a lake
        for x in range(4, 28):
            m = int(16 - 7 * abs(np.sin(x * 0.33)) - (x % 3 == 0))
            for y in range(m, 20):
                p.dot(x, y, 'e8eef0' if y < m + 3 else '6f8a94')
            for y in range(20, 26):
                p.dot(x, y, '4a90a8' if (x + y) % 5 else '86bccb')
        p.circle(22, 6, 2.4, 'f2c65a')
        p.rect(4, 26, 27, 29, 'e9dcb8')
    elif k == 2:    # hazard triangle
        for y in range(5, 21):
            w = (y - 5) * 0.62
            for x in range(int(15.5 - w), int(16.5 + w) + 1):
                p.dot(x, y, '26241f' if abs(x - 15.5) > w - 2 or y > 18 else 'f0cf5a')
        p.rect(15, 10, 16, 14, '26241f', lit=False)
        p.rect(15, 16, 16, 17, '26241f', lit=False)
        p.center('DANGER', 23, '26241f')
    elif k == 3:    # evening show
        p.circle(15, 11, 7, 'c4523a')
        for a in range(4, 28, 3):
            p.dot(a, 3, 'd9a03a')
        p.center('SHOW', 20, '2f2a3a')
        p.lines(7, 27, 24, 28, '7a6a5a', 2, 'n3')
    elif k == 4:    # public message
        p.center('STAY', 5, 'f3e6c4')
        p.center('CALM', 12, 'f3e6c4')
        p.circle(15, 23, 4, 'f3e6c4')
        p.circle(15, 23, 2, 'a83a2c')
    elif k == 5:    # botanical plate
        for s in range(20):
            p.dot(15 + int(np.sin(s * 0.3) * 1.5), 26 - s, '8fb06a')
        for sx, sy in ((11, 12), (19, 15), (10, 19), (20, 21)):
            p.circle(sx, sy, 2.2, '6f9a52')
        p.circle(15, 7, 3, 'e8b7c4')
    elif k == 6:    # anatomical chart
        p.circle(15, 6, 2.6, 'c98a72')
        p.rect(12, 10, 18, 18, 'c98a72')
        p.rect(12, 19, 14, 27, 'c98a72')
        p.rect(16, 19, 18, 27, 'c98a72')
        for y in range(11, 18, 2):
            p.rect(13, y, 17, y, 'efe0c8', lit=False)
        p.lines(5, 6, 9, 26, '8a7f70', 3, 'a1')
        p.lines(22, 6, 26, 26, '8a7f70', 3, 'a2')
    else:           # star chart
        for _ in range(26):
            p.dot(int(r.integers(5, 27)), int(r.integers(3, 25)), 'e6e8f0')
        p.circle(11, 12, 3.4, 'd0c49a')
        p.center('ORBIT', 24, 'c9d4e8')
    # Folded, faded and torn.
    p.t.mul(np.eye(N) * 0 + (np.abs(grid()[1] - 15.5) < 0.6), 0.9)
    for _ in range(3):
        cx, cy = r.choice([x0, x1]), r.choice([1, 30])
        s = r.integers(1, 5)
        x, y = grid()
        p.t.a[(np.abs(x - cx) + np.abs(y - cy)) < s] = 0
    return aged(p, f'poster{k}', 0.32, '7a6038')


def paper(kind):
    p = Pad()
    p.t.a[:] = 0
    if kind == 'map':
        p.rect(1, 3, 30, 28, 'd9c896', 0.3)
        n = fbm(3, 3, 'mapn', 3)
        x, y = grid()
        inside = (x > 2) & (x < 29) & (y > 4) & (y < 27)
        p.t.rgb[inside & (n > 0.62)] = hexrgb('8fae7a')
        p.t.rgb[inside & (n < 0.34)] = hexrgb('86aebd')
        for k in (0.45, 0.55, 0.70):
            p.t.rgb[inside & (np.abs(n - k) < 0.012)] = hexrgb('9a7a4a')
        for a in range(4, 28):
            p.dot(a, int(15 + 4 * np.sin(a * 0.35)), 'a8402f')
        p.circle(22, 11, 1.5, 'a8402f')
    elif kind == 'notices':
        p.rect(1, 2, 30, 29, '6b4a2e', 0.6)
        p.rect(2, 3, 29, 28, 'b58a58', 0.2)
        for i, (a, b, c, d, col) in enumerate(((4, 5, 11, 14, 'eee6d2'), (14, 4, 22, 12, 'e6d98a'), (24, 6, 28, 13, 'cfe0e6'), (5, 17, 13, 26, 'e2c9c2'), (16, 15, 27, 26, 'f1eee4'))):
            p.rect(a, b, c, d, col, 0.45)
            p.lines(a + 1, b + 2, c - 1, d - 1, '6e6558', 2, f'nt{i}')
            p.dot((a + c) // 2, b, 'c0392b', 0.8)
    elif kind == 'whiteboard':
        p.rect(0, 3, 31, 27, '9aa1a6', 0.6)
        p.rect(1, 4, 30, 26, 'eef0ee', 0.3, 0.02)
        for a in range(4, 15):
            p.dot(a, int(19 - (a - 4) ** 2 * 0.09), '3a5fa8')
        p.rect(4, 8, 4, 20, '4a4f55', lit=False)
        p.rect(4, 20, 15, 20, '4a4f55', lit=False)
        p.lines(18, 8, 28, 20, 'a84038', 3, 'wb')
        p.rect(20, 27, 27, 28, '6e757a', 0.8)
        p.t.rough[4:27, 1:31] = 0.2
    elif kind == 'blackboard':
        p.rect(0, 3, 31, 28, '7a5534', 0.7)
        p.rect(2, 5, 29, 26, '2f4238', 0.3)
        p.text('A+B', 4, 8, 'c9d2c8')
        p.lines(4, 16, 27, 23, 'a9b8aa', 3, 'bb', 0.9)
        n = fbm(3, 3, 'chalk', 3)
        x, y = grid()
        m = (n > 0.6) & (x > 2) & (x < 29) & (y > 5) & (y < 26)
        p.t.tint(m, 'b9c4ba', 0.18)
    elif kind == 'calendar':
        p.rect(8, 5, 23, 27, 'eee8da', 0.4)
        p.rect(8, 5, 23, 11, '8aa86a')
        for a in range(6):
            for b in range(5):
                p.dot(10 + a * 2 + (a > 2), 14 + b * 3 - b, '6b6258' if (a + b * 6) % 7 else 'b8402f')
    elif kind == 'scatter':
        r = rng('scatter')
        for i in range(5):
            x, y = int(r.integers(1, 20)), int(r.integers(1, 18))
            w, h = int(r.integers(7, 10)), int(r.integers(9, 12))
            p.rect(x, y, x + w, y + h, ['ece4d0', 'e2d8c0', 'f2eee2'][i % 3], 0.2 + i * 0.05, 0.03)
            p.lines(x + 1, y + 2, x + w - 1, y + h - 1, '8a8172', 2, f'sc{i}')
        aged(p, 'scatter', 0.3, '7a6038')
    elif kind == 'clock':
        p.circle(15.5, 15.5, 11, 'efece2', 0.5, '3a3d42')
        for a in range(12):
            p.dot(int(15.5 + 8.6 * np.cos(a * np.pi / 6)), int(15.5 + 8.6 * np.sin(a * np.pi / 6)), '3a3d42')
        for k in range(6):
            p.dot(15 + k // 3, 15 - k, '22252a')
        for k in range(5):
            p.dot(15 + k, 16 + k // 3, '22252a')
    elif kind == 'portrait':
        p.rect(5, 2, 26, 29, 'a8803a', 0.8)
        p.rect(7, 4, 24, 27, '4a4436', 0.3)
        p.circle(15.5, 12, 4.2, 'c9a07c')
        p.rect(10, 18, 21, 27, '3a3f52')
        p.rect(11, 7, 20, 9, '4a3524')
        p.rect(14, 18, 17, 21, 'e4dcc8')
    elif kind == 'landscape':
        p.rect(1, 6, 30, 25, '8a6a34', 0.8)
        for y in range(8, 24):
            c = ramp(np.array([(y - 8) / 15]), ['7fa8c4', 'c9d8d4', 'e8cf9a', '8aa05a', '56733a'])[0]
            for x in range(3, 29):
                p.dot(x, y, c * (0.95 + 0.1 * ((x * 7 + y * 3) % 5) / 5))
        for x in range(5, 27):
            for y in range(int(13 - 3 * abs(np.sin(x * 0.4))), 17):
                p.dot(x, y, '6a8088')
    return p.t


def sign(kind):
    p = Pad()
    p.t.a[:] = 0
    if kind == 'exit':
        p.rect(3, 9, 28, 22, '1f6b46', 0.5)
        p.rect(4, 10, 27, 21, '2f8f5e', 0.4)
        p.center('EXIT', 13, 'f0fff4')
        p.glow(4, 10, 27, 21, 0.7)
    elif kind == 'no_entry':
        p.circle(15.5, 15.5, 12, 'c0322a', 0.5, 'e9e4da')
        p.rect(7, 14, 24, 17, 'f0ece2', 0.6)
    elif kind == 'biohazard':
        p.rect(3, 3, 28, 28, 'e0b93a', 0.5)
        for a in (np.pi / 2, np.pi / 2 + 2.094, np.pi / 2 + 4.189):
            cx, cy = 15.5 + 5 * np.cos(a), 16 - 5 * np.sin(a)
            x, y = grid()
            d = np.hypot(x - cx, y - cy)
            m = (d < 5.4) & (d > 3.1)
            p.t.rgb[m] = hexrgb('24221e')
        p.circle(15.5, 16, 2, '24221e')
    elif kind == 'medical':
        p.rect(4, 4, 27, 27, 'eeeae0', 0.5)
        p.rect(13, 7, 18, 24, 'b8382e', 0.6)
        p.rect(7, 13, 24, 18, 'b8382e', 0.6)
    elif kind == 'radiation':
        p.circle(15.5, 15.5, 13, 'e0b93a', 0.5, '24221e')
        x, y = grid()
        a = (np.arctan2(y - 15.5, x - 15.5) + np.pi / 6) % (2 * np.pi / 3)
        d = np.hypot(x - 15.5, y - 15.5)
        p.t.rgb[(a < np.pi / 3) & (d > 3.4) & (d < 11)] = hexrgb('24221e')
        p.circle(15.5, 15.5, 1.8, '24221e')
    elif kind == 'speed':
        p.circle(15.5, 15.5, 13, 'efece4', 0.5, 'b8302a')
        x, y = grid()
        d = np.hypot(x - 15.5, y - 15.5)
        p.t.rgb[(d > 10) & (d <= 13)] = hexrgb('b8302a')
        p.text('50', 8, 11, '24262a', 2)
    elif kind == 'warning':
        for y in range(3, 28):
            w = (y - 3) * 0.56
            for x in range(int(15.5 - w), int(16.5 + w) + 1):
                if 0 <= x < 32:
                    p.dot(x, y, 'c0322a' if abs(x - 15.5) > w - 2.4 or y > 24 else 'f0ece0', 0.5)
        p.rect(15, 11, 16, 18, '24262a', lit=False)
        p.rect(15, 20, 16, 21, '24262a', lit=False)
    elif kind == 'way':
        p.t = mt.planks('8c6a44', 'way', 3, joints=False)
        p.t.a[:] = 1
        p.center('TOWN', 13, '3a2a1c')
    elif kind == 'shop':
        p.rect(0, 6, 31, 25, '7a2f2a', 0.5)
        p.frame(1, 7, 30, 24, 'd9b45a')
        p.center('STORE', 13, 'f3dfa8')
    elif kind == 'cafe':
        p.rect(0, 6, 31, 25, '2f4a44', 0.5)
        p.frame(1, 7, 30, 24, 'c9b070')
        p.center('CAFE', 13, 'f3ead0')
    elif kind == 'inn':
        p.t = mt.planks('5f4128', 'inn', 3, joints=False)
        p.t.a[:] = 1
        p.frame(1, 1, 30, 30, '3a2818', 0.9)
        p.center('INN', 6, 'e8c46a')
        p.rect(11, 14, 19, 25, 'd9a03a', 0.7)
        p.rect(20, 16, 22, 22, 'd9a03a', 0.7)
        p.rect(11, 13, 19, 14, 'f3ecd8', 0.8)
    elif kind == 'neon':
        p.rect(0, 5, 31, 26, '23252c', 0.4)
        for s, y, c in (('OPEN', 8, 'ff5a6a'), ('24 H', 17, '6ad8ff')):
            p.center(s, y, c)
        lit = p.t.rgb.max(-1) > 0.8
        p.t.glow[lit] = 1
    return aged(p, f'sign{kind}', 0.22) if kind not in ('neon', 'exit') else p.t


# ---------------------------------------------------------------- equipment faces

def face(kind):
    p = Pad()
    if kind == 'control':
        p.t = mt.panel('8a948c', 'ctl', 1, 1, metal=1, bolts=False)
        r = rng('ctl')
        for i in range(4):
            p.circle(5 + i * 7, 6, 2.6, 'e6e2d2', 0.6, '2b2e30')
            a = r.uniform(-2.5, -0.6)
            for q in range(3):
                p.dot(int(5 + i * 7 + q * np.cos(a)), int(6 + q * np.sin(a)), 'b0302a')
        for i in range(8):
            for j in range(2):
                c = ['b8362c', '3f9a56', 'd9b33a', '5a6a70'][int(r.integers(0, 4))]
                p.rect(3 + i * 3 + (i > 3), 13 + j * 4, 4 + i * 3 + (i > 3), 14 + j * 4, c, 0.9)
                if r.random() < 0.4:
                    p.glow(3 + i * 3 + (i > 3), 13 + j * 4, 4 + i * 3 + (i > 3), 14 + j * 4, 0.7)
        p.rect(3, 22, 17, 28, '1c2622', 0.2)
        for x in range(4, 17):
            p.dot(x, int(25 + 2 * np.sin(x * 0.9)), '5ae08a', glow=0.8)
        for i in range(3):
            p.rect(21 + i * 3, 22, 21 + i * 3, 28, '2b2e30')
            p.rect(20 + i * 3, 23 + i * 2, 22 + i * 3, 24 + i * 2, 'c9ced0', 1)
    elif kind == 'electric':
        p.t = mt.panel('7f8a80', 'el', 1, 1, metal=1)
        for i in range(2):
            for j in range(6):
                p.rect(5 + i * 12, 5 + j * 4, 13 + i * 12, 7 + j * 4, '26282b', 0.7)
                p.rect(8 + i * 12 + (j % 3 == 0) * 2, 5 + j * 4, 9 + i * 12 + (j % 3 == 0) * 2, 7 + j * 4, 'c9ccc8', 0.95)
        mt.rust(p.t, 'elr', 0.2)
    elif kind == 'server':
        p.t = mt.flat('24272d', 'sv', 0.5, 1)
        r = rng('sv')
        for y in range(1, 31, 4):
            p.rect(1, y, 30, y + 2, '363b43', 0.6)
            for x in range(3, 20, 2):
                p.dot(x, y + 1, '1a1c20')
            for x in range(23, 29, 2):
                c = ['4ae07a', '4aa8f0', 'f0b04a'][int(r.integers(0, 3))]
                if r.random() < 0.75:
                    p.dot(x, y + 1, c, glow=1)
    elif kind == 'fridge':
        p.t = mt.flat('e4e4de', 'fr', 0.35)
        p.rect(0, 11, 31, 12, '9a9b98', 0)
        p.rect(3, 3, 4, 9, 'a9adae', 0.9)
        p.rect(3, 14, 4, 23, 'a9adae', 0.9)
        p.rect(20, 4, 25, 5, '8aa0b0')
        mt.grime(p.t, 'frg', 0.35, '8a6a3a', drip=0.8)
    elif kind == 'stove':
        p.t = mt.flat('dcdcd6', 'sto', 0.35)
        for i in range(5):
            p.circle(5 + i * 5.4, 4, 1.8, '34373b', 0.8)
        p.rect(4, 10, 27, 26, '2a2c30', 0.2)
        p.rect(6, 12, 25, 24, '3c4147', 0.1)
        p.rect(5, 8, 26, 8, 'b9bdbe', 0.9)
        mt.grime(p.t, 'stg', 0.4, '5a3f20', drip=0.6)
    elif kind == 'hob':
        p.t = mt.flat('d2d2cc', 'hob', 0.35)
        for cx, cy, r in ((8, 9, 5), (23, 9, 4), (8, 23, 4), (23, 23, 5)):
            p.circle(cx, cy, r, '2b2d31', 0.7)
            p.circle(cx, cy, r - 2, '45484d', 0.5)
            p.circle(cx, cy, 1, '2b2d31', 0.5)
    elif kind == 'washer':
        p.t = mt.flat('e0e2de', 'wa', 0.35)
        p.rect(2, 2, 12, 5, 'b9c0c2', 0.4)
        p.circle(26, 4, 1.8, '4a4f55', 0.8)
        p.circle(15.5, 18, 9, 'a4abad', 0.8, '6d7578')
        p.circle(15.5, 18, 6.4, '39454c', 0.2)
        p.circle(13, 16, 2, '6d8490')
    elif kind == 'locker':
        p.t = mt.flat('6a8296', 'lk', 0.5, 1)
        for x0 in (0, 16):
            p.frame(x0, 0, x0 + 15, 31, '3e4f5e', 0)
            for y in (4, 6, 8):
                p.rect(x0 + 4, y, x0 + 11, y, '3a4a58')
            p.rect(x0 + 11, 15, x0 + 12, 18, 'b9c0c4', 0.9)
        mt.rust(p.t, 'lkr', 0.22)
    elif kind == 'files':
        p.t = mt.flat('8b948f', 'fi', 0.5, 1)
        for y in (0, 11, 22):
            p.frame(0, y, 31, min(y + 9, 31), '4f5854', 0)
            p.rect(11, y + 3, 20, y + 4, 'c4c9c6', 0.9)
            p.rect(12, y + 6, 19, y + 7, 'e8e2cf', 0.5)
    elif kind == 'drawers':
        p.t = mt.planks('8a6238', 'dr', 1, joints=False, nails=False)
        for y in (1, 11, 21):
            p.frame(1, y, 30, y + 9, '5a3d22', 0)
            for x in (9, 22):
                p.rect(x - 1, y + 4, x + 1, y + 5, 'd0a850', 0.9)
    elif kind == 'wardrobe':
        p.t = mt.planks('7a5232', 'wd', 4, True, joints=False, nails=False)
        p.rect(15, 0, 16, 31, '3c2616', 0)
        for x0 in (3, 19):
            p.frame(x0, 3, x0 + 9, 28, '56371f', 0.2)
        p.rect(13, 15, 13, 18, 'd0a850', 0.9)
        p.rect(18, 15, 18, 18, 'd0a850', 0.9)
    elif kind in ('books', 'books_messy'):
        p.t = mt.planks('6e4a2c', 'bk', 4, joints=False, nails=False)
        r = rng(kind)
        cols = ['8a3a2e', '3a5a7a', '4f6a3f', 'b08a4a', '5a3a5a', '7a6a50', '2f4a4a', 'a86a4a', 'c4b48a']
        for y0 in (2, 17):
            p.rect(1, y0, 30, y0 + 12, '2a1c12', 0)
            x = 2
            while x < 29:
                if kind == 'books_messy' and r.random() < 0.28:
                    x += int(r.integers(2, 6))
                    continue
                w = int(r.integers(1, 4))
                h = int(r.integers(7, 12))
                c = cols[int(r.integers(0, len(cols)))]
                p.rect(x, y0 + 12 - h, min(x + w, 29), y0 + 12, c, 0.6)
                if w > 1:
                    p.rect(x, y0 + 14 - h, min(x + w, 29), y0 + 14 - h, 'd9c48a', lit=False)
                x += w + 1
    elif kind == 'goods':
        p.t = mt.flat('b4bab8', 'gd', 0.5, 1)
        r = rng('gd')
        cols = ['c0392b', 'e0a030', '3a7ab0', '4a9a5a', 'e8e2d0', '8a4a9a', 'd87a3a']
        for y0 in (1, 12, 23):
            p.rect(0, y0, 31, y0 + 8, '3c4245', 0)
            x = 1
            while x < 30:
                if r.random() < 0.25:
                    x += int(r.integers(2, 6))
                    continue
                w, h = int(r.integers(2, 5)), int(r.integers(4, 8))
                c = cols[int(r.integers(0, len(cols)))]
                p.rect(x, y0 + 8 - h, min(x + w, 30), y0 + 8, c, 0.7)
                p.rect(x, y0 + 8 - h // 2, min(x + w, 30), y0 + 8 - h // 2, 'f0ead8', lit=False)
                x += w + 1
    elif kind == 'crate':
        p.t = mt.planks('a8834f', 'cr', 4, joints=False)
        for a in ((0, 0, 31, 4), (0, 27, 31, 31), (0, 0, 4, 31), (27, 0, 31, 31)):
            p.rect(*a, '8a683c', 0.9)
        for k in range(5, 27):
            for w in range(-2, 2):
                if 5 <= k + w < 27:
                    p.t.rgb[k, k + w] = hexrgb('937044') * (1.1 if w < 0 else 0.85)
                    p.t.h[k, k + w] = 0.8
        for a, b in ((2, 2), (29, 2), (2, 29), (29, 29)):
            p.dot(a, b, '3a3532')
    elif kind == 'cardboard':
        p.t = mt.flat('b08a5c', 'cb', 0.95, 0, 0.2)
        p.rect(13, 0, 18, 31, 'c9ab7c', 0.2, lit=False)
        p.rect(3, 20, 9, 27, 'e6dcc4', 0.3)
        p.lines(4, 21, 8, 26, '5a5048', 2, 'cbl')
        mt.grime(p.t, 'cbg', 0.3)
    elif kind in ('drum', 'drum_rust', 'drum_hazard'):
        x, y = grid()
        c = {'drum': '3f6a86', 'drum_rust': '6a7378', 'drum_hazard': 'd0a836'}[kind]
        p.t = mt.flat(c, kind, 0.5, 1)
        rib = (np.abs(y - 10) < 1.2) | (np.abs(y - 21) < 1.2) | (y < 1.5) | (y > 29.5)
        p.t.h = rib * 0.8 + 0.2 * np.sin(x / 31 * np.pi)
        if kind == 'drum_hazard':
            p.rect(9, 12, 22, 19, '26241f', 0.3)
            p.center('TOX', 13, 'f0cf5a')
        mt.rust(p.t, f'{kind}r', 0.7 if kind == 'drum_rust' else 0.25)
    elif kind == 'drum_top':
        p.t = mt.flat('5d6a72', 'dt', 0.5, 1)
        p.circle(15.5, 15.5, 15, '66737b', 0.3, '3d474d')
        p.circle(9, 9, 2.4, '2f363b', 0.8)
        p.circle(22, 21, 1.6, '2f363b', 0.8)
        mt.rust(p.t, 'dtr', 0.35)
    elif kind == 'screen_off':
        p.t = mt.flat('1a1f24', 'so', 0.1)
        x, y = grid()
        p.t.tint(smooth(14, 0, np.abs(x - y + 6)), '4a5a66', 0.28)
    elif kind == 'screen_on':
        p.t = mt.flat('12241c', 'sn', 0.1)
        p.lines(3, 4, 27, 26, '5ae08a', 3, 'son', 0.9)
        p.t.glow[p.t.rgb[..., 1] > 0.5] = 1
        p.t.glow = np.maximum(p.t.glow, 0.25)
    elif kind == 'keyboard':
        p.t = mt.flat('c9c6ba', 'kb', 0.6)
        for y in range(3, 29, 4):
            for x in range(2, 29, 4):
                p.rect(x, y, x + 2, y + 2, 'e6e3d8', 0.7)
    elif kind == 'vent':
        p.t = mt.panel('8f979b', 've', 1, 1, metal=1)
        for y in range(5, 27, 3):
            p.rect(4, y, 27, y + 1, '2a2d31', 0)
    elif kind == 'fan':
        p.t = mt.panel('7a8387', 'fn', 1, 1, metal=1)
        p.circle(15.5, 15.5, 12, '1f2225', 0)
        x, y = grid()
        a = (np.arctan2(y - 15.5, x - 15.5) * 5 / (2 * np.pi)) % 1
        d = np.hypot(x - 15.5, y - 15.5)
        p.t.rgb[(a < 0.45) & (d < 11) & (d > 2)] = hexrgb('5a6267')
        p.t.rgb[(np.abs(d - 7) < 0.6) | (np.abs(d - 11.4) < 0.6)] = hexrgb('a0a8ab')
        p.circle(15.5, 15.5, 2.4, 'a0a8ab', 0.7)
    elif kind == 'radiator':
        p.t = mt.flat('d9d4c4', 'rd', 0.5, 0)
        x, y = grid()
        f = (x % 4) / 4
        p.t.h = np.sin(f * np.pi) * 0.9
        p.t.mul(x % 4 < 1, 0.55)
        p.rect(0, 2, 31, 3, 'bdb8a8', 0.9)
        p.rect(0, 28, 31, 29, 'bdb8a8', 0.9)
        mt.rust(p.t, 'rdr', 0.18)
    elif kind == 'engine':
        p.t = mt.panel('5f7a6a', 'en', 2, 2, metal=1)
        p.circle(9, 9, 5, '3a4a42', 0.2, '8aa090')
        p.rect(18, 4, 28, 13, '3a4a42', 0.2)
        for k in range(5, 13, 2):
            p.rect(19, k, 27, k, '8aa090')
        p.rect(4, 20, 27, 27, '4c6256', 0.7)
        p.lines(6, 22, 25, 26, 'c9d2c0', 2, 'enl')
        mt.rust(p.t, 'enr', 0.3)
        mt.grime(p.t, 'eng', 0.4, '1c1a18', drip=1)
    elif kind == 'vending':
        p.t = mt.flat('a8342e', 'vd', 0.35)
        p.rect(3, 3, 21, 24, '1c2226', 0.1)
        r = rng('vd')
        for y in range(5, 23, 5):
            for x in range(5, 20, 4):
                p.rect(x, y, x + 2, y + 3, ['e0c040', '4a90c0', 'e8e4d8', '60a860'][int(r.integers(0, 4))], 0.4)
        p.rect(24, 6, 28, 12, 'd0d4d4', 0.6)
        p.rect(24, 15, 28, 17, '2a2c30', 0)
        p.rect(4, 26, 20, 29, '2a2c30', 0)
        p.glow(3, 3, 21, 24, 0.35)
    elif kind == 'pump':
        p.t = mt.flat('d8d4c8', 'pm', 0.4)
        p.rect(0, 0, 31, 6, 'b8342c', 0.6)
        p.rect(5, 9, 26, 17, '1f2a24', 0.1)
        p.text('0042', 8, 11, '9ae0a0')
        p.rect(6, 20, 12, 28, '3a3d42', 0.6)
        p.rect(19, 20, 25, 28, '3a3d42', 0.6)
        mt.rust(p.t, 'pmr', 0.25)
    elif kind == 'mattress':
        p.t = mt.fabric('d9d4c4', 'mt')
        x, y = grid()
        p.t.tint((x % 6 < 1), '8a9ab4', 0.5)
        mt.grime(p.t, 'mtg', 0.4, '8a6a3a')
    elif kind == 'quilt':
        p.t = mt.fabric('8a3f3a', 'ql')
        x, y = grid()
        q = ((x // 8 + y // 8) % 2 == 0)
        p.t.tint(q, 'd9c9a8', 0.75)
        d = np.abs(x % 8 - 3.5) + np.abs(y % 8 - 3.5)
        p.t.tint((d < 2.6) & q, '56707a', 0.8)
        p.t.tint((d < 2.6) & ~q, 'c98a4a', 0.8)
        p.t.h += 0.25 * smooth(4, 0, d)
    elif kind == 'manhole':
        p.t = mt.flat('4a4c4e', 'mh', 0.5, 1)
        x, y = grid()
        d = np.hypot(x - 15.5, y - 15.5)
        p.t.a[d > 15.4] = 0
        p.t.h = ((x // 3 + y // 3) % 2) * 0.6 * (d < 12) + 0.8 * (np.abs(d - 13.6) < 1)
        p.t.mul((d < 12) & ((x // 3 + y // 3) % 2 == 0), 0.72)
        p.t.mul(np.abs(d - 13.6) < 1, 1.3)
        mt.rust(p.t, 'mhr', 0.3)
    elif kind == 'drain':
        p.t = mt.flat('3e4042', 'dg', 0.5, 1)
        for x in range(3, 29, 4):
            p.rect(x, 4, x + 1, 27, '0f1011', 0)
        p.frame(0, 0, 31, 31, '5a5d5f', 0.9)
        mt.rust(p.t, 'dgr', 0.25)
    elif kind == 'tyre':
        p.t = mt.flat('26272a', 'ty', 0.95)
        x, y = grid()
        p.t.h = ((x + (y // 4 % 2) * 2) % 4 < 2) * 0.6
        p.t.mul((x + (y // 4 % 2) * 2) % 4 < 2, 1.35)
    elif kind == 'bag':
        p.t = mt.flat('26282c', 'bg', 0.25, 0, 0.5)
        n = fbm(5, 7, 'bgn', 3)
        p.t.h = n * 1.8
        p.t.shade = 0.9
    elif kind == 'organ':
        p.t = mt.planks('4f3420', 'org', 2, True, joints=False, nails=False)
        for i in range(7):
            h = 8 + abs(i - 3) * 3
            p.rect(3 + i * 4, h, 5 + i * 4, 28, 'c4b27a', 0.9)
            p.rect(3 + i * 4, 22, 5 + i * 4, 23, '3a2a18', 0)
    elif kind == 'glassware':
        p.t.a[:] = 0
        for x, c, h in ((3, '6ad0a0', 12), (10, 'd07a5a', 16), (18, '7aa8e0', 10), (25, 'd0c05a', 14)):
            p.rect(x, 31 - h, x + 4, 31, 'cfe2e4', 0.6)
            p.rect(x + 1, 31 - h // 2, x + 3, 30, c, 0.4)
            p.rect(x + 1, 28 - h, x + 3, 31 - h, 'e6f0f0', 0.6)
        p.t.a *= 0.86
    else:
        raise ValueError(kind)
    return p.t


def overlay(kind):
    """Transparent decals laid over floors and walls."""
    t = Tex()
    x, y = grid()
    r = rng(f'ov{kind}')
    d = np.hypot(x - 15.5, y - 15.5)
    if kind.startswith('stain'):
        c = {'stain_oil': '15130f', 'stain_rust': '7a4420', 'stain_water': '5a5140', 'stain_blood': '4a1512'}[kind]
        n = d + 9 * (fbm(4, 4, kind, 3) - 0.5)
        t.rgb = ramp(0.4 + 0.4 * fbm(6, 6, f'{kind}c', 2), tones(c, 0.4), 8)
        t.a = np.where(n < 12, 1.0, 0) * (white(kind) < 0.97)
        t.a[(n > 9) & (white(f'{kind}e') < 0.45)] = 0
        t.rough[:] = 0.25 if kind == 'stain_oil' else 0.8
    elif kind == 'cracks':
        t.a[:] = 0
        for k in range(5):
            a = k * 1.256 + r.uniform(-0.3, 0.3)
            px, py = 15.5, 15.5
            for s in range(int(r.integers(9, 16))):
                px += np.cos(a)
                py += np.sin(a)
                a += r.uniform(-0.55, 0.55)
                if 0 <= px < 32 and 0 <= py < 32:
                    t.a[int(py), int(px)] = 1
                    t.rgb[int(py), int(px)] = hexrgb('24211e')
    elif kind == 'streaks':
        t.a[:] = 0
        for k in range(11):
            cx = int(r.integers(0, 32))
            for s in range(int(r.integers(8, 31))):
                if r.random() < 0.8 - s * 0.012:
                    t.a[s, cx] = 1
                    t.rgb[s, cx] = hexrgb('6b4526') * r.uniform(0.8, 1.1)
    elif kind == 'moss':
        t = mt.soil('5d7d34', 'ovm', 40)
        t.a = ((d + 12 * (fbm(5, 5, 'ovmn', 3) - 0.5)) < 11.5).astype(float)
    elif kind == 'dust':
        t.rgb = ramp(0.3 + 0.5 * white('dst'), tones('8a7f6c', 0.4), 6)
        t.a = ((d + 14 * (fbm(5, 5, 'dstn', 3) - 0.5) < 12) & (white('dsta') < 0.62)).astype(float)
    elif kind == 'graffiti':
        t.a[:] = 0
        for col, off in (('d8508a', 0), ('4ac0d0', 5)):
            for s in np.linspace(0, 1, 90):
                px = 3 + s * 26
                py = 13 + off + 6 * np.sin(s * 11 + off)
                for a in range(2):
                    for b in range(2):
                        t.a[int(py) + a, int(px) + b] = 1
                        t.rgb[int(py) + a, int(px) + b] = hexrgb(col)
    elif kind == 'shards':
        t.a[:] = 0
        for _ in range(16):
            cx, cy, s, a = r.uniform(3, 28), r.uniform(3, 28), r.uniform(1.2, 3.6), r.uniform(0, 6.28)
            u = (x - cx) * np.cos(a) + (y - cy) * np.sin(a)
            v = -(x - cx) * np.sin(a) + (y - cy) * np.cos(a)
            m = (u > -s) & (u < s) & (np.abs(v) < (s - u) * 0.35)
            t.a[m] = 1
            t.rgb[m] = hexrgb(['b9dade', '8fb8c0', 'e6f6f6'][int(r.integers(0, 3))])
        t.rough[:] = 0.05
    elif kind == 'hazard':
        s = ((x + y) // 4) % 2
        t.rgb = np.where(s[..., None] > 0, hexrgb('d6b23a'), hexrgb('26272a')) * (0.9 + 0.12 * fbm(6, 6, 'hz', 2))[..., None]
        t.a = ((y > 11) & (y < 20) & (white('hzw') < 0.93)).astype(float)
    elif kind == 'arrow':
        t.a[:] = 0
        m = ((np.abs(x - 15.5) < 2.2) & (y > 12) & (y < 29)) | ((y > 3) & (y < 13) & (np.abs(x - 15.5) < (y - 3) * 0.9))
        t.a[m & (white('arw') < 0.9)] = 1
        t.rgb[:] = hexrgb('d9d6cc')
    t.shade = 0.3
    return t
