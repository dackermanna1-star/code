"""Container used for everything in game/data: a JSON header describing typed arrays, then the arrays, gzipped.
It is stored as base64 lines inside a .json file, because some static hosts refuse to serve raw .bin files."""
import base64, gzip, json, os, struct
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'game', 'data'); LINE = 1 << 18
def write(name, z):
    b = base64.b64encode(z).decode()                      # LINE is a multiple of four, so every line decodes on its own
    with open(f'{OUT}/{name}.json', 'w') as f: json.dump(dict(format='gzip, base64 lines; layout in js/util.js parse()', bytes=len(z), lines=[b[i:i+LINE] for i in range(0, len(b), LINE)]), f, indent=0)
def save(name, head, body):
    os.makedirs(OUT, exist_ok=True); h = json.dumps(head, separators=(',', ':')).encode(); h += b' '*((-(len(h)+4)) % 8)
    raw = struct.pack('<I', len(h))+h+body; z = gzip.compress(raw, 9, mtime=0); write(name, z); print(f'{name}.json', len(raw)//1024, 'KB ->', len(z)//1024, 'KB')
