/**
 * **********************************************************************************************************************************************
 * Roversa extension test suite
 *
 * WHAT THIS COVERS
 * Every block the extension exports, in six groups:
 *   A. Calibration state          automatic, no hardware needed
 *   B. Basic movement             manual, needs a Roversa on the floor
 *   C. Advanced movement          manual, needs a Roversa on the floor
 *   D. Calibration test blocks    manual, needs a Roversa on the floor
 *   E. Buttons and events         manual, needs a Roversa's buttons
 *   F. Gyro straight-drive        manual, needs a Roversa on the floor
 *
 * HOW TO RUN
 *   1. Open this repository in MakeCode (makecode.microbit.org, "Import" the repo URL).
 *   2. Open the JavaScript view and the simulator console. Group A runs on start and
 *      reports to the console, so group A can be checked in the simulator alone.
 *   3. For groups B to E, download the hex, flash a micro:bit, seat it in a Roversa,
 *      and stand the Roversa on a flat floor with at least 1 m clear in front of it.
 *   4. Start each group as listed below. Groups are independent and can be run in any
 *      order, any number of times.
 *
 * WHAT STARTS EACH GROUP
 *   A   nothing, it runs by itself on start
 *   B   press button B and release it straight away
 *   C   hold button B down, then touch and hold the micro:bit logo
 *   D   touch and hold the logo on its own, without button B
 *   E   nothing, it is always live: just press the Roversa buttons
 *   F   tap the logo (gyro correcting); hold button B, then tap the logo (gyro measuring only)
 *
 *   For group C, press and hold button B FIRST, then touch the logo, and keep B held
 *   until the robot moves. The order matters. A micro:bit button reports a long click
 *   instead of a click once it has been held for 1000 ms, and it is the click that
 *   starts group B, so a B that goes down before the logo and stays down is what keeps
 *   group B from running alongside group C. Press B after the logo, or let it go early,
 *   and B reports a click instead: group B then runs as well.
 *
 * WHY BUTTON A IS NOT USED
 *   Roversa's Play button is wired to micro:bit pin P5, and the micro:bit's own
 *   button A sits on that same pin. They are electrically one line, so a press of
 *   either is seen by both: a test started from button A would also fire on Play, and
 *   every Play press would start that test. Nothing here is driven from button A.
 *   In group E, expect the Play lines to appear when button A is pressed and the Play
 *   LED to light with it. That is the wiring, not a test failure.
 *
 * HARDWARE NEEDED
 *   Groups C, D and F are started from the micro:bit logo, which is a V2 feature, so the
 *   full suite needs a micro:bit V2. Roversa ships with a V2. Groups A, B and E run
 *   on either version.
 *
 * HOW RESULTS ARE REPORTED
 *   Group A writes one "PASS" or "FAIL" line per check to the serial console, then
 *   shows a tick (all passed) or a cross followed by the failure count on the LEDs.
 *   Groups B to D show their name on the LEDs while they run and are judged by
 *   watching the robot against the expected result written above each one.
 *   Group E reports to serial and to the LED display.
 *
 * PASS / FAIL CRITERIA
 *   Group A  PASS when the LEDs show a tick and every console line reads PASS.
 *            FAIL on any cross, any FAIL line, or any error in the console.
 *   Group B  PASS when the robot performs each move in order, finishes each move
 *            stopped and still, and ends roughly back where it started.
 *   Group C  PASS when the measured distances and angles match the requested ones
 *            within the tolerance given for that group.
 *   Group D  PASS when each timed test block drives or spins for about the time
 *            requested, and the steer trim visibly changes which way the robot pulls.
 *   Group E  PASS when every one of the seven buttons lights its own LED while held
 *            and prints its own down and up lines to the console.
 *   Group F  PASS when the gyro run ends clearly closer to the line than the
 *            measuring-only run, and its rows in MY_DATA.HTM show a heading within
 *            2 degrees of 0 and a rate_sd close to the measuring run's (no shaking).
 *   Any group FAILS if the micro:bit shows an error code, the servos keep running
 *   after a move finishes, or the program stops responding.
 *
 * EDITING THIS FILE
 *   Switching to the Blocks view in MakeCode and back regenerates this file from the
 *   block tree, which reorders the statements and flattens these comments. Edit it in
 *   MakeCode's JavaScript view, or in a text editor, to keep the documentation intact.
 ************************************************************************************************************************************************/

