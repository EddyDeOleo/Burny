// Live camera path: gaze ACQUIRES through real center-of-view dwell.
// PRECONDITION (set by the operator before this run): the preview camera aims
// at Pot 2's ring. Dwell is 0.3 s, so 1.5 s is generous.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {getBurnyHooks} from "./BurnyHooks"

@component
export class BurnyGazeAcquireScenario extends Scenario {
  async run(): Promise<void> {
    const hooks = getBurnyHooks()
    hooks.resetSession()
    hooks.clearGazeOverride()
    await sleep(1500)
    expect(hooks.getGazed()).toBe(1)
    hooks.clearGazeOverride() // leave the lens in live-gaze mode
  }
}
