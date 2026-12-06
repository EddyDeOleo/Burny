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
import {BurnyTogetherPlanScenario} from "./BurnyTogetherPlanScenario"
import {BurnyTogetherStartScenario} from "./BurnyTogetherStartScenario"
import {BurnyTogetherReadyScenario} from "./BurnyTogetherReadyScenario"
import {BurnyVoiceWakeScenario} from "./BurnyVoiceWakeScenario"
import {BurnyVoiceMuteScenario} from "./BurnyVoiceMuteScenario"
import {BurnyVoiceRestartScenario} from "./BurnyVoiceRestartScenario"
import {BurnyVoiceStopScenario} from "./BurnyVoiceStopScenario"
import {BurnyVoiceEditScenario} from "./BurnyVoiceEditScenario"
import {BurnyVoiceCreateScenario} from "./BurnyVoiceCreateScenario"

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
    {id: "burny-voice-parser", typename: BurnyVoiceParserScenario.getTypeName()},
    {id: "burny-together-plan", typename: BurnyTogetherPlanScenario.getTypeName()},
    {id: "burny-together-start", typename: BurnyTogetherStartScenario.getTypeName()},
    {id: "burny-together-ready", typename: BurnyTogetherReadyScenario.getTypeName()},
    {id: "burny-voice-wake", typename: BurnyVoiceWakeScenario.getTypeName()},
    {id: "burny-voice-mute", typename: BurnyVoiceMuteScenario.getTypeName()},
    {id: "burny-voice-restart", typename: BurnyVoiceRestartScenario.getTypeName()},
    {id: "burny-voice-stop", typename: BurnyVoiceStopScenario.getTypeName()},
    {id: "burny-voice-edit", typename: BurnyVoiceEditScenario.getTypeName()},
    {id: "burny-voice-create", typename: BurnyVoiceCreateScenario.getTypeName()}
  ]
}
