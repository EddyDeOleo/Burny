// Voice creation forms: bare seconds ("fifteen seconds", the demo-shortcut
// path now that chips start at 2 min) and food-first order ("for the pasta,
// five minutes"). Mocked ASR (no microphone).

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {LeafVoiceInteractor} from "Leaf.lspkg/Interactors/interactor/voiceInput/LeafVoiceInteractor"
import {getBurnyHooks} from "./BurnyHooks"

@component
export class BurnyVoiceCreateScenario extends Scenario {
  async run(): Promise<void> {
    const hooks = getBurnyHooks()
    hooks.resetSession()
    hooks.clearGazeOverride()
    await sleep(1500)

    // Mock BEFORE enabling hands-free (autostart captures the mock session).
    const asr = require("LensStudio:AsrModule") as AsrModule
    const voice = new LeafVoiceInteractor(asr)
    hooks.setVoiceHandsFree(true)
    await sleep(300)

    // Bare seconds on the gazed pot.
    hooks.simulateGaze(0)
    await sleep(300)
    await voice.say("Burny, fifteen seconds")
    await sleep(300)
    expect(hooks.getPotState(0)).toBe("running")
    expect(hooks.getRemaining(0)).toBeGreaterThan(10)
    expect(hooks.getRemaining(0)).toBeLessThan(16)

    // Food-first order, with dish label.
    hooks.simulateGaze(1)
    await sleep(300)
    await voice.say("Burny, for the pasta, five minutes")
    await sleep(300)
    expect(hooks.getPotState(1)).toBe("running")
    expect(hooks.getRemaining(1)).toBeGreaterThan(290)
    expect(hooks.getRemaining(1)).toBeLessThan(301)
    expect(hooks.getDetailText(1).includes("Pasta")).toBe(true)

    voice.detach()
    hooks.clearGazeOverride() // leave the lens in live-gaze mode
  }
}