let checksRun = 0
let checksFailed = 0

/* True while group B, C, D or F runs. Group E's LED mirror pauses meanwhile:
   it clears its LEDs many times a second, which garbled the group names and
   the group F countdown on the display. */
let groupRunning = false

/* Compare a value the extension reports against the value it should hold. */
function check(name: string, actual: number, expected: number) {
    checksRun += 1
    if (actual == expected) {
        serial.writeLine("PASS  " + name)
    } else {
        checksFailed += 1
        serial.writeLine("FAIL  " + name + ": expected " + expected + ", got " + actual)
    }
}

/* ----------------------------------------------------------------------------------------------
 * Group A: calibration state
 *
 * These checks only read back values the extension stores, so they are safe in the
 * simulator and never move a motor. They run once on start.
 * ---------------------------------------------------------------------------------------------- */

serial.writeLine("")
serial.writeLine("Roversa test suite, group A: calibration state")

/* Speed: stores a percentage, and clamps anything outside 0-100. */
roversa.setSpeed(70)
check("set speed to 70", roversa.speed(), 70)
roversa.setSpeed(150)
check("speed clamps above 100", roversa.speed(), 100)
roversa.setSpeed(-10)
check("speed clamps below 0", roversa.speed(), 0)

/* Steer trim: forward and backward are stored separately, and a trim with no
   direction sets both. Both are clamped to -50..50. */
roversa.setSteerTrim(0)
check("trim 0 sets forward", roversa.steerTrimValue(RoversaDirection.Forward), 0)
check("trim 0 sets backward", roversa.steerTrimValue(RoversaDirection.Backward), 0)

roversa.setSteerTrim(10, RoversaDirection.Forward)
check("forward trim set to 10", roversa.steerTrimValue(RoversaDirection.Forward), 10)
check("backward trim left alone", roversa.steerTrimValue(RoversaDirection.Backward), 0)

roversa.setSteerTrim(-5, RoversaDirection.Backward)
check("backward trim set to -5", roversa.steerTrimValue(RoversaDirection.Backward), -5)
check("forward trim still 10", roversa.steerTrimValue(RoversaDirection.Forward), 10)

/* A plain "set steer trim" overwrites both directions. The README warns about this,
   so it is worth pinning down. */
roversa.setSteerTrim(3)
check("plain trim overwrites forward", roversa.steerTrimValue(RoversaDirection.Forward), 3)
check("plain trim overwrites backward", roversa.steerTrimValue(RoversaDirection.Backward), 3)

/* steerTrimValue reports the forward correction when no direction is given. */
roversa.setSteerTrim(7, RoversaDirection.Forward)
check("trim defaults to forward", roversa.steerTrimValue(), 7)

roversa.setSteerTrim(100, RoversaDirection.Both)
check("trim clamps above 50", roversa.steerTrimValue(RoversaDirection.Forward), 50)
roversa.setSteerTrim(-100, RoversaDirection.Both)
check("trim clamps below -50", roversa.steerTrimValue(RoversaDirection.Backward), -50)

/* Step size: how far "drive forward" and "drive backward" travel. */
roversa.setStepSize(150)
check("step size set to 150", roversa.stepSizeValue(), 150)
roversa.setStepSize(200)
check("step size set to 200", roversa.stepSizeValue(), 200)
roversa.setStepSize(0)
check("step size clamps to 1", roversa.stepSizeValue(), 1)

/* Movement and turn times have no read-back block, so these calls check that they
   compile and accept both normal and out-of-range values. The numbers they store are
   verified on the robot in groups C and D. */
roversa.setMovementTime(1250)
roversa.setMovementTime(0)
roversa.setTurnTime(2400)
roversa.setTurnTime(0)

/* The deprecated speed-based calibration block is hidden from the palette but still
   compiles, so existing projects keep working. Exercise it once. */
roversa.setDistancePerSecond(100)

/* Put everything back to the extension's own defaults, so the manual groups below
   behave as their expected results describe. */
