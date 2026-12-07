// BurnyTogether: "Finish Together" mode. A TOGETHER toggle chip arms planning:
// while on, duration chips on empty gazed pots create PLANNED (dim, idle)
// rings instead of running timers. A START ALL chip (visible at 2+ planned)
// starts the longest timer now and staggers the rest so all finish together.
// Waiting pots prompt "Start now" with a flash + chime; the user pinches the
// ring to start — never automatic. Toggling off clears planned/waiting pots.

import {Interactable} from "SpectaclesInteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {PotController} from "./PotController"
import {findInScene} from "./BurnyUtil"

const LABEL_OFF = "TOGETHER"
const LABEL_ON = "TOGETHER ON"

@component
export class BurnyTogether extends BaseScriptComponent {
  private togetherOn: boolean = false
  private pots: PotController[] = []
  private startAllObj: SceneObject | null = null
  private toggleLabel: Text | null = null
  private startAllHeld: boolean = false // pinch in flight: don't hide mid-pinch
  private endTuneObj: SceneObject | null = null
  private endTuneBase: vec3 = new vec3(1, 1, 1)
  private endTuneHeld: boolean = false // pinch in flight: don't hide mid-pinch

  onAwake(): void {
    this.createEvent("OnStartEvent").bind(() => this.onStartLocal())
    this.createEvent("UpdateEvent").bind(() => {
      this.updateStartAllVisibility()
      this.updateEndTuneVisibility()
    })
  }

  private onStartLocal(): void {
    for (let i = 1; i <= 3; i++) {
      const potObj = findInScene("Pot" + i)
      if (isNull(potObj)) {
        continue
      }
      const ctrl = potObj.getComponent(PotController.getTypeName()) as PotController
      if (!isNull(ctrl)) {
        this.pots.push(ctrl)
      }
    }
    this.wireToggle()
    this.wireStartAll()
    this.wireEndTune()
    this.updateStartAllVisibility()
    this.updateEndTuneVisibility()
    print("[Burny] together mode ready (off — pinch TOGETHER to arm planning)")
  }

  isTogetherOn(): boolean {
    return this.togetherOn
  }

  /** START ALL: longest planned timer starts now, the rest wait their stagger. */
  startAll(): void {
    const planned: PotController[] = []
    for (const pot of this.pots) {
      if (pot.getState() === "planned") {
        planned.push(pot)
      }
    }
    if (planned.length < 2) {
      print("[Burny] together: plan at least two timers first")
      return
    }
    let longest = 0
    for (const pot of planned) {
      longest = Math.max(longest, pot.getTotalSeconds())
    }
    let started = 0
    for (const pot of planned) {
      const wait = longest - pot.getTotalSeconds()
      if (wait <= 0.05) {
        pot.startPlannedNow() // longest (ties share the start)
        started++
      } else {
        pot.enterWaiting(wait)
      }
    }
    print("[Burny] together: started " + started + ", "
      + (planned.length - started) + " waiting (longest " + longest + "s)")
  }

  private toggleTogether(): void {
    this.togetherOn = !this.togetherOn
    this.setToggleLabel(this.togetherOn ? LABEL_ON : LABEL_OFF)
    if (!this.togetherOn) {
      this.clearPlannedAndWaiting()
    }
    print("[Burny] together mode "
      + (this.togetherOn ? "ON (chips plan, START ALL runs)" : "off"))
  }

  /** Toggling off returns planned/waiting pots to empty (timers untouched). */
  private clearPlannedAndWaiting(): void {
    for (const pot of this.pots) {
      const state = pot.getState()
      if (state === "planned" || state === "waiting") {
        pot.cancelTimer()
      }
    }
  }

  private updateStartAllVisibility(): void {
    if (isNull(this.startAllObj)) {
      return
    }
    let planned = 0
    for (const pot of this.pots) {
      if (pot.getState() === "planned") {
        planned++
      }
    }
    // NOTE: never hide mid-pinch — disabling the chip on trigger start would
    // swallow the triggerEnd event (breaks SIK + LEAF). It hides on release.
    this.startAllObj.enabled = planned >= 2 || this.startAllHeld
  }

