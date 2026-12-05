// Done criterion 3: each gesture does exactly one thing.
// Single pinch pauses (dims, freezes, "Paused") / resumes; hold ~1 s cancels
// with progress feedback; a quick pinch never cancels.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {BurnyLeafInteractor} from "./BurnyLeafInteractor"
import {getBurnyHooks} from "./BurnyHooks"

@component
export class BurnyGesturesScenario extends Scenario {
  async run(): Promise<void> {
    const hooks = getBurnyHooks()
    hooks.resetSession()
    hooks.clearGazeOverride()
    const interactor = new BurnyLeafInteractor()
    await sleep(1500)

    hooks.createTimer(0, 300)
    await sleep(500)

    // Single pinch -> pause: label says Paused, time freezes.
    await interactor.tapRing(0)
    await sleep(200)
    expect(hooks.getPotState(0)).toBe("paused")
    expect(hooks.getDetailText(0).includes("Paused")).toBe(true)
    expect(hooks.getRingColor(0)).toBe("0.35,0.50,0.50")
    const frozen = hooks.getRemaining(0)
    await sleep(800)
    expect(hooks.getRemaining(0)).toBe(frozen)

    // Another pinch -> resume from where it stopped.
    await interactor.tapRing(0)
    await sleep(200)
    expect(hooks.getPotState(0)).toBe("running")
    const before = hooks.getRemaining(0)
    await sleep(800)
    expect(hooks.getRemaining(0)).toBeLessThan(before)

    // Pinch-hold ~1 s -> cancel with visible progress (ring shifts red first).
    hooks.holdStart(0)
    await sleep(500)
    const midHold = hooks.getRingColor(0)
    expect(midHold === "0.75,1.00,1.00").toBe(false) // hold feedback visible
    await sleep(800)
    hooks.holdEnd(0)
    await sleep(600)
    expect(hooks.getPotState(0)).toBe("empty")
    expect(hooks.isRingVisible(0)).toBe(false)

    // A quick pinch never cancels: it pauses instead.
    hooks.createTimer(0, 300)
    await sleep(400)
    await interactor.tapRing(0)
    await sleep(200)
    expect(hooks.getPotState(0)).toBe("paused")
    expect(hooks.getPotState(0)).not.toBe("empty")
    hooks.clearGazeOverride() // leave the lens in live-gaze mode
  }
}
