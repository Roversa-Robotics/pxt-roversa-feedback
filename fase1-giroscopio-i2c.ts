/**
 * FASE 1: prueba de viabilidad del giroscopio LSM6 por I2C desde TypeScript
 * ---------------------------------------------------------------------------
 * Qué responde (plan "extension-gyroscopio", Fase 1):
 *   1. ¿El I2C de MakeCode llega al LSM6 de la placa (bus externo P19/P20)?
 *   2. ¿Se puede configurar y leer el eje Z como lo hace el firmware?
 *   3. ¿Qué período real tiene un lazo de 50 Hz en TypeScript y cuánto varía?
 *   4. ¿Cómo se comporta la lectura con los motores en marcha?
 *
 * Este archivo es un archivo de prueba (testFiles en pxt.json): solo se
 * compila al abrir este repo como proyecto en MakeCode, no para quien usa
 * la extensión. Corre cuando ROLE = 2 en spike-native-test.ts.
 *
 * CÓMO USARLO
 *   1. Importa el repo en MakeCode y pon ROLE = 2 en spike-native-test.ts.
 *   2. Edita BOARD y ROBOT aquí abajo para que el registro diga qué se probó.
 *   3. Descarga el .hex y pásalo a la micro:bit puesta en un Roversa V2.
 *   4. Abre la consola serie (MakeCode: "Show console Device", o en Mac
 *      `screen /dev/cu.usbmodemXXXX 115200`) y guarda todas las líneas F1|...
 *
 *   PRUEBA QUIETA (botón B, robot plano y sin tocar, motores sin moverse):
 *     T1 identifica el chip, T2 lo configura y lo relee, T3 mide el sesgo,
 *     T4 mide el lazo de 50 Hz durante 10 s, T6 mide el período real con
 *     distintas pausas y T7 prueba dos formas de esperar con precisión
 *     (unos 20 s en total). Al final la pantalla muestra una palomita si T1 y
 *     T2 pasaron, o una X si no.
 *
 *   PRUEBA CON MOTORES, SIN CABLE (tocar y mantener el logo; solo micro:bit V2):
 *     El cable USB tira del robot y falsea el movimiento, así que esta prueba
 *     corre sin cable y guarda su resultado en la memoria de la micro:bit.
 *       a. Con el cable puesto, mantén el logo tocado: empieza una cuenta
 *          atrás de DRIVE_COUNTDOWN_S segundos (T1 y T2 se hacen antes).
 *       b. Durante la cuenta, desconecta el cable (el robot sigue con su
 *          batería) y deja el robot quieto en el suelo con 1,5 m libres.
 *          Marca con cinta el punto de salida y la línea recta de referencia.
 *       c. T3 mide el sesgo; T5a avanza 3 s con lecturas a 50 Hz; T5b avanza
 *          3 s SIN lecturas, desde el mismo punto de salida.
 *       d. Al terminar, el robot manda los números por radio al receptor
 *          (ROLE = 3 en otra micro:bit con cable) y
 *          muestra en pantalla el rumbo medido ("H" y grados). Si al receptor
 *          le faltó algo, pulsa B en el robot SIN conectar el cable: reenvía.
 *          Reconectar el cable reinicia la micro:bit y borra el resultado.
 *     Anota para T5a y T5b cuánto se desvió el robot de la línea (mm) y hacia
 *     qué lado. Esta prueba no mide los pulsos de los servos; compara si el
 *     robot avanza igual con y sin lecturas (o mira P1/P2 con osciloscopio).
 *     El rumbo que mide el giroscopio en T5a (rumbo_deg) sirve para comparar
 *     con el giro que viste en el suelo.
 *
 * NOTAS
 *   - No uses el botón A: está en la misma línea que Play (P5).
 *   - Valores de registro y escala iguales a Imu.cpp del firmware (3.2.0).
 *   - Sintaxis y tipos revisados con TypeScript (modo estricto) y declaraciones
 *     de prueba de las funciones de MakeCode usadas. NO se compiló contra
 *     MakeCode ni se probó en un robot: el primer intento de descarga puede
 *     mostrar errores de la API real que hay que corregir.
 * ---------------------------------------------------------------------------
 */

