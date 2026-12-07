// PotController: owns one pot's timer state + ring visuals + interactions.
// Lives on Pot1 / Pot2 / Pot3. Discovers its children by authored name, so no
// @input wiring is needed. Ring segments are built at runtime under the ring
// pivot from the authored SegTemplate mesh + per-ring material.
//
// Interactions (all SIK Interactables, work with mouse in preview + LEAF):
// - Pinch a preset chip on a gazed empty pot -> createTimer (shared w/ voice).
// - Gaze a running pot -> detail label (name + exact time) shows automatically.
// - Single pinch on a running ring -> pause/resume. Ring dims while paused.
// - Pinch-hold ~1 s on a ring -> cancel with hold-progress feedback.
// - Pinch a finished (Done) ring -> dismiss the alert.

import {Interactable} from "SpectaclesInteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {findChildRecursive, findInScene, formatTime} from "./BurnyUtil"
import {BurnyTogether} from "./BurnyTogether"

export type PotState = "empty" | "running" | "paused" | "done" | "planned" | "waiting"

const SEGMENTS = 48
const RING_RADIUS = 10 // cm; ring is ~20 cm wide
const SCALE_IN_TIME = 0.3
const SCALE_OUT_TIME = 0.25
const WARN_SECONDS = 10
const GAZE_HIGHLIGHT_SCALE = 1.12
const HOLD_TO_CANCEL = 1.0
const DONE_SCALE = 1.25 // larger Done state
const ALERT_REPEAT_WINDOW = 15 // chime repeats gently up to ~15 s
const ALERT_REPEAT_EVERY = 2.5
const CHIME_OVERLAP_GAP = 0.8 // second chime delayed if overlapping
const FADE_OUT_TIME = 0.25
const HAT_HOP_TIME = 0.6 // finish hop on the chef-hat icon

const COL_RUN = new vec4(0.75, 1, 1, 1)
const COL_WARN = new vec4(1, 0.65, 0.15, 1)
const COL_PAUSED = new vec4(0.35, 0.5, 0.5, 1)
const COL_HOLD = new vec4(1, 0.25, 0.2, 1)
const COL_DIM = new vec4(0.35, 0.5, 0.5, 1) // planned/waiting: dim, not started

// Session/module-level shared state (all three pots see the same values).
let sessionCreated = false // empty hint disappears after the first timer
let lastChimeStart = -100 // overlap rule: chimes never stack into noise

/** Test setup: deterministic session start regardless of prior scenarios. */
export function resetBurnySession(): void {
  sessionCreated = false
  lastChimeStart = -100
}

type Fade = {obj: SceneObject; base: vec3; t: number; dir: number; active: boolean}

@component
export class PotController extends BaseScriptComponent {
  potIndex: number = -1
  potName: string = ""

  state: PotState = "empty"
  totalSeconds: number = 0
  remainingSeconds: number = 0

  private ringPivot: SceneObject | null = null
  private detailObj: SceneObject | null = null
  private detailText: Text | null = null
  private chipRow: SceneObject | null = null
  private hintObj: SceneObject | null = null
  private chimeAudio: AudioComponent | null = null
  private ringInteractable: Interactable | null = null

  private progressSegs: SceneObject[] = []
  private trackSegs: SceneObject[] = []
  private ringMaterial: Material | null = null

  private animT: number = 0
  private animatingOut: boolean = false
  private pulseT: number = 0
  private gazed: boolean = false
  private lastPrintedSecond: number = -1

  private holding: boolean = false
  private holdT: number = 0
  private alertT: number = 0
  private chimeRepeatT: number = 0
  private chimePendingT: number = 0
  private forcedDetailT: number = 0
  private dishName: string | null = null // voice food name (null = show potName)
  private waitRemaining: number = 0 // waiting: seconds until this pot must start
  private readyToStart: boolean = false // waiting reached zero ("Start now")
  private hatObj: SceneObject | null = null
  private hatBase: vec3 = new vec3(0, 45, 0)
  private hatHopping: boolean = false
  private hatHopT: number = 0
  private editFlashT: number = 0 // edit confirmation window (delta in label)
  private editDelta: number = 0 // last edit delta, seconds (+add/-subtract)
  private burnerMaterial: Material | null = null // per-pot clone for gaze highlight
  private burnerBaseColor: vec4 = new vec4(0.12, 0.12, 0.15, 1)

  private detailFade: Fade | null = null
  private chipFade: Fade | null = null
  private hintFade: Fade | null = null

