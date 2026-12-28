/**
 * The buttons on Roversa
 */
//%
enum RoversaButton {
    //% block="Menu"
    Menu = DAL.MICROBIT_ID_IO_P8,
    //% block="Play"
    Play = DAL.MICROBIT_ID_IO_P5,
    //% block="Stop"
    Stop = DAL.MICROBIT_ID_IO_P9,
    //% block="Forward"
    Forward = DAL.MICROBIT_ID_IO_P13,
    //% block="Backward"
    Backward = DAL.MICROBIT_ID_IO_P14,
    //% block="Right Turn"
    RightTurn = DAL.MICROBIT_ID_IO_P15,
    //% block="Left Turn"
    LeftTurn = DAL.MICROBIT_ID_IO_P16,
}

/**
 * The event raised by the Roversa pins
 */
//%
enum RoversaEvent {
    //% block="click"
    Click = DAL.MICROBIT_BUTTON_EVT_CLICK,
    //% block="down"
    Down = DAL.MICROBIT_BUTTON_EVT_DOWN,
    //% block="up"
    Up = DAL.MICROBIT_BUTTON_EVT_UP,
}

/**
 * Which driving direction a steer trim applies to.
 * Roversa is not symmetrical, so forward and backward need different corrections.
 */
//%
enum RoversaDirection {
    //% block="forward"
    Forward,
    //% block="backward"
    Backward,
    //% block="both"
    Both,
}

/**
 * Blocks for driving the Roversa robot
 */
//% weight=100 color=#d55e00 icon="" block="Roversa"
//% groups="['Buttons', 'Basic', 'Advanced', 'Gyro', 'Steering calibration', 'Distance calibration', 'Turn calibration']"
namespace roversa {
    /**
     * **********************************************************************************************************************************************
     * micro:bit roversa
     ************************************************************************************************************************************************/

    /* Some parameters used for controlling the turn and length of the roversa robot */
    const milliSecInASecond = 1000
    let numberOfDegreesPerSec = 200
    /* Distance in mm that "drive forward" and "drive backward" move. 150 matches one square on the Roversa mat. */
    let stepSize = 150
    /* Calibrated time to drive one step. Stored as a time rather than a speed so that
       "set step size" and "calibrate ms needed to move one step" work in either order. */
    let msPerStep = 1500

    /* How long to drive to cover mm, scaled from the time for one step. */
    function msForDistance(mm: number): number {
        return (mm * msPerStep) / stepSize;
    }

    /* Continuous-rotation servos: 90 is stopped, full speed is +/-90 from neutral.
       speedPercent caps movement at a percentage of full speed for reliable motion on cheap motors. */
    let speedPercent = 80

    /* Steer trim to correct drift. Range -50..50.
       Positive slows the right wheel, negative slows the left wheel.
       Roversa is not symmetrical (the caster trails when pushed but wanders when pulled,
       and the servos rarely match in both rotation directions), so forward and backward
       keep their own correction. */
    let steerTrimForward = 0
    let steerTrimBackward = 0

    function clamp(value: number, low: number, high: number): number {
        if (value < low) return low;
        if (value > high) return high;
        return value;
    }

    /**
     * The single point where the servos are driven.
     * left / right are signed wheel speeds from -100 (full backward) to 100 (full forward).
     * The motors are mirrored, so forward is 90+ on P1 and 90- on P2.
     * speedPercent caps the top speed of both wheels together.
     */
    function setMotors(left: number, right: number): void {
        left = clamp(left, -100, 100);
        right = clamp(right, -100, 100);
        // (left/100) * (speedPercent/100) * 90, combined to keep the integer maths tidy
        let p1 = 90 + (90 * left * speedPercent) / 10000;
        let p2 = 90 - (90 * right * speedPercent) / 10000;
        pins.servoWritePin(AnalogPin.P1, p1);
        pins.servoWritePin(AnalogPin.P2, p2);
    }

    /**
     * Drive both wheels in a straight line, applying the steer trim for that direction.
     * dir is 1 for forwards, -1 for backwards.
     * A positive trim slows the right wheel, a negative one slows the left wheel.
     */
    function driveStraight(dir: number): void {
        let trim = dir > 0 ? steerTrimForward : steerTrimBackward;
        let left = 100;
        let right = 100;
        if (trim > 0) {
            right = 100 - 2 * trim;   // slow the right wheel
        } else if (trim < 0) {
            left = 100 + 2 * trim;    // slow the left wheel
        }
        setMotors(dir * left, dir * right);
    }

    /**
     * Spin the robot on the spot.
     * dir is 1 to spin right, -1 to spin left.
     */
    function spin(dir: number): void {
        setMotors(dir * 100, -dir * 100);
    }

    /**
     *
     */
    let initialized = false;
    function init() {
        if (initialized) return;
        pins.pushButton(DigitalPin.P5)
        pins.pushButton(DigitalPin.P8)
        pins.pushButton(DigitalPin.P9)
        pins.pushButton(DigitalPin.P13)
        pins.pushButton(DigitalPin.P14)
        pins.pushButton(DigitalPin.P15)
        pins.pushButton(DigitalPin.P16)
        initialized = true;
    }

    /**
     * Determines if a button is pressed
     * @param button the pin that acts as a button
     */
    //% blockId=roversa_ispressed block="Roversa button %button|is pressed"
    //% group="Buttons" weight=91
    //% button.fieldEditor="gridpicker" button.fieldOptions.columns=3
    export function isPressed(button: RoversaButton): boolean {
        const pin = <DigitalPin><number>button;
        pins.setPull(pin, PinPullMode.PullUp);
        return pins.digitalReadPin(<DigitalPin><number>button) == 0;
    }

    /**
     * Registers code to run when a Roversa button is detected.
     */
    //% blockId=roversa_onevent block="Roversa button on %button|%event"
    //% group="Buttons" weight=90
    //% button.fieldEditor="gridpicker" button.fieldOptions.columns=3
    //% event.fieldEditor="gridpicker" event.fieldOptions.columns=3
    export function onEvent(button: RoversaButton, event: RoversaEvent, handler: Action) {
        init();
        control.onEvent(<number>button, <number>event, handler); // register handler
    }

    /**
     * Drives forward one step and then stops.
     * The step size is 150mm (one square on the Roversa mat) unless changed with "set step size".
     */
    //% blockId=roversa_servos_forward
    //% group="Basic" weight=87
    //% block="drive forward"
    export function forward(): void {
        driveStraight(1);
        basic.pause(msPerStep);
        stop();
    }

    /**
     * Drives backward one step and then stops.
     * The step size is 150mm (one square on the Roversa mat) unless changed with "set step size".
     */
    //% blockId=roversa_servos_backward
    //% group="Basic" weight=86
    //% block="drive backward"
    export function backward(): void {
        driveStraight(-1);
        basic.pause(msPerStep);
        stop();
    }

    /**
    * Turns left. Call stop to stop
    */
    //% blockId=roversa_servos_left
    //% group="Basic" weight=85
    //% block="turn left"
    export function left(): void {
        spin(-1);
        // Default 90 degrees turn
        let timeToWait = (90 * milliSecInASecond) / numberOfDegreesPerSec;// calculation done this way round to avoid zero rounding
        basic.pause(timeToWait);
        stop();
    }

