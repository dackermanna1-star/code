cd /tmp/rainscene
[ "$1" = jacket ] && python3 jacket_fix.py > jf.log 2>&1
python3 char_build.py > cb.log 2>&1 && python3 hair.py 56000 > hr.log 2>&1 && python3 hair_bl.py > hb.log 2>&1 && python3 scene.py > scene.log 2>&1; grep -hE "Error|Traceback" cb.log hr.log hb.log scene.log | grep -v CUEW; tail -1 scene.log
