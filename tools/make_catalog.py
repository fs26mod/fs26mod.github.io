#!/usr/bin/env python3
import json
import re
import urllib.parse
import urllib.request

SUPABASE_URL = "https://tvnqnhmidlcixzmzorgf.supabase.co"
PUBLIC_KEY = "sb_publishable_EQjBl66xjKHFfYtEXv5-og_rNchltsD"
GAME = "FS26"
STORAGE_PREFIX = SUPABASE_URL + "/storage/v1/object/public/mods/"
FILE_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*\.zip$")

query = urllib.parse.urlencode({
    "select": "title,file_url,file_path",
    "status": "eq.approved",
    "game": "eq." + GAME,
    "order": "created_at.desc",
    "limit": "1000",
})
request = urllib.request.Request(SUPABASE_URL + "/rest/v1/mods?" + query, headers={"apikey": PUBLIC_KEY})
with urllib.request.urlopen(request, timeout=60) as response:
    mods = json.load(response)

lines = ["# Created automatically - do not edit by hand."]
for mod in mods:
    url = (mod.get("file_url") or "").strip()
    path = (mod.get("file_path") or "").strip()
    name = urllib.parse.unquote(path.rsplit("/", 1)[-1]) if path else ""
    title = re.sub(r"[|\r\n]+", " ", (mod.get("title") or "").strip())
    if url.startswith(STORAGE_PREFIX) and FILE_RE.match(name) and title:
        lines.append("%s|%s|%s" % (title, name, url))

with open("catalog.dat", "w", encoding="utf-8", newline="\n") as out:
    out.write("\n".join(lines) + "\n")
print(len(lines) - 1, "mods listed")