    /**
     * Turns right. Call stop to stop
     */
    //% blockId=roversa_servos_right
    //% group="Basic" weight=84
    //% block="turn right"
    export function right(): void {
        spin(1);
        // Default 90 degrees turn
        let timeToWait = (90 * milliSecInASecond) / numberOfDegreesPerSec;// calculation done this way round to avoid zero rounding
        basic.pause(timeToWait);
        stop();
    }

    /**
     * Drives forwards the requested distance (in millimeters) and then stops
     * @param howFar distance to move
     */
    //% blockId=roversa_drive_forwards
    //% group="Advanced" weight=81
    //% block="drive forwards %howFar|mm"
    export function driveForwards(howFar: number): void {
        let timeToWait = msForDistance(howFar);
        driveStraight(1);
        basic.pause(timeToWait);
        stop();
    }

    /**
     * Drives backwards the requested distance (in millimeters) and then stops
     * @param howFar distance to move
     */
    //% blockId=roversa_drive_backwards
    //% group="Advanced" weight=80
    //% block="drive backwards %howFar|mm"
    export function driveBackwards(howFar: number): void {
        let timeToWait = msForDistance(howFar);
        driveStraight(-1);
        basic.pause(timeToWait);
        stop();
    }

    /**
     * Turns right through the requested degrees and then stops
     * needs NumberOfDegreesPerSec tuned to make accurate, as it uses
     * a simple turn, wait, stop method.
     * @param deg how far to turn, eg: 90
     */
    //% blockId=roversa_turn_right
    //% group="Advanced" weight=79
    //% block="turn right %deg|degrees"
    export function turnRight(deg: number): void {
        let timeToWait = (deg * milliSecInASecond) / Math.max(1, numberOfDegreesPerSec);// calculation done this way round to avoid zero rounding
        spin(1);
        basic.pause(timeToWait);
        stop();
    }

    /**
    * Turns left through the requested degrees and then stops
    * needs NumberOfDegreesPerSec tuned to make accurate, as it uses
    * a simple turn, wait, stop method.
    * @param deg how far to turn, eg: 90
    */
    //% blockId=roversa_turn_left
    //% group="Advanced" weight=78
    //% block="turn left %deg|degrees"
    export function turnLeft(deg: number): void {
        let timeToWait = (deg * milliSecInASecond) / Math.max(1, numberOfDegreesPerSec);// calculation done this way round to avoid zero rounding
        spin(-1);
        basic.pause(timeToWait);
        stop()
    }

    /**
     * Stop for 360 servos.
     * rather than write 90, which may not stop the servo moving if it is out of trim
     * this stops sending servo pulses, which has the same effect.
     * On a normal servo this will stop the servo where it is, rather than return it to neutral position.
     * It will also not provide any holding force.
     */
    //% blockId=roversa_servos_stop
    //% group="Advanced" weight=77
    //% block="stop || for %pause_seconds s"
    //% pause_seconds.min=0 pause_seconds.max=11 pause_seconds.defl=0.5
    export function stop(pause_seconds:number=0.5): void {
        pins.analogWritePin(AnalogPin.P1, 0);
        pins.analogWritePin(AnalogPin.P2, 0);
        basic.pause(pause_seconds*1000)
    }

    /**
     * Set how fast the robot drives, as a percentage of full speed.
     * Lower values give more reliable movement on cheaper motors.
     * @param percent eg: 70
     */
    //% blockId=roversa_set_speed
    //% group="Steering calibration" weight=76
    //% block="set speed to %percent|\\%"
    //% percent.min=0 percent.max=100 percent.defl=70
    export function setSpeed(percent: number): void {
        speedPercent = clamp(percent, 0, 100);
    }

    /**
     * The current speed, as a percentage of full speed.
     */
    //% blockId=roversa_get_speed
    //% group="Steering calibration" weight=75
    //% block="speed (\\%)"
    export function speed(): number {
        return speedPercent;
    }

    /**
     * Correct drift so the robot drives in a straight line.
     * A positive value slows the right wheel, a negative value slows the left wheel.
     * Roversa often needs a different correction going forward than when going backward, so you
     * can set each one separately. With no direction chosen this sets both at once,
     * which means a plain "set steer trim" placed after a forward- or backward-only one
     * will overwrite it.
     * @param amount how much to correct, -50 to 50, eg: 0
     * @param direction which way of driving this correction applies to
     */
    //% blockId=roversa_set_steer_trim
    //% group="Steering calibration" weight=74
    //% block="set steer trim to %amount || for %direction"
    //% amount.min=-50 amount.max=50 amount.defl=0
    //% direction.defl=RoversaDirection.Both
    export function setSteerTrim(amount: number, direction: RoversaDirection = RoversaDirection.Both): void {
        const trim = clamp(amount, -50, 50);
        if (direction == RoversaDirection.Forward) {
            steerTrimForward = trim;
        } else if (direction == RoversaDirection.Backward) {
            steerTrimBackward = trim;
        } else {
            steerTrimForward = trim;
            steerTrimBackward = trim;
        }
    }


    /**
     * The current steer trim, -50 to 50.
     * Reports the forward correction unless you pick backward.
     * @param direction which way of driving to report, eg: RoversaDirection.Forward
     */
    //% blockId=roversa_get_steer_trim
    //% group="Steering calibration" weight=73
    //% block="steer trim || for %direction"
    //% direction.defl=RoversaDirection.Forward
    export function steerTrimValue(direction: RoversaDirection = RoversaDirection.Forward): number {
        return direction == RoversaDirection.Backward ? steerTrimBackward : steerTrimForward;
    }

    /**
     * Test block: drive straight forwards for a number of milliseconds, then stop.
     * @param milliseconds how long to drive, eg: 1000
     */
    //% blockId=roversa_drive_for_seconds
    //% group="Distance calibration" weight=70
    //% block="test: drive forward for %milliseconds|ms"
    //% milliseconds.min=0 milliseconds.defl=1000
    export function driveForwardForMilliseconds(milliseconds: number): void {
        driveStraight(1);
        basic.pause(milliseconds);
        stop();
    }

    /**
     * Test block: drive straight backwards for a number of milliseconds, then stop.
     * Use this to check the backward steer trim over a long straight run.
     * @param milliseconds how long to drive, eg: 1000
     */
    //% blockId=roversa_drive_back_for_seconds
    //% group="Distance calibration" weight=69
    //% block="test: drive backward for %milliseconds|ms"
    //% milliseconds.min=0 milliseconds.defl=1000
    export function driveBackwardForMilliseconds(milliseconds: number): void {
        driveStraight(-1);
        basic.pause(milliseconds);
        stop();
    }

    /**
     * Allows the setting of roversa forward / backward distance.
     * This allows tuning for the move x distance commands.
     * Deprecated: use "calibrate ms needed to move one step" instead.
     * @param distPerSec : How many mm per second the robot does.
     */
    //% blockId=roversa_set_movement_speed_param
    //% group="Distance calibration" weight=60 deprecated=true
    //% block="calibrate drive amount to %distPerSec|mm per second"
    export function setDistancePerSecond(distPerSec: number): void {
        msPerStep = stepSize * milliSecInASecond / Math.max(1, distPerSec)
    }