  onAwake(): void {
    const ownName = this.sceneObject.name // "Pot1" | "Pot2" | "Pot3"
    const n = parseInt(ownName.replace("Pot", ""), 10)
    this.potIndex = isNaN(n) ? -1 : n - 1
    this.potName = "Pot " + (this.potIndex + 1)

    this.ringPivot = findChildRecursive(this.sceneObject, ownName + " Ring")
    this.detailObj = findChildRecursive(this.sceneObject, "Detail" + (this.potIndex + 1))
    this.chipRow = findChildRecursive(this.sceneObject, "ChipRow" + (this.potIndex + 1))
    this.hintObj = findChildRecursive(this.sceneObject, "Hint" + (this.potIndex + 1))
    const chimeObj = findChildRecursive(this.sceneObject, "Chime" + (this.potIndex + 1))
    if (!isNull(this.detailObj)) {
      this.detailText = this.detailObj.getComponent("Component.Text") as Text
      this.detailFade = this.makeFade(this.detailObj)
    }
    if (!isNull(this.chipRow)) {
      this.chipFade = this.makeFade(this.chipRow)
    }
    if (!isNull(this.hintObj)) {
      this.hintFade = this.makeFade(this.hintObj)
    }
    if (!isNull(chimeObj)) {
      this.chimeAudio = chimeObj.getComponent("Component.AudioComponent") as AudioComponent
    }
    this.hatObj = findChildRecursive(this.sceneObject, "Hat" + (this.potIndex + 1))
    if (!isNull(this.hatObj)) {
      this.hatBase = this.hatObj.getTransform().getLocalPosition()
      this.hatObj.enabled = false // shown only while running (or mid-hop)
    }
    const burnerObj = findInScene("Burner" + (this.potIndex + 1))
    if (!isNull(burnerObj)) {
      const burnerVisual = burnerObj.getComponent(
        "Component.RenderMeshVisual"
      ) as RenderMeshVisual
      if (!isNull(burnerVisual) && !isNull(burnerVisual.mainMaterial)) {
        const cloned = burnerVisual.mainMaterial.clone()
        burnerVisual.mainMaterial = cloned
        const base = cloned.mainPass.baseColor
        this.burnerBaseColor = new vec4(base.x, base.y, base.z, base.w)
        this.burnerMaterial = cloned
      }
    }
    if (!isNull(this.ringPivot)) {
      this.ringInteractable = this.ringPivot.getComponent(
        Interactable.getTypeName()
      ) as Interactable
    }

    // NOTE: only own-component + native work here. SIK script members
    // (Billboard/Interactable) are configured in onStartLocal, after every
    // component has awoken — touching them in onAwake crashes.
    this.buildRing()

    // Initial visibility: everything hidden until gaze/timer.
    this.setRingVisible(false)
    this.hideChips(true)
    this.hideDetail(true)

    this.createEvent("OnStartEvent").bind(() => this.onStartLocal())
    this.createEvent("UpdateEvent").bind((e: UpdateEvent) => this.onUpdateLocal(e))
  }

  private onStartLocal(): void {
    // NOTE: Billboard axis config is authored (X+Y enabled in the scene), not
    // set here — these objects start disabled, so their Billboard hasn't
    // awoken yet and its controller doesn't exist.
    this.configureColliders()
    this.wireChips()
    this.wireRing()
    if (isNull(this.ringPivot) || this.progressSegs.length !== SEGMENTS) {
      print("[Burny] PotController " + this.potName + ": RING BUILD FAILED")
      return
    }
    print("[Burny] " + this.potName + " ready (" + this.progressSegs.length + " segs)")
  }

  // ---- public API (chips, voice, gaze, test hooks all go through here) ----

  /** Shared entry point: chips AND voice call this to create a timer. */
  createTimer(
    seconds: number,
    label: string,
    hideChipsNow: boolean = true,
    dishName: string | null = null
  ): void {
    if (
      this.state === "running" ||
      this.state === "paused" ||
      this.state === "done" ||
      this.state === "planned" ||
      this.state === "waiting"
    ) {
      return // chips never show on a non-empty pot; guard anyway
    }
    this.totalSeconds = seconds
    this.remainingSeconds = seconds
    this.state = "running"
    this.dishName = dishName // voice food name; chips/hooks leave null (pot name)
    this.animatingOut = false
    this.animT = 0
    this.holding = false
    this.holdT = 0
    this.lastPrintedSecond = -1
    sessionCreated = true
    this.setRingVisible(true)
    if (hideChipsNow) {
      this.hideChips(true)
    }
    this.updateDetailText()
    if (this.gazed) {
      // Created while gazed (e.g. voice "eight minutes for the rice" while
      // looking at the pot): swap chips for the fresh detail label.
      this.showDetail()
    }
    print("[Burny] " + this.potName + " timer started: " + label + " (" + seconds + "s)")
  }

