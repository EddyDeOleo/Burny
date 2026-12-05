// BurnyGaze: center-of-view dwell gaze ("which pot is at the center of my view").
// Projects each pot's ring anchor to screen space; the pot nearest the center
// (within threshold) starts a 0.3 s dwell timer, then becomes gazed. Looking
// away clears gaze after 1.5 s. Pots react via setGazed().

import WorldCameraFinderProvider from "SpectaclesInteractionKit.lspkg/Providers/CameraProvider/WorldCameraFinderProvider"
import {PotController} from "./PotController"
import {findInScene} from "./BurnyUtil"

const DWELL_SECONDS = 0.3
const LOOKAWAY_SECONDS = 1.5
const CENTER_THRESHOLD = 0.16 // NDC distance from screen center

@component
export class BurnyGaze extends BaseScriptComponent {
  gazedIndex: number = -1

  private camera: Camera | null = null
  private pots: PotController[] = []
  private anchors: SceneObject[] = []
  private candidateIndex: number = -1
  private dwellT: number = 0
  private lookAwayT: number = 0
  private overrideIndex: number = -1 // -1 live camera, >=0 forced pot, -2 forced away
  private cameraProvider = WorldCameraFinderProvider.getInstance()

  onAwake(): void {
    this.createEvent("OnStartEvent").bind(() => this.onStartLocal())
    this.createEvent("UpdateEvent").bind((e: UpdateEvent) => this.onUpdateLocal(e))
  }

  private onStartLocal(): void {
    const camObj = findInScene("Camera Object")
    if (!isNull(camObj)) {
      this.camera = camObj.getComponent("Component.Camera") as Camera
    }
    for (let i = 1; i <= 3; i++) {
      const potObj = findInScene("Pot" + i)
      if (isNull(potObj)) {
        continue
      }
      const ctrl = potObj.getComponent(PotController.getTypeName()) as PotController
      const anchor = findInScene("Pot" + i + " Ring")
      if (!isNull(ctrl) && !isNull(anchor)) {
        this.pots.push(ctrl)
        this.anchors.push(anchor)
      }
    }
    print("[Burny] gaze ready: camera=" + !isNull(this.camera) + " pots=" + this.pots.length)
  }

  /** Test/voice hook: act as if the user dwelled on a pot (sticks until cleared). */
  forceGaze(potIndex: number): void {
    this.overrideIndex = potIndex
    this.candidateIndex = potIndex
    this.dwellT = DWELL_SECONDS
    this.lookAwayT = 0
    // Forced: always re-notify (the live path may already sit on this pot
    // while its state changed underneath).
    this.gazedIndex = potIndex
    for (let i = 0; i < this.pots.length; i++) {
      this.pots[i].setGazed(i === potIndex)
    }
    print("[Burny] gaze -> Pot " + (potIndex + 1) + " (forced)")
  }

  /** Test hook: act as if the user looked away (sticks until cleared). */
  forceLookAway(): void {
    this.overrideIndex = -2
    this.candidateIndex = -1
    this.dwellT = 0
    this.gazedIndex = -1
    for (let i = 0; i < this.pots.length; i++) {
      this.pots[i].setGazed(false)
    }
    print("[Burny] gaze -> away (forced)")
  }

  /** Return to live center-of-view gaze (scenarios call this first). */
  clearOverride(): void {
    this.overrideIndex = -1
    this.candidateIndex = -1
    this.dwellT = 0
    this.lookAwayT = 0
  }

  private onUpdateLocal(e: UpdateEvent): void {
    if (isNull(this.camera) || this.pots.length === 0) {
      return
    }
    // Forced gaze (tests) bypasses the camera so scenarios are deterministic.
    if (this.overrideIndex >= 0) {
      if (this.gazedIndex !== this.overrideIndex) {
        this.setGazed(this.overrideIndex)
      }
      return
    }
    if (this.overrideIndex === -2) {
      if (this.gazedIndex !== -1) {
        this.setGazed(-1)
      }
      return
    }
    const dt = e.getDeltaTime()
    const center = new vec2(0.5, 0.5)
    let best = -1
    let bestD = CENTER_THRESHOLD
    for (let i = 0; i < this.anchors.length; i++) {
      const wp = this.anchors[i].getTransform().getWorldPosition()
      if (!this.cameraProvider.inFoV(wp)) {
        continue
      }
      const ndc = this.camera.worldSpaceToScreenSpace(wp)
      const dx = ndc.x - center.x
      const dy = ndc.y - center.y
      const d = Math.sqrt(dx * dx + dy * dy)
      if (d < bestD) {
        bestD = d
        best = i
      }
    }

    if (best >= 0) {
      this.lookAwayT = 0
      if (best === this.candidateIndex) {
        this.dwellT += dt
      } else {
        this.candidateIndex = best
        this.dwellT = 0
      }
      if (this.dwellT >= DWELL_SECONDS && this.gazedIndex !== best) {
        this.setGazed(best)
      }
    } else {
      this.candidateIndex = -1
      this.dwellT = 0
      if (this.gazedIndex >= 0) {
        this.lookAwayT += dt
        if (this.lookAwayT >= LOOKAWAY_SECONDS) {
          this.setGazed(-1)
        }
      }
    }
  }

  private setGazed(index: number): void {
    if (this.gazedIndex === index) {
      return
    }
    this.gazedIndex = index
    for (let i = 0; i < this.pots.length; i++) {
      this.pots[i].setGazed(i === index)
    }
    print("[Burny] gaze -> " + (index >= 0 ? "Pot " + (index + 1) : "away"))
  }
}
