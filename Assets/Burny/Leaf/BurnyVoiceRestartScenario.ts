// Hands-free restart: an errored session restarts after a short backoff;
// auth failures idle with a brief message instead of retrying.
// Mocked ASR (no microphone).

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, findSceneObjectByName} from "Leaf.lspkg/Utils/common/Utils"
import {LeafVoiceInteractor} from "Leaf.lspkg/Interactors/interactor/voiceInput/LeafVoiceInteractor"
import {BurnyVoiceListener} from "../BurnyVoiceListener"
import {getBurnyHooks} from "./BurnyHooks"

function statusText(): string {
  return (
    findSceneObjectByName("VoiceStatus").getComponent("Component.Text") as Text
  ).text
}

@component
export class BurnyVoiceRestartScenario extends Scenario {
  async run(): Promise<void> {
    const hooks = getBurnyHooks()
    hooks.resetSession()
    hooks.clearGazeOverride()
    await sleep(1500)

    const listener = findSceneObjectByName("BurnyRoot").getComponent(
      BurnyVoiceListener.getTypeName()
    ) as BurnyVoiceListener
    if (isNull(listener)) {
      throw new Error("BurnyVoiceListener not found on BurnyRoot")
    }

    // Mock BEFORE enabling hands-free (autostart captures the mock session).
    const asr = require("LensStudio:AsrModule") as AsrModule
    const voice = new LeafVoiceInteractor(asr)
    hooks.setVoiceHandsFree(true)
    await sleep(300)
    expect(listener.isListeningNow()).toBe(true)

    // Unexpected error: session ends, then restarts after backoff.
    await voice.triggerError("timeout")
    await sleep(500)
    expect(listener.isListeningNow()).toBe(false)
    await sleep(2200)
    expect(listener.isListeningNow()).toBe(true)

    // The restarted session takes commands.
    hooks.simulateGaze(0)
    await sleep(300)
    await voice.say("Burny, eight minutes for the rice")
    await sleep(300)
    expect(hooks.getPotState(0)).toBe("running")

    // Auth failure: brief message, then idle (no restart).
    await voice.triggerError("unauthenticated")
    await sleep(300)
    expect(listener.isListeningNow()).toBe(false)
    expect(statusText()).toBe("sign in for voice")
    await sleep(4500)
    expect(listener.isListeningNow()).toBe(false)
    expect(statusText()).toBe("voice off")

    voice.detach()
    hooks.clearGazeOverride() // leave the lens in live-gaze mode
  }
}
