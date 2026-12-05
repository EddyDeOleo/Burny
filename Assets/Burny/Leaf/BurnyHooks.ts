// Shared accessor for the lens-side BurnyTestHooks component.

import {BurnyTestHooks} from "../BurnyTestHooks"
import {findSceneObjectByName} from "Leaf.lspkg/Utils/common/Utils"

export function getBurnyHooks(): BurnyTestHooks {
  const root = findSceneObjectByName("BurnyRoot")
  if (isNull(root)) {
    throw new Error("BurnyRoot not found in scene")
  }
  const hooks = root.getComponent(BurnyTestHooks.getTypeName()) as BurnyTestHooks
  if (isNull(hooks)) {
    throw new Error("BurnyTestHooks component not found on BurnyRoot")
  }
  return hooks
}
