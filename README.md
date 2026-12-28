# Roversa MakeCode Extension
More info for Roversa can be found on [roversa.com](https://www.roversa.com) or on the [Roversa](https://www.globalcsed.org/tools.html) page at GlobalCSED.

## Updating to the latest extension

We're continually improving Roversa based on what we learn alongside educators. This
is the latest version of the extension, and projects built with an earlier one can
move across in a few steps.

A project can use only one Roversa extension at a time, so replace the old one:

1. Switch the project to JavaScript.
2. In the Explorer, delete the `roversa` extension.
3. Add this extension the usual way.

Then check any block that chooses a button. Button choices do not carry across, so
each dropdown needs setting again. Pick the button that block is for, and the project
is ready to run.

## Roversa

![roversa v2.1.1](https://github.com/Roversa-Robotics/roversa2/blob/main/github/pics/CADView.png?raw=true)

### Buttons
Pins are matched to the following micro:bit inputs:

```P8``` = Menu

```P5``` = Play

```P9``` = Stop

```P13``` = Forward

```P14``` = Backward

```P15``` = Right

```P16``` = Left

Note that Play is on pin P5, which is the same pin the micro:bit's own button A uses.
The two are one electrical line, so a press of either is seen by both: `isPressed` and
`onEvent` on Play also fire when button A is pressed, and anything bound to button A
also fires when Play is pressed. Pick a different micro:bit button if you need the two
to stay apart.

Roversa button `isPressed` allows users to select any of the 7 buttons mapped to the micro:bit on Roversa. Buttons include FWD, REV, LEFT, RIGHT, STOP, MENU, PLAY. Users can make these buttons do anything in Blocks and Javascript

```block
roversa.isPressed(RoversaButton.Play)
```
*Determines if a button is pressed*

Roversa button `onEvent` allows users to select any of the above buttons and create an event on the button *down*, *up*, or *click*. In the above example when you push the Menu button on Pin 8 the LED display the string "Hello".

```blocks
roversa.onEvent(RoversaButton.Menu, RoversaEvent.Down, function() {
    basic.showString("Hello!")
})
```
*Registers code to run when a Roversa event is detected.*

### Calibrate
The calibration blocks are under **more**, at the end of the Roversa blocks. With the gyro blocks (below) most programs no longer need them: the gyro keeps the robot straight and measures its turns. They are still there for the timed blocks, and programs that use them keep working.

Calibration is split into three groups, one for each thing Roversa needs to know. Work through them in order: steering first, then distance, then turning. Each group has the blocks that store a setting, and the test blocks you use to find the right value. No maths required — the extension does the conversion for you.

#### Steering calibration

**Speed** — all movement runs at a percentage of full speed. Lower values give more reliable motion on cheaper motors. This one cap applies to driving and turning alike, so set it before you calibrate anything else.

```block
roversa.setSpeed(70)
```
*Set how fast the robot drives, as a percentage of full speed (0-100).*

```block
roversa.speed()
```
*Reports the current speed percentage, so you can read it in Blocks.*

**Steer trim (drift correction)** — if Roversa curves instead of driving straight, use the steer trim to nudge it back. A positive value slows the right wheel, a negative value slows the left wheel. It is applied automatically by every forward / backward / drive-distance block.

Roversa is not symmetrical — the caster wheel trails when pushed but wanders when pulled, and continuous-rotation servos rarely behave the same in both rotation directions — so **forward and backward each keep their own correction**. Calibrate them separately. The drive test blocks in [Distance calibration](#distance-calibration) are handy for checking the trim over a long straight run.

```block
roversa.setSteerTrim(0)
```
*Correct drift, -50 to 50. With no direction chosen this sets forward and backward together.*

```block
roversa.setSteerTrim(10, RoversaDirection.Forward)
```
*Correct drift going forward only.*

```block
roversa.setSteerTrim(-5, RoversaDirection.Backward)
```
*Correct drift going backward only.*

> Order matters: a plain `set steer trim` sets **both** directions, so placing one *after* a forward- or backward-only block will overwrite it. Set the shared value first, then the per-direction ones.

```block
roversa.steerTrimValue()
```
*Reports the current steer trim so you can read it in Blocks. Reports the forward value unless you pick backward.*

#### Distance calibration
The step blocks and `drive forwards` a set distance only work once Roversa knows how long its motors take to move one step. Run a test block, adjust the milliseconds until Roversa travels exactly one step, then store that time.

> Tip: the steer trim is applied while driving straight, so set your steer trim first. Otherwise Roversa curves during the distance test and the number will be off.

**Step size** — "drive forward" and "drive backward" move one step. A step is 150 mm by default, which is one square on the Roversa mat. If your mat has a different square size, set the step size once in `on start` and every step block follows it.

```block
roversa.setStepSize(150)
```
*Sets how far one step is, in millimeters.*

```block
roversa.stepSizeValue()
```
*Reports the current step size so you can read it in Blocks.*

**Testing** — run the test, changing the milliseconds until Roversa travels exactly one step (one square on your mat).

```block
roversa.driveForwardForMilliseconds(1000)
```
*Test: drive straight forward for the given milliseconds, then stop.*

```block
roversa.driveBackwardForMilliseconds(1000)
```
*Test: drive straight backward for the given milliseconds, then stop. Also useful for checking the backward steer trim over a long run.*

**Storing the time**

```block
roversa.setMovementTime(1250)
```
*Stores how many milliseconds it takes to move one step. This tunes the step blocks and the drive-distance blocks. You can set the step size before or after this block.*

#### Turn calibration
`turn` a set number of degrees only works once Roversa knows how long it takes to spin. Run the test, changing the milliseconds until Roversa spins exactly one full circle (360°), then store that time.

```block
roversa.turnRightForMilliseconds(2400)
```
*Test: spin right on the spot for the given milliseconds, then stop.*

```block
roversa.setTurnTime(2400)
```
*Stores how many milliseconds it takes to spin a full 360° turn. This tunes the turn blocks.*
### Servo

Users can drive forward or backward one step, and turn left or right 90 degrees. Each block stops on its own when the move is done. Stop actually stops analog signal to ensure the robot fully stops regardless of bias. The nuetral position should pause the motors and keep them stationary and will depend on how your motors are trimmed.
```block
roversa.forward()
```
*Drives forward one step (150 mm unless you set a different step size), then stops*
```block
roversa.backward()
```
*Drives backward one step (150 mm unless you set a different step size), then stops*
```block
roversa.right()
```
*Turns right 90 degrees, then stops*
```block
roversa.left()
```
*Turns left 90 degrees, then stops*

Users can also select specific distances to drive the robot forward and backwards. This is also similar to selecting specific angles for turning. Be sure to use the calibration before using these last 4 functions to make sure your robot is going the correct distances and angles. In this example it is driving 10 mm or turning 90 degrees.

```block
roversa.driveForwards(10)
```
*Drives forwards the requested distance and then stops*
```block
roversa.driveBackwards(10)
```
*Drives backwards the requested distance and then stops*
```block
roversa.turnRight(90)
```
*Turns right through the requested degrees and then stops. Needs the full-turn calibration tuned to be accurate, as it uses a simple turn, wait, stop method.*
```block
roversa.turnLeft(90)
```
*Turns left through the requested degrees and then stops. Needs the full-turn calibration tuned to be accurate, as it uses a simple turn, wait, stop method.*

### Gyro

Roversa has a gyroscope that measures how fast it turns. The gyro blocks use it to keep the robot on a straight line while it drives, correcting the wheels 50 times a second, so small differences between the two motors no longer make it curve. They drive the same distance as the blocks above and use the same step size, speed and steer trim.

`turn right 90 degrees (gyro)` and `turn left 90 degrees (gyro)` spin the robot until the gyro has measured the angle, so they don't need "calibrate ms needed for a full turn". They slow down near the end, and learn how far the robot coasts after the motors stop to stop that much earlier next time.

`lock heading (gyro)` makes the direction the robot faces now "straight" for all the gyro blocks after it: drives steer back to it and each gyro turn turns from it, so small errors don't add up over a sequence, until `reset heading (gyro)`. Turns made with timed blocks or by hand count too.

`auto calibrate (gyro)` is meant for `on start`: it measures the gyro, drives one step forward and back, and turns right and left 90 degrees, so the first gyro moves of the program are already accurate. The robot needs one step of free space in front of it.

The first gyro block in a program measures the gyro for half a second, and the robot must be still while it does. Use `calibrate gyro (hold still)` at the start of the program to do this at a moment you choose. Each gyro block remembers how much it had to steer to stay straight, separately for forwards and backwards, so the next one at the same speed starts closer to straight. A drive that wobbled a lot, for example because the robot bumped into something, is not remembered. This memory is lost when the micro:bit restarts. The gyro blocks always run the motors as if the speed were between 15 and 20, where the motors respond best to the corrections, and change the time so they cover the same distance as the timed blocks at your speed. So at speeds above 20 they drive more slowly than the timed blocks, and below 15 faster. If the micro:bit is not in a Roversa, or in the simulator, the gyro blocks drive by time like the blocks above.

```block
roversa.forwardGyro()
```
*Drives forward one step in a straight line using the gyro, then stops*
```block
roversa.backwardGyro()
```
*Drives backward one step in a straight line using the gyro, then stops*
```block
roversa.driveForwardsGyro(300)
```
*Drives forwards the requested distance in a straight line using the gyro, then stops*
```block
roversa.driveBackwardsGyro(300)
```
*Drives backwards the requested distance in a straight line using the gyro, then stops*
```block
roversa.turnRightGyro(90)
```
*Turns right the requested degrees, measured with the gyro, then stops*
```block
roversa.turnLeftGyro(90)
```
*Turns left the requested degrees, measured with the gyro, then stops*
```block
roversa.autoCalibrateGyro()
```
*Measures the gyro and makes a few short moves to learn how the robot drives and turns*
```block
roversa.lockHeading()
```
*Keeps the direction the robot faces now as straight for the gyro blocks that follow*
```block
roversa.resetHeading()
```
*Forgets the locked heading*
```block
roversa.calibrateGyro()
```
*Measures the gyro while the robot is held still, about 1.5 seconds*
```block
roversa.gyroFound()
```
*True when the gyro answers*

## Testing

[test.ts](test.ts) is a short example program that uses the gyro blocks from the Roversa buttons: Menu auto calibrates, Play drives a square with the heading locked, and the arrow buttons drive one step or turn 90 degrees. It also runs in the simulator.

The diagnostics used to develop and tune the extension are in [diagnostics/gyro-tests.ts](diagnostics/gyro-tests.ts). They cover every block, in six groups: automatic checks on the calibration values, and manual groups that drive a real Roversa and log the gyro drives and turns with the datalogger. How to run each group and its pass and fail criteria are in the comment block at the top of that file. They are not part of the extension: build them with `make diag` (below).

## Developing locally

You can build and flash the example or the diagnostics without the MakeCode editor, using the `pxt` command line and Node.js.

Setup, once:

```
npm install -g pxt
pxt target microbit
pxt install
```

Then, with the micro:bit plugged in:

- `make` saves the data on the micro:bit to `logs/` (flashing wipes it), builds the extension with `test.ts`, and flashes it.
- `make diag` does the same with the diagnostics, `diagnostics/gyro-tests.ts`, in place of `test.ts`.
- `make data` prints the table in `MY_DATA.HTM` and keeps a copy in `logs/`.
- `make build` only builds, into `built/binary.hex`.

## Acknowledgements

Roversa's servo handling started from Kitronik's
[Servo:Lite](https://makecode.microbit.org/pkg/kitronikltd/pxt-kitronik-servo-lite)
extension, and its button handling from SparkFun's
[gamer:bit](https://makecode.microbit.org/pkg/sparkfun/pxt-gamer-bit) extension. Both
are MIT licensed, and both copyright notices are kept in [LICENSE](LICENSE).

## License

MIT, see [LICENSE](LICENSE).

## Supported targets

* for PXT/microbit
(The metadata above is needed for package search.)
