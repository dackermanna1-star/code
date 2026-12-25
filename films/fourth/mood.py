"""Direction for the narrator: who she is, and the mood of each passage."""
VOICE="Young female documentary narrator, late twenties. Clear, warm, slightly low voice with a hint of huskiness. Intimate and calm, quietly amused, thinking as she speaks. Slow, unhurried pace with long natural pauses between thoughts. Expressive and human: lively, natural melody, clear emphasis on the words that matter, soft breaths. Never flat, monotone or announcer-like. Neutral transatlantic accent."
_M="""Playful and inviting, like the start of a magic trick, then certain.
Curious, dropping to a hush. The last three words are very quiet and close.
Friendly, amused, introducing a character.
Light and playful, enjoying the idea, then a quiet little chill.
Delighted and slightly wicked, then sympathetic with a smile.
Slower, serious, a thought that turns around on you.
Fascinated, precise, a little unsettling.
Eerie and vivid, picturing it as she speaks, then casual and dry.
Matter-of-fact about something strange, then dark humour.
Warm storyteller, interested, savouring the two strange words.
Absorbed storytelling, building quietly to the last line.
Dry and amused, then honestly amazed.
Clear and curious, a detective setting out.
Calm, ominous, painting it plainly.
Confident, impressed by the precision.
Awed, then final and firm.
Low and conspiratorial, then clear.
Close and quiet, almost in the listener's ear.
Tender, thoughtful, realising something sad.
Very gentle and slow, moved by it, then hushed.
Curious, conversational, interested.
Wry and thoughtful, honest, then light.
Knowing, warm, slowly describing them with affection.
Quiet and close, the reveal is simple and unhurried.
Soft, kind, with a small smile on the last word.""".split('\n')
assert len(_M)==25; MOOD=dict(enumerate(_M))
