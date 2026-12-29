"""Download the source recordings listed in sources.json (about 850 MB, all public domain).

    TERRAPHONIC_RAW=/some/dir python3 fetch.py

Only needed to re-render the sounds; the finished files are part of the repository.
"""
import concurrent.futures
import json
import os
import time
import urllib.request

import dsp

AGENT = "generic-audio-asset-fetcher/1.0"


def fetch(source):
    path = os.path.join(dsp.CACHE, source["path"])
    if os.path.exists(path):
        return
    headers = {"User-Agent": AGENT}
    if "bytes" in source:  # hour-long recordings: only the part that is used
        headers["Range"] = f"bytes=0-{source['bytes'] - 1}"
    os.makedirs(os.path.dirname(path), exist_ok=True)
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(source["url"], headers=headers), timeout=90) as reply:
                data = reply.read()
            with open(path + ".part", "wb") as fh:
                fh.write(data)
            os.replace(path + ".part", path)
            print(source["path"], flush=True)
            return
        except OSError as error:
            if attempt == 3:
                raise RuntimeError(f"{source['url']}: {error}") from error
            time.sleep(4 * (attempt + 1))


if __name__ == "__main__":
    with open(os.path.join(dsp.HERE, "sources.json")) as fh:
        sources = json.load(fh)
    with concurrent.futures.ThreadPoolExecutor(4) as pool:  # be gentle with public archives
        list(pool.map(fetch, sources))
    print(f"{len(sources)} sources ready in {dsp.CACHE}")
