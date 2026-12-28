cd /tmp/rainscene
run(){ python3 shots.py $1 $2 $3 ../final/$1 > final/$1.log 2>&1; tail -1 final/$1.log; }
run hero 1.4 96; run port 1.25 48; run shoes 1.4 48; run low 1.4 44; run hand 1.4 44; run back 1.4 44; run wide 1.4 44; touch final/done
