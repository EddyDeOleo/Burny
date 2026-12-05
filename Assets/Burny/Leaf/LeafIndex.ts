// LEAF scenario index for the Burny lens. Attach to a "LeafIndex" SceneObject.

import {scenariosIndex} from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import {ScenarioMetadata} from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata"
import {BurnyCreateScenario} from "./BurnyCreateScenario"
import {BurnyDetailScenario} from "./BurnyDetailScenario"
import {BurnyGazeAcquireScenario} from "./BurnyGazeAcquireScenario"
import {BurnyGazeReleaseScenario} from "./BurnyGazeReleaseScenario"
import {BurnyGesturesScenario} from "./BurnyGesturesScenario"
import {BurnyAlertScenario} from "./BurnyAlertScenario"
import {BurnyAlertOverlapScenario} from "./BurnyAlertOverlapScenario"
import {BurnyVoiceScenario} from "./BurnyVoiceScenario"
import {BurnyArFeelScenario} from "./BurnyArFeelScenario"
import {BurnyVoiceParserScenario} from "./BurnyVoiceParserScenario"

@component
export class LeafIndex extends BaseScriptComponent {
  @scenariosIndex
  static scenariosIndex: ScenarioMetadata[] = [
    {id: "burny-create", typename: BurnyCreateScenario.getTypeName()},
    {id: "burny-detail", typename: BurnyDetailScenario.getTypeName()},
    {id: "burny-gaze-acquire", typename: BurnyGazeAcquireScenario.getTypeName()},
    {id: "burny-gaze-release", typename: BurnyGazeReleaseScenario.getTypeName()},
    {id: "burny-gestures", typename: BurnyGesturesScenario.getTypeName()},
    {id: "burny-alert", typename: BurnyAlertScenario.getTypeName()},
    {id: "burny-alert-overlap", typename: BurnyAlertOverlapScenario.getTypeName()},
    {id: "burny-voice", typename: BurnyVoiceScenario.getTypeName()},
    {id: "burny-ar-feel", typename: BurnyArFeelScenario.getTypeName()},
    {id: "burny-voice-parser", typename: BurnyVoiceParserScenario.getTypeName()}
  ]
}
