"""The closing door, path-traced at 48 angles: python render_door.py <start> <step>. shots.closing() moves between them."""
import sys, os, numpy as np
O = '/opt/work/exr/door'; ANG = list(np.linspace(58, 15, 36)) + list(np.linspace(15, 0, 13)[1:])
if __name__ == '__main__':
    import studio, sets_other as S; os.makedirs(O, exist_ok=True)
    for i in range(int(sys.argv[1]), len(ANG), int(sys.argv[2])):
        if os.path.exists(f'{O}/{i:03d}.npz'): continue
        S.closing_door(float(ANG[i])); studio.render(f'door/{i:03d}', w=1280, h=720, spp=14)