roversa.setSpeed(80)
roversa.setSteerTrim(0)
roversa.setStepSize(150)
roversa.setMovementTime(1500)
roversa.setTurnTime(1800)
check("defaults restored: speed", roversa.speed(), 80)
check("defaults restored: trim", roversa.steerTrimValue(), 0)
check("defaults restored: step size", roversa.stepSizeValue(), 150)

serial.writeLine("Group A: " + (checksRun - checksFailed) + "/" + checksRun + " checks passed")
if (checksFailed == 0) {
    basic.showIcon(IconNames.Yes)
} else {
    basic.showIcon(IconNames.No)
    basic.showNumber(checksFailed)
}
basic.clearScreen()

/* ----------------------------------------------------------------------------------------------
 * Group B: basic movement            tap button B
 *
 * Expected result: the robot drives one step forward, one step back, turns a quarter
 * turn left, then a quarter turn right, pausing visibly between moves. It should end
 * roughly where it started, facing its original direction. A step is 150 mm, one
 * square on the Roversa mat, so the forward and backward legs should cancel out.
 * Each move must finish stopped: the wheels should be still and silent between moves.
 * ---------------------------------------------------------------------------------------------- */
input.onButtonPressed(Button.B, function () {
    groupRunning = true
    serial.writeLine("Group B: basic movement")
    basic.showString("GB")

    roversa.forward()       // one step, 150 mm, forward
    roversa.backward()      // one step, 150 mm, back to the start
    roversa.left()          // quarter turn left
    roversa.right()         // quarter turn right, back to the original heading

    basic.clearScreen()
    serial.writeLine("Group B: finished")
    groupRunning = false
})

/* ----------------------------------------------------------------------------------------------
 * Groups C and D: both started from the micro:bit logo
 *
 * Holding button B while the logo fires selects group C. Touching the logo on its own
 * selects group D. Both are here in one handler because the logo reports a single
 * long-press event and button B is what tells the two groups apart.
 *
 * Group C: advanced movement         hold button B, then hold the logo
 *
 * Expected result, measured with a tape measure and a protractor or the mat squares:
 *   300 mm forward   within +/- 30 mm (10%) once the distance calibration is tuned
 *   300 mm backward  returns to the start, within +/- 30 mm
 *   90 degrees right then 90 degrees left, returning to the original heading
 *     within +/- 10 degrees once the turn calibration is tuned
 * The explicit stop at the end must silence the servos: nothing should creep.
 * An untuned robot will be out by more than this, which is a calibration result and
 * not a test failure. Run group D first, store the values, then re-run this group.
 *
 * Group D: calibration test blocks   hold the logo on its own
 *
 * Expected result, timed with a stopwatch:
 *   drives forward for about 1 second, stops
 *   drives backward for about 1 second, stops, ending near the start
 *   drives forward 1 second with a strong right-wheel trim: visibly curves right
 *   drives forward 1 second with a strong left-wheel trim: visibly curves left
 *   spins right for about 2 seconds, stops
 * The two trimmed runs must curve in opposite directions. If both curve the same way,
 * the steer trim is not reaching the motors and this group FAILS.
 * The trim is reset to 0 at the end of the group.
 * ---------------------------------------------------------------------------------------------- */
input.onLogoEvent(TouchButtonEvent.LongPressed, function () {
    groupRunning = true
    if (input.buttonIsPressed(Button.B)) {
        serial.writeLine("Group C: advanced movement")
        basic.showString("GC")

        roversa.driveForwards(300)    // 300 mm out
        roversa.driveBackwards(300)   // 300 mm back
        roversa.turnRight(90)         // quarter turn right
        roversa.turnLeft(90)          // quarter turn left, back to the original heading
        roversa.stop()                // default half-second stop
        roversa.stop(1)               // explicit one-second stop, tests the optional argument

        basic.clearScreen()
        serial.writeLine("Group C: finished")
    } else {
        serial.writeLine("Group D: calibration test blocks")
        basic.showString("GD")

        roversa.driveForwardForMilliseconds(1000)
        roversa.driveBackwardForMilliseconds(1000)

        // A large trim either way, so the curve is obvious by eye rather than measured.
        roversa.setSteerTrim(40, RoversaDirection.Forward)
        roversa.driveForwardForMilliseconds(1000)   // should pull right
        roversa.setSteerTrim(-40, RoversaDirection.Forward)
        roversa.driveForwardForMilliseconds(1000)   // should pull left
        roversa.setSteerTrim(0)

        roversa.turnRightForMilliseconds(2000)

        basic.clearScreen()
        serial.writeLine("Group D: finished")
    }
    groupRunning = false
})

