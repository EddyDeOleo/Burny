// Hands-free mute: "Burny, stop listening" mutes (mic stops, nothing
// parses); unmuting is pinch-only, and commands work again after it.
// Mocked ASR (no microphone).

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

function micLabel(): string {
  return (
    findSceneObjectByName("VoiceMicLabel").getComponent("Component.Text") as Text
  ).text
}

@component
export class BurnyVoiceMuteScenario extends Scenario {
  async run(): Promise<void> {
    const hooks = getBurnyHooks()
    hooks.resetSession()
    hooks.clearGazeOverride()
    const interactor = new BurnyLeafInteractor()
    await sleep(1500)

    hooks.createTimer(1, 300)
    await sleep(300)

    // Mock BEFORE enabling hands-free (autostart captures the mock session).
    const asr = require("LensStudio:AsrModule") as AsrModule
    const voice = new LeafVoiceInteractor(asr)
    hooks.setVoiceHandsFree(true)
    await sleep(300)
    expect(statusText()).toBe("listening")
    expect(micLabel()).toBe("Listening...")

    // Voice mute: indicator + button say so.
    await voice.say("Burny, stop listening")
    await sleep(300)
    expect(statusText()).toBe("muted")
    expect(micLabel()).toBe("Voice Muted")

    // Muted: the mic session is dead, so nothing can parse. The mock has
    // no session to deliver to and throws; that throw plus unchanged state
    // is the proof.
    let threw = false
    try {
      await voice.say("Burny, pause pot two")
    } catch (e) {
      threw = true
    }
    expect(threw).toBe(true)
    await sleep(200)
    expect(hooks.getPotState(1)).toBe("running")

    // Unmute by pinch only: mic restarts, commands work again.
    const mic = findInteractablesByName("VoiceMic", undefined, true)
    if (mic.length === 0) {
      throw new Error("VoiceMic not found or not enabled")
    }
    await interactor.trigger(mic[0])
    await sleep(300)
    expect(statusText()).toBe("listening")
    expect(micLabel()).toBe("Listening...")
    await voice.say("Burny, pause pot two")
    await sleep(300)
    expect(hooks.getPotState(1)).toBe("paused")
    await voice.say("Burny, resume pot two")
    await sleep(300)
    expect(hooks.getPotState(1)).toBe("running")

    voice.detach()
    hooks.clearGazeOverride() // leave the lens in live-gaze mode
  }
}
