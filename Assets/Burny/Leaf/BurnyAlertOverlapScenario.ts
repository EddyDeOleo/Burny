// Done criterion 4 (second half): two timers ending together stay separate.
// Each keeps its own pot and both chimes stay audible (serialized, never
// stacked into noise): the second chime starts after the first.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {getBurnyHooks} from "./BurnyHooks"

@component
export class BurnyAlertOverlapScenario extends Scenario {
  async run(): Promise<void> {
    const hooks = getBurnyHooks()
    hooks.resetSession()
    hooks.clearGazeOverride()
    await sleep(1500)

    hooks.createTimer(0, 20)
    hooks.createTimer(1, 20)
    await sleep(300)
    hooks.setRemaining(0, 0.4)
    hooks.setRemaining(1, 0.4)

    let firstHeard0 = -1
    let firstHeard1 = -1
    for (let k = 0; k < 30; k++) {
      if (firstHeard0 < 0 && hooks.isChimePlaying(0)) {
        firstHeard0 = k
      }
      if (firstHeard1 < 0 && hooks.isChimePlaying(1)) {
        firstHeard1 = k
      }
      await sleep(200)
    }

    expect(hooks.getPotState(0)).toBe("done")
    expect(hooks.getPotState(1)).toBe("done")
    expect(firstHeard0 >= 0).toBe(true)
    expect(firstHeard1 >= 0).toBe(true)
    expect(firstHeard1).toBeGreaterThan(firstHeard0)
    hooks.clearGazeOverride() // leave the lens in live-gaze mode
  }
}