/* ----------------------------------------------------------------------------------------------
 * Group E: buttons and events
 *
 * Two things are tested here. Both are always live, so nothing starts them.
 *
 * E1, polled reads, through "Roversa button ... is pressed".
 * Hold each Roversa button in turn. Each one lights its own LED while held and goes
 * out when released. The LED map is:
 *
 *        Menu . . . Play          Menu  = top left      Forward = above centre
 *        . . Fwd . .              Play  = top right     Backward = below centre
 *        . Lt . Rt .              Stop  = bottom left   Left / Right = beside centre
 *        . . Bwd . .
 *        Stop . . . .
 *
 * E2, events, through "Roversa button on ...".
 * Every press and release also prints a line to the serial console naming the button
 * and the event, and flashes the bottom right LED. A click, meaning a press and
 * release of the Forward button, prints a third line for the click event.
 *
 * PASS when all seven buttons light their own LED and print their own down and up
 * lines, and the Forward button also prints a click line.
 * FAIL if a button lights the wrong LED, lights nothing, prints nothing, or if an
 * LED stays lit after the button is released.
 * Remember that the micro:bit's own button A shares a pin with Play, so pressing it
 * lights the Play LED and prints the Play lines. That is expected.
 * ---------------------------------------------------------------------------------------------- */

/* Light an LED while a button is held, and clear it as soon as it is released. */
function plotWhile(pressed: boolean, x: number, y: number) {
    if (pressed) {
        led.plot(x, y)
    } else {
        led.unplot(x, y)
    }
}

/* Report every button down and up to serial, and flash the bottom right LED. */
function reportEvent(name: string, event: string) {
    serial.writeLine("event: " + name + " " + event)
    led.plot(4, 4)
    basic.pause(100)
    led.unplot(4, 4)
}

/* E1: poll every button and mirror it to its own LED. */
basic.forever(function () {
    if (groupRunning) return   // leave the display to the group that is running

    // Top row: the two menu-style buttons.
    plotWhile(roversa.isPressed(RoversaButton.Menu), 0, 0)    // Menu
    plotWhile(roversa.isPressed(RoversaButton.Play), 4, 0)    // Play, shares its pin with button A

    // A directional cross for the four driving buttons.
    plotWhile(roversa.isPressed(RoversaButton.Forward), 2, 1)   // Forward
    plotWhile(roversa.isPressed(RoversaButton.Backward), 2, 3)   // Backward
    plotWhile(roversa.isPressed(RoversaButton.LeftTurn), 1, 2)   // Left Turn
    plotWhile(roversa.isPressed(RoversaButton.RightTurn), 3, 2)   // Right Turn

    // Bottom left: stop.
    plotWhile(roversa.isPressed(RoversaButton.Stop), 0, 4)    // Stop
})

/* E2: registering all seven buttons for both events also checks that the event
   registration compiles for every pin in the enum. */
roversa.onEvent(RoversaButton.Menu, RoversaEvent.Down, function () { reportEvent("Menu", "down") })
roversa.onEvent(RoversaButton.Menu, RoversaEvent.Up, function () { reportEvent("Menu", "up") })

roversa.onEvent(RoversaButton.Play, RoversaEvent.Down, function () { reportEvent("Play", "down") })
roversa.onEvent(RoversaButton.Play, RoversaEvent.Up, function () { reportEvent("Play", "up") })

roversa.onEvent(RoversaButton.Stop, RoversaEvent.Down, function () { reportEvent("Stop", "down") })
roversa.onEvent(RoversaButton.Stop, RoversaEvent.Up, function () { reportEvent("Stop", "up") })

roversa.onEvent(RoversaButton.Forward, RoversaEvent.Down, function () { reportEvent("Forward", "down") })
roversa.onEvent(RoversaButton.Forward, RoversaEvent.Up, function () { reportEvent("Forward", "up") })

roversa.onEvent(RoversaButton.Backward, RoversaEvent.Down, function () { reportEvent("Backward", "down") })
roversa.onEvent(RoversaButton.Backward, RoversaEvent.Up, function () { reportEvent("Backward", "up") })

