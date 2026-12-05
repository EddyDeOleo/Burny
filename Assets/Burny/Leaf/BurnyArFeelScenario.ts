// Done criterion 5: it feels like AR, not a web page.
// Everything is world-anchored to its pot (no screen-space UI, rings ~20 cm);
// the empty hint shows only on a gazed empty pot and disappears after the
// first timer; chips never appear on a pot with a timer.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, findSceneObjectByName, findSceneObject} from "Leaf.lspkg/Utils/common/Utils"
import {matchSceneObjectName, matchSceneObjectParentName} from "Leaf.lspkg/Utils/common/Utils"
import {Billboard} from "SpectaclesInteractionKit.lspkg/Components/Interaction/Billboard/Billboard"
import {BurnyLeafInteractor} from "./BurnyLeafInteractor"
import {getBurnyHooks} from "./BurnyHooks"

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
export class BurnyArFeelScenario extends Scenario {
  async run(): Promise<void> {
    const hooks = getBurnyHooks()
    hooks.resetSession()
    hooks.clearGazeOverride()
    const interactor = new BurnyLeafInteractor()
    await sleep(1500)

    // Empty hint with the chips on the gazed empty pot only.
    hooks.simulateGaze(0)
    await sleep(600)
    expect(hooks.isChipRowVisible(0)).toBe(true)
    expect(hooks.isHintVisible(0)).toBe(true)
    const hintText = (
      findSceneObjectByName("Hint1").getComponent("Component.Text") as Text
    ).text
    expect(hintText).toBe("Pinch a time")
    expect(hooks.isChipRowVisible(1)).toBe(false)
    expect(hooks.isHintVisible(1)).toBe(false)

    // After the first timer, the hint is gone for the session...
    await interactor.tapChip(0, "5min")
    expect(hooks.getPotState(0)).toBe("running")
    hooks.simulateGaze(1)
    await sleep(600)
    expect(hooks.isChipRowVisible(1)).toBe(true)
    expect(hooks.isHintVisible(1)).toBe(false)

    // ...chips never appear on the pot that already has a timer...
    expect(hooks.isChipRowVisible(0)).toBe(false)

    // ...and everything hangs off its pot in the world (nothing head-locked).
    expect(findSceneObjectByName("Pot1 Ring").getParent().name).toBe("Pot1")
    expect(findSceneObjectByName("ChipRow1").getParent().name).toBe("Pot1")
    expect(findSceneObjectByName("Detail1").getParent().name).toBe("Pot1")
    expect(subtreeHasScreenTransform(findSceneObjectByName("Pot1"))).toBe(false)
    expect(subtreeHasScreenTransform(findSceneObjectByName("Pot2"))).toBe(false)
    expect(subtreeHasScreenTransform(findSceneObjectByName("Pot3"))).toBe(false)

    // Rings face the user (billboarded) and measure ~20 cm across.
    const pivot = findSceneObjectByName("Pot1 Ring")
    expect(isNull(pivot.getComponent(Billboard.getTypeName()))).toBe(false)
    const seg0 = findSceneObject(
      (s: SceneObject) =>
        !isNull(matchSceneObjectName("Seg0")(s)) &&
        !isNull(matchSceneObjectParentName("Pot1 Ring")(s))
          ? s
          : undefined
    )
    if (isNull(seg0)) {
      throw new Error("Seg0 under Pot1 Ring not found")
    }
    const radius = seg0
      .getTransform()
      .getWorldPosition()
      .sub(pivot.getTransform().getWorldPosition()).length
    expect(radius).toBeCloseTo(10, 0)
    hooks.clearGazeOverride() // leave the lens in live-gaze mode
  }
}