  /**
   * Together mode: plan a timer without starting it. The ring shows dim with
   * the name + planned duration until START ALL schedules it.
   */
  planTimer(seconds: number, label: string, hideChipsNow: boolean = true): void {
    if (this.state !== "empty") {
      return
    }
    this.totalSeconds = seconds
    this.remainingSeconds = seconds
    this.state = "planned"
    this.waitRemaining = 0
    this.readyToStart = false
    this.lastPrintedSecond = -1
    // sessionCreated stays false: planning is not a running timer.
    this.setRingVisible(true)
    this.refreshProgress()
    if (hideChipsNow) {
      this.hideChips(true)
    }
    this.updateDetailText()
    if (this.gazed) {
      this.showDetail()
    }
    print("[Burny] " + this.potName + " planned: " + label + " (" + seconds + "s)")
  }

  /** START ALL: the longest planned timer starts now. */
  startPlannedNow(): boolean {
    if (this.state !== "planned") {
      return false
    }
    this.state = "running"
    this.remainingSeconds = this.totalSeconds
    this.lastPrintedSecond = -1
    this.refreshProgress()
    this.updateDetailText()
    print("[Burny] " + this.potName + " started from plan (" + this.totalSeconds + "s)")
    return true
  }

  /** START ALL: shorter planned timers wait their stagger, then prompt "Start now". */
  enterWaiting(waitSeconds: number): boolean {
    if (this.state !== "planned") {
      return false
    }
    this.state = "waiting"
    this.waitRemaining = Math.max(0, waitSeconds)
    this.readyToStart = false
    this.lastPrintedSecond = -1
    this.updateDetailText()
    print("[Burny] " + this.potName + " waiting " + waitSeconds + "s to start")
    return true
  }

  /** "Start now" pinch: begin a waiting timer. Never called automatically. */
  startWaitingTimer(): boolean {
    if (this.state !== "waiting") {
      return false
    }
    this.state = "running"
    this.remainingSeconds = this.totalSeconds
    this.waitRemaining = 0
    this.readyToStart = false
    this.lastPrintedSecond = -1
    this.refreshProgress()
    this.updateDetailText()
    print("[Burny] " + this.potName + " started after wait (" + this.totalSeconds + "s)")
    return true
  }

  getTotalSeconds(): number {
    return this.totalSeconds
  }

  getWaitRemaining(): number {
    return this.waitRemaining
  }

  /** Test entry: jump a waiting countdown (same ready path as natural expiry). */
  debugSetWait(seconds: number): void {
    if (this.state !== "waiting") {
      return
    }
    this.waitRemaining = Math.max(0, seconds)
  }

  /**
   * Voice edit: set remaining time (running/paused) or planned duration.
   * Paused timers stay paused. Waiting/done/empty pots are not editable.
   */
  setTime(seconds: number): boolean {
    if (this.state !== "running" && this.state !== "paused" && this.state !== "planned") {
      return false
    }
    if (seconds <= 0) {
      return false
    }
    const old = this.state === "planned" ? this.totalSeconds : this.remainingSeconds
    if (this.state === "planned") {
      this.totalSeconds = seconds
      this.remainingSeconds = seconds
    } else {
      this.remainingSeconds = seconds
    }
    this.afterEdit(seconds - old)
    return true
  }

  /**
   * Voice edit: add time (positive delta) or subtract (negative delta).
   * Rejects results of 0 or less. Paused timers stay paused.
   */
  addTime(deltaSeconds: number): boolean {
    if (this.state !== "running" && this.state !== "paused" && this.state !== "planned") {
      return false
    }
    const base = this.state === "planned" ? this.totalSeconds : this.remainingSeconds
    if (base + deltaSeconds <= 0) {
      return false
    }
    if (this.state === "planned") {
      this.totalSeconds = base + deltaSeconds
      this.remainingSeconds = this.totalSeconds
    } else {
      this.remainingSeconds = base + deltaSeconds
    }
    this.afterEdit(deltaSeconds)
    return true
  }

  /** Shared post-edit: fresh ring/color now, delta label forced ~4 s. */
  private afterEdit(deltaSeconds: number): void {
    this.refreshProgress()
    this.refreshColor()
    this.editDelta = deltaSeconds
    this.editFlashT = 4
    this.forcedDetailT = 4
    this.showDetail()
  }

  /** Signed delta for the confirmation label ("+2:00" / "-0:30"). */
  private formatDelta(d: number): string {
    return (d >= 0 ? "+" : "-") + formatTime(Math.abs(Math.round(d)))
  }

  /** Called by BurnyGaze after 0.3 s dwell / 1.5 s lookaway. */
  setGazed(gazed: boolean): void {
    this.gazed = gazed
    if (gazed) {
      if (this.state === "empty") {
        this.showChips()
      } else {
        this.showDetail()
      }
    } else {
      this.hideChips(false)
      if (this.forcedDetailT <= 0) {
        this.hideDetail(false)
      }
    }
    this.syncBurnerHighlight()
  }