  /** Wire the TOGETHER toggle chip (pinch to arm/disarm planning). */
  private wireToggle(): void {
    const toggle = findInScene("TogetherToggle")
    if (isNull(toggle)) {
      print("[Burny] together: TogetherToggle button not in scene")
      return
    }
    const inter = toggle.getComponent(Interactable.getTypeName()) as Interactable
    if (isNull(inter)) {
      print("[Burny] together: TogetherToggle has no Interactable")
      return
    }
    inter.onTriggerStart.add(() => this.toggleTogether())
    const toggleBase = toggle.getTransform().getLocalScale()
    inter.onHoverEnter.add(() => {
      toggle.getTransform().setLocalScale(toggleBase.uniformScale(1.15))
    })
    const unhover = () => {
      toggle.getTransform().setLocalScale(toggleBase)
    }
    inter.onHoverExit.add(unhover)
    inter.onTriggerEnd.add(unhover)
    const col = toggle.getComponent("Physics.ColliderComponent") as ColliderComponent
    if (!isNull(col)) {
      const box = Shape.createBoxShape()
      box.size = new vec3(12.6, 4.6, 6)
      col.shape = box
    }
    const n = toggle.getChildrenCount()
    for (let i = 0; i < n; i++) {
      const label = toggle.getChild(i).getComponent("Component.Text") as Text
      if (!isNull(label)) {
        this.toggleLabel = label
        break
      }
    }
    this.setToggleLabel(LABEL_OFF)
  }

  /** Wire the START ALL chip (pinch to schedule + start the planned pots). */
  private wireStartAll(): void {
    const startAll = findInScene("StartAll")
    if (isNull(startAll)) {
      print("[Burny] together: StartAll button not in scene")
      return
    }
    this.startAllObj = startAll
    const inter = startAll.getComponent(Interactable.getTypeName()) as Interactable
    if (isNull(inter)) {
      print("[Burny] together: StartAll has no Interactable")
      return
    }
    inter.onTriggerStart.add(() => {
      this.startAllHeld = true
      this.startAll()
    })
    const startBase = startAll.getTransform().getLocalScale()
    inter.onHoverEnter.add(() => {
      startAll.getTransform().setLocalScale(startBase.uniformScale(1.15))
    })
    const unhover = () => {
      startAll.getTransform().setLocalScale(startBase)
    }
    inter.onHoverExit.add(unhover)
    const release = () => {
      this.startAllHeld = false
      unhover()
    }
    inter.onTriggerEnd.add(release)
    inter.onTriggerEndOutside.add(release)
    inter.onTriggerCanceled.add(() => {
      this.startAllHeld = false
    })
    const col = startAll.getComponent("Physics.ColliderComponent") as ColliderComponent
    if (!isNull(col)) {
      const box = Shape.createBoxShape()
      box.size = new vec3(11.6, 4.6, 6)
      col.shape = box
    }
  }

  private setToggleLabel(text: string): void {
    if (!isNull(this.toggleLabel)) {
      this.toggleLabel.text = text
    }
  }

  /** Wire the END TUNE pill (pinch to silence every alarming timer). */
  private wireEndTune(): void {
    const pill = findInScene("EndTune")
    if (isNull(pill)) {
      print("[Burny] together: EndTune button not in scene")
      return
    }
    this.endTuneObj = pill
    this.endTuneBase = pill.getTransform().getLocalScale()
    const inter = pill.getComponent(Interactable.getTypeName()) as Interactable
    if (isNull(inter)) {
      print("[Burny] together: EndTune has no Interactable")
      return
    }
    inter.onTriggerStart.add(() => {
      this.endTuneHeld = true
      this.dismissAllAlerts()
    })
    inter.onHoverEnter.add(() => {
      pill.getTransform().setLocalScale(this.endTuneBase.uniformScale(1.15))
    })
    const unhover = () => {
      pill.getTransform().setLocalScale(this.endTuneBase)
    }
    inter.onHoverExit.add(unhover)
    const release = () => {
      this.endTuneHeld = false
      unhover()
    }
    inter.onTriggerEnd.add(release)
    inter.onTriggerEndOutside.add(release)
    inter.onTriggerCanceled.add(() => {
      this.endTuneHeld = false
    })
    const col = pill.getComponent("Physics.ColliderComponent") as ColliderComponent
    if (!isNull(col)) {
      const box = Shape.createBoxShape()
      box.size = new vec3(10.6, 4.6, 6)
      col.shape = box
    }
  }

  /** END TUNE pinch: clear every finished alert, never touch live timers. */
  private dismissAllAlerts(): void {
    let cleared = 0
    for (const pot of this.pots) {
      if (pot.dismissAlert()) {
        cleared++
      }
    }
    print("[Burny] together: end tune cleared " + cleared + " alert(s)")
  }

  /** Contextual: the pill exists only while a timer alarms. */
  private updateEndTuneVisibility(): void {
    if (isNull(this.endTuneObj)) {
      return
    }
    let alarming = false
    for (const pot of this.pots) {
      if (pot.getState() === "done") {
        alarming = true
        break
      }
    }
    // NOTE: never hide mid-pinch — disabling the pill on trigger start would
    // swallow the triggerEnd event (breaks SIK + LEAF). It hides on release.
    const was = this.endTuneObj.enabled
    this.endTuneObj.enabled = alarming || this.endTuneHeld
    if (was && !alarming && !this.endTuneHeld) {
      this.endTuneObj.getTransform().setLocalScale(this.endTuneBase)
    }
  }
}
