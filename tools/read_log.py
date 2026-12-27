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

# Known header rows: group F drive runs and the servo curve.
HEADERS = ("run,leg,", "wheel,dir,")
start = None
for n, line in enumerate(lines):
    if line.startswith(HEADERS):
        start = n
if start is None:
    sys.exit("No data in %s yet." % path)

header = lines[start].split(",")
rows = [header]
for line in lines[start + 1:]:
    cells = line.split(",")
    if len(cells) != len(header) or not re.match(r"^[\w.\-, ]+$", line):
        continue
    if line.startswith(HEADERS):
        rows = [header]   # a newer table started: keep only that one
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
