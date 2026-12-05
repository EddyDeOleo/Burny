// Live camera path: gaze RELEASES ~1.5 s after looking away (real grace timer).
// PRECONDITION: the preview camera looks AWAY from the stove (e.g. identity
// rotation). Gaze is first forced onto Pot 2, then released to the live loop,
// which must hold it through the grace window and clear it after ~1.5 s.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {getBurnyHooks} from "./BurnyHooks"

@component
export class BurnyGazeReleaseScenario extends Scenario {
  async run(): Promise<void> {
    const hooks = getBurnyHooks()
    hooks.resetSession()
    hooks.clearGazeOverride()
    await sleep(1500)

    hooks.simulateGaze(1)
    await sleep(400)
    expect(hooks.getGazed()).toBe(1)

    // Back to the live loop with the camera aimed away: grace, then clear.
    hooks.clearGazeOverride()
    await sleep(1000)
    expect(hooks.getGazed()).toBe(1)
    await sleep(1200)
    expect(hooks.getGazed()).toBe(-1)
  }
}
