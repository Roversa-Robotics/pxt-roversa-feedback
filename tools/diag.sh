#!/bin/sh
# Build the extension with diagnostics/gyro-tests.ts as its test program (and the
# datalogger it needs), flash it, then put test.ts and pxt.json back.
set -e
cd "$(dirname "$0")/.."
mkdir -p built
cp test.ts built/test.ts.saved
cp pxt.json built/pxt.json.saved
restore() {
    cp built/test.ts.saved test.ts
    cp built/pxt.json.saved pxt.json
}
trap restore EXIT
cp diagnostics/gyro-tests.ts test.ts
python3 -c '
import json
p = json.load(open("pxt.json"))
p["testDependencies"] = {"datalogger": "*"}
json.dump(p, open("pxt.json", "w"), indent=4)
'
pxt "${1:-deploy}"
