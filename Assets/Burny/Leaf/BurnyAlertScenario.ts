// Done criterion 4: the alert lands on the right pot.
// 2min chip on pot A jumped to short time, longer timer on pot B; look at B
// when A finishes: A flashes + chimes in view (amber last 10 s first), and
// pinching A's finished ring dismisses it without affecting B.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {BurnyLeafInteractor} from "./BurnyLeafInteractor"
import {getBurnyHooks} from "./BurnyHooks"

@component
export class BurnyAlertScenario extends Scenario {
  async run(): Promise<void> {
    const hooks = getBurnyHooks()
    hooks.resetSession()
    hooks.clearGazeOverride()
    const interactor = new BurnyLeafInteractor()
    await sleep(1500)

    // Real 2min chip on pot A jumped short, longer shared-entry timer on pot B.
    hooks.simulateGaze(0)
    await sleep(600)
    await interactor.tapChip(0, "2min")
    expect(hooks.getPotState(0)).toBe("running")
    hooks.setRemaining(0, 14)
    await sleep(300)
    expect(hooks.getRemaining(0)).toBeLessThan(20)
    expect(hooks.getRemaining(0)).toBeGreaterThan(10)
    hooks.createTimer(1, 300)
    await sleep(300)

    // Last 10 s change color before the alert.
    hooks.setRemaining(0, 9)
    await sleep(400)
    expect(hooks.getRingColor(0)).toBe("1.00,0.65,0.15")

    // Look at pot B when A finishes: A still flashes in central view.
    hooks.simulateGaze(1)
    await sleep(400)
    hooks.setRemaining(0, 0.5)
    await sleep(1200)
    expect(hooks.getPotState(0)).toBe("done")
    expect(hooks.isRingVisible(0)).toBe(true)
    expect(hooks.getDetailText(0).includes("Done")).toBe(true)

    // The chime sounds from pot A (repeats every ~2.5 s for ~15 s).
    let heardA = false
    for (let k = 0; k < 10; k++) {
      if (hooks.isChimePlaying(0)) {
        heardA = true
      }
      await sleep(400)
    }
    expect(heardA).toBe(true)
    expect(hooks.isChimePlaying(1)).toBe(false)

    // Pinching A's finished ring dismisses it without affecting B.
    await interactor.tapRing(0)
    await sleep(500)
    expect(hooks.getPotState(0)).toBe("empty")
    expect(hooks.isRingVisible(0)).toBe(false)
    expect(hooks.getPotState(1)).toBe("running")
    expect(hooks.getRemaining(1)).toBeGreaterThan(280)
    hooks.clearGazeOverride() // leave the lens in live-gaze mode
  }
}
