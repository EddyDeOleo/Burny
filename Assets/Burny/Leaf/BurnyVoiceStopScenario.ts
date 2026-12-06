// "stop" priority: "stop listening" mutes (never acts); a ringing alert
// yields to dismiss (gazed, then single); otherwise a named or clearly
// gazed running timer is cancelled; anything ambiguous is ignored with a
// hint. Mocked ASR (no microphone).

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, findSceneObjectByName} from "Leaf.lspkg/Utils/common/Utils"
import {findInteractablesByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {LeafVoiceInteractor} from "Leaf.lspkg/Interactors/interactor/voiceInput/LeafVoiceInteractor"
import {BurnyLeafInteractor} from "./BurnyLeafInteractor"
import {getBurnyHooks} from "./BurnyHooks"

function statusText(): string {
  return (
    findSceneObjectByName("VoiceStatus").getComponent("Component.Text") as Text
  ).text
}

@component
export class BurnyVoiceStopScenario extends Scenario {
  async run(): Promise<void> {
    const hooks = getBurnyHooks()
    hooks.resetSession()
    hooks.clearGazeOverride()
    const interactor = new BurnyLeafInteractor()
    await sleep(1500)

    // Mock BEFORE enabling hands-free (autostart captures the mock session).
    const asr = require("LensStudio:AsrModule") as AsrModule
    const voice = new LeafVoiceInteractor(asr)
    hooks.setVoiceHandsFree(true)
    await sleep(300)

    // Setup: two running timers.
    hooks.simulateGaze(0)
    await sleep(300)
    await voice.say("Burny, eight minutes for the rice")
    await sleep(300)
    expect(hooks.getPotState(0)).toBe("running")
    hooks.simulateGaze(1)
    await sleep(300)
    await voice.say("Burny, five minutes for the pasta")
    await sleep(300)
    expect(hooks.getPotState(1)).toBe("running")

    // "stop listening" mutes instead of acting (priority over stop).
    await voice.say("Burny, stop listening")
    await sleep(300)
    expect(statusText()).toBe("muted")
    expect(hooks.getPotState(0)).toBe("running")
    expect(hooks.getPotState(1)).toBe("running")
    const mic = findInteractablesByName("VoiceMic", undefined, true)
    if (mic.length === 0) {
      throw new Error("VoiceMic not found or not enabled")
    }
    await interactor.trigger(mic[0])
    await sleep(300)
    expect(statusText()).toBe("listening")

    // Explicit stop on a running pot cancels it.
    await voice.say("Burny, stop the rice")
    await sleep(300)
    expect(hooks.getPotState(0)).toBe("empty")
    expect(hooks.getPotState(1)).toBe("running")

    // Bare stop with a clearly gazed running pot cancels it.
    hooks.simulateGaze(1)
    await sleep(300)
    await voice.say("Burny, stop")
    await sleep(300)
    expect(hooks.getPotState(1)).toBe("empty")

    // Bare stop with nothing anywhere: ignored.
    hooks.lookAway()
    await sleep(300)
    await voice.say("Burny, stop")
    await sleep(300)
    expect(hooks.getPotState(0)).toBe("empty")
    expect(hooks.getPotState(1)).toBe("empty")
    expect(hooks.getPotState(2)).toBe("empty")

    // Two ringing alerts, no gaze: ambiguous stop is ignored.
    hooks.simulateGaze(0)
    await sleep(300)
    await voice.say("Burny, eight minutes for the rice")
    await sleep(300)
    hooks.simulateGaze(1)
    await sleep(300)
    await voice.say("Burny, five minutes for the pasta")
    await sleep(300)
    hooks.setRemaining(0, 0.4)
    hooks.setRemaining(1, 0.4)
    await sleep(1000)
    expect(hooks.getPotState(0)).toBe("done")
    expect(hooks.getPotState(1)).toBe("done")
    hooks.lookAway()
    await sleep(300)
    await voice.say("Burny, stop")
    await sleep(300)
    expect(hooks.getPotState(0)).toBe("done")
    expect(hooks.getPotState(1)).toBe("done")

    // Gazed ringing alert dismisses even with two ringing.
    hooks.simulateGaze(0)
    await sleep(300)
    await voice.say("Burny, stop")
    await sleep(300)
    expect(hooks.getPotState(0)).toBe("empty")
    expect(hooks.getPotState(1)).toBe("done")

    // The single remaining alert dismisses without gaze.
    hooks.lookAway()
    await sleep(300)
    await voice.say("Burny, stop")
    await sleep(300)
    expect(hooks.getPotState(1)).toBe("empty")

    voice.detach()
    hooks.clearGazeOverride() // leave the lens in live-gaze mode
  }
}
