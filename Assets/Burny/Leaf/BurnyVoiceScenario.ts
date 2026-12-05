// Voice path wiring: voice commands call the SAME shared entry as chips.
// (Real ASR is unavailable in the preview, so this drives the voice module's
// own methods: creation on the gazed pot + forced detail for ~4 s.)

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, findSceneObjectByName} from "Leaf.lspkg/Utils/common/Utils"
import {BurnyVoice} from "../BurnyVoice"
import {getBurnyHooks} from "./BurnyHooks"

@component
export class BurnyVoiceScenario extends Scenario {
  async run(): Promise<void> {
    const hooks = getBurnyHooks()
    hooks.resetSession()
    hooks.clearGazeOverride()
    await sleep(1500)

    const voice = findSceneObjectByName("BurnyRoot").getComponent(
      BurnyVoice.getTypeName()
    ) as BurnyVoice
    if (isNull(voice)) {
      throw new Error("BurnyVoice component not found")
    }

    // "Eight minutes for the rice" creates a timer on the gazed pot.
    hooks.simulateGaze(1)
    await sleep(400)
    voice.voiceCreate(8, "rice")
    await sleep(300)
    expect(hooks.getPotState(1)).toBe("running")
    expect(hooks.getRemaining(1)).toBeGreaterThan(470)
    expect(hooks.isDetailVisible(1)).toBe(true)

    // "How much is left?" forces the detail label ~4 s, even looked away.
    hooks.lookAway()
    await sleep(600)
    expect(hooks.isDetailVisible(1)).toBe(false)
    hooks.simulateGaze(1)
    await sleep(300)
    voice.voiceQuery()
    hooks.lookAway()
    await sleep(1000)
    expect(hooks.isDetailVisible(1)).toBe(true) // forced, ~3 s left
    await sleep(3500)
    expect(hooks.isDetailVisible(1)).toBe(false) // forced window expired
    hooks.clearGazeOverride() // leave the lens in live-gaze mode
  }
}