    /**
     * Set how far one step is, in millimeters.
     * "drive forward" and "drive backward" move this far.
     * The default is 150mm, one square on the Roversa mat. Change it to match your own mat.
     * @param mm the length of one step in millimeters, eg: 150
     */
    //% blockId=roversa_set_step_size
    //% group="Distance calibration" weight=72
    //% block="set step size to %mm|mm"
    //% mm.min=1 mm.defl=150
    export function setStepSize(mm: number): void {
        stepSize = Math.max(1, mm);
    }

    /**
     * The current step size, in millimeters.
     */
    //% blockId=roversa_get_step_size
    //% group="Distance calibration" weight=71
    //% block="step size (mm)"
    export function stepSizeValue(): number {
        return stepSize;
    }

    /**
     * Allows the setting of roversa forward / backward distance.
     * This allows tuning the time it takes to move one step.
     * @param milliseconds : How many milliseconds it takes to move one step.
     */
    //% blockId=roversa_set_movement_time_param
    //% group="Distance calibration" weight=68
    //% block="calibrate %milliseconds|ms needed to move one step"
    //% milliseconds.min=1 milliseconds.defl=1000
    export function setMovementTime(milliseconds: number): void {
        msPerStep = Math.max(1, milliseconds)
    }

    /**
     * Test block: spin right on the spot for a number of milliseconds, then stop.
     * Use this to calibrate turning: run it, modify the milliseconds until it turns 360 degrees,
     * (or you see a full turn), write down the milliseconds, then feed into "calibrate ms needed for a full turn".
     * @param milliseconds how long to turn, eg: 1000
     */
    //% blockId=roversa_turn_for_seconds
    //% group="Turn calibration" weight=67
    //% block="test: turn right for %milliseconds|ms"
    //% milliseconds.min=0 milliseconds.defl=1000
    export function turnRightForMilliseconds(milliseconds: number): void {
        spin(1);
        basic.pause(milliseconds);
        stop();
    }

    /**
     * Allows the setting the time it takes to turn 360 degrees.
     * This allows tuning for the turn x degrees commands
     * @param milliseconds : How many milliseconds it takes to turn 360 degrees.
     */
    //% blockId=roversa_set_turn_time_param
    //% group="Turn calibration" weight=66
    //% block="calibrate %milliseconds|ms needed for a full turn"
    //% milliseconds.min=1 milliseconds.defl=2000
    export function setTurnTime(milliseconds: number): void {
        numberOfDegreesPerSec = 360 * milliSecInASecond /  Math.max(1, milliseconds)
    }

    /**
     * **********************************************************************************************************************************************
     * Gyro straight-drive
     *
     * Ported from the standalone firmware's heading hold (forwardStraight() in
     * roversa-firmware's Roversa.cpp, 3.2.x): same LSM6 set-up, same gains, same
     * yaw-sign detection. Decided and measured on 2.1.4 boards in the Phase 0 spike
     * (research/phase0-native-spike, SPIKE.md). Differences from the firmware:
     *   - The loop is paced against a deadline and integrates the MEASURED time
     *     step: basic.pause(20) lands on a 4 ms scheduler grid and gave 24 ms loops.
     *   - Heading is held per block: each drive keeps the heading it started with.
     *   - The servos stop getting faster at about 300 us from stop (measured with
     *     the gyro on a 2.1.4 robot, test.ts group F test 2), so the default 80%
     *     (800 us) and even 50% are flat out, where a correction changes nothing.
     *     The gyro blocks drive at most 200 us from stop, mid-way up the useful
     *     range, and stretch the drive time by the measured curve to cover the
     *     same distance. The correction speeds up the slow wheel up to 300 us and
     *     slows the fast one for the rest.
     *   - Gyro turns (turnGyro) follow the firmware's spinTo(); see there.
     *   - Each block holds its own starting heading, unless "lock heading" keeps
     *     one for the whole sequence (headingNow / headingTarget).
     *   - No bump detection yet.
     * Without a gyro (micro:bit not in a Roversa, a board without one, or the
     * simulator) the gyro blocks drive exactly like their timed counterparts.
     ************************************************************************************************************************************************/

    const GYRO_ADDR_B = 0x6B          // SA0 = VDD, the Roversa default
    const GYRO_ADDR_A = 0x6A          // SA0 = GND
    const GYRO_WHO_AM_I = 0x0F
    const GYRO_CTRL1_XL = 0x10
    const GYRO_CTRL2_G = 0x11
    const GYRO_CTRL3_C = 0x12
    const GYRO_OUTZ_L_G = 0x26
    const GYRO_OUTZ_L_A = 0x2C
    const GYRO_DPS_PER_LSB = 0.0175   // +/-500 dps
    const ACCEL_HALF_G_LSB = 8192     // +/-2 g
    const GYRO_MOVED_SPREAD = 400     // LSB between min and max: the robot moved

    const GYRO_LOOP_US = 20000        // 50 Hz, like the firmware
    // Gains, in firmware units (% of its 800 us servo swing, added to both wheels):
    //   rate     per dps of yaw rate (damping)
    //   heading  per degree off the starting heading
    //   integral per degree * second
    // The firmware's are 1.0, 3.0 and 0.3, at 400 us where the servos are flat out
    // and a correction barely changes their speed. At 200 us the servos respond
    // much more, and 1.0 on the rate made robot B shake: the rate is noisy while
    // driving (sd about 2.7 dps) and the servos lag, so the damping is lower and
    // the rate is smoothed. The integral is higher: 0.3 took about 10 s to remove
    // the steady heading error (2.5-4 degrees on robot B), 1.0 takes about 2 s.
    // Backwards has its own, softer set: the caster then leads, which is unstable
    // like pushing a cart backwards, and at 150 us robot B wobbled (rate spread
    // about 40 dps) with the forward set. The firmware also pulls about half as
    // hard backwards (heading 1.5). Index 0 is forwards, 1 backwards.
    // setGyroGains() changes them for testing.
    let gyroKpRate = [0.4, 0.4]
    let gyroKpHeading = [3.0, 1.5]
    let gyroKiHeading = [1.0, 0.5]
    const RATE_SMOOTHING = 0.5        // share of each new rate reading in the smoothed rate
    // Gyro readings per 20 ms loop. The gyro measures at 416 Hz, so a jolt shorter
    // than the loop (a rough start) can fall between two readings once every 20 ms
    // and never reach the heading; 5 readings, 4 ms apart, catch it.
    // setGyroSampling() changes it for testing (1 is how it was).
    let gyroSubsamples = 5
    // The wheels speed up over this many ms at the start of a gyro drive, from
    // SERVO_FLOOR_US, instead of jumping to full speed. setGyroRamp() changes it.
    let gyroRampMs = 300
    // A drive whose yaw rate spread over the second half is above this, dps,
    // was disturbed. Normal drives on robots B and Estrella: 1.5-6. Estrella
    // caught on an obstacle: 10.6.
    const LEARN_MAX_RATE_SD = 8
    // One firmware unit on both wheels is 8 us each way: 16 us of difference.
    const US_PER_CORRECTION = 16
    const MAX_DIFFERENCE_US = 720     // firmware ceiling: 45% each way
    const SERVO_KNEE_US = 300         // past this the servos barely get faster
    const SERVO_FLOOR_US = 80         // below this some servos stop (robot B's curve)
    const GYRO_MAX_BASE_US = 200      // gyro drive base speed, mid-way up the useful range
    // Slowest gyro drive base speed. At 100 us robot B shook in most runs, even
    // with the slower wheel kept above SERVO_FLOOR_US: near the servos' dead band
    // their speed jumps with the pulse, so the loop overreacts. 150 us was steady.
    const GYRO_MIN_BASE_US = 150
    // Speed against pulse width from stop, % of top speed: mean of both wheels in both
    // directions on one 2.1.4 robot (Dec 2026). Used only to stretch the gyro drives.
    const SERVO_CURVE_US = [0, 75, 100, 150, 200, 250, 300, 350, 400, 800]
    const SERVO_CURVE_PCT = [0, 44, 51, 65, 79, 87, 94.5, 96.6, 97.2, 100]

