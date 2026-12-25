"""Full-resolution stills queue: python render_stills.py [names...]. Skips finished ones."""
import sys, os
import studio, sets_room as R, sets_other as S
Q = {'room0': lambda: R.room(0), 'room5': lambda: R.room(5), 'door_light': S.door_light, 'windows_atlas': S.windows_atlas, 'sherry': S.sherry, 'torsion': S.torsion, 'book': S.book,
     'room0_table': lambda: R.room(0, cam=R.TABLE), 'room0_window': lambda: R.room(0, cam=R.WINDOW), 'coffee': S.coffee, 'stairwell': S.stairwell, 'everett_table': S.everett_table, 'hotel_desk': S.hotel_desk,
     'enf0': lambda: S.enfilade(-3.4), 'enf1': lambda: S.enfilade(-2.3), 'enf2': lambda: S.enfilade(-1.3), 'enf3': lambda: S.enfilade(-.4), 'enf4': lambda: S.enfilade(.4),
     'cabinet': S.cabinet, 'hotel_paper': S.hotel_paper, 'everett_wide': S.everett_wide, 'corner': S.corner, 'keys': S.keys, 'room5_phone': lambda: R.room(5, cam=R.PHONE), 'room1': lambda: R.room(1), 'room2': lambda: R.room(2), 'room3': lambda: R.room(3), 'room4': lambda: R.room(4), 'room6': lambda: R.room(6), 'room6_window': lambda: R.room(6, cam=R.WINDOW)}
SZ = {'windows_atlas': (3456, 2570, 24)}
ORDER = 'corner cabinet everett_wide room0_window sherry torsion enf0 enf1 enf2 enf3 enf4 door_light stairwell everett_table hotel_desk room0_table book coffee windows_atlas room5 room5_phone room2 room4 room6 room1 room3 keys hotel_paper'.split()
if __name__ == '__main__':
    for n in sys.argv[1:] or ORDER:
        if os.path.exists(f'/opt/work/exr/{n}.npz'): continue
        Q[n](); w, h, s = SZ.get(n, (1920, 1080, 32)); studio.render(n, w=w, h=h, spp=s)
