// Done criterion 2: only the gazed pot shows detail.
// Sweep across running pots: exactly one detail label (name + exact time) at a
// time. Looking away leaves only small rings.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {getBurnyHooks} from "./BurnyHooks"

@component
export class BurnyDetailScenario extends Scenario {
  async run(): Promise<void> {
    const hooks = getBurnyHooks()
    hooks.resetSession()
    hooks.clearGazeOverride()
    await sleep(1500)

    hooks.createTimer(0, 120)
    hooks.createTimer(1, 300)
    hooks.createTimer(2, 480)
    await sleep(500)

    for (let i = 0; i < 3; i++) {
      hooks.simulateGaze(i)
      await sleep(600)
      expect(hooks.isDetailVisible(i)).toBe(true)
      for (let j = 0; j < 3; j++) {
        if (j !== i) {
          expect(hooks.isDetailVisible(j)).toBe(false)
        }
      }
      // Name + exact time in the label.
      const text = hooks.getDetailText(i)
      expect(text.includes("Pot " + (i + 1))).toBe(true)
      expect(text.includes(":")).toBe(true)
    }

    // Look away from the stove: only the small rings remain.
    hooks.lookAway()
    await sleep(600)
    for (let i = 0; i < 3; i++) {
      expect(hooks.isDetailVisible(i)).toBe(false)
      expect(hooks.isChipRowVisible(i)).toBe(false)
      expect(hooks.isRingVisible(i)).toBe(true)
    }
    hooks.clearGazeOverride() // leave the lens in live-gaze mode
  }
}
