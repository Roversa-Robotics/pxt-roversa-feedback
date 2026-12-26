/**
 * Phase 0 native spike -- runner (mirrors the triggers of the TS spike).
 *
 * On start: shows 42 (Spike 1 -- native C++ runs on device).
 *   B           : stationary suite, OR (after a drive, cable still out)
 *                 resend the drive result over radio and dump it to serial.
 *   Logo (hold) : cable-free drive suite (micro:bit V2 only).
 *
 * All measurements are logged over serial (115200) from C++, tagged F1C|.
 * Plugging the USB cable back in resets the micro:bit and wipes the drive
 * result, so the drive numbers are also sent over radio (group 42) to a
 * second micro:bit running spikes/fase1-receptor-radio.ts, and the
 * gyro heading is scrolled on the display.
 * Do not use button A: it shares pin P5 with Play.
 */
// const RADIO_GROUP = 42

// // Same order as the enum in spike-native.cpp. Radio names: max 8 chars.
// // Units: us for periods/reads, mdps for rates, mdeg for heading, mLSB for bias.
// const RESULT_NAMES = [
//     "n", "perMean", "perMin", "perMax",
//     "h21", "h22", "h23", "h25", "h30", "hOver",
//     "rdMean", "rdMax", "errs",
//     "rateMean", "rateSd", "rateMin", "rateMax",
//     "headMeas", "headNom",
//     "biasM", "biasSd", "moved"
// ]

// let busy = false
// let haveDrive = false

// radio.setGroup(RADIO_GROUP)
// radio.setTransmitPower(7)

// function sendDriveResult() {
//     const count = Math.min(RESULT_NAMES.length, roversaspike.driveResultCount())
//     radio.sendValue("run", 1)
//     basic.pause(50)
//     for (let i = 0; i < count; i++) {
//         radio.sendValue(RESULT_NAMES[i], roversaspike.driveResult(i))
//         basic.pause(50)
//     }
//     radio.sendValue("fin", count)
// }

// basic.showNumber(roversaspike.answer())
// basic.pause(1200)
// basic.clearScreen()
// serial.writeLine("F1C|RUN|ready. B = stationary (or resend drive). Logo (hold) = cable-free drive.")
// basic.showString("F1C")

// input.onButtonPressed(Button.B, function () {
//     if (busy) return
//     busy = true
//     if (haveDrive) {
//         sendDriveResult()
//         if (roversaspike.savedPending() > 0) roversaspike.dumpSaved()
//         haveDrive = false
//         basic.showIcon(IconNames.Yes)
//     } else {
//         basic.showString("S")
//         roversaspike.stationarySuite()
//         basic.showIcon(IconNames.Yes)
//     }
//     busy = false
// })

// input.onLogoEvent(TouchButtonEvent.LongPressed, function () {
//     if (busy) return
//     busy = true
//     basic.showString("D")
//     roversaspike.driveSuite()
//     haveDrive = true
//     sendDriveResult()
//     // Gyro heading over the T5a drive, whole degrees (expected + = left turn on 2.1.4, sign flips on 2.1.6).
//     basic.showString("H" + Math.round(roversaspike.driveResult(17) / 1000))
//     basic.showIcon(IconNames.Yes)
//     busy = false
// })