// ---- Cambia esto antes de descargar a cada robot -------------------------
const BOARD = "2.1.4"   // 2.1.2, 2.1.4, 2.1.6W o 2.1.6J
const ROBOT = "R1"      // nombre o número del robot
// --------------------------------------------------------------------------

const ADDR_B = 0x6B           // SA0 a VDD (la de Roversa)
const ADDR_A = 0x6A           // SA0 a GND (solo si la B no responde)
const REG_WHO_AM_I = 0x0F
const REG_CTRL2_G = 0x11
const REG_CTRL3_C = 0x12
const REG_OUTZ_L_G = 0x26     // OUTX_L_G (0x22) + 4, igual que el firmware
const CTRL3_C_VALUE = 0x44    // BDU=1, IF_INC=1
const CTRL2_G_VALUE = 0x64    // 416 Hz, ±500 dps
const DPS_PER_LSB = 0.0175    // 17,5 mdps por LSB a ±500 dps

const LOOP_MS = 20            // 50 Hz, como el firmware
const BIAS_SAMPLES = 500      // como calibrateGyroBias (500 muestras)
const BIAS_DELAY_MS = 3       // cada 3 ms
const LOOP_TEST_MS = 10000    // T4: 10 s
const DRIVE_MS = 3000         // T5: 3 s por corrida
const DRIVE_SPEED_PCT = 50    // % de la velocidad máxima
const DRIVE_COUNTDOWN_S = 8   // segundos para desconectar el cable y soltar el robot

let gyroAddr = 0
let gyroBias = 0
let ready = false
let busy_r = false
let i2cErrors = 0

let saved: string[] = []
let saving = false

// Números del último lazo y del último sesgo, para mandarlos por radio al
// receptor (radio-receiver.ts, ROLE = 3): al reconectar el cable la
// micro:bit se reinicia y se pierde lo guardado. Mismos nombres, orden y
// unidades que la versión C++ (spike-native-test.ts): us, mdps, mdeg, mLSB.
const GROUP_R = 42
const RESULT_NAMES_R = [
    "n", "perMean", "perMin", "perMax",
    "h21", "h22", "h23", "h25", "h30", "hOver",
    "rdMean", "rdMax", "errs",
    "rateMean", "rateSd", "rateMin", "rateMax",
    "headMeas", "headNom",
    "biasM", "biasSd", "moved"
]
let results: number[] = []
let haveDrive_r = false

function setResult(name: string, value: number) {
    const i = RESULT_NAMES_R.indexOf(name)
    if (i >= 0) results[i] = Math.round(value)
}

function sendDriveResult() {
    radio.sendValue("run", 1)
    basic.pause(50)
    for (let i = 0; i < RESULT_NAMES_R.length; i++) {
        radio.sendValue(RESULT_NAMES_R[i], results[i])
        basic.pause(50)
    }
    radio.sendValue("fin", RESULT_NAMES_R.length)
}

function log(tag: string, text: string) {
    const line = "F1|" + BOARD + "|" + ROBOT + "|" + tag + "|" + text
    serial.writeLine(line)
    if (saving) saved.push(line)
}

function dumpSaved() {
    serial.writeLine("F1|" + BOARD + "|" + ROBOT + "|RUN|volcado de " + saved.length + " líneas guardadas")
    for (let i = 0; i < saved.length; i++) {
        serial.writeLine(saved[i])
        basic.pause(5)   // no saturar la salida serie
    }
    saved = []
}

function r2(x: number): number {
    return Math.round(x * 100) / 100
}

function hex_r(n: number): string {
    if (n < 0 || n > 255) return "ERR(" + n + ")"
    const digits = "0123456789ABCDEF"
    return "0x" + digits.charAt((n >> 4) & 15) + digits.charAt(n & 15)
}

