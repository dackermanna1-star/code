"""Direction for the narrator: who she is, and the mood of each passage."""
VOICE="Young female documentary narrator, late twenties. Clear, warm, slightly low voice with a hint of huskiness. Intimate and calm, quietly amused, thinking as she speaks. Slow, unhurried pace with long natural pauses between thoughts. Expressive and human: lively, natural melody, clear emphasis on the words that matter, soft breaths. Never flat, monotone or announcer-like. Neutral transatlantic accent."
_M="""Quiet, intriguing opening, close to the listener, as if pointing out something in the room.
Fascinated at first, then slower and hushed on the last line.
Matter-of-fact, then very quiet and direct, with a chill.
Reassuring, lightly amused, then honest.
Curious and a little eerie, painting a picture.
Practical, interested, then looking up, softer.
Quiet wonder, slowly realising what it means.
Sober and respectful, telling a true story, then hushed.
Warm but uneasy, tender about the phone call, then small and exposed.
Dry and firm, like a friend giving serious advice.
Clear and interested, explaining, then careful and honest.
Low and slow as the lights go out, then dreamlike.
Awe under the stars, then a warm smile in the voice on the last line.
Brisk and friendly, down to business.
Dry humour, enjoying the joke.
Calm, slightly ominous.
Serious, steady, plain-spoken, then practical.
Quiet, then a sad, gentle weight on the dogs.
Sad and honest, then a small, warm hope.
Relaxed, everyday, lightly amused, then a little wistful.
Pleasantly surprised, gentle.
Calm and matter-of-fact, then quiet and heavy on the last line.
Thoughtful, simple, then hushed.
Absorbed storytelling, sympathetic.
Low, spooky, a story told at night, then thoughtful and soft.
Quiet and serious. The last two words are simple and grave.
Sober, respectful, restrained, never dramatic.
Tender and respectful, slowing down.
Deeply sad, restrained, very quiet.
Intimate, a thought that comes at three in the morning, then clear and curious.
Tired, realistic, then a gentle turn towards hope.
Soft and warm, with quiet determination.
Calm, patient, watching time pass.
Interested and pleasantly surprised, then a hushed look at the sky.
Very quiet and slow, lonely, then a small smile.
Moved and intimate, tender on the words, it's nothing, go back to sleep.
Heartfelt, fond, a little broken.
Soft and close, slowing down, with a gentle chill on the last line.
Honest and simple, almost a whisper, kind.
Very soft, warm and hopeful, smiling at the end.""".split('\n')
assert len(_M)==40; MOOD=dict(enumerate(_M))
