#!/usr/bin/env python3
"""Print the datalogger table from a micro:bit's MY_DATA.HTM as tab-separated text.

The datalogger stores its rows as comma-separated text inside MY_DATA.HTM, after the
page that shows them. This finds the last header row and the rows after it.

Usage: read_log.py [path to MY_DATA.HTM] [--save DIR]
  --save DIR  also write the table to DIR/<date-time>.tsv (nothing if it is empty)
"""
import datetime
import os
import re
import sys

args = sys.argv[1:]
save_dir = None
if "--save" in args:
    i = args.index("--save")
    save_dir = args[i + 1]
    del args[i:i + 2]
path = args[0] if args else "/Volumes/MICROBIT/MY_DATA.HTM"

if not os.path.exists(path):
    sys.exit("No %s: is the micro:bit plugged in?" % path)

text = open(path, "rb").read().decode("latin-1")
text = text.replace("\xff", "\n").replace("\x00", "\n").replace("\r", "")
lines = text.split("\n")

# A header row: column names (word characters only, no numbers on their own),
# followed by a row with as many cells. Take the last one in the file.
NAME = re.compile(r"^[A-Za-z_][\w]*$")
CELL = re.compile(r"^[\w.\-]+$")


def is_header(n):
    cells = lines[n].split(",")
    if len(cells) < 2 or not all(NAME.match(c) for c in cells):
        return False
    nxt = lines[n + 1].split(",") if n + 1 < len(lines) else []
    return len(nxt) == len(cells) and all(CELL.match(c) for c in nxt)


headers = [n for n in range(len(lines)) if is_header(n)]
if not headers:
    sys.exit("No data in %s yet." % path)
start = headers[-1]
HEADERS = (lines[start],)

header = lines[start].split(",")
rows = [header]
for line in lines[start + 1:]:
    cells = line.split(",")
    if len(cells) != len(header) or not re.match(r"^[\w.\-, ]+$", line):
        continue
    rows.append(cells)

out = "\n".join("\t".join(r) for r in rows)
print(out)

if save_dir and len(rows) > 1:
    os.makedirs(save_dir, exist_ok=True)
    name = datetime.datetime.now().strftime("%Y-%m-%d_%H%M%S") + ".tsv"
    with open(os.path.join(save_dir, name), "w") as f:
        f.write(out + "\n")
    print("\nSaved to %s" % os.path.join(save_dir, name), file=sys.stderr)
