# Local development with the pxt command line. Setup once: see "Developing
# locally" in README.md.
MICROBIT = /Volumes/MICROBIT

# "make" builds the extension with test.ts (the example program) and flashes it.
# "make diag" does the same with the diagnostics in diagnostics/gyro-tests.ts.
# Both save the data on the micro:bit first: flashing wipes it.
all: deploy

build:
	pxt build

deploy:
	@if [ -f $(MICROBIT)/MY_DATA.HTM ]; then python3 tools/read_log.py --save logs > /dev/null || true; fi
	pxt deploy

diag:
	@if [ -f $(MICROBIT)/MY_DATA.HTM ]; then python3 tools/read_log.py --save logs > /dev/null || true; fi
	sh tools/diag.sh

# Print the datalogger table (MY_DATA.HTM) and keep a copy in logs/.
data:
	@python3 tools/read_log.py --save logs

test:
	pxt test

.PHONY: all build deploy diag data test
