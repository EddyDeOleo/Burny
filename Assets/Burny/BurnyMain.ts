// BurnyMain: entry point on BurnyRoot. Validates the scene, then (phase A only)
// auto-creates a 45 s timer on Pot 1 so the basic ring flow can be verified in
// the preview. Phase B replaces the auto-create with chip/voice creation.

import {PotController} from "./PotController"
import {BurnyGaze} from "./BurnyGaze"
import {findInScene} from "./BurnyUtil"

@component
export class BurnyMain extends BaseScriptComponent {
  onAwake(): void {
    this.createEvent("OnStartEvent").bind(() => this.onStartLocal())
  }

  private onStartLocal(): void {
    const pots: PotController[] = []
    for (let i = 1; i <= 3; i++) {
      const potObj = findInScene("Pot" + i)
      if (isNull(potObj)) {
        print("[Burny] BurnyMain: Pot" + i + " NOT FOUND")
        continue
      }
      const ctrl = potObj.getComponent(PotController.getTypeName()) as PotController
      if (isNull(ctrl)) {
        print("[Burny] BurnyMain: Pot" + i + " has no PotController")
        continue
      }
      pots.push(ctrl)
    }
    const gazeObj = findInScene("BurnyRoot")
    const gaze = isNull(gazeObj)
      ? null
      : (gazeObj.getComponent(BurnyGaze.getTypeName()) as BurnyGaze)
    print("[Burny] main ready: pots=" + pots.length + " gaze=" + !isNull(gaze))
    // Timers are created by pinching preset chips (or voice) on a gazed pot.
  }
}