    let gyroState = 0                 // 0 not looked for yet, 1 found, -1 not found
    let gyroAddr = 0
    let gyroBias = 0                  // raw Z offset in LSB
    let gyroCalibrated = false
    let yawSign = 1                   // -1 when the gyro is mounted upside down (2.1.6)
    let yawSignDetected = false

    // Off only for testing: the gyro drive then measures without correcting,
    // to compare against the same drive with correction (test.ts group F).
    let gyroCorrectionOn = true

    // Numbers from the last gyro drive, for gyroReport() and gyroLastDrive().
    let lastLoops = 0
    let lastPeriodUs = 0
    let lastHeading = 0
    let lastMaxHeading = 0
    let lastSteadyHeading = 0
    let lastSteadyDifference = 0
    let lastMaxDifference = 0
    let lastSideMm = 0
    let lastBaseUs = 0
    let lastStartUs = 0
    let lastRateSd = 0
    let lastJoltHeading = 0

    // The mean correction over the second half of the last drive in each
    // direction (0 forwards, 1 backwards), in firmware units, and the base wheel
    // speeds it was learned at. The next drive in that direction at the same
    // speeds starts its integral there, so it does not have to learn the wheels'
    // difference again (the firmware hands its learned bias over the same way).
    // RAM only: a reset starts from 0.
    let learnedCorrection = [0, 0]
    let learnedLeftUs = [-1, -1]
    let learnedRightUs = [-1, -1]

    /* Speed at a pulse offset from stop, % of top speed, from SERVO_CURVE. */
    function servoSpeedPercent(offsetUs: number): number {
        const n = SERVO_CURVE_US.length
        if (offsetUs >= SERVO_CURVE_US[n - 1]) return SERVO_CURVE_PCT[n - 1]
        for (let i = 1; i < n; i++) {
            if (offsetUs <= SERVO_CURVE_US[i]) {
                const x0 = SERVO_CURVE_US[i - 1]
                const y0 = SERVO_CURVE_PCT[i - 1]
                return y0 + (SERVO_CURVE_PCT[i] - y0) * (offsetUs - x0) / (SERVO_CURVE_US[i] - x0)
            }
        }
        return 0
    }

    function gyroWrite(reg: number, value: number): boolean {
        const b = pins.createBuffer(2)
        b.setNumber(NumberFormat.UInt8LE, 0, reg)
        b.setNumber(NumberFormat.UInt8LE, 1, value)
        return pins.i2cWriteBuffer(gyroAddr, b, false) == 0
    }

    function gyroRead(address: number, reg: number, count: number): Buffer {
        const r = pins.createBuffer(1)
        r.setNumber(NumberFormat.UInt8LE, 0, reg)
        pins.i2cWriteBuffer(address, r, true)
        return pins.i2cReadBuffer(address, count, false)
    }

    function gyroRawZ(): number {
        return gyroRead(gyroAddr, GYRO_OUTZ_L_G, 2).getNumber(NumberFormat.Int16LE, 0)
    }

    /* Yaw rate in degrees per second, counter-clockwise (left) positive. */
    function yawRate(): number {
        return (gyroRawZ() - gyroBias) * yawSign * GYRO_DPS_PER_LSB
    }

    /* Look for the LSM6 and configure it like the firmware: 416 Hz, +/-500 dps. */
    function gyroFind(): boolean {
        gyroState = -1
        gyroAddr = 0
        const addresses = [GYRO_ADDR_B, GYRO_ADDR_A]
        for (let i = 0; i < addresses.length; i++) {
            const id = gyroRead(addresses[i], GYRO_WHO_AM_I, 1).getNumber(NumberFormat.UInt8LE, 0)
            if (id == 0x6A || id == 0x6C) {   // LSM6DS3TR-C or LSM6DSO
                gyroAddr = addresses[i]
                break
            }
        }
        if (gyroAddr == 0) return false
        gyroWrite(GYRO_CTRL3_C, 0x44)        // BDU, register auto-increment
        gyroWrite(GYRO_CTRL2_G, 0x64)        // 416 Hz, +/-500 dps
        basic.pause(20)                      // a few output periods before valid samples
        if (gyroRead(gyroAddr, GYRO_CTRL2_G, 1).getNumber(NumberFormat.UInt8LE, 0) != 0x64) {
            gyroAddr = 0
            return false
        }
        detectYawSign()
        gyroState = 1
        return true
    }

    /* Boards 2.1.6 mount the gyro upside down, which flips the yaw sign. Like the
       firmware, read gravity on the accelerometer's Z axis: positive is face up.
       If the robot is tilted or held, keep the sign found before (face up at first). */
    function detectYawSign(): void {
        const previous = gyroRead(gyroAddr, GYRO_CTRL1_XL, 1).getNumber(NumberFormat.UInt8LE, 0)
        if (!gyroWrite(GYRO_CTRL1_XL, 0x40)) return   // 104 Hz, +/-2 g
        basic.pause(50)
        let sum = 0
        for (let i = 0; i < 16; i++) {
            sum += gyroRead(gyroAddr, GYRO_OUTZ_L_A, 2).getNumber(NumberFormat.Int16LE, 0)
            basic.pause(10)
        }
        gyroWrite(GYRO_CTRL1_XL, previous)            // accelerometer back off
        const z = sum / 16
        if (z > ACCEL_HALF_G_LSB) {
            yawSign = 1
            yawSignDetected = true
        } else if (z < -ACCEL_HALF_G_LSB) {
            yawSign = -1
            yawSignDetected = true
        }
    }

    /* Measure the gyro's resting offset. The robot must be still. Returns false
       if it moved during the measurement. */
    function measureGyroBias(durationMs: number): boolean {
        let sum = 0
        let count = 0
        let low = 100000
        let high = -100000
        const end = input.runningTime() + durationMs
        while (input.runningTime() < end) {
            const z = gyroRawZ()
            sum += z
            count++
            if (z < low) low = z
            if (z > high) high = z
            basic.pause(3)
        }
        if (count == 0) return false
        gyroBias = sum / count
        return high - low <= GYRO_MOVED_SPREAD
    }

    /* Find and calibrate the gyro the first time it is needed. */
    function gyroReady(): boolean {
        if (gyroState == 0) gyroFind()
        if (gyroState != 1) return false
        if (!gyroCalibrated) calibrate(500)
        return true
    }

    function calibrate(durationMs: number): void {
        gyroBusy = true
        if (!yawSignDetected) detectYawSign()
        // Up to three tries if the robot moved; then keep the last one.
        for (let attempt = 0; attempt < 3; attempt++) {
            if (measureGyroBias(durationMs)) break
        }
        gyroCalibrated = true
        gyroBusy = false
    }

