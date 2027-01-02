import say,sys,soundfile as sf
T=("Okay. So this morning, I'm standing on the corner, waiting for the light. Which, already, tourist behavior. I was tired. And there's a man next to me. "
   "Beautiful suit. Like, a suit that has its own lawyer. And on his shoulder... there's a pigeon.")
D2=["A woman in her late twenties from Brooklyn, New York. Low, slightly husky voice, dry and sarcastic, relaxed, casually telling a funny story to a close friend, natural pauses",
   "A young American woman with a warm raspy alto voice and a light New York accent, witty, expressive, a little tired, talking to a friend across a kitchen table, intimate close microphone, audible breaths"]
D=["A 25-year-old young woman from New York, youthful medium-low pitched voice with a little vocal fry, dry sarcastic humor, relaxed and casual, telling her best friend a story",
"Young female podcast host in her mid twenties, American, warm slightly raspy youthful voice, quick-witted, candid, amused, talking casually to a friend"]
for s in map(int,sys.argv[1].split(",")):
    for i,d in enumerate(D): say.say(T,f"aud/w{i}_{s}.wav",s,style=d)