  /** Subtle gaze link: the gazed pot's base ring brightens while gazed. */
  private syncBurnerHighlight(): void {
    if (isNull(this.burnerMaterial)) {
      return
    }
    if (this.gazed) {
      const b = this.burnerBaseColor
      this.burnerMaterial.mainPass.baseColor = new vec4(
        Math.min(1, b.x * 2.2),
        Math.min(1, b.y * 2.2),
        Math.min(1, b.z * 2.2),
        1
      )
    } else {
      const b = this.burnerBaseColor
      this.burnerMaterial.mainPass.baseColor = new vec4(b.x, b.y, b.z, b.w)
    }
  }

  /** Voice "how much is left?" forces the detail label ~4 s on this pot. */
  showDetailForced(seconds: number): void {
    if (this.state === "empty") {
      return
    }
    this.forcedDetailT = seconds
    this.showDetail()
  }

  getState(): PotState {
    return this.state
  }

  getRemaining(): number {
    return this.remainingSeconds
  }

  /** Voice dish name for target matching (null for chip/hook timers). */
  getDishName(): string | null {
    return this.dishName
  }

  /** Test accessor: current ring color as "r,g,b" (2 decimals). */
  getRingColorString(): string {
    if (isNull(this.ringMaterial)) {
      return "none"
    }
    const c = this.ringMaterial.mainPass.baseColor
    return c.x.toFixed(2) + "," + c.y.toFixed(2) + "," + c.z.toFixed(2)
  }

  /** Test accessor: is this pot's chime currently sounding? */
  isChimePlaying(): boolean {
    return !isNull(this.chimeAudio) && this.chimeAudio.isPlaying()
  }

  // ---- debug/test entry points (same handlers, real timing) ----

  debugSetRemaining(seconds: number): void {
    if (this.state !== "running") {
      return
    }
    this.remainingSeconds = Math.max(0, Math.min(this.totalSeconds, seconds))
    this.refreshProgress()
  }

  debugHoldStart(): void {
    this.onRingTriggerStart()
  }

  debugHoldEnd(): void {
    this.onRingTriggerEnd()
  }

  // ---- wiring ----

  private wireChips(): void {
    if (isNull(this.chipRow)) {
      return
    }
    const n = this.chipRow.getChildrenCount()
    for (let i = 0; i < n; i++) {
      const chip = this.chipRow.getChild(i)
      const seconds = this.chipSeconds(chip.name)
      if (seconds <= 0) {
        continue
      }
      const inter = chip.getComponent(Interactable.getTypeName()) as Interactable
      if (isNull(inter)) {
        print("[Burny] " + this.potName + " chip has no Interactable: " + chip.name)
        continue
      }
      const label = chip.name
      // NOTE: chips hide on trigger END, not start — disabling the row on
      // start would swallow the triggerEnd event (breaks SIK + LEAF).
      inter.onTriggerStart.add(() => this.onChipPinched(seconds, label))
      // Highlight when aimed at.
      inter.onHoverEnter.add(() => {
        chip.getTransform().setLocalScale(new vec3(1.15, 1.15, 1.15))
      })
      const unhover = () => {
        chip.getTransform().setLocalScale(new vec3(1, 1, 1))
      }
      inter.onHoverExit.add(unhover)
      const endPinch = () => {
        unhover()
        if (this.state !== "empty") {
          this.hideChips(true) // hide immediately after the pinch completes
        }
      }
      inter.onTriggerEnd.add(endPinch)
      inter.onTriggerEndOutside.add(endPinch)
    }
  }

  private chipSeconds(chipName: string): number {
    if (chipName.indexOf("2min") >= 0) return 120
    if (chipName.indexOf("5min") >= 0) return 300
    if (chipName.indexOf("8min") >= 0) return 480
    if (chipName.indexOf("10min") >= 0) return 600
    return -1
  }

  private onChipPinched(seconds: number, label: string): void {
    if (this.state !== "empty") {
      return
    }
    const together = this.getTogether()
    if (!isNull(together) && together.isTogetherOn()) {
      // Defer the chip hide to trigger end (see wireChips note).
      this.planTimer(seconds, this.potName + " " + label, false)
      return
    }
    // Defer the chip hide to trigger end (see wireChips note).
    this.createTimer(seconds, this.potName + " " + label, false)
  }

  private getTogether(): BurnyTogether | null {
    const root = findInScene("BurnyRoot")
    if (isNull(root)) {
      return null
    }
    return root.getComponent(BurnyTogether.getTypeName()) as BurnyTogether
  }