roversa.onEvent(RoversaButton.RightTurn, RoversaEvent.Down, function () { reportEvent("Right Turn", "down") })
roversa.onEvent(RoversaButton.RightTurn, RoversaEvent.Up, function () { reportEvent("Right Turn", "up") })

roversa.onEvent(RoversaButton.LeftTurn, RoversaEvent.Down, function () { reportEvent("Left Turn", "down") })
roversa.onEvent(RoversaButton.LeftTurn, RoversaEvent.Up, function () { reportEvent("Left Turn", "up") })

/* The third event kind. A click is a press and release of the same button, so it
   arrives after the down and up lines for that button. */
roversa.onEvent(RoversaButton.Forward, RoversaEvent.Click, function () { reportEvent("Forward", "click") })

/* ----------------------------------------------------------------------------------------------
 * Group F: gyro straight-drive       tap the logo (gyro correcting)
 *                                    hold B, then tap the logo (gyro measuring only)
 *
 * Lay a strip of tape on the floor or a table as the line (GROUP_F_MM sets the length
 * of each leg; on a table, stay close and be ready to catch the robot), and set the robot on its start,
 * pointing along it. Tap the logo and let go of the robot: the gyro is measured first,
 * so do not touch the robot while the LEDs show "GF".
 *   1. The robot drives GROUP_F_MM along the line, then stops for 8 seconds while the
 *      LEDs count down. Measure how far its centre is from the line, in mm, and to
 *      which side, and how far it got along the line: the distance is calibrated at
 *      80% speed, so at another speed it shows how the servos' speed changes.
 *   2. It drives the same distance back. It should end near its start.
 * Then hold B, tap the logo, and measure the same way. This second run is the same
 * drive with the correction off: same speeds and the same 50 Hz loop, so the gyro
 * measures how the robot drifts on its own. As in group C, press B first and keep it
 * down until the robot moves, or B reports a click and group B runs as well.
 *
 * The robot cannot stay on the USB cable while it drives, so each leg is saved as a
 * row in the micro:bit's flash with the datalogger (micro:bit V2). Afterwards plug the
 * micro:bit in, open the MICROBIT drive and open MY_DATA.HTM in a browser: it shows
 * the rows as a table and can download them as a CSV file. Rows add up across runs
 * and resets, and are only wiped by flashing a new program.
 * Columns:
 *   run          "gyro" (correcting) or "measure" (correction off)
 *   leg          "out" or "back"
 *   base_us      pulse offset the gyro drive actually used (at most 200 us);
 *                0 means no gyro was found: the gyro blocks drove by time and the
 *                other columns mean nothing
 *   rate_sd      spread of the yaw rate over the second half, dps: how much the
 *                robot wobbles (compare "gyro" against "measure")
 *   end_deg      heading at the end of the drive loop
 *   jolt_deg     heading furthest from 0 in the first 500 ms: how much the start
 *                turned the robot, as the gyro saw it
 *   steady_deg   mean heading over the second half of the leg
 *   steady_us    mean wheel difference asked for over the second half, us
 *                (+ = steer right, in both directions)
 *   start_us     wheel difference the leg started with, learned from the last gyro
 *                leg in the same direction (0 on the first one after a reset)
 *   side_mm      how far the gyro thinks the robot ended from its starting line
 *   (all angles and sides: left positive)
 *
 * Expected result: the "gyro" run ends clearly closer to the line than the "measure"
 * run, with end_deg within 2 degrees of 0 and rate_sd close to the "measure" run's. A "measure" run
 * shows the robot's own drift: compare its side_mm with the tape.
 * ---------------------------------------------------------------------------------------------- */
