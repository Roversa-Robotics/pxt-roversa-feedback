/**
 * An example program for the Roversa extension, and a quick check that the gyro
 * blocks work. It also runs in the simulator, where the gyro blocks drive by time.
 *
 *   Menu      auto calibrate: the robot measures the gyro, drives one step forward
 *             and back, and turns right and left (it needs one step of free space)
 *   Play      drive a square of one-step sides with the heading locked: the robot
 *             should end where it started, facing the same way
 *   Forward   one step forward     Backward  one step backward
 *   Right     turn right 90°       Left      turn left 90°
 *
 * The diagnostics used to tune the gyro blocks are in diagnostics/gyro-tests.ts.
 */

basic.showIcon(IconNames.Happy)

roversa.onEvent(RoversaButton.Menu, RoversaEvent.Click, function () {
    roversa.autoCalibrateGyro()
    basic.showIcon(IconNames.Yes)
})

roversa.onEvent(RoversaButton.Play, RoversaEvent.Click, function () {
    roversa.lockHeading()
    for (let side = 0; side < 4; side++) {
        roversa.forwardGyro()
        roversa.turnRightGyro(90)
    }
    roversa.resetHeading()
})

roversa.onEvent(RoversaButton.Forward, RoversaEvent.Click, function () {
    roversa.forwardGyro()
})

roversa.onEvent(RoversaButton.Backward, RoversaEvent.Click, function () {
    roversa.backwardGyro()
})

roversa.onEvent(RoversaButton.RightTurn, RoversaEvent.Click, function () {
    roversa.turnRightGyro(90)
})

roversa.onEvent(RoversaButton.LeftTurn, RoversaEvent.Click, function () {
    roversa.turnLeftGyro(90)
})
