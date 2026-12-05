// Voice parser path: the real BurnyVoiceListener driven through a real
// mic-toggle pinch, with ASR results mocked deterministically by LEAF's
// LeafVoiceInteractor (no microphone, login, or network needed). Covers:
// interim ignored, creates (words/compounds/seconds), voice dish label,
// chip label unchanged, query force + expiry, nonsense ignored, error idle.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, findSceneObjectByName} from "Leaf.lspkg/Utils/common/Utils"
import {findInteractablesByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {LeafVoiceInteractor} from "Leaf.lspkg/Interactors/interactor/voiceInput/LeafVoiceInteractor"
import {BurnyLeafInteractor} from "./BurnyLeafInteractor"
import {BurnyVoiceListener} from "../BurnyVoiceListener"
import {getBurnyHooks} from "./BurnyHooks"

function micLabelText(): string {
  return (
    findSceneObjectByName("VoiceMicLabel").getComponent("Component.Text") as Text
  ).text
}

@component
export class BurnyVoiceParserScenario extends Scenario {
  async run(): Promise<void> {
    const hooks = getBurnyHooks()
    hooks.resetSession()
    hooks.clearGazeOverride()
    const interactor = new BurnyLeafInteractor()
    await sleep(1500)

    const listener = findSceneObjectByName("BurnyRoot").getComponent(
      BurnyVoiceListener.getTypeName()
    ) as BurnyVoiceListener
    if (isNull(listener)) {
      throw new Error("BurnyVoiceListener not found on BurnyRoot")
    }

    // No autostart: the lens idles with the mic off.
    expect(listener.isListeningNow()).toBe(false)
    expect(micLabelText()).toBe("VOICE")

    // Mock BEFORE the first session starts (options are created per start).
    const asr = require("LensStudio:AsrModule") as AsrModule
    const voice = new LeafVoiceInteractor(asr)

    // A real pinch on the mic toggle starts a (mocked) session.
    const found = findInteractablesByName("VoiceMic", undefined, true)
    if (found.length === 0) {
      throw new Error("VoiceMic not found or not enabled")
    }
    await interactor.trigger(found[0])
    await sleep(300)
    expect(listener.isListeningNow()).toBe(true)
    expect(micLabelText()).toBe("LISTENING")

    // Interim results are ignored (no timer from a partial).
    hooks.simulateGaze(0)
    await sleep(300)
    await voice.say("eight", {isFinal: false})
    await sleep(200)
    expect(hooks.getPotState(0)).toBe("empty")

    // Chip path keeps the "Pot N" label.
    await interactor.tapChip(0, "2min")
    expect(hooks.getPotState(0)).toBe("running")
    expect(hooks.getDetailText(0).indexOf("Pot 1") === 0).toBe(true)

    // Voice create with a food name shows the dish, not "Pot N".
    hooks.simulateGaze(1)
    await sleep(300)
    await voice.say("eight minutes for the rice")
    await sleep(300)
    expect(hooks.getPotState(1)).toBe("running")
    expect(hooks.getRemaining(1)).toBeGreaterThan(470)
    expect(hooks.getRemaining(1)).toBeLessThan(481)
    expect(hooks.getDetailText(1).indexOf("Rice") === 0).toBe(true)

    // Compound number words.
    hooks.simulateGaze(2)
    await sleep(300)
    await voice.say("twenty five minutes for the pasta")
    await sleep(300)
    expect(hooks.getPotState(2)).toBe("running")
    expect(hooks.getRemaining(2)).toBeGreaterThan(1490)
    expect(hooks.getRemaining(2)).toBeLessThan(1501)

    // Seconds unit (frees pot 1 first with a hold-cancel).
    hooks.holdStart(0)
    await sleep(1300)
    hooks.holdEnd(0)
    await sleep(300)
    expect(hooks.getPotState(0)).toBe("empty")
    hooks.simulateGaze(0)
    await sleep(300)
    await voice.say("ten seconds please")
    await sleep(300)
    expect(hooks.getPotState(0)).toBe("running")
    expect(hooks.getRemaining(0)).toBeGreaterThan(5)
    expect(hooks.getRemaining(0)).toBeLessThan(15)

    // Query forces the detail label while looked away.
    hooks.simulateGaze(1)
    await sleep(300)
    hooks.lookAway()
    await sleep(400)
    expect(hooks.isDetailVisible(1)).toBe(false)
    hooks.simulateGaze(1)
    await sleep(200)
    await voice.say("how much is left")
    hooks.lookAway()
    await sleep(1000)
    expect(hooks.isDetailVisible(1)).toBe(true)

    // Forced window expires; small talk is ignored (stays hidden).
    await sleep(3500)
    expect(hooks.isDetailVisible(1)).toBe(false)
    await voice.say("hello there")
    await sleep(400)
    expect(hooks.isDetailVisible(1)).toBe(false)

    // Error path: unauthenticated drops back to idle.
    await voice.triggerError("unauthenticated")
    await sleep(300)
    expect(listener.isListeningNow()).toBe(false)
    expect(micLabelText()).toBe("VOICE")

    // Toggle back on and off through the real pinch.
    await interactor.trigger(found[0])
    await sleep(300)
    expect(listener.isListeningNow()).toBe(true)
    expect(micLabelText()).toBe("LISTENING")
    await interactor.trigger(found[0])
    await sleep(300)
    expect(listener.isListeningNow()).toBe(false)
    expect(micLabelText()).toBe("VOICE")

    voice.detach()
    hooks.clearGazeOverride() // leave the lens in live-gaze mode
  }
}
