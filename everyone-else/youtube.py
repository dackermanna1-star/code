"""Builds out/youtube.txt: title, description, chapters, sources, credits."""
import os; H = os.path.dirname(os.path.abspath(__file__)); ch = open(f"{H}/out/everyone-else_chapters.txt").read().strip()
open(f"{H}/out/youtube.txt", "w").write(f"""TITLE
Everyone Else

OTHER TITLES
The World Where Newton Died
You Get Everyone Else

DESCRIPTION
On Christmas Day, 1642, two women were sent to fetch help for a newborn who was not expected to live. On the way, they sat down.

This is a film about the world where they were right.

CHAPTERS
{ch}

WHAT IS TRUE AND WHAT IS NOT
A small label in the corner of the picture says which is which. "On the record" is documented. "Conjecture" is imagination. "Illustration" is a picture made for the film. "Disputed" means scientists disagree.

SOURCES
Newton's birth: John Conduitt's notes of a conversation with Newton, 31 August 1726. Keynes MS 130.10, King's College, Cambridge. The Newton Project.
Multiple discovery: W. F. Ogburn and D. Thomas, "Are Inventions Inevitable?", Political Science Quarterly, 1922.
Tesla: Nikola Tesla, My Inventions, 1919.
Gates and Evans: Walter Isaacson, "In Search of the Real Bill Gates", TIME, 13 January 1997.
Identity and chance: Derek Parfit, "Energy Policy and the Further Future", 1983.
Population bottleneck (disputed): W. Hu et al., Science, 2023, and later critiques.
Bruniquel Cave: J. Jaubert et al., Nature, 2016.
Child mortality: A. Volk and J. Atkinson, 2013; Our World in Data.
Cars built in 1900: United States Census, 1900.

PICTURES AND SOUND
Portraits are in the public domain. Moon and bootprint: NASA. Coastlines: Natural Earth. Cities: GeoNames (CC BY 4.0).
Antikythera mechanism: Marsyas (CC BY 2.5). Khipu: Claus Ableiter (CC BY-SA 3.0). IBM PC: Boffy b (CC BY-SA 3.0). Minitel: Tieum (CC BY-SA 3.0). Mount Shuksan: BiggusDiccus (CC BY-SA 4.0). These were converted to black and white and cropped.
Piano: Salamander Grand by Alexander Holm (CC BY 3.0).
Beethoven, Piano Sonata No. 14, first movement, performed for this film from the score. All other music is original.

MADE WITH AI
The narrator's voice is synthetic and is not based on a real person. The illustrations and the portraits of unknown people were generated. None of those people ever existed. Pictures of real people are genuine portraits, only cropped and turned black and white.

WHEN YOU UPLOAD
YouTube asks whether a video contains altered or synthetic content. Answer yes: the voice and the illustrations are generated.
Upload everyone-else.srt as the English subtitles.
""")
print("ok")
