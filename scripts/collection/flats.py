"""
Fetches the CC0 / public-domain photographs for the flat works and writes public/collection/<id>.webp.

    python -I scripts/collection/flats.py --work /path/to/scratch [--only id,id]

The museum's own API record is saved next to each original in <work>/flats/<id>/record.json, and the script stops if
that record no longer marks the work as public domain / CC0. Needs Pillow and curl.
crop = (left, top, right, bottom) as fractions of the original, used only to remove studio background and mounts.
"""
import argparse, io, json, os, subprocess

from PIL import Image

Image.MAX_IMAGE_PIXELS = None
ap = argparse.ArgumentParser()
ap.add_argument('--work', required=True)
ap.add_argument('--only', default='')
ap.add_argument('--out', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'collection'))
A = ap.parse_args()

MET = 'https://collectionapi.metmuseum.org/public/collection/v1/objects/%s'
CMA = 'https://openaccess-api.clevelandart.org/api/artworks/%s'
LOC = 'https://www.loc.gov/item/%s/?fo=json'
SI_META = 'https://smithsonian-open-access.s3-us-west-2.amazonaws.com/metadata/edan/%s.txt'  # one JSON record per line
SI_IMAGE = 'https://ids.si.edu/ids/deliveryService/id/%s/%d'

FLATS = {
    # the scale bar at the bottom of the photograph is cropped off; it gives the fish a length of about 13 cm
    'priscacara': dict(si='nmnhpaleo/05', rec='nmnhpaleobiology_3423313', crop=(0, 0, 1, .836)),
    'amarna-chariots': dict(met=544697, crop=(.045, .065, .967, .935)),
    'nefertiti-offering': dict(cma='1959.186', crop=(.06, .09, .965, .95)),
    'amarna-green-room': dict(met=548565, crop=(.006, .02, .995, .97)),
    'nauny-papyrus': dict(met=548344),
    'panathenaic-amphora': dict(met=247960, crop=(.2, .05, .82, .965)),
    'lekythos-mourners': dict(met=255949, crop=(.24, .03, .76, .965)),
    'owl-tetradrachm': dict(cma='1916.992'),
    'phainippe-stele': dict(met=254780, crop=(.2, .09, .83, .925)),
    'boscoreale-cithara': dict(met=247009, crop=(.012, .015, .985, .98)),
    'boscoreale-garland': dict(met=247008, crop=(.009, .009, .991, .986)),
    'eutyches-portrait': dict(met=547951, crop=(.05, .025, .95, .97)),
    'nasca-cloth': dict(cma='1940.530'),
    'virgin-tapestry': dict(cma='1967.144'),
    'elephant-clock': dict(met=451402),
    'jeanne-evreux-hours': dict(met=470309, crop=(.15, .145, .865, .84)),
    'english-psalter-leaf': dict(cma='1999.125'),
    'gotha-missal': dict(cma='1962.287.69.a'),
    'quran-folio': dict(met=452748, crop=(.1, .11, .925, .9)),
    'night-shining-white': dict(met=39901),
    'waldseemuller-map': dict(loc='2003626426'),
    'ortelius-map': dict(loc='2017585794'),
    'durer-rhinoceros': dict(met=356497, px=1150),
    'great-wave': dict(met=45434),
    'durer-sky-map': dict(met=358366, px=1200),
    'henry-cygnus': dict(met=283255),
}


def curl(url, out=None, tries=3):
    for _ in range(tries):
        r = subprocess.run(['curl', '-fsSL', '-m', '240', *(['-o', out] if out else []), url], capture_output=True)
        if r.returncode == 0 and (out or r.stdout):
            return r.stdout
    raise SystemExit('failed: ' + url)


def record(oid, c):
    """returns (image url, True if the record says CC0 / public domain)"""
    d = os.path.join(A.work, 'flats', oid)
    os.makedirs(d, exist_ok=True)
    p = os.path.join(d, 'record.json')
    url = MET % c['met'] if 'met' in c else CMA % c['cma'] if 'cma' in c else SI_META % c['si'] if 'si' in c else LOC % c['loc']
    if not os.path.exists(p):
        raw = curl(url)
        if 'si' in c:
            raw = next(l for l in raw.splitlines() if b'"record_ID":"%s"' % c['rec'].encode() in l)
        json.loads(raw)
        open(p, 'wb').write(raw)
    r = json.load(open(p))
    if 'met' in c:
        imgs = [r['primaryImage'], *r['additionalImages']]
        return imgs[c.get('n', 0)], r['isPublicDomain']
    if 'cma' in c:
        im = r['data']['images']
        return (im.get('print') or im['web'])['url'], r['data']['share_license_status'] == 'CC0'
    if 'si' in c:
        m = r['content']['descriptiveNonRepeating']['online_media']['media'][0]
        return SI_IMAGE % (m['idsId'], 2400), m['usage']['access'] == 'CC0'
    it = r['item']
    rights = json.dumps([it.get('rights'), it.get('rights_information'), it.get('rights_advisory')]).lower()
    big = max((f for res in r['resources'] for fs in res['files'] for f in fs if f.get('mimetype') == 'image/jpeg'),
              key=lambda f: f.get('width', 0) if f.get('width', 0) < 9000 else 0)
    return big['url'], 'public domain' in rights or 'no known' in rights or 'free to use' in rights


for oid in [i for i in A.only.split(',') if i] or FLATS:
    c = FLATS[oid]
    url, free = record(oid, c)
    if not free:
        raise SystemExit('%s: record does not state public domain / CC0' % oid)
    src = os.path.join(A.work, 'flats', oid, 'original.jpg')
    if not os.path.exists(src):
        curl(url, src)
    im = Image.open(src).convert('RGB')
    if 'crop' in c:
        l, t, r, b = c['crop']
        im = im.crop((int(l * im.width), int(t * im.height), int(r * im.width), int(b * im.height)))
    im.thumbnail((c.get('px', 1400),) * 2, Image.LANCZOS)
    for q in (86, 80, 74, 68, 60, 50, 42):
        bio = io.BytesIO()
        im.save(bio, 'WEBP', quality=q, method=6)
        if len(bio.getvalue()) < 245_000:
            break
    os.makedirs(A.out, exist_ok=True)
    open(os.path.join(A.out, oid + '.webp'), 'wb').write(bio.getvalue())
    print('%-22s %d×%d aspect %.3f  %d KB q%d  %s' % (oid, *im.size, im.width / im.height, len(bio.getvalue()) // 1024, q, url), flush=True)
