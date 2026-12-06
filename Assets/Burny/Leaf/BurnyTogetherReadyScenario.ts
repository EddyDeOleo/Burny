// Waiting expiry: the correct pot flashes + chimes "Start now", pinching
// its ring starts the timer (never automatic), and waiting rings cancel by
// hold and by voice. START ALL is driven once by voice ("start all") and
// once by pinch, with ASR results mocked (no microphone needed).

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, findSceneObjectByName} from "Leaf.lspkg/Utils/common/Utils"
import {findInteractablesByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {LeafVoiceInteractor} from "Leaf.lspkg/Interactors/interactor/voiceInput/LeafVoiceInteractor"
import {BurnyLeafInteractor} from "./BurnyLeafInteractor"
import {BurnyVoiceListener} from "../BurnyVoiceListener"
import {getBurnyHooks} from "./BurnyHooks"

@component
export class BurnyTogetherReadyScenario extends Scenario {
  async run(): Promise<void> {
    const hooks = getBurnyHooks()
    hooks.resetSession()
    hooks.clearGazeOverride()
    const interactor = new BurnyLeafInteractor()
    await sleep(1500)

    await interactor.tapTogether()

    // Mic on for the voice steps (mocked ASR, no microphone).
    const asr = require("LensStudio:AsrModule") as AsrModule
    const voice = new LeafVoiceInteractor(asr)
    const listener = findSceneObjectByName("BurnyRoot").getComponent(
      BurnyVoiceListener.getTypeName()
    ) as BurnyVoiceListener
    if (isNull(listener)) {
      throw new Error("BurnyVoiceListener not found on BurnyRoot")
    }
    const mic = findInteractablesByName("VoiceMic", undefined, true)
    if (mic.length === 0) {
      throw new Error("VoiceMic not found or not enabled")
    }
    await interactor.trigger(mic[0])
    await sleep(300)
    expect(listener.isListeningNow()).toBe(true)

    // Plan two, START ALL by voice: longest runs, 2min waits.
    hooks.simulateGaze(0)
    await sleep(600)
    await interactor.tapChip(0, "2min")
    expect(hooks.getPotState(0)).toBe("planned")
    hooks.simulateGaze(1)
    await sleep(600)
    await interactor.tapChip(1, "5min")
    expect(hooks.getPotState(1)).toBe("planned")
    await voice.say("start all")
    await sleep(300)
    expect(hooks.getPotState(1)).toBe("running")
    expect(hooks.getPotState(0)).toBe("waiting")

    // Voice-cancel works on a waiting ring.
    await voice.say("cancel pot one")
    await sleep(300)
    expect(hooks.getPotState(0)).toBe("empty")

    // Re-plan two (freeing the running longest first), START ALL by pinch,
    // jump the wait, catch the alert.
    hooks.holdStart(1)
    await sleep(1300)
    hooks.holdEnd(1)
    await sleep(300)
    expect(hooks.getPotState(1)).toBe("empty")
    hooks.simulateGaze(0)
    await sleep(600)
    await interactor.tapChip(0, "2min")
    expect(hooks.getPotState(0)).toBe("planned")
    hooks.simulateGaze(1)
    await sleep(600)
    await interactor.tapChip(1, "5min")
    expect(hooks.getPotState(1)).toBe("planned")
    await interactor.tapStartAll()
    await sleep(300)
    expect(hooks.getPotState(0)).toBe("waiting")
    hooks.setWait(0, 1.2)
    let heard = false
    for (let k = 0; k < 10; k++) {
      if (hooks.isChimePlaying(0)) {
        heard = true
      }
      await sleep(400)
    }
    expect(heard).toBe(true)

    // "Start now" on the correct pot only.
    hooks.simulateGaze(0)
    await sleep(400)
    expect(hooks.getDetailText(0)).toBe("Start now")
    hooks.simulateGaze(1)
    await sleep(400)
    expect(hooks.getDetailText(1).includes("Start now")).toBe(false)

    // Still waiting = never auto-started; pinch the ready ring to start.
    expect(hooks.getPotState(0)).toBe("waiting")
    await interactor.tapRing(0)
    await sleep(300)
    expect(hooks.getPotState(0)).toBe("running")
    expect(hooks.getRemaining(0)).toBeGreaterThan(110)
    expect(hooks.getRemaining(0)).toBeLessThan(121)

    // Hold-cancel works on a waiting ring too: free two pots, re-wait one.
    hooks.holdStart(1)
    await sleep(1300)
    hooks.holdEnd(1)
    await sleep(300)
    expect(hooks.getPotState(1)).toBe("empty")
    hooks.holdStart(0)
    await sleep(1300)
    hooks.holdEnd(0)
    await sleep(300)
    expect(hooks.getPotState(0)).toBe("empty")
    hooks.simulateGaze(0)
    await sleep(600)
    await interactor.tapChip(0, "2min")
    expect(hooks.getPotState(0)).toBe("planned")
    hooks.simulateGaze(2)
    await sleep(600)
    await interactor.tapChip(2, "5min")
    expect(hooks.getPotState(2)).toBe("planned")
    await interactor.tapStartAll()
    await sleep(300)
    expect(hooks.getPotState(0)).toBe("waiting")
    hooks.holdStart(0)
    await sleep(1300)
    hooks.holdEnd(0)
    await sleep(300)
    expect(hooks.getPotState(0)).toBe("empty")

    voice.detach()
    hooks.clearGazeOverride() // leave the lens in live-gaze mode
  }
}
