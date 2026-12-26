"""Writes the YouTube text, with chapters at the film's real times."""
import cue, os
from cue import start, end
m = lambda t: f"{int(t // 60)}:{int(t % 60):02d}"
CH = [(0, "Purpose uncertain"), (end(4) + 1.4, "The newest the world had ever been"), (start(9) - 1.6, "Thirty-eight"), (start(16) - .7, "A question"), (start(23) - .9, "This one will stay"), (start(27) - .9, "Eleven places"), (start(32) - .9, "Being careful"), (start(40) - 1.6, "The still point"), (start(47) - .9, "The size of a head"), (start(55) - .35, "Now"), (start(59) - 2, "The trees were counting"), (start(67) - .7, "Six in the evening"), (start(69) - 1.2, "The mark of a winter")]
T = f"""TITLE
What If You Were Immortal?

DESCRIPTION
A man born beside a Swiss lake three thousand years ago is still alive. This is what he remembers, and what he doesn't.

{chr(10).join(f"{m(t)} {n}" for t, n in CH)}

WHAT IS TRUE
The man, the clay bird and its label are invented. The world around them is not.
• The village is Cortaillod-Est on Lake Neuchâtel. Its first oaks were felled in the winter of 1010/1009 BC, dated by their rings: https://libra.unine.ch/bitstreams/cebefbdc-a751-4012-b123-af72c9baa7e4/download
• Small clay rattles, some shaped like birds, are known from Bronze Age Europe. What they were for is still debated: https://jma.vlg.oeaw.ac.at/index.php/jma/article/download/41/18/1390
• Aventicum, today Avenches: https://en.wikipedia.org/wiki/Avenches
• Basel, January 1349. The Jewish community was accused of poisoning wells and murdered, before the plague had reached the city, in a wooden house built for the purpose on an island in the Rhine: https://en.wikipedia.org/wiki/Basel_Massacre and https://www.jewishencyclopedia.com/articles/2609
• The pole of the sky really has moved. Polaris stood about 17 degrees away from it in 1009 BC (own calculation from the Yale Bright Star Catalogue): https://en.wikipedia.org/wiki/Pole_star
• The low water of 1853–54 that brought the lake villages back: https://lindahall.org/about/news/scientist-of-the-day/ferdinand-keller
• For most of history about half of all children died before growing up: https://ourworldindata.org/child-mortality-in-the-past — Switzerland today: https://data.unicef.org/country/che/
• Anyone who lived in Europe about a thousand years ago, and has descendants today, is an ancestor of everyone in Europe (Ralph and Coop, 2013): https://journals.plos.org/plosbiology/article?id=10.1371/journal.pbio.1001555
• Trees in places without a cold or dry season can grow without yearly rings: https://www.mdpi.com/1999-4907/14/5/1025

CREDITS
Engraving: Ferdinand Keller, The Lake Dwellings of Switzerland, 1866 (public domain).
Relief: Mapzen/AWS terrain tiles and Natural Earth. Roman roads are a simplified network computed for this film.
Stars: Yale Bright Star Catalogue.
Piano: Upright Piano KW, FreePats project (CC0). Cello: University of Iowa Electronic Music Studios.
The voice is synthetic. Several still pictures were made with an image model (FLUX.2 klein). Everything else was modelled, drawn, composed and rendered for this film.

WHEN UPLOADING
YouTube asks whether the video contains altered or synthetic content: answer yes.
"""
open(os.path.join(cue.HERE, "..", "youtube.txt"), "w").write(T); print(T[:900])