  private wireRing(): void {
    if (isNull(this.ringInteractable)) {
      print("[Burny] " + this.potName + ": ring has no Interactable")
      return
    }
    this.ringInteractable.onTriggerStart.add(() => this.onRingTriggerStart())
    this.ringInteractable.onTriggerEnd.add(() => this.onRingTriggerEnd())
    this.ringInteractable.onTriggerEndOutside.add(() => this.onRingTriggerEnd())
    this.ringInteractable.onTriggerCanceled.add(() => {
      this.holding = false
      this.holdT = 0
    })
  }

  private onRingTriggerStart(): void {
    if (this.state === "done") {
      this.dismissAlert()
      return
    }
    if (this.state === "waiting" && this.readyToStart) {
      this.startWaitingTimer() // "Start now" pinch: begin the timer, never auto
      return
    }
    if (
      this.state === "running" ||
      this.state === "paused" ||
      this.state === "planned" ||
      this.state === "waiting"
    ) {
      this.holding = true
      this.holdT = 0
    }
  }

  private onRingTriggerEnd(): void {
    if (!this.holding) {
      return
    }
    this.holding = false
    if (this.holdT >= HOLD_TO_CANCEL) {
      return // cancel already fired mid-hold
    }
    this.holdT = 0
    this.togglePause()
  }

  private togglePause(): void {
    if (this.state === "running") {
      this.pauseTimer()
    } else if (this.state === "paused") {
      this.resumeTimer()
    }
  }

  /** Pause a running timer (quick pinch / voice "pause"). False if not running. */
  pauseTimer(): boolean {
    if (this.state !== "running") {
      return false
    }
    this.state = "paused"
    this.updateDetailText()
    print("[Burny] " + this.potName + " paused at " + formatTime(this.remainingSeconds))
    return true
  }

  /** Resume a paused timer (quick pinch / voice "resume"). False if not paused. */
  resumeTimer(): boolean {
    if (this.state !== "paused") {
      return false
    }
    this.state = "running"
    this.updateDetailText()
    print("[Burny] " + this.potName + " resumed at " + formatTime(this.remainingSeconds))
    return true
  }

  /** Cancel a running/paused timer (pinch-hold / voice "cancel"). False if none. */
  cancelTimer(): boolean {
    if (
      this.state !== "running" &&
      this.state !== "paused" &&
      this.state !== "planned" &&
      this.state !== "waiting"
    ) {
      return false
    }
    this.state = "empty"
    this.totalSeconds = 0
    this.remainingSeconds = 0
    this.dishName = null
    this.waitRemaining = 0
    this.readyToStart = false
    this.holding = false
    this.holdT = 0
    this.animatingOut = true
    this.animT = 0
    this.hideDetail(false)
    print("[Burny] " + this.potName + " cancelled")
    return true
  }

  /** Clear a finished alert (Done pinch / voice "dismiss"). False if not done. */
  dismissAlert(): boolean {
    if (this.state !== "done") {
      return false
    }
    this.state = "empty"
    this.totalSeconds = 0
    this.remainingSeconds = 0
    this.dishName = null
    this.alertT = 0
    this.animatingOut = true
    this.animT = 0
    this.hideDetail(false)
    print("[Burny] " + this.potName + " alert dismissed")
    return true
  }

  // ---- per-frame ----

  private onUpdateLocal(e: UpdateEvent): void {
    const dt = e.getDeltaTime()
    if (this.state === "running") {
      this.remainingSeconds -= dt
      if (this.remainingSeconds <= 0) {
        this.remainingSeconds = 0
        this.onTimerDone()
      } else {
        this.refreshProgress()
      }
    } else if (this.state === "waiting") {
      this.updateWaiting(dt)
    } else if (this.state === "done") {
      this.updateAlert(dt)
    }
    // Pinch-hold tracking (quick pinch < 1 s never cancels).
    if (
      this.holding &&
      (this.state === "running" ||
        this.state === "paused" ||
        this.state === "planned" ||
        this.state === "waiting")
    ) {
      this.holdT += dt
      if (this.holdT >= HOLD_TO_CANCEL) {
        this.cancelTimer()
      }
    }
    // Forced detail countdown (voice query).
    if (this.forcedDetailT > 0) {
      this.forcedDetailT -= dt
      if (!isNull(this.detailObj) && !this.detailObj.enabled) {
        this.showDetail()
      }
      if (this.forcedDetailT <= 0 && !this.gazed) {
        this.hideDetail(false)
      }
    }
    // Edit confirmation window (delta suffix in the label).
    if (this.editFlashT > 0) {
      this.editFlashT -= dt
      if (this.editFlashT <= 0) {
        this.editFlashT = 0
        this.updateDetailText()
      }
    }
    // Pending (overlap-delayed) chime.
    if (this.chimePendingT > 0) {
      this.chimePendingT -= dt
      if (this.chimePendingT <= 0) {
        this.playChimeNow()
      }
    }
    this.refreshColor()
    this.refreshScale(dt)
    this.updateHat(dt)
    this.refreshFade(this.detailFade, dt)
    this.refreshFade(this.chipFade, dt)
    this.refreshFade(this.hintFade, dt)
  }

