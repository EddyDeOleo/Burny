// BurnyVoice: voice command handlers. Each command resolves a target pot
// (dish name, pot number, or gazed pot) and calls the SAME PotController
// action the pinch gestures use — voice and chips stay one shared path.

import {PotController} from "./PotController"
import {BurnyGaze} from "./BurnyGaze"
import {BurnyTogether} from "./BurnyTogether"
import {findInScene} from "./BurnyUtil"

/** Parsed target reference from a voice command (see BurnyVoiceListener). */
export type VoiceTarget =
  | {kind: "gazed"}
  | {kind: "number", n: number}
  | {kind: "dish", name: string}

@component
export class BurnyVoice extends BaseScriptComponent {
  /** "Eight minutes for the rice": create a timer on the gazed pot. */
  voiceCreate(minutes: number, foodName: string): void {
    const gaze = this.getGaze()
    const target = isNull(gaze) ? 0 : gaze.gazedIndex >= 0 ? gaze.gazedIndex : 0
    const pot = this.getPot(target)
    if (isNull(pot)) {
      return
    }
    const dish = foodName.trim()
    const spoken = dish === "" ? "timer" : dish
    pot.createTimer(minutes * 60, spoken, true, dish === "" ? null : dish)
    print("[Burny] voice: created " + minutes + " min for " + spoken + " on Pot " + (target + 1))
  }

  /** "How much is left?": force the detail label ~4 s on the gazed pot. */
  voiceQuery(): void {
    const gaze = this.getGaze()
    if (isNull(gaze) || gaze.gazedIndex < 0) {
      print("[Burny] voice: how much is left? (no gazed pot)")
      return
    }
    const pot = this.getPot(gaze.gazedIndex)
    if (isNull(pot)) {
      return
    }
    pot.showDetailForced(4)
    print("[Burny] voice: detail forced 4s on Pot " + (gaze.gazedIndex + 1))
  }

  /** "pause [the rice / pot two]": pause a running timer. */
  voicePause(target: VoiceTarget): void {
    const index = this.resolveTarget(target)
    if (index < 0) {
      return
    }
    const pot = this.getPot(index)
    if (isNull(pot)) {
      return
    }
    const label = this.potLabel(pot, index)
    if (pot.pauseTimer()) {
      print("[Burny] voice: paused " + label)
    } else {
      print("[Burny] voice: nothing to pause (" + label + " is " + pot.getState() + ")")
    }
  }

  /** "resume [the rice / pot two]": resume a paused timer. */
  voiceResume(target: VoiceTarget): void {
    const index = this.resolveTarget(target)
    if (index < 0) {
      return
    }
    const pot = this.getPot(index)
    if (isNull(pot)) {
      return
    }
    const label = this.potLabel(pot, index)
    if (pot.resumeTimer()) {
      print("[Burny] voice: resumed " + label)
    } else {
      print("[Burny] voice: nothing to resume (" + label + " is " + pot.getState() + ")")
    }
  }

  /** "cancel [the rice / pot two]": cancel a timer. Needs an explicit target. */
  voiceCancel(target: VoiceTarget): void {
    if (target.kind === "gazed") {
      // Destructive: a bare "cancel" never fires, even while gazing, so a
      // mis-heard word can't nuke a timer. The speaker must name one.
      print("[Burny] voice: say which timer to cancel "
        + "(\"cancel the rice\" / \"cancel pot two\")")
      return
    }
    const index = this.resolveTarget(target)
    if (index < 0) {
      return
    }
    const pot = this.getPot(index)
    if (isNull(pot)) {
      return
    }
    const label = this.potLabel(pot, index)
    if (pot.cancelTimer()) {
      print("[Burny] voice: cancelled " + label)
    } else if (pot.getState() === "done") {
      print("[Burny] voice: " + label + " already finished — say \"dismiss\" to clear it")
    } else {
      print("[Burny] voice: nothing to cancel on " + label)
    }
  }

  /** "dismiss/stop [the rice / pot two]": clear a finished (ringing) alert. */
  voiceDismiss(target: VoiceTarget): void {
    const index = this.resolveTarget(target)
    if (index < 0) {
      return
    }
    const pot = this.getPot(index)
    if (isNull(pot)) {
      return
    }
    const label = this.potLabel(pot, index)
    if (pot.dismissAlert()) {
      print("[Burny] voice: dismissed " + label)
    } else if (pot.getState() === "running" || pot.getState() === "paused") {
      print("[Burny] voice: " + label + " is still going — say \"cancel\" to stop it")
    } else {
      print("[Burny] voice: no finished alert on " + label)
    }
  }

  /** "start all" / "finish together": run the START ALL scheduling action. */
  voiceStartAll(): void {
    const root = findInScene("BurnyRoot")
    if (isNull(root)) {
      return
    }
    const together = root.getComponent(BurnyTogether.getTypeName()) as BurnyTogether
    if (isNull(together)) {
      print("[Burny] voice: together mode not found")
      return
    }
    together.startAll()
  }

  /**
   * Resolve a voice target to a pot index, or -1 with a hint. Dish matches
   * must be exact and unique; numbers are 1-based ("pot two" -> index 1).
   */
  private resolveTarget(target: VoiceTarget): number {
    if (target.kind === "gazed") {
      const gaze = this.getGaze()
      if (!isNull(gaze) && gaze.gazedIndex >= 0) {
        return gaze.gazedIndex
      }
      print("[Burny] voice: look at a pot or name it (\"the rice\" / \"pot two\")")
      return -1
    }
    if (target.kind === "number") {
      const index = target.n - 1
      if (index >= 0 && !isNull(this.getPot(index))) {
        return index
      }
      print("[Burny] voice: there is no pot " + target.n)
      return -1
    }
    const matches: number[] = []
    for (let i = 0; i < 3; i++) {
      const pot = this.getPot(i)
      if (!isNull(pot) && pot.getDishName() === target.name) {
        matches.push(i)
      }
    }
    if (matches.length === 1) {
      return matches[0]
    }
    if (matches.length === 0) {
      print("[Burny] voice: no timer called \"" + target.name + "\"")
    } else {
      print("[Burny] voice: more than one \"" + target.name + "\" — say the pot number")
    }
    return -1
  }

  /** Log label: "the rice (Pot 2)" for dished pots, else "Pot 1". */
  private potLabel(pot: PotController, index: number): string {
    const dish = pot.getDishName()
    if (isNull(dish) || dish.length === 0) {
      return "Pot " + (index + 1)
    }
    return "the " + dish + " (Pot " + (index + 1) + ")"
  }

  private getGaze(): BurnyGaze | null {
    const root = findInScene("BurnyRoot")
    if (isNull(root)) {
      return null
    }
    return root.getComponent(BurnyGaze.getTypeName()) as BurnyGaze
  }

  private getPot(index: number): PotController | null {
    const potObj = findInScene("Pot" + (index + 1))
    if (isNull(potObj)) {
      return null
    }
    return potObj.getComponent(PotController.getTypeName()) as PotController
  }
}
