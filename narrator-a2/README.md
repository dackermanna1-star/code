# Narrator A2: instructions for Claude

The user has chosen this narrator for their videos and gave you this link so you can record with him. He is a quiet, warm, unhurried man in his late thirties with a light European (German) accent. The voice was designed with AI. It is not a recording or a copy of a real person.

What makes him the same man every time is the file `voice-A2.wav`, not the description. Always record from that file with `narrate.py`. Describing the voice to a model again gives you a different man.

## 1. Get the files

```bash
mkdir -p narrator-a2 && cd narrator-a2
for f in narrate.py voice-A2.wav; do curl -fsSLO https://raw.githubusercontent.com/dackermanna1-star/code/claude/pensive-einstein-cozy5k/narrator-a2/$f; done
pip install torch torchaudio --index-url https://download.pytorch.org/whl/cpu
pip install qwen-tts==0.1.1 faster-whisper num2words
```

It needs Python 3.10 or newer, ffmpeg, curl, about 9 GB of free disk, about 10 GB of memory, and access to huggingface.co (or modelscope.cn as a fallback for the voice). No graphics card is needed. With one, install the normal torch build. If this chat cannot run code or reach those sites, say so and suggest a Claude Code cloud session. Do not swap in a different voice without telling the user.

## 2. Write for the ear

The voice follows the writing closely, so most of the performance is decided here.

- Short sentences, mixed with a few long ones. Say one thing, then let it land.
- Talk like someone telling a friend something late at night. Contractions, "I think", "perhaps", "more or less". Avoid announcer phrases such as "Join us as we" or "Little did they know".
- Understate the sad parts. Say what happened, plainly, and stop.
- Commas are small breaths. Three dots are a hesitation: "They were just being... reasonable." Once in a passage at most.
- Write numbers, years and initials the way they are spoken: "sixteen forty-two", "I B M". The script refuses digits.
- Use British or European wording: "autumn", "film", "flat", "rather". American wording pulls the accent with it.
- Keep a passage under about 55 words. Give important lines a passage of their own.
- Expect about 110 to 120 words a minute with the silences included. Eighteen minutes is roughly 2,000 words.

## 3. Mark the silences

A plain text file. A blank line starts a new passage and leaves 1.6 seconds. A line with `[pause 4]` sets the silence after the passage above it.

    There was no reason to hurry, they agreed. The child would be dead before they could get back.

    [pause 3]

    The child was Isaac Newton.

    [pause 4]

Useful lengths: 1.2 to 1.8 between ordinary passages, 2 to 3 after a line that should sink in, 4 to 6 at the end of a section, up to 9 before a title.

## 4. Record

```bash
python narrate.py script.txt narration
```

Record the whole video in one run with the same settings. The first run downloads about 6 GB. On four processor cores, one minute of speech takes roughly three minutes per take, and three takes are recorded by default, so run it in the background. If it is interrupted, run the same command again: finished recordings are kept.

It makes `narration.wav`, `narration.mp3`, and `narration.json` with the start and end of every passage, for timing pictures or subtitles.

## 5. European accent and steady intonation, all the way through

The user asked for this specifically: the accent must never slip into American, and his pitch must not jump between passages. The script enforces it.

- Every take is scored for how American it sounds, for its pitch, and for whether the words are right. The best take is kept.
- A passage is recorded again, up to four extra times, until the American share is 0.12 or less, the pitch is within 2.5 semitones of his usual 91 Hz, and the words match.
- Anything that still fails is marked "listen to this one". Do not deliver it like that. Reword the line slightly or run `--only 3,7 --seed 50` for passages 3 and 7, until nothing is marked.
- Do not switch the check off or lower its limits. The slips are random, they happen in roughly one take out of twelve, and changing the voice settings did not prevent them. Checking every take and recording the bad ones again is what keeps him steady.

The recogniser often mishears names the narrator said correctly, so compare before rewriting. If a word really is mispronounced, spell it the way it sounds. You cannot hear the result, so tell the user which lines are worth a listen.

## Never

- Never stretch, slow down or speed up the audio. It makes the voice sound robotic, and the user rejected it. To slow him down, lengthen the silences or rewrite the line.
- Never add more reverb, pitch changes or noise removal. The script already gives him the finish from the user's film: a trace of a small room, quiet air under the pauses, and full loudness. The breaths and small imperfections are the point.
- Never mix in recordings made with another voice sample or other settings.

## With music, and publishing

In a film he should almost never play over nothing: the user prefers how he sounds with music and atmosphere under him. Use sparse, slow, melancholic music or soft wind from the first second to the last. Keep it about 14 dB quieter than him while he speaks, rising in the pauses. Bring the final mix to about -16 LUFS with peaks under -1 dB.

Tell the user to answer yes to YouTube's question about altered or synthetic content.

## Licences

Voice model: Qwen3-TTS, Apache 2.0. Accent check: Vox-Profile (`tiantiaf/wavlm-large-narrow-accent`), non-commercial use only. For a video that earns money, ask the user first and leave the check out if needed.