// ---- Acceso I2C -------------------------------------------------------------

function writeReg(addr: number, reg: number, value: number): number {
    const b = pins.createBuffer(2)
    b.setUint8(0, reg)
    b.setUint8(1, value)
    return pins.i2cWriteBuffer(addr, b, false)
}

function readReg(addr: number, reg: number): number {
    pins.i2cWriteNumber(addr, reg, NumberFormat.UInt8BE, true)
    return pins.i2cReadNumber(addr, NumberFormat.UInt8BE, false)
}

function readZ(addr: number): number {
    pins.i2cWriteNumber(addr, REG_OUTZ_L_G, NumberFormat.UInt8BE, true)
    const b = pins.i2cReadBuffer(addr, 2, false)
    if (!b || b.length < 2) {
        i2cErrors++
        return 0
    }
    return b.getNumber(NumberFormat.Int16LE, 0)
}

function isGyroId(id: number): boolean {
    return id == 0x6A || id == 0x6C   // LSM6DS3TR-C o LSM6DSO
}

// ---- T1: identificar el chip -----------------------------------------------

function testProbe(): boolean {
    log("T1", "inicio, probando 0x6B")
    const idB = readReg(ADDR_B, REG_WHO_AM_I)
    log("T1", "addr=0x6B whoami=" + hex_r(idB))
    if (isGyroId(idB)) {
        gyroAddr = ADDR_B
        log("T1", "PASS chip=" + (idB == 0x6A ? "LSM6DS3TR-C" : "LSM6DSO") + " addr=0x6B")
        return true
    }
    log("T1", "0x6B no respondió como LSM6, probando 0x6A")
    const idA = readReg(ADDR_A, REG_WHO_AM_I)
    log("T1", "addr=0x6A whoami=" + hex_r(idA))
    if (isGyroId(idA)) {
        gyroAddr = ADDR_A
        log("T1", "PASS chip=" + (idA == 0x6A ? "LSM6DS3TR-C" : "LSM6DSO") + " addr=0x6A")
        return true
    }
    gyroAddr = 0
    log("T1", "FAIL ningún LSM6 respondió")
    return false
}

// ---- T2: configurar y releer -----------------------------------------------

function testConfig(): boolean {
    const w1 = writeReg(gyroAddr, REG_CTRL3_C, CTRL3_C_VALUE)
    const w2 = writeReg(gyroAddr, REG_CTRL2_G, CTRL2_G_VALUE)
    basic.pause(20)   // como el firmware: unos ciclos hasta tener muestras válidas
    const r3 = readReg(gyroAddr, REG_CTRL3_C)
    const r2v = readReg(gyroAddr, REG_CTRL2_G)
    const ok = (r3 == CTRL3_C_VALUE) && (r2v == CTRL2_G_VALUE)
    log("T2", (ok ? "PASS" : "FAIL") + " write_rc=" + w1 + "," + w2
        + " CTRL3_C=" + hex_r(r3) + "(esperado " + hex_r(CTRL3_C_VALUE) + ")"
        + " CTRL2_G=" + hex_r(r2v) + "(esperado " + hex_r(CTRL2_G_VALUE) + ")")
    return ok
}

// ---- T3: sesgo del giroscopio (robot quieto) -----------------------------

function testBias() {
    let sum = 0
    let sumSq = 0
    let min = 100000
    let max = -100000
    const errs0 = i2cErrors
    const t0 = input.runningTimeMicros()
    for (let i = 0; i < BIAS_SAMPLES; i++) {
        const z = readZ(gyroAddr)
        sum += z
        sumSq += z * z
        if (z < min) min = z
        if (z > max) max = z
        basic.pause(BIAS_DELAY_MS)
    }
    const dur = input.runningTimeMicros() - t0
    const mean = sum / BIAS_SAMPLES
    const variance = Math.max(0, sumSq / BIAS_SAMPLES - mean * mean)
    const sd = Math.sqrt(variance)
    gyroBias = mean
    // Comprobación gruesa: más de 400 LSB (unos 7 dps) entre mínimo y máximo
    // con el robot quieto indica que se movió durante la medición.
    const moved = (max - min) > 400
    setResult("biasM", mean * 1000)
    setResult("biasSd", sd * 1000)
    setResult("moved", moved ? 1 : 0)
    log("T3", "n=" + BIAS_SAMPLES + " bias_lsb=" + r2(mean) + " sd_lsb=" + r2(sd)
        + " min=" + min + " max=" + max + " dur_ms=" + Math.round(dur / 1000)
        + " errs=" + (i2cErrors - errs0) + (moved ? " WARN_SE_MOVIO" : ""))
}

