"""Wrap data/school.bin as JSON (base64, one chunk per line) for hosts that will not serve .bin files.
Usage: python web_json.py data/school.bin OUT/school.json   - js/loader.js falls back to it when school.bin is missing."""
import sys, json, base64
b = open(sys.argv[1], 'rb').read(); n = 3*2**18
open(sys.argv[2], 'w').write('[\n'+',\n'.join(json.dumps(base64.b64encode(b[i:i+n]).decode()) for i in range(0, len(b), n))+'\n]\n')