  private refreshProgress(): void {
    const frac = this.totalSeconds > 0 ? this.remainingSeconds / this.totalSeconds : 0
    const shown = Math.ceil(frac * SEGMENTS)
    for (let i = 0; i < this.progressSegs.length; i++) {
      this.progressSegs[i].enabled = i < shown
    }
    const whole = Math.ceil(this.remainingSeconds)
    if (whole !== this.lastPrintedSecond) {
      this.lastPrintedSecond = whole
      this.updateDetailText()
    }
  }

  /** Single authority for ring color: state -> hold feedback -> done flash. */
  private refreshColor(): void {
    if (isNull(this.ringMaterial)) {
      return
    }
    if (this.state === "done") {
      const k = 0.5 + 0.5 * Math.sin(this.pulseT * Math.PI * 2 * 2)
      this.ringMaterial.mainPass.baseColor = new vec4(0.4 + 0.6 * k, 1, 0.5 + 0.5 * k, 1)
      return
    }
    if (this.state === "waiting" && this.readyToStart) {
      const k = 0.5 + 0.5 * Math.sin(getTime() * Math.PI * 2 * 2)
      this.ringMaterial.mainPass.baseColor = new vec4(0.4 + 0.6 * k, 1, 0.5 + 0.5 * k, 1)
      return
    }
    let c: vec4 = COL_RUN
    if (this.state === "paused") {
      c = COL_PAUSED
    } else if (this.state === "running" && this.remainingSeconds <= WARN_SECONDS) {
      c = COL_WARN
    } else if (this.state === "planned" || this.state === "waiting") {
      c = COL_DIM
    }
    if (
      this.holding &&
      (this.state === "running" ||
        this.state === "paused" ||
        this.state === "planned" ||
        this.state === "waiting")
    ) {
      // Visible hold-progress feedback: ring shifts toward red as the hold fills.
      const f = Math.min(1, this.holdT / HOLD_TO_CANCEL) * 0.85
      c = new vec4(
        c.x + (COL_HOLD.x - c.x) * f,
        c.y + (COL_HOLD.y - c.y) * f,
        c.z + (COL_HOLD.z - c.z) * f,
        1
      )
    }
    this.ringMaterial.mainPass.baseColor = c
  }

  /** Single authority for ring scale: anim * pulse * hold * done * gaze. */
  private refreshScale(dt: number): void {
    if (isNull(this.ringPivot)) {
      return
    }
    let s = 1
    if (this.animatingOut) {
      this.animT += dt
      const f = Math.min(1, this.animT / SCALE_OUT_TIME)
      s = Math.max(0.001, 1 - f)
      if (f >= 1) {
        this.setRingVisible(false)
        this.animatingOut = false
        return
      }
    } else if (this.state === "running" || this.state === "done" || this.state === "paused") {
      if (this.animT < SCALE_IN_TIME) {
        this.animT += dt
        const f = Math.min(1, this.animT / SCALE_IN_TIME)
        s = f * f * (3 - 2 * f)
      }
      if (this.state === "running" && this.remainingSeconds <= WARN_SECONDS) {
        this.pulseT += dt
        s *= 1 + 0.04 * Math.sin(this.pulseT * Math.PI * 2 * 2)
      }
      if (this.state === "done") {
        this.pulseT += dt
        s *= DONE_SCALE
      }
      if (this.holding && this.state !== "done") {
        const f = Math.min(1, this.holdT / HOLD_TO_CANCEL)
        s *= 1 - 0.15 * f // ring tightens slightly as the hold fills
      }
      if (this.gazed) {
        s *= GAZE_HIGHLIGHT_SCALE
      }
    }
    this.ringPivot.getTransform().setLocalScale(new vec3(s, s, s))
  }

  private onTimerDone(): void {
    this.state = "done"
    this.pulseT = 0
    this.alertT = 0
    this.chimeRepeatT = 0
    if (!isNull(this.hatObj)) {
      this.hatObj.enabled = true
      this.hatHopping = true
      this.hatHopT = 0
    }
    for (const seg of this.progressSegs) {
      seg.enabled = true
    }
    this.updateDetailText()
    this.tryPlayChime()
    print("[Burny] " + this.potName + " DONE")
  }

  /** Waiting countdown: at zero the pot flashes + chimes "Start now" (no auto-start). */
  private updateWaiting(dt: number): void {
    if (this.readyToStart) {
      return
    }
    this.waitRemaining -= dt
    if (this.waitRemaining <= 0) {
      this.waitRemaining = 0
      this.readyToStart = true
      this.updateDetailText()
      this.tryPlayChime()
      print("[Burny] " + this.potName + " ready to start")
      return
    }
    const whole = Math.ceil(this.waitRemaining)
    if (whole !== this.lastPrintedSecond) {
      this.lastPrintedSecond = whole
      this.updateDetailText()
    }
  }

