/**
 * Phase 0 native spike -- runner (mirrors the triggers of the TS spike).
 *
 * On start: shows 42 (Spike 1 -- native C++ runs on device).
 *   B           : stationary suite, OR dump the saved drive result if one
 *                 is waiting (reconnect the cable first).
 *   Logo (hold) : cable-free drive suite (micro:bit V2 only).
 *
 * All measurements are logged over serial (115200) from C++, tagged F1C|
 * so they sit alongside the TS spike's F1| lines for comparison.
 * Do not use button A: it shares pin P5 with Play.
 */
let busy = false

basic.showNumber(roversaspike.answer())
basic.pause(1200)
basic.clearScreen()
serial.writeLine("F1C|RUN|ready. B = stationary (or dump saved). Logo (hold) = cable-free drive.")
basic.showString("F1C")

input.onButtonPressed(Button.B, function () {
    if (busy) return
    busy = true
    if (roversaspike.savedPending() > 0) {
        roversaspike.dumpSaved()
        basic.showIcon(IconNames.Yes)
    } else {
        basic.showString("S")
        roversaspike.stationarySuite()
        basic.showIcon(IconNames.Yes)
    }
    busy = false
})

input.onLogoEvent(TouchButtonEvent.LongPressed, function () {
    if (busy) return
    busy = true
    basic.showString("D")
    roversaspike.driveSuite()
    basic.showIcon(IconNames.Yes)
    busy = false
})
