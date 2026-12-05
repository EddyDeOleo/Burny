// BurnyUtil: tiny shared helpers (scene lookup, time formatting).
// No state, no lifecycle. Used by PotController / BurnyGaze / BurnyMain / TestHooks.

export function findChildRecursive(root: SceneObject, name: string): SceneObject | null {
  if (root.name === name) {
    return root
  }
  const count = root.getChildrenCount()
  for (let i = 0; i < count; i++) {
    const found = findChildRecursive(root.getChild(i), name)
    if (!isNull(found)) {
      return found
    }
  }
  return null
}

export function findInScene(name: string): SceneObject | null {
  const roots = global.scene.getRootObjectsCount()
  for (let i = 0; i < roots; i++) {
    const found = findChildRecursive(global.scene.getRootObject(i), name)
    if (!isNull(found)) {
      return found
    }
  }
  return null
}

/** Format seconds as M:SS for the detail label. */
export function formatTime(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds))
  const m = Math.floor(s / 60)
  const rest = s % 60
  return m + ":" + (rest < 10 ? "0" + rest : "" + rest)
}