  /**
   * Chef-hat icon: visible only while running (wobbles in the last 10 s).
   * On finish it hops once, then hides. Position-only motion so it never
   * fights the hat's Billboard rotation.
   */
  private updateHat(dt: number): void {
    if (isNull(this.hatObj)) {
      return
    }
    const t = this.hatObj.getTransform()
    if (this.hatHopping) {
      this.hatHopT += dt
      const f = Math.min(1, this.hatHopT / HAT_HOP_TIME)
      const k = Math.sin(f * Math.PI)
      t.setLocalPosition(
        new vec3(this.hatBase.x + k * 1.5, this.hatBase.y + k * 3, this.hatBase.z)
      )
      if (f >= 1) {
        this.hatHopping = false
        t.setLocalPosition(this.hatBase)
        this.hatObj.enabled = false
      }
      return
    }
    if (this.state === "running") {
      this.hatObj.enabled = true
      if (this.remainingSeconds <= WARN_SECONDS) {
        const sway = Math.sin(getTime() * Math.PI * 2 * 2) * 0.5
        t.setLocalPosition(new vec3(this.hatBase.x + sway, this.hatBase.y, this.hatBase.z))
      } else {
        t.setLocalPosition(this.hatBase)
      }
      return
    }
    this.hatObj.enabled = false
  }

  private updateAlert(dt: number): void {
    this.alertT += dt
    if (this.alertT < ALERT_REPEAT_WINDOW) {
      this.chimeRepeatT += dt
      if (this.chimeRepeatT >= ALERT_REPEAT_EVERY) {
        this.chimeRepeatT = 0
        this.tryPlayChime()
      }
    }
  }

  private tryPlayChime(): void {
    if (isNull(this.chimeAudio)) {
      return
    }
    const now = getTime()
    const gap = now - lastChimeStart
    if (gap < CHIME_OVERLAP_GAP) {
      // Another pot chimed very recently: delay so sounds don't overlap.
      this.chimePendingT = CHIME_OVERLAP_GAP - gap
      return
    }
    this.playChimeNow()
  }

  private playChimeNow(): void {
    if (isNull(this.chimeAudio)) {
      return
    }
    lastChimeStart = getTime()
    this.chimeAudio.play(1)
  }

  private updateDetailText(): void {
    if (isNull(this.detailText)) {
      return
    }
    const name = this.displayName()
    const flash = this.editFlashT > 0 && this.editDelta !== 0
      ? " " + this.formatDelta(this.editDelta)
      : ""
    if (this.state === "running") {
      this.detailText.text = name + " " + formatTime(this.remainingSeconds) + flash
    } else if (this.state === "paused") {
      this.detailText.text = name + " Paused " + formatTime(this.remainingSeconds) + flash
    } else if (this.state === "done") {
      this.detailText.text = name + " Done"
    } else if (this.state === "planned") {
      this.detailText.text = name + " " + formatTime(this.totalSeconds) + flash
    } else if (this.state === "waiting") {
      this.detailText.text = this.readyToStart
        ? "Start now"
        : "Start in " + formatTime(this.waitRemaining)
    }
  }

  /** Detail label name: voice dish ("Rice") when set, else the pot name. */
  private displayName(): string {
    if (isNull(this.dishName) || this.dishName.length === 0) {
      return this.potName
    }
    return this.dishName
      .split(" ")
      .map((w) => (w.length === 0 ? w : w.charAt(0).toUpperCase() + w.substring(1)))
      .join(" ")
  }

  // ---- visibility + fades ----

  private makeFade(obj: SceneObject): Fade {
    return {obj: obj, base: obj.getTransform().getLocalScale(), t: 0, dir: 0, active: false}
  }

  private showChips(): void {
    this.startFade(this.chipFade, 1)
    if (!sessionCreated) {
      this.startFade(this.hintFade, 1)
    } else if (!isNull(this.hintObj)) {
      this.hintObj.enabled = false
    }
  }

  private hideChips(instant: boolean): void {
    if (instant) {
      if (!isNull(this.chipRow)) this.chipRow.enabled = false
      if (!isNull(this.hintObj)) this.hintObj.enabled = false
      if (!isNull(this.chipFade)) this.chipFade.active = false
      if (!isNull(this.hintFade)) this.hintFade.active = false
      return
    }
    this.startFade(this.chipFade, -1)
    this.startFade(this.hintFade, -1)
  }

  private showDetail(): void {
    this.updateDetailText()
    this.startFade(this.detailFade, 1)
  }

