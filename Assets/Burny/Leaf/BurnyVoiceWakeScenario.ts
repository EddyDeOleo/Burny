// Hands-free wake word: only finals starting with "Burny" are parsed.
// Covers: wake-required create, hands-free cancel on the gazed pot (the
// wake word proves deliberateness), non-wake text ignored, wake query,
// plus the ASR variants of accented "Burny" (Barney/Burney/Burning/Bernie).
// Mocked ASR (no microphone).

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, findSceneObjectByName} from "Leaf.lspkg/Utils/common/Utils"
import {LeafVoiceInteractor} from "Leaf.lspkg/Interactors/interactor/voiceInput/LeafVoiceInteractor"
import {getBurnyHooks} from "./BurnyHooks"

function statusText(): string {
  return (
    findSceneObjectByName("VoiceStatus").getComponent("Component.Text") as Text
  ).text
}

@component
export class BurnyVoiceWakeScenario extends Scenario {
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
    expect(statusText()).toBe("listening")

    // Wake create on the gazed pot.
    hooks.simulateGaze(1)
    await sleep(300)
    await voice.say("Burny, eight minutes for the rice")
    await sleep(300)
    expect(hooks.getPotState(1)).toBe("running")
    expect(hooks.getRemaining(1)).toBeGreaterThan(470)

    // Hands-free: the gazed pot is a clear cancel target.
    await voice.say("Burny, cancel")
    await sleep(300)
    expect(hooks.getPotState(1)).toBe("empty")

    // Recreate, then prove non-wake text is ignored silently.
    await voice.say("Burny, five minutes for the pasta")
    await sleep(300)
    expect(hooks.getPotState(1)).toBe("running")
    expect(hooks.getRemaining(1)).toBeGreaterThan(290)
    await voice.say("nine minutes for the soup")
    await sleep(300)
    expect(hooks.getPotState(1)).toBe("running")
    expect(hooks.getPotState(0)).toBe("empty")
    expect(hooks.getPotState(2)).toBe("empty")

    // Wake query forces detail while looked away.
    hooks.lookAway()
    await sleep(600)
    expect(hooks.isDetailVisible(1)).toBe(false)
    hooks.simulateGaze(1)
    await sleep(200)
    await voice.say("Burny, how much is left")
    hooks.lookAway()
    await sleep(1000)
    expect(hooks.isDetailVisible(1)).toBe(true)

    // Wake-word variants all trigger (pot 2 still running the pasta).
    await voice.say("Barney, pause pot two")
    await sleep(300)
    expect(hooks.getPotState(1)).toBe("paused")
    await voice.say("Burney, resume pot two")
    await sleep(300)
    expect(hooks.getPotState(1)).toBe("running")
    await voice.say("Burning, pause pot two")
    await sleep(300)
    expect(hooks.getPotState(1)).toBe("paused")
    await voice.say("Bernie, resume pot two")
    await sleep(300)
    expect(hooks.getPotState(1)).toBe("running")

    // Split wake word ("Bar nie ...") rejoins and parses.
    await voice.say("Bar nie, pause pot two")
    await sleep(300)
    expect(hooks.getPotState(1)).toBe("paused")
    await voice.say("Burny, resume pot two")
    await sleep(300)
    expect(hooks.getPotState(1)).toBe("running")

    voice.detach()
    hooks.clearGazeOverride() // leave the lens in live-gaze mode
  }
}
