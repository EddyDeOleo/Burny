// BurnyVoice: voice command stubs (phase B wires real ASR when available).
// Voice is primary on real glasses; in the preview, preset chips do the same
// job. BOTH paths call PotController.createTimer() — the shared function.

import {PotController} from "./PotController"
import {BurnyGaze} from "./BurnyGaze"
import {findInScene} from "./BurnyUtil"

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
