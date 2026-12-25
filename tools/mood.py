"""Direction for the narrator: who she is, and the mood of each passage."""
VOICE="Young female documentary narrator, late twenties. Clear, warm, slightly low voice with a hint of huskiness. Intimate and calm, quietly amused, thinking as she speaks. Slow, unhurried pace with long natural pauses between thoughts. Expressive and human: lively, natural melody, clear emphasis on the words that matter, soft breaths. Never flat, monotone or announcer-like. Neutral transatlantic accent."
_M="""Quiet, intriguing opening, as if sharing a thought with one person.
Steady. Each step back in time is a little quieter and slower, and the last lines are hushed and serious.
Dry, amused, matter-of-fact.
Generous and lightly playful, then gently ironic.
Curious, with a small smile on the joke about receipts.
Quiet wonder, growing softer, with real awe at the mammoths.
Hushed and attentive, taking in the silence.
Wry, light humour.
Clear and interested, explaining an experiment to a friend.
Firm and calm, ending on a quiet warning.
Serious but kind and practical, dry on the final line.
Relaxed at first, then slowly uneasy. The last word is flat and quiet.
Dry, resigned humour.
Vivid and friendly, amused at your expense.
Warm storytelling, respectful. The last sentence is quiet and sincere.
Awe under the stars, slow and soft, then a quiet surprise.
Gentle wonder, turning lonely and sad at the end.
Sober, quiet, sympathetic.
Tired and concerned, then sudden, careful hope.
Low tension, careful, with a chill on the last line.
Tense at first, then curious and observant.
Thoughtful and a little wistful, tender at the end.
Light and teasing.
An honest realisation, humbled and warm.
Leaning in to share something important, simple and direct, then amazed.
Uneasy, slowing down, quiet dread.
Relief and warmth, tender.
Intrigued, building a puzzle with growing delight.
Clear and fascinated.
Moved, with a soft smile, then dry on the last line.
Calm, direct, honest.
Heartfelt, quietly moving, unhurried.
Very soft and slow, intimate, like the end of a story.""".split('\n')
assert len(_M)==33; MOOD=dict(enumerate(_M))