/* What group F runs. Change it here and download:
     1  straight-drive runs (tap the logo: gyro correcting; B + logo: measuring only)
     2  servo curve: one wheel at a time, each direction, at growing pulse widths,
        while the gyro measures how fast the robot pivots on the other wheel. That
        turn rate grows with the wheel's speed, so it shows where each servo stops
        getting faster. Needs a clear circle of about 40 cm around the robot.
        Tap the logo; takes about 2 minutes.
     3  gyro turns: tap the logo; the robot turns right GROUP_F_TURN_DEG four
        times, waits 8 s (countdown) so you can check with the square how far it
        is from where it started, then turns left four times and waits again.
        Each turn is one row:
          dir        right / left       n        1 to 4
          target     degrees asked      turned   degrees turned, by the gyro
          lead       coast lead used: motors cut this many degrees early
          coast      degrees it coasted after the motors were cut
          nudges     slow top-ups after the main spin (0 to 2)
          peak_dps   fastest turn rate  ms       time for the turn
          ok         1 if the main spin got there, 0 if it timed out
        After four 90 degree turns the robot should face the way it started.
     4  square: tap the logo for "lock" (lock heading first), hold B and tap the
        logo for "free" (each block on its own, as without lock heading). The
        robot drives GROUP_F_SQUARE_MM and turns right 90 degrees, four times,
        then waits 8 s (countdown): check with the square how far it ended from
        where it started, and how turned. One row per move:
          run        lock / free        n        1 to 4
          step       drive / turn
          heading    robot heading since the start, by the gyro (left positive)
          target     heading it was holding (lock only; free: 0)
          error      heading - target, degrees
          side_mm    drives: how far off its line the drive ended
          turned     turns: degrees turned
          ms         time for the move
        Expected: "lock" ends facing the start direction (heading near -360,
        error near 0) and closer to the start point than "free". */
const GROUP_F_TEST: number = 4
/* Side of the square in group F test 4, as asked of the gyro blocks, mm
   (robot B drove about 1.6 times this). */
const GROUP_F_SQUARE_MM = 200
/* Angle of each turn in group F test 3. */
const GROUP_F_TURN_DEG = 90

/* Drive speed for group F test 1, in % (see "set speed"). The extension's default is 80;
   the firmware's heading hold was tuned at 50. Change it here, download, and the
   rows say which speed they ran at. */
const GROUP_F_SPEED = 80

/* Distance for each leg of group F test 1, as asked of the gyro blocks, in mm.
   Robots often drive further than asked until "calibrate ms needed to move one
   step" is tuned: robot B covered about 1.6 times this (300 -> about 480 mm).
   Keep it short enough for your floor or table. */
const GROUP_F_MM = 300
/* Gyro drive gains for group F test 1, in firmware units: on the yaw rate
   (damping), on the heading, and on its integral; forwards, then backwards.
   The firmware's are 1.0, 3.0, 0.3 forwards and 0.6, 1.5, 0.1 backwards.
   If the robot shakes, lower the heading gain (or the rate one); if it settles
   beside the line, raise the integral. */
const GROUP_F_KP_RATE = 0.4
const GROUP_F_KP_HEADING = 3.0
const GROUP_F_KI = 1.0
const GROUP_F_BACK_KP_RATE = 0.4
const GROUP_F_BACK_KP_HEADING = 1.5
const GROUP_F_BACK_KI = 0.5
/* Gyro readings per 20 ms loop (1 = once per loop, as before; 5 = every 4 ms),
   and how long the wheels take to reach full speed at the start, ms (0 = at once,
   as before). */
const GROUP_F_SUBSAMPLES = 5
const GROUP_F_RAMP_MS = 300

datalogger.includeTimestamp(FlashLogTimeStampFormat.None)
datalogger.mirrorToSerial(true)
if (GROUP_F_TEST == 2) {
    datalogger.setColumnTitles("wheel", "dir", "offset_us", "rate_dps", "sd_dps", "gyro")
} else if (GROUP_F_TEST == 4) {
    datalogger.setColumnTitles("run", "n", "step", "heading", "target", "error",
        "side_mm", "turned", "ms")
} else if (GROUP_F_TEST == 3) {
    datalogger.setColumnTitles("dir", "n", "target", "turned", "lead", "coast",
        "nudges", "peak_dps", "ms", "ok")
} else {
    datalogger.setColumnTitles("run", "leg", "base_us", "rate_sd",
        "end_deg", "jolt_deg", "steady_deg", "steady_us", "start_us", "side_mm")
}

/* Test 2: run one wheel at 1500 us + dir * offset (P1 left, P2 right, mirrored),
   the other one stopped, and log the mean turn rate once the wheel has settled.
   Columns: wheel (left/right), dir (forward/backward), offset_us from stop,
   rate_dps mean turn rate (absolute), sd_dps its spread, gyro mounting. */