// ---- Lazo de muestreo a 50 Hz (T4 quieto, T5 con motores) ----------------

function sampleLoop(tag: string, durationMs: number) {
    const errs0 = i2cErrors
    const start = input.runningTimeMicros()
    let tPrev = 0
    let n = 0
    // período entre inicios de iteración (µs)
    let dtSum = 0
    let dtMin = 1000000000
    let dtMax = 0
    let b21 = 0, b22 = 0, b23 = 0, b25 = 0, b30 = 0, bOver = 0
    // duración de cada lectura I2C (µs)
    let rdSum = 0
    let rdMax = 0
    // tasa de giro (dps)
    let rSum = 0
    let rSumSq = 0
    let rMin = 100000
    let rMax = -100000
    // rumbo integrado (grados): con dt medido y con dt nominal como el firmware
    let headMeas = 0
    let headNom = 0

    while (input.runningTimeMicros() - start < durationMs * 1000) {
        const t0 = input.runningTimeMicros()
        const z = readZ(gyroAddr)
        const t1 = input.runningTimeMicros()
        const rate = (z - gyroBias) * DPS_PER_LSB
        rSum += rate
        rSumSq += rate * rate
        if (rate < rMin) rMin = rate
        if (rate > rMax) rMax = rate
        rdSum += (t1 - t0)
        if (t1 - t0 > rdMax) rdMax = t1 - t0
        if (n > 0) {
            const dt = t0 - tPrev
            dtSum += dt
            if (dt < dtMin) dtMin = dt
            if (dt > dtMax) dtMax = dt
            if (dt <= 21000) b21++
            else if (dt <= 22000) b22++
            else if (dt <= 23000) b23++
            else if (dt <= 25000) b25++
            else if (dt <= 30000) b30++
            else bOver++
            headMeas += rate * dt / 1000000
        }
        headNom += rate * LOOP_MS / 1000
        tPrev = t0
        n++
        basic.pause(LOOP_MS)
    }

    const m = Math.max(1, n - 1)
    const rMean = rSum / n
    const rSd = Math.sqrt(Math.max(0, rSumSq / n - rMean * rMean))
    setResult("n", n)
    setResult("perMean", dtSum / m)
    setResult("perMin", dtMin)
    setResult("perMax", dtMax)
    setResult("h21", b21); setResult("h22", b22); setResult("h23", b23)
    setResult("h25", b25); setResult("h30", b30); setResult("hOver", bOver)
    setResult("rdMean", rdSum / n)
    setResult("rdMax", rdMax)
    setResult("errs", i2cErrors - errs0)
    setResult("rateMean", rMean * 1000)
    setResult("rateSd", rSd * 1000)
    setResult("rateMin", rMin * 1000)
    setResult("rateMax", rMax * 1000)
    setResult("headMeas", headMeas * 1000)
    setResult("headNom", headNom * 1000)
    log(tag, "n=" + n + " periodo_ms media=" + r2(dtSum / m / 1000)
        + " min=" + r2(dtMin / 1000) + " max=" + r2(dtMax / 1000)
        + " hist(<=21,<=22,<=23,<=25,<=30,>30)="
        + b21 + "," + b22 + "," + b23 + "," + b25 + "," + b30 + "," + bOver)
    log(tag, "lectura_us media=" + Math.round(rdSum / n) + " max=" + rdMax
        + " errs=" + (i2cErrors - errs0))
    log(tag, "tasa_dps media=" + r2(rMean) + " sd=" + r2(rSd)
        + " min=" + r2(rMin) + " max=" + r2(rMax)
        + " rumbo_deg dt_medido=" + r2(headMeas) + " dt_nominal=" + r2(headNom))
}