    /* Split a wheel difference of m us (m >= 0) between speeding up the faster
       wheel (offset fast) and slowing the slower one (offset slow): half each when
       both have room, keeping the faster one at or below SERVO_KNEE_US (past it
       the servos barely get faster) and the slower one at or above SERVO_FLOOR_US
       (below it some servos stop, then start with a jump: at 100 us robot B shook
       as the loop kept dropping a wheel in and out of that band). Only what still
       does not fit takes the slower wheel below the floor, never into reverse.
       Returns [new fast, new slow]. */
    function splitDifference(m: number, fast: number, slow: number): number[] {
        const upRoom = Math.max(0, SERVO_KNEE_US - fast)
        const downRoom = Math.max(0, slow - SERVO_FLOOR_US)
        let up = Math.min(m / 2, upRoom)
        let down = Math.min(m - up, downRoom)
        up = Math.min(m - down, upRoom)
        down = m - up
        return [fast + up, Math.max(0, slow - down)]
    }

    /* Drive with the given wheel speeds, as pulse offsets in microseconds from
       stop, plus a correction: positive turns the robot right. dir is 1 forwards,
       -1 backwards. Neither wheel is ever pushed into reverse. */
    function setWheelsWithCorrection(dir: number, leftUs: number, rightUs: number, correctionUs: number): number {
        // Turning right means more left wheel relative to the right one going
        // forwards, and the opposite going backwards.
        let m = clamp(dir * correctionUs, -MAX_DIFFERENCE_US, MAX_DIFFERENCE_US)
        if (m > 0) {
            const wheels = splitDifference(m, leftUs, rightUs)
            leftUs = wheels[0]
            rightUs = wheels[1]
        } else if (m < 0) {
            const wheels = splitDifference(-m, rightUs, leftUs)
            rightUs = wheels[0]
            leftUs = wheels[1]
        }
        // The motors are mirrored: forward is above 1500 us on P1, below on P2.
        pins.servoSetPulse(AnalogPin.P1, 1500 + dir * leftUs)
        pins.servoSetPulse(AnalogPin.P2, 1500 - dir * rightUs)
        return Math.abs(m)
    }

    /* Wait until a time given by input.runningTimeMicros(). basic.pause wakes on
       a 4 ms grid, so pause until a few ms before, then wait the rest exactly. */
    function waitUntilMicros(deadline: number): void {
        let remaining = deadline - input.runningTimeMicros()
        if (remaining > 5000) basic.pause(Math.idiv(remaining - 5000, 1000))
        remaining = deadline - input.runningTimeMicros()
        if (remaining > 0) control.waitMicros(remaining)
    }

    /**
     * Drive straight for ms milliseconds, holding the heading the robot started
     * with. dir is 1 for forwards, -1 for backwards. The base wheel speeds are
     * the same as driveStraight's (speed and steer trim), so a step covers the
     * same distance as with the timed blocks.
     */
    function driveStraightGyro(dir: number, ms: number): void {
        if (!gyroReady()) {
            lastBaseUs = 0
            driveStraight(dir);
            basic.pause(ms);
            stop();
            return;
        }
        // With the heading locked, start from the error against the locked
        // heading; a large one (the robot was turned by hand or by a timed block)
        // is turned out on the spot first, so the drive doesn't start with a swerve.
        if (headingLocked) {
            const offBy = headingNow - headingTarget
            if (offBy > HEADING_TURN_FIRST_DEG) spinTurn(1, offBy)
            else if (offBy < -HEADING_TURN_FIRST_DEG) spinTurn(-1, -offBy)
        }
        gyroBusy = true
        const startError = headingLocked ? headingNow - headingTarget : 0
        let trim = dir > 0 ? steerTrimForward : steerTrimBackward;
        let left = 100;
        let right = 100;
        if (trim > 0) {
            right = 100 - 2 * trim;
        } else if (trim < 0) {
            left = 100 + 2 * trim;
        }
        // Same pulse widths as setMotors (1000 us is full speed at 100%), brought
        // into the servos' useful range (GYRO_MIN_BASE_US to GYRO_MAX_BASE_US),
        // keeping the trim's ratio. The drive then runs longer (or shorter) by how
        // much slower (or faster) that is, to cover the same distance.
        const topUs = speedPercent * 10
        let scale = 1
        if (topUs > GYRO_MAX_BASE_US) scale = GYRO_MAX_BASE_US / topUs
        else if (topUs > 0 && topUs < GYRO_MIN_BASE_US) scale = GYRO_MIN_BASE_US / topUs
        const leftUs = left * speedPercent / 10 * scale
        const rightUs = right * speedPercent / 10 * scale
        const slowdown = scale != 1 ? servoSpeedPercent(topUs) / Math.max(1, servoSpeedPercent(topUs * scale)) : 1
        ms = ms * slowdown

        // Degrees off the heading to hold, left positive: the locked heading, or
        // the one the drive started with.
        let heading = startError
        const side = dir > 0 ? 0 : 1
        const sameSpeeds = Math.abs(learnedLeftUs[side] - leftUs) < 1 && Math.abs(learnedRightUs[side] - rightUs) < 1
        const ki = Math.max(0.01, gyroKiHeading[side])
        const maxIntegral = MAX_DIFFERENCE_US / (US_PER_CORRECTION * ki)
        let integral = sameSpeeds ? clamp(learnedCorrection[side] / ki, -maxIntegral, maxIntegral) : 0
        lastStartUs = ki * integral * US_PER_CORRECTION
        let smoothRate = 0
        let maxDifference = 0
        let loops = 0
        // For the report: largest heading, and means over the second half of
        // the drive (steady state). sideMm estimates how far the robot ended
        // up from its starting line, left positive, from the calibrated speed.
        let maxHeading = 0
        let steadyHeadingSum = 0
        let steadyDifferenceSum = 0
        let steadyCount = 0
        let steadyRateSum = 0
        let steadyRateSquares = 0
        let sideMm = 0
        const mmPerSecond = stepSize * 1000 / msPerStep / slowdown
        // The ramp covers about half the distance it would at full speed: add that back.
        const rampMs = Math.max(0, gyroRampMs)
        ms += rampMs / 2
        const subsamples = Math.max(1, Math.round(gyroSubsamples))
        const subUs = Math.idiv(GYRO_LOOP_US, subsamples)
        let joltHeading = 0
        const start = input.runningTimeMicros()
        let last = start
        let deadline = start
        while (input.runningTimeMicros() - start < ms * 1000) {
            // Several readings through the loop; the heading adds up each one.
            const loopStart = last
            let rateSum = 0
            for (let k = 0; k < subsamples; k++) {
                if (k > 0) {
                    const wait = loopStart + k * subUs - input.runningTimeMicros()
                    if (wait > 0) control.waitMicros(wait)
                }
                const r = yawRate()
                const t = input.runningTimeMicros()
                heading += r * (t - last) / 1000000
                last = t
                rateSum += r
            }
            const rate = rateSum / subsamples
            const dt = (last - loopStart) / 1000000
            smoothRate += RATE_SMOOTHING * (rate - smoothRate)
            integral = clamp(integral + heading * dt, -maxIntegral, maxIntegral)
            let correction = gyroKpRate[side] * smoothRate + gyroKpHeading[side] * heading + ki * integral
            if (!gyroCorrectionOn) correction = 0
            // Soft start: both wheels from SERVO_FLOOR_US up to their speed.
            const elapsedMs = (last - start) / 1000
            let leftNow = leftUs
            let rightNow = rightUs
            if (elapsedMs < rampMs) {
                const f = elapsedMs / rampMs
                if (leftUs > SERVO_FLOOR_US) leftNow = SERVO_FLOOR_US + (leftUs - SERVO_FLOOR_US) * f
                if (rightUs > SERVO_FLOOR_US) rightNow = SERVO_FLOOR_US + (rightUs - SERVO_FLOOR_US) * f
            }
            if (elapsedMs < 500 && Math.abs(heading) > Math.abs(joltHeading)) joltHeading = heading
            const applied = setWheelsWithCorrection(dir, leftNow, rightNow, correction * US_PER_CORRECTION)
            if (applied > maxDifference) maxDifference = applied
            loops++

            if (Math.abs(heading) > Math.abs(maxHeading)) maxHeading = heading
            // Driving backwards, a left turn of the chassis moves it to the right.
            sideMm += dir * mmPerSecond * dt * Math.sin(heading * Math.PI / 180)
            if (input.runningTimeMicros() - start >= ms * 500) {
                steadyHeadingSum += heading
                steadyDifferenceSum += clamp(correction * US_PER_CORRECTION, -MAX_DIFFERENCE_US, MAX_DIFFERENCE_US)
                steadyRateSum += rate
                steadyRateSquares += rate * rate
                steadyCount++
            }

            deadline += GYRO_LOOP_US
            if (deadline < input.runningTimeMicros()) {
                deadline = input.runningTimeMicros()   // running late: don't try to catch up
            }
            waitUntilMicros(deadline)
        }
        lastLoops = loops
        lastPeriodUs = loops > 1 ? Math.idiv(last - start, loops - 1) : 0
        lastHeading = heading
        lastMaxHeading = maxHeading
        lastSteadyHeading = steadyCount > 0 ? steadyHeadingSum / steadyCount : 0
        lastSteadyDifference = steadyCount > 0 ? steadyDifferenceSum / steadyCount : 0
        lastMaxDifference = maxDifference
        lastSideMm = sideMm
        lastBaseUs = Math.max(leftUs, rightUs)
        lastJoltHeading = joltHeading
        lastRateSd = 0
        if (steadyCount > 1) {
            const meanRate = steadyRateSum / steadyCount
            lastRateSd = Math.sqrt(Math.max(0, steadyRateSquares / steadyCount - meanRate * meanRate))
        }
        // Keep the correction the drive settled on, if it was long enough to settle.
        // Once there is one for these speeds, skip a drive that wobbled (a bump,
        // the robot caught on something, a hand): its correction was spent on that,
        // not on the wheels, and would knock the next drive off line. A drive with
        // nothing learned yet is kept anyway: anything is closer than 0.
        const disturbed = lastRateSd > LEARN_MAX_RATE_SD
        // Nor from one that started off line: that correction went into pulling
        // back the error, not into the wheels (the firmware skips them too).
        const startedOff = Math.abs(startError) > LEARN_MAX_START_ERROR_DEG
        if (gyroCorrectionOn && steadyCount > 10 && !(sameSpeeds && disturbed) && !startedOff) {
            learnedCorrection[side] = lastSteadyDifference / US_PER_CORRECTION
            learnedLeftUs[side] = leftUs
            learnedRightUs[side] = rightUs
        }
        headingNow += heading - startError
        gyroBusy = false
        stop();
    }

