// START ALL scheduling: the longest planned timer starts now and the rest
// wait their stagger so all finish together. Verifies the scheduling
// invariant (wait + duration == longest for every pot), the waiting
// countdown + "Start in M:SS" label, and that the detail shows only on the
// gazed pot. (True wall-clock finish coincidence is not covered here.)

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, findSceneObjectByName} from "Leaf.lspkg/Utils/common/Utils"
import {BurnyLeafInteractor} from "./BurnyLeafInteractor"
import {getBurnyHooks} from "./BurnyHooks"

@component
export class BurnyTogetherStartScenario extends Scenario {
  async run(): Promise<void> {
    const hooks = getBurnyHooks()
    hooks.resetSession()
    hooks.clearGazeOverride()
    const interactor = new BurnyLeafInteractor()
    await sleep(1500)

    // Plan 2/5/10 minutes across the three pots.
    await interactor.tapTogether()
    const chips = ["2min", "5min", "10min"]
    for (let i = 0; i < 3; i++) {
      hooks.simulateGaze(i)
      await sleep(600)
      await interactor.tapChip(i, chips[i])
      expect(hooks.getPotState(i)).toBe("planned")
    }

    // START ALL: longest (pot 3, 600 s) runs now; the rest wait.
    await interactor.tapStartAll()
    expect(hooks.getPotState(2)).toBe("running")
    expect(hooks.getPotState(0)).toBe("waiting")
    expect(hooks.getPotState(1)).toBe("waiting")
    expect(hooks.getRemaining(2)).toBeGreaterThan(590)
    expect(findSceneObjectByName("StartAll").enabled).toBe(false)

    // Scheduling invariant, read immediately: wait + duration == longest.
    const w0 = hooks.getWaitRemaining(0)
    const w1 = hooks.getWaitRemaining(1)
    expect(w0).toBeGreaterThan(470)
    expect(w0).toBeLessThan(481)
    expect(w1).toBeGreaterThan(290)
    expect(w1).toBeLessThan(301)
    expect(Math.abs(w0 + 120 - 600)).toBeLessThan(1)
    expect(Math.abs(w1 + 300 - 600)).toBeLessThan(1)

    // The waiting countdown runs.
    await sleep(1000)
    expect(hooks.getWaitRemaining(0)).toBeLessThan(w0)

    // "Start in M:SS" on the gazed pot only.
    hooks.simulateGaze(0)
    await sleep(400)
    expect(hooks.isDetailVisible(0)).toBe(true)
    expect(hooks.getDetailText(0).includes("Start in")).toBe(true)
    expect(hooks.getDetailText(0).includes(":")).toBe(true)
    hooks.lookAway()
    await sleep(600)
    expect(hooks.isDetailVisible(0)).toBe(false)
    hooks.clearGazeOverride() // leave the lens in live-gaze mode
  }
}