// ---- T6 y T7: ¿cuánto dura de verdad cada pausa? ---------------------------
// En T4, basic.pause(20) dio períodos de 24 ms casi constantes. T6 mide el
// período real para varias pausas, y T7 prueba dos formas de acercarse a
// 20 ms: esperar con control.waitMicros (bloquea otros procesos mientras
// espera) y combinar una pausa corta con una espera de precisión.

function measurePause(pauseMs: number, iterations: number) {
    let tPrev = 0
    let sum = 0
    let min = 1000000000
    let max = 0
    for (let i = 0; i <= iterations; i++) {
        const t0 = input.runningTimeMicros()
        readZ(gyroAddr)
        if (i > 0) {
            const dt = t0 - tPrev
            sum += dt
            if (dt < min) min = dt
            if (dt > max) max = dt
        }
        tPrev = t0
        basic.pause(pauseMs)
    }
    log("T6", "pausa_ms=" + pauseMs + " periodo_ms media=" + r2(sum / iterations / 1000)
        + " min=" + r2(min / 1000) + " max=" + r2(max / 1000))
}

function measurePaced(mixed: boolean, iterations: number) {
    const targetUs = LOOP_MS * 1000
    let tPrev = 0
    let sum = 0
    let min = 1000000000
    let max = 0
    let late = 0
    for (let i = 0; i <= iterations; i++) {
        const t0 = input.runningTimeMicros()
        readZ(gyroAddr)
        if (i > 0) {
            const dt = t0 - tPrev
            sum += dt
            if (dt < min) min = dt
            if (dt > max) max = dt
        }
        tPrev = t0
        if (mixed) basic.pause(12)
        const remaining = t0 + targetUs - input.runningTimeMicros()
        if (remaining > 0) control.waitMicros(remaining)
        else late++
    }
    log("T7", (mixed ? "mixto(pausa 12 ms + espera)" : "espera(waitMicros)")
        + " periodo_ms media=" + r2(sum / iterations / 1000)
        + " min=" + r2(min / 1000) + " max=" + r2(max / 1000) + " tarde=" + late)
}

function pauseSweep() {
    const pauses = [1, 5, 6, 7, 11, 12, 13, 17, 18, 19, 20, 24]
    log("T6", "inicio barrido de pausas (60 lecturas cada una)")
    for (let k = 0; k < pauses.length; k++) {
        measurePause(pauses[k], 60)
    }
    log("T7", "inicio, 100 lecturas por método, período objetivo " + LOOP_MS + " ms")
    measurePaced(false, 100)
    measurePaced(true, 100)
}

// ---- Motores (misma lógica que roversa.ts: izquierdo +, derecho espejo) ----

function motorsForward() {
    const delta = 90 * DRIVE_SPEED_PCT / 100
    pins.servoWritePin(AnalogPin.P1, 90 + delta)
    pins.servoWritePin(AnalogPin.P2, 90 - delta)
}

function motorsStop() {
    pins.analogWritePin(AnalogPin.P1, 0)
    pins.analogWritePin(AnalogPin.P2, 0)
}

// ---- Suites ----------------------------------------------------------------

function ensureReady(): boolean {
    if (ready) return true
    basic.showString("1")
    if (!testProbe()) return false
    basic.showString("2")
    if (!testConfig()) return false
    ready = true
    return true
}

