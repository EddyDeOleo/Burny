// Together mode planning: the TOGETHER toggle arms planning; duration chips
// on gazed empty pots create PLANNED (dim, idle) rings with name + duration;
// START ALL appears at 2+ planned; toggling off clears planned pots. Chip
// visibility rules are unchanged (one row, gazed empty pots only).

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, findSceneObjectByName} from "Leaf.lspkg/Utils/common/Utils"
import {BurnyLeafInteractor} from "./BurnyLeafInteractor"
import {getBurnyHooks} from "./BurnyHooks"

function togetherLabelText(): string {
  return (
    findSceneObjectByName("TogetherToggleLabel").getComponent(
      "Component.Text"
    ) as Text
  ).text
}

function subtreeHasScreenTransform(root: SceneObject): boolean {
  if (!isNull(root.getComponent("Component.ScreenTransform"))) {
    return true
  }
  const n = root.getChildrenCount()
  for (let i = 0; i < n; i++) {
    if (subtreeHasScreenTransform(root.getChild(i))) {
      return true
    }
  }
  return false
}

@component
export class BurnyTogetherPlanScenario extends Scenario {
  async run(): Promise<void> {
    const hooks = getBurnyHooks()
    hooks.resetSession()
    hooks.clearGazeOverride()
    const interactor = new BurnyLeafInteractor()
    await sleep(1500)

    // START ALL hidden with nothing planned.
    expect(findSceneObjectByName("StartAll").enabled).toBe(false)

    // Toggle on (label flips).
    await interactor.tapTogether()
    expect(togetherLabelText()).toBe("TOGETHER ON")

    // Plan all three pots via real chips: idle rings, name + duration.
    const chips = ["2min", "5min", "10min"]
    const durations = ["2:00", "5:00", "10:00"]
    for (let i = 0; i < 3; i++) {
      hooks.simulateGaze(i)
      await sleep(600)
      expect(hooks.isChipRowVisible(i)).toBe(true)
      await interactor.tapChip(i, chips[i])
      expect(hooks.getPotState(i)).toBe("planned")
      expect(hooks.isRingVisible(i)).toBe(true)
      expect(hooks.isChipRowVisible(i)).toBe(false)
      expect(hooks.getDetailText(i).includes("Pot " + (i + 1))).toBe(true)
      expect(hooks.getDetailText(i).includes(durations[i])).toBe(true)
    }
    // Planned timers never tick on their own.
    expect(hooks.getRemaining(0)).toBe(120)

    // START ALL appears at 2+ planned.
    await sleep(300)
    expect(findSceneObjectByName("StartAll").enabled).toBe(true)

    // Toggling off clears every planned pot (rings hidden with them).
    await interactor.tapTogether()
    expect(togetherLabelText()).toBe("TOGETHER")
    await sleep(300)
    for (let i = 0; i < 3; i++) {
      expect(hooks.getPotState(i)).toBe("empty")
      expect(hooks.isRingVisible(i)).toBe(false)
    }
    expect(findSceneObjectByName("StartAll").enabled).toBe(false)

    // World-anchored like everything else (no head-locked UI).
    expect(findSceneObjectByName("TogetherToggle").getParent().name).toBe("BurnyRoot")
    expect(findSceneObjectByName("StartAll").getParent().name).toBe("BurnyRoot")
    expect(subtreeHasScreenTransform(findSceneObjectByName("TogetherToggle"))).toBe(false)
    expect(subtreeHasScreenTransform(findSceneObjectByName("StartAll"))).toBe(false)
    hooks.clearGazeOverride() // leave the lens in live-gaze mode
  }
}