    /**
     * Drives forward one step, using the gyro to keep a straight line, and then stops.
     * The first gyro block measures the gyro while the robot is still, so leave the
     * robot still for half a second before it. Without a gyro it drives like "drive forward".
     */
    //% blockId=roversa_gyro_forward
    //% group="Gyro" weight=65
    //% block="drive forward straight (gyro)"
    export function forwardGyro(): void {
        driveStraightGyro(1, msPerStep);
    }

    /**
     * Drives backward one step, using the gyro to keep a straight line, and then stops.
     * Without a gyro it drives like "drive backward".
     */
    //% blockId=roversa_gyro_backward
    //% group="Gyro" weight=64
    //% block="drive backward straight (gyro)"
    export function backwardGyro(): void {
        driveStraightGyro(-1, msPerStep);
    }

    /**
     * Drives forwards the requested distance (in millimeters), using the gyro to keep
     * a straight line, and then stops. Without a gyro it drives like "drive forwards".
     * @param howFar distance to move, eg: 300
     */
    //% blockId=roversa_gyro_drive_forwards
    //% group="Gyro" weight=63
    //% block="drive forwards %howFar|mm straight (gyro)"
    export function driveForwardsGyro(howFar: number): void {
        driveStraightGyro(1, msForDistance(howFar));
    }

    /**
     * Drives backwards the requested distance (in millimeters), using the gyro to keep
     * a straight line, and then stops. Without a gyro it drives like "drive backwards".
     * @param howFar distance to move, eg: 300
     */
    //% blockId=roversa_gyro_drive_backwards
    //% group="Gyro" weight=62
    //% block="drive backwards %howFar|mm straight (gyro)"
    export function driveBackwardsGyro(howFar: number): void {
        driveStraightGyro(-1, msForDistance(howFar));
    }

    /* Heading kept across blocks ("lock heading" until "reset heading"). headingNow
       is the robot's heading since the lock, left positive: the gyro blocks add
       what they measure, and between them a background loop keeps adding the
       gyro, so turns by timed blocks or by hand count too. headingTarget is the
       heading to hold: 0 at the lock, moved by each gyro turn. Unlocked, each
       gyro block holds the heading it starts with, as before. */
    let headingLocked = false
    let headingNow = 0
    let headingTarget = 0
    let gyroBusy = false              // a gyro block is reading the gyro itself
    let trackerStarted = false
    // Standing still the gyro still reads a few hundredths of a dps after
    // calibration; below this the background loop counts nothing, so the
    // heading does not creep while the robot waits. Real turns are far faster.
    const TRACK_DEADBAND_DPS = 0.5
    // A drive that starts this far off the locked heading turns on the spot first.
    const HEADING_TURN_FIRST_DEG = 10
    // A drive that starts further off than this is not learned from.
    const LEARN_MAX_START_ERROR_DEG = 3

    function startTracker(): void {
        if (trackerStarted) return
        trackerStarted = true
        control.inBackground(function () {
            let last = input.runningTimeMicros()
            while (true) {
                basic.pause(10)
                const t = input.runningTimeMicros()
                if (headingLocked && !gyroBusy && gyroState == 1) {
                    let r = yawRate()
                    if (Math.abs(r) < TRACK_DEADBAND_DPS) r = 0
                    headingNow += r * (t - last) / 1000000
                }
                last = t
            }
        })
    }

