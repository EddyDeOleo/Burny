// Done criterion 1: create timers by gaze + pinch.
// Aim at an empty pot -> chips appear -> pinch a chip -> ring on THAT pot only.
// Repeat on all three pots; all 3 rings run with their own remaining times.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {BurnyLeafInteractor} from "./BurnyLeafInteractor"
import {getBurnyHooks} from "./BurnyHooks"

@component
export class BurnyCreateScenario extends Scenario {
  async run(): Promise<void> {
    const hooks = getBurnyHooks()
    hooks.resetSession()
    hooks.clearGazeOverride()
    const interactor = new BurnyLeafInteractor()
    await sleep(1500)

    const chips = ["2min", "5min", "10min"]
    const minSeconds = [110, 290, 590]
    for (let i = 0; i < 3; i++) {
      hooks.simulateGaze(i)
      await sleep(600)
      expect(hooks.isChipRowVisible(i)).toBe(true)
      await interactor.tapChip(i, chips[i])
      expect(hooks.getPotState(i)).toBe("running")
      expect(hooks.isRingVisible(i)).toBe(true)
      // Chips hide immediately after one is pinched...
      expect(hooks.isChipRowVisible(i)).toBe(false)
      // ...and never appear on a pot that already has a timer.
      hooks.simulateGaze(i)
      await sleep(600)
      expect(hooks.isChipRowVisible(i)).toBe(false)
    }

    // All 3 rings run at once, each with its own correct remaining time.
    for (let i = 0; i < 3; i++) {
      expect(hooks.isRingVisible(i)).toBe(true)
      expect(hooks.getRemaining(i)).toBeGreaterThan(minSeconds[i])
    }
    expect(hooks.getRemaining(1)).toBeGreaterThan(hooks.getRemaining(0))
    expect(hooks.getRemaining(2)).toBeGreaterThan(hooks.getRemaining(1))
    hooks.clearGazeOverride() // leave the lens in live-gaze mode
  }
}