  private hideDetail(instant: boolean): void {
    if (instant) {
      if (!isNull(this.detailObj)) this.detailObj.enabled = false
      if (!isNull(this.detailFade)) this.detailFade.active = false
      return
    }
    this.startFade(this.detailFade, -1)
  }

  private startFade(fade: Fade | null, dir: number): void {
    if (isNull(fade)) {
      return
    }
    if (dir > 0) {
      fade.obj.enabled = true
      fade.obj.getTransform().setLocalScale(fade.base.uniformScale(0.6))
    }
    fade.dir = dir
    fade.t = 0
    fade.active = true
  }

  private refreshFade(fade: Fade | null, dt: number): void {
    if (isNull(fade) || !fade.active) {
      return
    }
    fade.t += dt
    if (fade.dir > 0) {
      const f = Math.min(1, fade.t / 0.2)
      const s = 0.6 + 0.4 * (f * f * (3 - 2 * f))
      fade.obj.getTransform().setLocalScale(fade.base.uniformScale(s))
      if (f >= 1) {
        fade.active = false
        fade.obj.getTransform().setLocalScale(fade.base)
      }
    } else {
      const f = Math.min(1, fade.t / FADE_OUT_TIME)
      const s = Math.max(0.001, 1 - f)
      fade.obj.getTransform().setLocalScale(fade.base.uniformScale(s))
      if (f >= 1) {
        fade.active = false
        fade.obj.enabled = false
        fade.obj.getTransform().setLocalScale(fade.base)
      }
    }
  }

  private setRingVisible(v: boolean): void {
    if (!isNull(this.ringPivot)) {
      this.ringPivot.enabled = v
    }
  }

  // ---- setup (unchanged phase A builders) ----

  private configureColliders(): void {
    if (!isNull(this.ringPivot)) {
      const col = this.ringPivot.getComponent("Physics.ColliderComponent") as ColliderComponent
      if (!isNull(col)) {
        const box = Shape.createBoxShape()
        box.size = new vec3(24, 24, 8)
        col.shape = box
      }
    }
    if (!isNull(this.chipRow)) {
      const n = this.chipRow.getChildrenCount()
      for (let i = 0; i < n; i++) {
        const chip = this.chipRow.getChild(i)
        const col = chip.getComponent("Physics.ColliderComponent") as ColliderComponent
        if (!isNull(col)) {
          const box = Shape.createBoxShape()
          box.size = new vec3(7.0, 4.6, 6)
          col.shape = box
        }
      }
    }
  }

  private buildRing(): void {
    if (isNull(this.ringPivot)) {
      return
    }
    const template = findChildRecursive(this.ringPivot, "SegTemplate" + (this.potIndex + 1))
    if (isNull(template)) {
      print("[Burny] " + this.potName + ": SegTemplate NOT FOUND")
      return
    }
    const templateVisual = template.getComponent("Component.RenderMeshVisual") as RenderMeshVisual
    if (isNull(templateVisual) || isNull(templateVisual.mesh)) {
      print("[Burny] " + this.potName + ": template has no mesh")
      return
    }
    const mesh = templateVisual.mesh
    this.ringMaterial = templateVisual.mainMaterial
    if (isNull(this.ringMaterial)) {
      print("[Burny] " + this.potName + ": template has no material")
      return
    }
    const trackMaterial = this.ringMaterial.clone()
    trackMaterial.mainPass.baseColor = new vec4(0.45, 0.6, 0.75, 1)

    const templateRot = template.getTransform().getLocalRotation()
    const templateScale = template.getTransform().getLocalScale()
    for (let i = 0; i < SEGMENTS; i++) {
      const a = (Math.PI / 2 - (i / SEGMENTS) * Math.PI * 2) // deplete clockwise from top
      const px = Math.cos(a) * RING_RADIUS
      const py = Math.sin(a) * RING_RADIUS
      const seg = global.scene.createSceneObject("Seg" + i)
      seg.setParent(this.ringPivot)
      const visual = seg.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
      visual.mesh = mesh
      visual.mainMaterial = this.ringMaterial
      seg.getTransform().setLocalPosition(new vec3(px, py, -0.1))
      seg.getTransform().setLocalRotation(templateRot)
      seg.getTransform().setLocalScale(templateScale)
      this.progressSegs.push(seg)
      const track = global.scene.createSceneObject("Track" + i)
      track.setParent(this.ringPivot)
      const trackVisual = track.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
      trackVisual.mesh = mesh
      trackVisual.mainMaterial = trackMaterial
      track.getTransform().setLocalPosition(new vec3(px, py, -0.3))
      track.getTransform().setLocalRotation(templateRot)
      track.getTransform().setLocalScale(new vec3(1.7, 1, 0.5))
      this.trackSegs.push(track)
    }
  }
}