    /* Gyro turns, ported from the firmware's spinTo() and sampledTurnLoop()
       (3.2.x). The robot spins on the spot until the gyro has measured the angle,
       slowing down for the last TURN_SLOW_ZONE degrees. It cuts the motors
       early by how far it coasted last time (learned per direction), keeps
       measuring while it coasts to a halt, then tops up with up to two slow
       nudges if it is still short. It never backs out of an overshoot (the
       firmware found that made turns worse). */
    const TURN_SLOW_ZONE = 25         // degrees before the target where it slows down
    const TURN_TOL_DEG = 2            // short by this much or less: done
    const TURN_MAX_NUDGES = 2
    const TURN_NUDGE_MS = 800
    const TURN_LOOP_US = 4000         // turns read the gyro every 4 ms
    const TURN_MAX_FAST_US = SERVO_KNEE_US
    const TURN_MIN_FAST_US = GYRO_MIN_BASE_US
    const TURN_MIN_SLOW_US = 110
    // Degrees the robot coasted after the motors were cut, learned from each
    // finished turn: 0 left, 1 right. RAM only. Starts at a typical coast so the
    // first turns don't overshoot by it: Estrella coasted about 4 degrees turning
    // left and 8 turning right, and its first turns, from 0, ended 4 and 7
    // degrees past.
    const TURN_FIRST_LEAD = 5
    let turnCoastLead = [TURN_FIRST_LEAD, TURN_FIRST_LEAD]
    // Degrees turned so far in the turn's direction, while a turn runs.
    let turnDone = 0
    let turnPeakRate = 0
    let turnCoast = 0

    // Numbers from the last gyro turn, for gyroLastTurn().
    let lastTurnTarget = 0
    let lastTurnDone = 0
    let lastTurnLead = 0
    let lastTurnCoast = 0
    let lastTurnNudges = 0
    let lastTurnPeak = 0
    let lastTurnMs = 0
    let lastTurnReached = 0
    let lastTurnFastUs = 0

    /* Both wheels at us from stop, spinning the robot: dir 1 right, -1 left. */
    function spinWheels(dir: number, us: number): void {
        // Right: left wheel forwards (above 1500 on P1), right wheel backwards
        // (above 1500 on P2, as the motors are mirrored).
        pins.servoSetPulse(AnalogPin.P1, 1500 + dir * us)
        pins.servoSetPulse(AnalogPin.P2, 1500 + dir * us)
    }

    /* Spin until turnDone is within lead of target degrees, or timeoutMs; then
       cut the motors and keep measuring through the coast. True if it got there. */
    function spinTo(target: number, dir: number, fastUs: number, slowUs: number,
        lead: number, timeoutMs: number): boolean {
        const begin = input.runningTimeMicros()
        let last = begin
        let reached = false
        while (true) {
            const r = yawRate()
            const t = input.runningTimeMicros()
            // Right turns lower the heading (left positive): count them up.
            turnDone += -dir * r * (t - last) / 1000000
            last = t
            if (Math.abs(r) > turnPeakRate) turnPeakRate = Math.abs(r)
            const remaining = target - turnDone
            if (remaining <= lead) {
                reached = true
                break
            }
            if (t - begin >= timeoutMs * 1000) break
            spinWheels(dir, remaining < TURN_SLOW_ZONE ? slowUs : fastUs)
            const wait = t + TURN_LOOP_US - input.runningTimeMicros()
            if (wait > 0) control.waitMicros(wait)
        }
        pins.analogWritePin(AnalogPin.P1, 0)
        pins.analogWritePin(AnalogPin.P2, 0)

        // Keep measuring through the coast until the robot is still: at least
        // 150 ms, done after 80 ms under 3 dps, at most 600 ms.
        const atCut = turnDone
        const cut = input.runningTimeMicros()
        last = cut
        let quietMs = 0
        while (true) {
            basic.pause(10)
            const r = yawRate()
            const t = input.runningTimeMicros()
            const dtMs = (t - last) / 1000
            turnDone += -dir * r * dtMs / 1000
            last = t
            quietMs = Math.abs(r) < 3 ? quietMs + dtMs : 0
            const sinceCut = (t - cut) / 1000
            if (sinceCut >= 150 && quietMs >= 80) break
            if (sinceCut >= 600) break
        }
        turnCoast = turnDone - atCut
        return reached
    }

    /* Turn deg degrees: dir 1 right, -1 left. Without a gyro, by time as before. */
    function turnGyro(dir: number, deg: number): void {
        if (deg <= 0) return
        if (!gyroReady()) {
            lastTurnFastUs = 0
            spin(dir)
            basic.pause((deg * milliSecInASecond) / Math.max(1, numberOfDegreesPerSec))
            stop()
            return
        }
        if (!headingLocked) {
            spinTurn(dir, deg)
            return
        }
        // Locked: aim at the locked heading turned by deg, so the turn also takes
        // out whatever the last moves left over (the firmware does the same).
        headingTarget -= dir * deg
        const needed = dir * (headingNow - headingTarget)
        if (needed > TURN_TOL_DEG) spinTurn(dir, needed)
        else if (needed < -TURN_TOL_DEG) spinTurn(-dir, -needed)   // already past
    }

    /* Spin deg degrees on the spot (dir 1 right, -1 left), measured by the gyro. */
    function spinTurn(dir: number, deg: number): void {
        gyroBusy = true
        const side = dir > 0 ? 1 : 0
        // Fast enough to turn briskly, never past the knee where the servos stop
        // getting faster; "set speed" still slows it down, to TURN_MIN_FAST_US.
        const fastUs = clamp(speedPercent * 10, TURN_MIN_FAST_US, TURN_MAX_FAST_US)
        const slowUs = Math.max(TURN_MIN_SLOW_US, fastUs / 2)
        // Three times the calibrated time for this angle, and at least 2 s.
        const timeoutMs = Math.max(2000, 3 * deg * milliSecInASecond / Math.max(1, numberOfDegreesPerSec))
        const lead = turnCoastLead[side]
        const start = input.runningTimeMicros()
        turnDone = 0
        turnPeakRate = 0
        const ok = spinTo(deg, dir, fastUs, slowUs, lead, timeoutMs)
        // Learn the coast from a turn that finished normally.
        if (ok) turnCoastLead[side] = clamp(0.5 * lead + 0.5 * turnCoast, 0, 20)
        const coast = turnCoast
        let nudges = 0
        while (nudges < TURN_MAX_NUDGES && deg - turnDone > TURN_TOL_DEG) {
            spinTo(deg, dir, slowUs, slowUs, 0, TURN_NUDGE_MS)
            nudges++
        }
        lastTurnTarget = deg
        lastTurnDone = turnDone
        lastTurnLead = lead
        lastTurnCoast = coast
        lastTurnNudges = nudges
        lastTurnPeak = turnPeakRate
        lastTurnMs = Math.idiv(input.runningTimeMicros() - start, 1000)
        lastTurnReached = ok ? 1 : 0
        lastTurnFastUs = fastUs
        headingNow -= dir * turnDone
        gyroBusy = false
        stop()
    }

    /**
     * Turns right through the requested degrees, measuring the turn with the gyro,
     * and then stops. It does not need "calibrate ms needed for a full turn".
     * Without a gyro it turns by time like "turn right".
     * @param deg how far to turn, eg: 90
     */
    //% blockId=roversa_gyro_turn_right
    //% group="Gyro" weight=61
    //% block="turn right %deg|degrees (gyro)"
    //% deg.min=0 deg.max=360 deg.defl=90
    export function turnRightGyro(deg: number): void {
        turnGyro(1, deg)
    }

    /**
     * Turns left through the requested degrees, measuring the turn with the gyro,
     * and then stops. It does not need "calibrate ms needed for a full turn".
     * Without a gyro it turns by time like "turn left".
     * @param deg how far to turn, eg: 90
     */
    //% blockId=roversa_gyro_turn_left
    //% group="Gyro" weight=60
    //% block="turn left %deg|degrees (gyro)"
    //% deg.min=0 deg.max=360 deg.defl=90
    export function turnLeftGyro(deg: number): void {
        turnGyro(-1, deg)
    }