function servoCurve() {
    const offsets = [25, 50, 75, 100, 150, 200, 250, 300, 350, 400, 500, 600, 700, 800]
    roversa.calibrateGyro()
    for (let w = 0; w < 2; w++) {
        for (let d = 0; d < 2; d++) {
            const dir = d == 0 ? 1 : -1
            for (let k = 0; k < offsets.length; k++) {
                const left = w == 0
                const pulse = left ? 1500 + dir * offsets[k] : 1500 - dir * offsets[k]
                pins.analogWritePin(left ? AnalogPin.P2 : AnalogPin.P1, 0)   // other wheel off
                pins.servoSetPulse(left ? AnalogPin.P1 : AnalogPin.P2, pulse)
                basic.pause(700)                                          // let it settle
                let sum = 0
                let sumSq = 0
                let n = 0
                const end = input.runningTime() + 800
                while (input.runningTime() < end) {
                    const r = roversa.gyroYawRate()
                    sum += r
                    sumSq += r * r
                    n++
                    basic.pause(20)
                }
                const mean = sum / n
                const sd = Math.sqrt(Math.max(0, sumSq / n - mean * mean))
                datalogger.log(
                    datalogger.createCV("wheel", left ? "left" : "right"),
                    datalogger.createCV("dir", dir > 0 ? "forward" : "backward"),
                    datalogger.createCV("offset_us", offsets[k]),
                    datalogger.createCV("rate_dps", Math.round(Math.abs(mean) * 10) / 10),
                    datalogger.createCV("sd_dps", Math.round(sd * 10) / 10),
                    datalogger.createCV("gyro", roversa.gyroOrientation())
                )
            }
            roversa.stop(1)
        }
    }
}

/* Save the last gyro drive as one row. */
function logGyroLeg(run: string, leg: string) {
    const r10 = (x: number) => Math.round(x * 10) / 10
    datalogger.log(
        datalogger.createCV("run", run),
        datalogger.createCV("leg", leg),
        datalogger.createCV("base_us", Math.round(roversa.gyroLastDrive(8))),
        datalogger.createCV("rate_sd", Math.round(roversa.gyroLastDrive(10) * 10) / 10),
        datalogger.createCV("end_deg", r10(roversa.gyroLastDrive(2))),
        datalogger.createCV("jolt_deg", r10(roversa.gyroLastDrive(11))),
        datalogger.createCV("steady_deg", r10(roversa.gyroLastDrive(4))),
        datalogger.createCV("steady_us", Math.round(roversa.gyroLastDrive(5))),
        datalogger.createCV("start_us", Math.round(roversa.gyroLastDrive(9))),
        datalogger.createCV("side_mm", Math.round(roversa.gyroLastDrive(7)))
    )
}

/* Test 3: four gyro turns one way (dir 1 right, -1 left), one row each. */
function turnSet(dir: number) {
    const r10 = (x: number) => Math.round(x * 10) / 10
    for (let n = 1; n <= 4; n++) {
        if (dir > 0) roversa.turnRightGyro(GROUP_F_TURN_DEG)
        else roversa.turnLeftGyro(GROUP_F_TURN_DEG)
        datalogger.log(
            datalogger.createCV("dir", dir > 0 ? "right" : "left"),
            datalogger.createCV("n", n),
            datalogger.createCV("target", roversa.gyroLastTurn(0)),
            datalogger.createCV("turned", r10(roversa.gyroLastTurn(1))),
            datalogger.createCV("lead", r10(roversa.gyroLastTurn(2))),
            datalogger.createCV("coast", r10(roversa.gyroLastTurn(3))),
            datalogger.createCV("nudges", roversa.gyroLastTurn(4)),
            datalogger.createCV("peak_dps", Math.round(roversa.gyroLastTurn(5))),
            datalogger.createCV("ms", roversa.gyroLastTurn(6)),
            datalogger.createCV("ok", roversa.gyroLastTurn(7))
        )
        basic.pause(500)
    }
}

