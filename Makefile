# Local development with the pxt command line. Setup once: see "Developing
# locally" in README.md.
MICROBIT = /Volumes/MICROBIT

# Save the data on the micro:bit (flashing wipes it), then build and flash.
all: deploy

build:
	pxt build

deploy:
	@if [ -f $(MICROBIT)/MY_DATA.HTM ]; then python3 tools/read_log.py --save logs > /dev/null || true; fi
	pxt deploy

# Print the datalogger table (MY_DATA.HTM) and keep a copy in logs/.
data:
	@python3 tools/read_log.py --save logs

test:
	pxt test

.PHONY: all build deploy data test