    /**
     * One number from the last gyro turn, for testing (test.ts group F). Not a block.
     *   0 degrees asked for       1 degrees turned, by the gyro (after the coast)
     *   2 coast lead used, degrees (motors cut this much early)
     *   3 coast measured on the main spin, degrees
     *   4 slow nudges after the main spin
     *   5 peak yaw rate, dps      6 time, ms
     *   7 1 if the main spin got there, 0 if it timed out
     *   8 fast spin speed, us from stop (0: no gyro, turned by time)
     */
    export function gyroLastTurn(what: number): number {
        const values = [lastTurnTarget, lastTurnDone, lastTurnLead, lastTurnCoast,
            lastTurnNudges, lastTurnPeak, lastTurnMs, lastTurnReached, lastTurnFastUs]
        return what >= 0 && what < values.length ? values[what] : 0
    }

    /**
     * Gets the gyro blocks ready in one go, for "on start": measures the gyro with
     * the robot still, then drives forward one step and back, and turns right and
     * left 90 degrees, so it learns how much each direction must steer and how far
     * its turns coast. The robot ends about where it started. Needs one step of
     * free space in front of it. Takes about 10 seconds. Without a gyro it does nothing.
     */
    //% blockId=roversa_gyro_autocalibrate
    //% group="Gyro" weight=59
    //% block="auto calibrate (gyro)"
    export function autoCalibrateGyro(): void {
        if (gyroState != 1) gyroFind()
        if (gyroState != 1) return
        calibrate(1500)
        driveStraightGyro(1, msPerStep)
        driveStraightGyro(-1, msPerStep)
        turnGyro(1, 90)
        turnGyro(-1, 90)
    }

    /**
     * From now on, the gyro blocks keep the direction the robot faces now as
     * "straight": drives steer back to it, and each gyro turn turns from it, so
     * errors don't add up over a sequence. Turning the robot with timed blocks or
     * by hand counts too. Until "reset heading", or for ever.
     */
    //% blockId=roversa_gyro_lock_heading
    //% group="Gyro" weight=57
    //% block="lock heading (gyro)"
    export function lockHeading(): void {
        if (!gyroReady()) return
        headingNow = 0
        headingTarget = 0
        headingLocked = true
        startTracker()
    }

    /**
     * Forgets the locked heading: each gyro block holds the direction it starts
     * with again, as without "lock heading".
     */
    //% blockId=roversa_gyro_reset_heading
    //% group="Gyro" weight=56
    //% block="reset heading (gyro)"
    export function resetHeading(): void {
        headingLocked = false
    }

    /**
     * For testing: the robot's heading since "lock heading" and the heading it is
     * holding, degrees, left positive (0: heading now, 1: heading to hold). Not a block.
     */
    export function gyroHeading(what: number): number {
        return what == 1 ? headingTarget : headingNow
    }

    /**
     * Measures the gyro while the robot is held still (about 1.5 seconds).
     * Optional: the first gyro drive does a shorter measurement by itself.
     * Use this at the start of a program, or again if the gyro drives start to curve.
     */
    //% blockId=roversa_gyro_calibrate
    //% group="Gyro" weight=58
    //% block="calibrate gyro (hold still)"
    export function calibrateGyro(): void {
        if (gyroState != 1) gyroFind()
        if (gyroState != 1) return
        calibrate(1500)
    }

    /**
     * True when Roversa's gyro answers. Without it, the gyro blocks drive by time only.
     */
    //% blockId=roversa_gyro_found
    //% group="Gyro" weight=55
    //% block="gyro found"
    export function gyroFound(): boolean {
        if (gyroState == 0) gyroFind()
        return gyroState == 1
    }

    /**
     * Numbers from the last gyro drive, for testing: loops run, mean loop period
     * in microseconds, heading at the end in degrees (left positive), largest wheel
     * difference applied in microseconds, gyro offset, and yaw sign.
     * Not a block.
     */
    export function gyroReport(): string {
        return "gyro loops=" + lastLoops
            + " period_us=" + lastPeriodUs
            + " heading_deg=" + Math.round(lastHeading * 10) / 10
            + " max_diff_us=" + Math.round(lastMaxDifference)
            + " bias_lsb=" + Math.round(gyroBias * 10) / 10
            + " yaw_sign=" + yawSign + (yawSignDetected ? "" : "(default)")
    }

    /**
     * One number from the last gyro drive, for testing (test.ts group F). Not a block.
     *   0 loops run             1 mean loop period, us
     *   2 heading at the end    3 largest heading      4 mean heading, second half
     *     (degrees, left positive)
     *   5 mean wheel difference asked for in the second half, us (+ = steer right,
     *     both directions)
     *   6 largest wheel difference applied, us
     *   7 estimated distance from the starting line at the end, mm (left positive)
     *   8 base pulse offset of the faster wheel, us
     *   9 wheel difference the drive started with, learned from the last drive in
     *     the same direction, us (+ = steer right)
     *  10 spread (standard deviation) of the yaw rate over the second half, dps:
     *     how much the robot wobbles
     *  11 heading furthest from 0 in the first 500 ms (the start), degrees
     */
    export function gyroLastDrive(what: number): number {
        const values = [lastLoops, lastPeriodUs, lastHeading, lastMaxHeading, lastSteadyHeading,
            lastSteadyDifference, lastMaxDifference, lastSideMm, lastBaseUs, lastStartUs, lastRateSd, lastJoltHeading]
        return what >= 0 && what < values.length ? values[what] : 0
    }

    /**
     * How the gyro is mounted, for testing: "up" (2.1.4), "down" (2.1.6), "unknown"
     * (found but the robot was tilted when it looked), or "none". Not a block.
     */
    export function gyroOrientation(): string {
        if (gyroState != 1) return "none"
        if (!yawSignDetected) return "unknown"
        return yawSign > 0 ? "up" : "down"
    }

    /**
     * The gyro's yaw rate now, in degrees per second, left (counter-clockwise)
     * positive; 0 without a gyro. For testing (test.ts group F, servo curve). Not a block.
     */
    export function gyroYawRate(): number {
        return gyroReady() ? yawRate() : 0
    }

    /**
     * For testing only: turn the gyro correction off to measure the same drive
     * without it. Not a block. Leave it on in real programs.
     */
    export function setGyroCorrection(on: boolean): void {
        gyroCorrectionOn = on
    }

    /**
     * For testing only: gyro readings per 20 ms loop (1 to 5). Not a block.
     */
    export function setGyroSampling(readingsPerLoop: number): void {
        gyroSubsamples = readingsPerLoop
    }

    /**
     * For testing only: how many ms the wheels take to reach full speed at the
     * start of a gyro drive (0: at once, as before). Not a block.
     */
    export function setGyroRamp(ms: number): void {
        gyroRampMs = ms
    }

    /**
     * For testing only: set the gyro drive's gains (see gyroKpRate above), in
     * firmware units, for forwards (backwards false) or backwards. Not a block.
     */
    export function setGyroGains(backwards: boolean, rate: number, heading: number, integral: number): void {
        const side = backwards ? 1 : 0
        gyroKpRate[side] = rate
        gyroKpHeading[side] = heading
        gyroKiHeading[side] = integral
    }
}
