"""The closing door, one path-traced frame at a time: python render_door.py <start> <step>."""
import sys, os, math, studio, sets_other as S
N = 72; O = '/opt/work/exr/door'; os.makedirs(O, exist_ok=True)
def angle(i):
    """Swings to within a hand's width, is held there, and is let go."""
    s = lambda a, b, x: (lambda k: k * k * (3 - 2 * k))(min(1, max(0, (x - a) / (b - a)))); return 58 - 43 * s(0, 34, i) - .9 * math.sin(max(0, min(1, (i - 34) / 20)) * math.pi) - 15 * s(52, 71, i)
if __name__ == '__main__':
    for i in range(int(sys.argv[1]), N, int(sys.argv[2])):
        if os.path.exists(f'{O}/{i:03d}.npz'): continue
        S.closing_door(angle(i)); studio.render(f'door/{i:03d}', w=1440, h=810, spp=24)
