/**
 * Phase 0 spike -- program selector and the native C++ runner.
 *
 * MakeCode only sees the files in the repo's root folder and compiles all
 * test files into one program, so the three spike programs live together
 * and ROLE picks which one this micro:bit runs. Change ROLE, download,
 * flash, repeat for the next micro:bit.
 *
 *   ROLE = 1 : robot, native C++ arm (spike-native.cpp)      lines F1C|
 *   ROLE = 2 : robot, TypeScript arm (fase1-giroscopio-i2c.ts) lines F1|
 *   ROLE = 3 : radio receiver, stays plugged in (radio-receiver.ts) F1R|
 *
 * Robot controls (both arms):
 *   B           : stationary suite, OR (after a drive, cable still out)
 *                 resend the drive result over radio.
 *   Logo (hold) : cable-free drive suite (micro:bit V2 only).
 * Plugging the USB cable back in resets the robot and wipes the drive
 * result, so the drive numbers go over radio (group 42) to the receiver,
 * and the gyro heading is scrolled on the display.
 * Do not use button A: it shares pin P5 with Play.
 *
 * These are test files (testFiles in pxt.json): they are compiled only when
 * this repo is opened as a project, never for people using the extension.
 */
const ROLE = 1

// ---- ROLE 1: native C++ runner ---------------------------------------------

const RADIO_GROUP = 42

// Same order as the enum in spike-native.cpp. Radio names: max 8 chars.
// Units: us for periods/reads, mdps for rates, mdeg for heading, mLSB for bias.
const RESULT_NAMES = [
    "n", "perMean", "perMin", "perMax",
    "h21", "h22", "h23", "h25", "h30", "hOver",
    "rdMean", "rdMax", "errs",
    "rateMean", "rateSd", "rateMin", "rateMax",
    "headMeas", "headNom",
    "biasM", "biasSd", "moved"
]

let busy = false
let haveDrive = false

function sendNativeResult() {
    const count = Math.min(RESULT_NAMES.length, roversaspike.driveResultCount())
    radio.sendValue("run", 1)
    basic.pause(50)
    for (let i = 0; i < count; i++) {
        radio.sendValue(RESULT_NAMES[i], roversaspike.driveResult(i))
        basic.pause(50)
    }
    radio.sendValue("fin", count)
}

function startSpikeNative() {
    radio.setGroup(RADIO_GROUP)
    radio.setTransmitPower(7)
    radio.setTransmitSerialNumber(true) // receiver shows which robot sent it

    basic.showNumber(roversaspike.answer())
    basic.pause(1200)
    basic.clearScreen()
    serial.writeLine("F1C|RUN|ready. B = stationary (or resend drive). Logo (hold) = cable-free drive.")
    basic.showString("F1C")

    input.onButtonPressed(Button.B, function () {
        if (busy) return
        busy = true
        if (haveDrive) {
            sendNativeResult()
            if (roversaspike.savedPending() > 0) roversaspike.dumpSaved()
            haveDrive = false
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
        haveDrive = true
        sendNativeResult()
        // Gyro heading over the T5a drive, whole degrees (expected + = left turn on 2.1.4, sign flips on 2.1.6).
        basic.showString("H" + Math.round(roversaspike.driveResult(17) / 1000))
        basic.showIcon(IconNames.Yes)
        busy = false
    })
}

// ---- Selector ----------------------------------------------------------------

if (ROLE == 1) {
    startSpikeNative()
} else if (ROLE == 2) {
    startSpikeTs()
} else if (ROLE == 3) {
    startReceiver()
} else {
    basic.showString("ROLE?")
}
