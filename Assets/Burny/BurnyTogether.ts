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

  onAwake(): void {
    this.createEvent("OnStartEvent").bind(() => this.onStartLocal())
    this.createEvent("UpdateEvent").bind(() => this.updateStartAllVisibility())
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
    this.updateStartAllVisibility()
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
    inter.onHoverEnter.add(() => {
      toggle.getTransform().setLocalScale(new vec3(1.15, 1.15, 1.15))
    })
    const unhover = () => {
      toggle.getTransform().setLocalScale(new vec3(1, 1, 1))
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
    inter.onHoverEnter.add(() => {
      startAll.getTransform().setLocalScale(new vec3(1.15, 1.15, 1.15))
    })
    const unhover = () => {
      startAll.getTransform().setLocalScale(new vec3(1, 1, 1))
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
}
