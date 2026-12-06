"""Probe first and repeated Range GETs. Pass one or more site origins."""
import json
import sys
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

rows = []
nonce = time.time_ns()
for origin in sys.argv[1:]:
    for media in ("yolanda.mp4", "marta-clarisse.mp4", "jo.mp4", "tereza.mp4", "neuza.mp4", "ioio/abertura.mp4"):
        url = f"{origin.rstrip('/')}/media/{media}?range-qa={nonce}"
        for attempt in (1, 2):
            row = {"url": url, "attempt": attempt}
            try:
                request = Request(url, headers={"Range": "bytes=0-31", "Accept-Encoding": "identity"})
                try:
                    response = urlopen(request, timeout=12)
                except HTTPError as error:
                    response = error
                with response:
                    row["status"] = response.status
                    row["headers"] = {k: response.headers[k] for k in (
                        "Content-Range", "Accept-Ranges", "Content-Length", "Cache-Control",
                        "CF-Cache-Status", "Age", "Content-Type", "Content-Encoding") if k in response.headers}
                    # 33 bytes distinguish a correct partial body without downloading a full film.
                    row["firstBytesRead"] = len(response.read(33))
            except (URLError, OSError) as error:
                row["error"] = str(error)
            rows.append(row)
print(json.dumps(rows, indent=2))
