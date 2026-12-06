// Voice remaining-time edits: set/add/subtract on running, paused and
// planned timers, with guards (subtract floor, done/empty/waiting rejected),
// immediate color recompute, and a 4 s delta label. Mocked ASR.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {LeafVoiceInteractor} from "Leaf.lspkg/Interactors/interactor/voiceInput/LeafVoiceInteractor"
import {BurnyLeafInteractor} from "./BurnyLeafInteractor"
import {getBurnyHooks} from "./BurnyHooks"

@component
export class BurnyVoiceEditScenario extends Scenario {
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

    // Setup: rice running on pot 1.
    hooks.simulateGaze(0)
    await sleep(300)
    await voice.say("Burny, eight minutes for the rice")
    await sleep(300)
    expect(hooks.getPotState(0)).toBe("running")

    // SET absolute, with delta label forced while looked away.
    await voice.say("Burny, set the rice to ten minutes")
    await sleep(400)
    expect(hooks.getRemaining(0)).toBeGreaterThan(595)
    expect(hooks.getRemaining(0)).toBeLessThan(601)
    expect(hooks.getDetailText(0).includes("Rice")).toBe(true)
    expect(hooks.getDetailText(0).includes("+2:0")).toBe(true)
    hooks.lookAway()
    await sleep(1000)
    expect(hooks.isDetailVisible(0)).toBe(true)

    // ADD by dish, then bare on the gazed pot.
    await voice.say("Burny, add two minutes to the rice")
    await sleep(400)
    expect(hooks.getRemaining(0)).toBeGreaterThan(710)
    expect(hooks.getRemaining(0)).toBeLessThan(721)
    expect(hooks.getDetailText(0).includes("+2:00")).toBe(true)
    hooks.simulateGaze(0)
    await sleep(300)
    await voice.say("Burny, add one minute")
    await sleep(400)
    expect(hooks.getRemaining(0)).toBeGreaterThan(770)
    expect(hooks.getRemaining(0)).toBeLessThan(781)

    // SUBTRACT by dish.
    await voice.say("Burny, take one minute off the rice")
    await sleep(400)
    expect(hooks.getRemaining(0)).toBeGreaterThan(710)
    expect(hooks.getRemaining(0)).toBeLessThan(721)
    expect(hooks.getDetailText(0).includes("-1:00")).toBe(true)

    // Subtract-too-much rejected: timer untouched.
    const before = hooks.getRemaining(0)
    await voice.say("Burny, subtract twenty minutes from the rice")
    await sleep(400)
    expect(hooks.getPotState(0)).toBe("running")
    expect(hooks.getRemaining(0)).toBeGreaterThan(before - 5)
    expect(hooks.getRemaining(0)).toBeLessThan(before + 1)

    // Edit while paused: stays paused, exact math (frozen clock).
    await voice.say("Burny, pause the rice")
    await sleep(300)
    expect(hooks.getPotState(0)).toBe("paused")
    const frozen = hooks.getRemaining(0)
    await voice.say("Burny, give the rice three minutes more")
    await sleep(400)
    expect(hooks.getPotState(0)).toBe("paused")
    expect(hooks.getRemaining(0)).toBeGreaterThan(frozen + 179)
    expect(hooks.getRemaining(0)).toBeLessThan(frozen + 181)
    expect(hooks.getDetailText(0).includes("Paused")).toBe(true)
    expect(hooks.getDetailText(0).includes("+3:00")).toBe(true)

    // Color recomputes immediately across the 10 s boundary, both ways.
    await voice.say("Burny, resume the rice")
    await sleep(300)
    expect(hooks.getPotState(0)).toBe("running")
    hooks.setRemaining(0, 25)
    await sleep(300)
    expect(hooks.getRingColor(0)).toBe("0.75,1.00,1.00")
    await voice.say("Burny, take twenty seconds off the rice")
    await sleep(400)
    expect(hooks.getRingColor(0)).toBe("1.00,0.65,0.15")
    await voice.say("Burny, give the rice one minute more")
    await sleep(400)
    expect(hooks.getRingColor(0)).toBe("0.75,1.00,1.00")

    // Edit of a finished timer rejected (label keeps no delta).
    hooks.setRemaining(0, 0.4)
    await sleep(800)
    expect(hooks.getPotState(0)).toBe("done")
    await voice.say("Burny, set the rice to five minutes")
    await sleep(400)
    expect(hooks.getPotState(0)).toBe("done")
    expect(hooks.getDetailText(0)).toBe("Rice Done")
    await voice.say("Burny, dismiss the rice")
    await sleep(300)
    expect(hooks.getPotState(0)).toBe("empty")

    // Planned edit (together mode): change replaces the planned duration.
    await interactor.tapTogether()
    hooks.simulateGaze(0)
    await sleep(600)
    await interactor.tapChip(0, "2min")
    await sleep(300)
    expect(hooks.getPotState(0)).toBe("planned")
    await voice.say("Burny, change pot one to five minutes")
    await sleep(400)
    expect(hooks.getRemaining(0)).toBe(300)
    expect(hooks.getDetailText(0).includes("Pot 1")).toBe(true)
    expect(hooks.getDetailText(0).includes("5:00")).toBe(true)
    expect(hooks.getDetailText(0).includes("+3:00")).toBe(true)
    await interactor.tapTogether()
    await sleep(300)
    expect(hooks.getPotState(0)).toBe("empty")

    voice.detach()
    hooks.clearGazeOverride() // leave the lens in live-gaze mode
  }
}
