"""assets/world.bin as JSON for hosts that do not serve raw binaries: one record per line. usage: pack_json.py <out.json>"""
import sys, base64, json
d = open('/home/user/code/assets/world.bin', 'rb').read(); n = 300000
with open(sys.argv[1], 'w') as f: f.write('[\n' + ',\n'.join(json.dumps(dict(bytes=len(d), b64=base64.b64encode(d[i:i + n]).decode()), separators=(',', ':')) for i in range(0, len(d), n)) + '\n]\n')
