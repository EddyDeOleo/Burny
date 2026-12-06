// BurnyTestHooks: stable query/control surface for LEAF scenarios.
// LEAF finds this component by scene object name ("BurnyRoot") and calls these
// methods to drive gaze/time deterministically and read timer state.

import {PotController, resetBurnySession} from "./PotController"
import {BurnyGaze} from "./BurnyGaze"
import {BurnyVoiceListener} from "./BurnyVoiceListener"
import {findInScene} from "./BurnyUtil"

@component
export class BurnyTestHooks extends BaseScriptComponent {
  getPotState(potIndex: number): string {
    const pot = this.getPot(potIndex)
    return isNull(pot) ? "missing" : (pot.getState() as string)
  }

  getRemaining(potIndex: number): number {
    const pot = this.getPot(potIndex)
    return isNull(pot) ? -1 : pot.getRemaining()
  }

  getWaitRemaining(potIndex: number): number {
    const pot = this.getPot(potIndex)
    return isNull(pot) ? -1 : pot.getWaitRemaining()
  }

  /** Jump a waiting countdown (same ready path as natural expiry). */
  setWait(potIndex: number, seconds: number): void {
    const pot = this.getPot(potIndex)
    if (!isNull(pot)) {
      pot.debugSetWait(seconds)
    }
  }

  getGazed(): number {
    const gaze = this.getGaze()
    return isNull(gaze) ? -99 : gaze.gazedIndex
  }

  isDetailVisible(potIndex: number): boolean {
    const detail = findInScene("Detail" + (potIndex + 1))
    return !isNull(detail) && detail.isEnabledInHierarchy
  }

  isChipRowVisible(potIndex: number): boolean {
    const row = findInScene("ChipRow" + (potIndex + 1))
    return !isNull(row) && row.isEnabledInHierarchy
  }

  isRingVisible(potIndex: number): boolean {
    const ring = findInScene("Pot" + (potIndex + 1) + " Ring")
    return !isNull(ring) && ring.isEnabledInHierarchy
  }

  isHintVisible(potIndex: number): boolean {
    const hint = findInScene("Hint" + (potIndex + 1))
    return !isNull(hint) && hint.isEnabledInHierarchy
  }

  getDetailText(potIndex: number): string {
    const detail = findInScene("Detail" + (potIndex + 1))
    if (isNull(detail)) {
      return ""
    }
    const text = detail.getComponent("Component.Text") as Text
    return isNull(text) ? "" : text.text
  }

  countLitSegments(potIndex: number): number {
    const pot = this.getPot(potIndex)
    if (isNull(pot)) {
      return -1
    }
    const ring = findInScene("Pot" + (potIndex + 1) + " Ring")
    if (isNull(ring)) {
      return -1
    }
    let lit = 0
    const n = ring.getChildrenCount()
    for (let i = 0; i < n; i++) {
      const child = ring.getChild(i)
      if (child.name.indexOf("Seg") === 0 && child.enabled) {
        lit++
      }
    }
    return lit
  }

  /** Drive gaze deterministically (same entry the dwell timer uses). */
  simulateGaze(potIndex: number): void {
    const gaze = this.getGaze()
    if (!isNull(gaze)) {
      gaze.forceGaze(potIndex)
    }
  }

  /** Act as if the user looked away from the stove. */
  lookAway(): void {
    const gaze = this.getGaze()
    if (!isNull(gaze)) {
      gaze.forceLookAway()
    }
  }

  /** Jump a running timer (same state the countdown reaches naturally). */
  setRemaining(potIndex: number, seconds: number): void {
    const pot = this.getPot(potIndex)
    if (!isNull(pot)) {
      pot.debugSetRemaining(seconds)
    }
  }

  /** Begin a ring hold through the real trigger handler (release with holdEnd). */
  holdStart(potIndex: number): void {
    const pot = this.getPot(potIndex)
    if (!isNull(pot)) {
      pot.debugHoldStart()
    }
  }

  /** Release a ring hold through the real trigger handler. */
  holdEnd(potIndex: number): void {
    const pot = this.getPot(potIndex)
    if (!isNull(pot)) {
      pot.debugHoldEnd()
    }
  }

  /** Create a timer through the shared entry (chips/voice call the same one). */
  createTimer(potIndex: number, seconds: number): void {
    const pot = this.getPot(potIndex)
    if (!isNull(pot)) {
      pot.createTimer(seconds, "Pot " + (potIndex + 1))
    }
  }

  /**
   * Deterministic session start (hint/session flags cleared). Also puts
   * voice in manual test mode: no autostart, no wake word, any live session
   * stopped — every scenario calls this first, so all runs are deterministic.
   */
  resetSession(): void {
    resetBurnySession()
    this.setVoiceHandsFree(false)
  }

  /** Config switch for voice tests: hands-free (autostart + wake word) or not. */
  setVoiceHandsFree(on: boolean): void {
    const root = findInScene("BurnyRoot")
    if (isNull(root)) {
      return
    }
    const listener = root.getComponent(
      BurnyVoiceListener.getTypeName()
    ) as BurnyVoiceListener
    if (!isNull(listener)) {
      listener.setHandsFree(on)
    }
  }

  /** Return gaze to the live camera path. */
  clearGazeOverride(): void {
    const gaze = this.getGaze()
    if (!isNull(gaze)) {
      gaze.clearOverride()
    }
  }

  getRingColor(potIndex: number): string {
    const pot = this.getPot(potIndex)
    return isNull(pot) ? "missing" : pot.getRingColorString()
  }

  isChimePlaying(potIndex: number): boolean {
    const pot = this.getPot(potIndex)
    return !isNull(pot) && pot.isChimePlaying()
  }

  private getPot(index: number): PotController | null {
    const potObj = findInScene("Pot" + (index + 1))
    if (isNull(potObj)) {
      return null
    }
    return potObj.getComponent(PotController.getTypeName()) as PotController
  }

  private getGaze(): BurnyGaze | null {
    const root = findInScene("BurnyRoot")
    if (isNull(root)) {
      return null
    }
    return root.getComponent(BurnyGaze.getTypeName()) as BurnyGaze
  }
}