function stationarySuite() {
    ready = false
    log("RUN", "prueba quieta: robot plano, sin tocar, motores parados")
    const okProbe = testProbe()
    let okConfig = false
    if (okProbe) {
        okConfig = testConfig()
    }
    if (okProbe && okConfig) {
        ready = true
        basic.showString("3")
        testBias()
        basic.showString("4")
        log("T4", "inicio, 10 s a 50 Hz con pausa de " + LOOP_MS + " ms")
        sampleLoop("T4", LOOP_TEST_MS)
        basic.showString("6")
        pauseSweep()
    }
    log("RUN", "fin prueba quieta " + (okProbe && okConfig ? "(T1 y T2 pasaron)" : "(T1 o T2 fallaron)"))
    basic.showIcon(okProbe && okConfig ? IconNames.Yes : IconNames.No)
}

function driveSuite() {
    saved = []
    saving = true
    log("RUN", "prueba con motores sin cable; resultado guardado en memoria")
    ready = false
    if (!ensureReady()) {
        log("RUN", "no se puede seguir: T1 o T2 fallaron")
        saving = false
        basic.showIcon(IconNames.No)
        return
    }
    log("RUN", "cuenta atrás de " + DRIVE_COUNTDOWN_S + " s: desconecta el cable y suelta el robot")
    for (let s = DRIVE_COUNTDOWN_S; s > 0; s--) {
        basic.showNumber(s)
        basic.pause(1000)
    }
    basic.clearScreen()
    testBias()
    basic.pause(1000)

    log("T5a", "avanzar " + DRIVE_MS + " ms con lecturas a 50 Hz, velocidad " + DRIVE_SPEED_PCT + "%")
    motorsForward()
    sampleLoop("T5a", DRIVE_MS)
    motorsStop()
    basic.pause(3000)   // tiempo para devolver el robot al punto de salida

    log("T5b", "avanzar " + DRIVE_MS + " ms SIN lecturas, velocidad " + DRIVE_SPEED_PCT + "%")
    motorsForward()
    basic.pause(DRIVE_MS)
    motorsStop()
    log("T5b", "fin; comparar con T5a (desviación de la línea, mm y lado)")
    log("RUN", "fin prueba con motores; conecta el cable y pulsa B para volcar")
    saving = false
    haveDrive_r = true
    sendDriveResult()
    // Rumbo del giroscopio en T5a, en grados enteros
    // (se espera + = giro a la izquierda en 2.1.4; el signo se invierte en 2.1.6).
    basic.showString("H" + Math.round(results[RESULT_NAMES_R.indexOf("headMeas")] / 1000))
    basic.showIcon(IconNames.Yes)
}

// ---- Disparadores ----------------------------------------------------------

// B: si hay un resultado guardado de la prueba con motores, lo vuelca por
// serie (y lo borra); si no, corre la prueba quieta.
// Arranque: lo llama spike-native-test.ts cuando ROLE = 2. Todo lo que corre
// al iniciar va aquí dentro, porque este archivo se compila junto con los
// otros dos programas del spike en el mismo proyecto.
function startSpikeTs() {
    for (let i = 0; i < RESULT_NAMES_R.length; i++) results.push(0)

    input.onButtonPressed(Button.B, function () {
        if (busy_r) return
        busy_r = true
        if (haveDrive_r) {
            // Sin cable: reenvía por radio. Si se reconectó el cable, la micro:bit
            // ya se reinició, haveDrive_r es false y corre la prueba quieta.
            sendDriveResult()
            if (saved.length > 0) dumpSaved()
            haveDrive_r = false
            basic.showIcon(IconNames.Yes)
        } else {
            stationarySuite()
        }
        busy_r = false
    })

    input.onLogoEvent(TouchButtonEvent.LongPressed, function () {
        if (busy_r) return
        busy_r = true
        driveSuite()
        busy_r = false
    })

    radio.setGroup(GROUP_R)
    radio.setTransmitPower(7)
    radio.setTransmitSerialNumber(true) // el receptor muestra qué robot lo mandó
    log("RUN", "listo. B = prueba quieta (o volcar resultado guardado). Logo (mantener) = prueba con motores sin cable.")
    basic.showString("F1")
}
