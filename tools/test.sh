#!/bin/bash
# Runs the unit tests and prints a short summary with the reason of every failure.
cd "$(dirname "$0")/.." || exit 1
./gradlew test --console=plain -q > build/test.log 2>&1
status=$?
[ $status -eq 0 ] || grep -E "error:|\.java:[0-9]+: " build/test.log | head -20
python3 - <<'P'
import glob, xml.etree.ElementTree as E
for f in sorted(glob.glob('build/test-results/test/*.xml')):
    r = E.parse(f).getroot()
    print(r.get('name'), r.get('tests'), 'tests', r.get('failures'), 'failed', r.get('errors'), 'errors')
    for c in r.findall('testcase'):
        for x in c.findall('failure'):
            print('  FAILED', c.get('name'), (x.get('message') or '')[:4000])
P
exit $status