/* Test 4: one row for the move just made. */
function logSquareStep(run: string, n: number, step: string, ms: number, startHeading: number) {
    const r10 = (x: number) => Math.round(x * 10) / 10
    const heading = roversa.gyroHeading(0) - startHeading
    const target = run == "lock" ? roversa.gyroHeading(1) : 0
    datalogger.log(
        datalogger.createCV("run", run),
        datalogger.createCV("n", n),
        datalogger.createCV("step", step),
        datalogger.createCV("heading", r10(heading)),
        datalogger.createCV("target", r10(target)),
        datalogger.createCV("error", r10(heading - target)),
        datalogger.createCV("side_mm", step == "drive" ? Math.round(roversa.gyroLastDrive(7)) : 0),
        datalogger.createCV("turned", step == "turn" ? r10(roversa.gyroLastTurn(1)) : 0),
        datalogger.createCV("ms", ms)
    )
}

function square(run: string) {
    roversa.resetHeading()
    if (run == "lock") roversa.lockHeading()
    const startHeading = roversa.gyroHeading(0)
    for (let n = 1; n <= 4; n++) {
        let t = input.runningTime()
        roversa.driveForwardsGyro(GROUP_F_SQUARE_MM)
        logSquareStep(run, n, "drive", input.runningTime() - t, startHeading)
        t = input.runningTime()
        roversa.turnRightGyro(90)
        logSquareStep(run, n, "turn", input.runningTime() - t, startHeading)
    }
}

function countdown() {
    for (let s = 8; s > 0; s--) {
        basic.showNumber(s)
        basic.pause(1000)
    }
    basic.clearScreen()
}

input.onLogoEvent(TouchButtonEvent.Pressed, function () {
    groupRunning = true
    if (GROUP_F_TEST == 4) {
        const run = input.buttonIsPressed(Button.B) ? "free" : "lock"
        serial.writeLine("Group F: square, " + run)
        basic.showString("GF")
        roversa.setSpeed(GROUP_F_SPEED)
        roversa.calibrateGyro()
        square(run)
        countdown()
        roversa.resetHeading()
        roversa.setSpeed(80)
        basic.showIcon(IconNames.Yes)
        serial.writeLine("Group F: finished")
        groupRunning = false
        return
    }
    if (GROUP_F_TEST == 3) {
        serial.writeLine("Group F: gyro turns")
        basic.showString("GF")
        roversa.setSpeed(GROUP_F_SPEED)
        roversa.calibrateGyro()
        turnSet(1)
        countdown()
        turnSet(-1)
        countdown()
        roversa.setSpeed(80)
        basic.showIcon(IconNames.Yes)
        serial.writeLine("Group F: finished")
        groupRunning = false
        return
    }
    if (GROUP_F_TEST == 2) {
        serial.writeLine("Group F: servo curve")
        basic.showString("GF")
        servoCurve()
        basic.showIcon(IconNames.Yes)
        serial.writeLine("Group F: finished")
        groupRunning = false
        return
    }
    const run = input.buttonIsPressed(Button.B) ? "measure" : "gyro"
    serial.writeLine("Group F: " + run + " run")
    basic.showString("GF")

    roversa.setSpeed(GROUP_F_SPEED)
    roversa.setGyroCorrection(run == "gyro")
    roversa.setGyroGains(false, GROUP_F_KP_RATE, GROUP_F_KP_HEADING, GROUP_F_KI)
    roversa.setGyroGains(true, GROUP_F_BACK_KP_RATE, GROUP_F_BACK_KP_HEADING, GROUP_F_BACK_KI)
    roversa.setGyroSampling(GROUP_F_SUBSAMPLES)
    roversa.setGyroRamp(GROUP_F_RAMP_MS)
    roversa.calibrateGyro()
    roversa.driveForwardsGyro(GROUP_F_MM)
    logGyroLeg(run, "out")

    // Time to measure the distance from the line.
    for (let s = 8; s > 0; s--) {
        basic.showNumber(s)
        basic.pause(1000)
    }
    basic.clearScreen()

    roversa.driveBackwardsGyro(GROUP_F_MM)
    logGyroLeg(run, "back")
    roversa.setGyroCorrection(true)
    roversa.setSpeed(80)                  // back to the extension's default

    basic.showIcon(IconNames.Yes)
    serial.writeLine("Group F: finished")
    groupRunning = false
})

serial.writeLine("Ready. Tap B for group B, hold B + logo for group C, logo alone for group D, tap the logo for group F.")
