// Shared LEAF interactor for the Burny lens: real SIK triggers on chips/rings.

import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {findInteractablesByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"

export class BurnyLeafInteractor extends DefaultLeafInteractor {
  constructor() {
    super("BurnyLeafInteractor")
    // Fail fast with a named event instead of hanging on a missed hover.
    this.eventTimeoutMs = 15000
  }

  /** Pinch a preset chip: chip is "2min" | "5min" | "10min". */
  async tapChip(potIndex: number, chip: string): Promise<void> {
    const name = "Pot" + (potIndex + 1) + " Chip " + chip
    const found = findInteractablesByName(name, undefined, true)
    if (found.length === 0) {
      throw new Error("chip not found or not enabled: " + name)
    }
    await this.trigger(found[0])
    await sleep(300)
  }

  /** Pinch the TOGETHER mode toggle. */
  async tapTogether(): Promise<void> {
    const found = findInteractablesByName("TogetherToggle", undefined, true)
    if (found.length === 0) {
      throw new Error("TogetherToggle not found or not enabled")
    }
    await this.trigger(found[0])
    await sleep(300)
  }

  /** Pinch START ALL (visible at 2+ planned pots). */
  async tapStartAll(): Promise<void> {
    const found = findInteractablesByName("StartAll", undefined, true)
    if (found.length === 0) {
      throw new Error("StartAll not found or not enabled")
    }
    await this.trigger(found[0])
    await sleep(300)
  }

  /** Pinch END TUNE (visible only while a timer alarms). */
  async tapEndTune(): Promise<void> {
    const found = findInteractablesByName("EndTune", undefined, true)
    if (found.length === 0) {
      throw new Error("EndTune not found or not enabled")
    }
    await this.trigger(found[0])
    await sleep(300)
  }

  /** Pinch a pot's countdown ring (quick pinch). */
  async tapRing(potIndex: number): Promise<void> {
    const name = "Pot" + (potIndex + 1) + " Ring"
    const found = findInteractablesByName(name, undefined, true)
    if (found.length === 0) {
      throw new Error("ring not found or not enabled: " + name)
    }
    await this.trigger(found[0])
    await sleep(300)
  }
}
