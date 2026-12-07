// BurnyVoiceListener: hands-free real speech recognition (LensStudio:AsrModule).
// - Hands-free by default: autostarts on lens start, parses only final
//   transcripts starting with the "Burny" wake word, restarts dead sessions
//   with backoff + limit, and shows state on a discreet world-anchored
//   indicator. Mute by pinch or "Burny, stop listening"; unmute by pinch.
// - Manual legacy mode (tests): no autostart, no wake word, VOICE pinch
//   starts/stops. setHandsFree(false) switches modes and stops any session.
// - Each start builds fresh transcription options, so one session owns one
//   options object (this also lets LEAF's LeafVoiceInteractor capture them).
// - Final transcripts only are parsed into the existing BurnyVoice methods
//   (create / query / pause / resume / cancel / dismiss / stop / start-all /
//   set / add / subtract) — the same shared entries the pinch gestures use.
// - Pinch chips are untouched and remain the fallback input path.
// - Safe when ASR is unavailable (not signed in, no mic, no internet): every
//   failure is a log line and the toggle flips back to idle. LEAF scenarios
//   never start a session, so their behavior is unchanged.

import {Interactable} from "SpectaclesInteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {BurnyVoice, VoiceTarget} from "./BurnyVoice"
import {findInScene} from "./BurnyUtil"

const SILENCE_UNTIL_FINAL_MS = 800
const LABEL_IDLE = "VOICE"
const LABEL_LISTENING = "LISTENING"
const LABEL_LISTENING_MERGED = "Listening..."
const LABEL_MUTED_MERGED = "Voice Muted"
const STATUS_MSG_SECONDS = 4
const RESTART_BACKOFF_S = 1.5
const MAX_RESTARTS = 3

// Wake word + the variants ASR returns for accented "Burny" (observed:
// Barney, Burney, Burning, "Burn it"; Bernie is the same single-vowel
// confusion). Multi-word entries are fine: both regexes below are anchored.
// ASR also splits it across words ("Bar nie ..."), rejoined below.
const WAKE_WORDS = ["burny", "burn it", "barney", "bernie", "burney", "burning"]
const WAKE_TEST = new RegExp("^(" + WAKE_WORDS.join("|") + ")(\\s|$)")
const WAKE_STRIP = new RegExp("^(" + WAKE_WORDS.join("|") + ")\\s*")
const WAKE_SPLIT_FIX = /^bar nie\b/
const HINT_TEXT = "Didn't catch that"
const HINT_SECONDS = 2.2
const HINT_FADE = 0.5
const HINT_SIZE = 30 // smaller so the 17-char hint fits the VOICE chip

const NUMBER_WORDS: {[word: string]: number} = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  a: 1,
  an: 1,
  half: 0.5
}

// Filler words stripped when extracting a control-command target.
const FILLER_WORDS = ["the", "a", "an", "my", "please", "timer", "timers", "pot", "pots", "uh", "um"]

@component
export class BurnyVoiceListener extends BaseScriptComponent {
  private asrModule: AsrModule | null = null
  private listening: boolean = false
  private micLabel: Text | null = null
  private hintUntil: number = 0
  private labelSize: number = 48
  private handsFree: boolean = true
  private muted: boolean = false
  private restarts: number = 0
  private restartAt: number = 0
  private statusLabel: Text | null = null
  private statusMsgUntil: number = 0

  onAwake(): void {
    try {
      this.asrModule = require("LensStudio:AsrModule") as AsrModule
    } catch (e) {
      print("[Burny] voice listener: AsrModule unavailable (" + e + ")")
    }
    this.createEvent("OnStartEvent").bind(() => this.onStartLocal())
    this.createEvent("OnDestroyEvent").bind(() => this.onDestroyLocal())
    this.createEvent("UpdateEvent").bind(() => this.onUpdateLocal())
  }

  private onStartLocal(): void {
    this.wireMicToggle()
    this.wireIndicator()
    this.autoStart()
    this.refreshMicLabel()
    this.updateStatusText()
    print("[Burny] voice listener ready (hands-free — say \"Burny, ...\")")
  }

  private onDestroyLocal(): void {
    if (this.listening && !isNull(this.asrModule)) {
      this.listening = false
      this.asrModule.stopTranscribing()
    }
  }

  /** Manual start (caller-gated): begin a transcription session. */
  startListening(): void {
    if (isNull(this.asrModule)) {
      print("[Burny] voice: speech recognition unavailable in this session")
      return
    }
    if (this.listening) {
      return
    }
    if (!this.beginSession()) {
      return
    }
    this.listening = true
    this.refreshMicLabel()
    this.updateStatusText()
    print("[Burny] voice: listening — speak a command "
      + "(\"eight minutes for the rice\" / \"how much is left?\")")
  }

  /** Shared session setup: fresh options per session; false when it throws. */
  private beginSession(): boolean {
    try {
      const options = AsrModule.AsrTranscriptionOptions.create()
      options.silenceUntilTerminationMs = SILENCE_UNTIL_FINAL_MS
      options.mode = AsrModule.AsrMode.HighAccuracy
      options.onTranscriptionUpdateEvent.add(
        (e: AsrModule.TranscriptionUpdateEvent) => this.onTranscription(e)
      )
      options.onTranscriptionErrorEvent.add(
        (code: AsrModule.AsrStatusCode) => this.onTranscriptionError(code)
      )
      this.asrModule.startTranscribing(options)
      return true
    } catch (e) {
      print("[Burny] voice: startTranscribing failed (" + e + ")")
      return false
    }
  }

  /** Explicit user action: stop the transcription session. */
  stopListening(): void {
    if (!this.listening) {
      return
    }
    this.listening = false
    this.refreshMicLabel()
    this.updateStatusText()
    if (!isNull(this.asrModule)) {
      try {
        this.asrModule.stopTranscribing()
      } catch (e) {
        print("[Burny] voice: stopTranscribing failed (" + e + ")")
      }
    }
    print("[Burny] voice: stopped listening")
  }

  /** Mic toggle entry point (also callable from other scripts). */
  toggleListening(): void {
    if (this.listening) {
      this.stopListening()
    } else {
      this.startListening()
    }
  }

  /** True while a transcription session is active. */
  isListeningNow(): boolean {
    return this.listening
  }

  /**
   * Config switch (tests use this): true = hands-free (autostart + wake
   * word), false = manual legacy mode (VOICE toggle, no wake word).
   */
  setHandsFree(on: boolean): void {
    this.handsFree = on
    this.muted = false
    this.restartAt = 0
    this.restarts = 0
    if (!on && this.listening && !isNull(this.asrModule)) {
      this.listening = false
      try {
        this.asrModule.stopTranscribing()
      } catch (e) {
        // already down; nothing to stop
      }
    }
    if (on) {
      this.autoStart()
    }
    this.refreshMicLabel()
    this.updateStatusText()
    print("[Burny] voice: hands-free " + (on ? "ON" : "off"))
  }

  /** Hands-free autostart (sign-in/internet failures idle with a message). */
  private autoStart(): void {
    if (!this.handsFree || this.listening || this.muted) {
      return
    }
    if (isNull(this.asrModule)) {
      return
    }
    if (!this.beginSession()) {
      return
    }
    this.listening = true
    this.refreshMicLabel()
    this.updateStatusText()
    print("[Burny] voice: auto-started listening (say \"Burny, ...\")")
  }

  /** Hands-free mute toggle (pinch). Muting stops the mic; unmuting restarts. */
  private toggleMute(): void {
    if (this.muted) {
      this.muted = false
      this.restarts = 0
      this.restartAt = 0
      this.autoStart()
      print("[Burny] voice: unmuted")
    } else {
      this.muted = true
      this.restartAt = 0
      if (this.listening && !isNull(this.asrModule)) {
        this.listening = false
        try {
          this.asrModule.stopTranscribing()
        } catch (e) {
          // already down; nothing to stop
        }
      }
      print("[Burny] voice: muted (pinch mic to unmute)")
    }
    this.refreshMicLabel()
    this.updateStatusText()
  }

  /** "Burny, stop listening": mute only (unmuting is pinch-only). */
  private muteFromVoice(): void {
    if (!this.muted) {
      this.toggleMute()
    }
  }

  private onTranscription(e: AsrModule.TranscriptionUpdateEvent): void {
    if (isNull(e) || !e.isFinal) {
      return // partials churn; commands are parsed from finals only
    }
    const text = e.text
    if (isNull(text) || text.trim().length === 0) {
      return
    }
    if (this.muted) {
      return // muted: deaf, not even logging
    }
    this.restarts = 0 // proof of life: the session is healthy
    this.handleFinalTranscript(text)
  }

  private onTranscriptionError(code: AsrModule.AsrStatusCode): void {
    // The session is dead after an error. Auth/internet failures idle with a
    // brief message; other errors restart (hands-free) with backoff + limit.
    this.listening = false
    this.refreshMicLabel()
    this.updateStatusText()
    if (code === AsrModule.AsrStatusCode.Unauthenticated) {
      print("[Burny] voice error: not signed in — sign in to Snap in "
        + "Lens Studio (My Lenses > Login)")
      this.showStatusMessage("sign in for voice")
      return
    }
    if (code === AsrModule.AsrStatusCode.NoInternet) {
      print("[Burny] voice error: no internet — ASR streams audio")
      this.showStatusMessage("no internet: voice off")
      return
    }
    print("[Burny] voice error: transcription failed (code " + code + ")")
    if (!this.handsFree || this.muted) {
      return
    }
    if (this.restarts >= MAX_RESTARTS) {
      print("[Burny] voice: restart limit reached — idle")
      this.showStatusMessage("voice unavailable")
      return
    }
    this.restarts++
    this.restartAt = getTime() + RESTART_BACKOFF_S
    print("[Burny] voice: restarting session ("
      + this.restarts + "/" + MAX_RESTARTS + ")")
  }

  private handleFinalTranscript(text: string): void {
    let norm = text
      .toLowerCase()
      .replace(/[^a-z0-9 ]/g, " ")
      .replace(/ +/g, " ")
      .trim()
    if (norm.length === 0) {
      return
    }
    if (this.handsFree) {
      norm = norm.replace(WAKE_SPLIT_FIX, "barney")
      if (!WAKE_TEST.test(norm)) {
        print("[Burny] voice heard (final, no wake word): \"" + text + "\"")
        return // no wake word: ignored (logged for diagnosis)
      }
      norm = norm.replace(WAKE_STRIP, "")
    }
    print("[Burny] voice heard (final): \"" + text + "\"")
    const voice = this.getVoice()
    if (isNull(voice)) {
      print("[Burny] voice listener: BurnyVoice not found on BurnyRoot")
      return
    }
    // Explicit control verbs win over creates ("stop the rice" never creates).
    const control = this.parseControl(norm)
    if (control !== null) {
      print("[Burny] voice -> " + control.action + " (\"" + text + "\")")
      let ok = true
      if (control.action === "pause") {
        ok = voice.voicePause(control.target)
      } else if (control.action === "resume") {
        ok = voice.voiceResume(control.target)
      } else if (control.action === "cancel") {
        ok = voice.voiceCancel(control.target, this.handsFree)
      } else if (control.action === "dismiss") {
        ok = voice.voiceDismiss(control.target)
      } else if (control.action === "stop") {
        ok = voice.voiceStop(control.target)
      } else if (control.action === "mute") {
        this.muteFromVoice()
      } else {
        ok = voice.voiceStartAll()
      }
      if (!ok) {
        this.showVoiceHint()
      }
      return
    }
    // Edit verbs never fall through to create ("set X" must not create X).
    const edit = this.parseEditCommand(norm)
    if (edit !== null) {
      if (edit === "invalid") {
        print("[Burny] voice: edit not understood (\"" + text + "\")")
        this.showVoiceHint()
        return
      }
      print("[Burny] voice -> " + edit.kind + " " + edit.seconds + "s (\"" + text + "\")")
      let ok = false
      if (edit.kind === "set") {
        ok = voice.voiceSet(edit.target, edit.seconds)
      } else if (edit.kind === "add") {
        ok = voice.voiceAdd(edit.target, edit.seconds)
      } else {
        ok = voice.voiceSubtract(edit.target, edit.seconds)
      }
      if (!ok) {
        this.showVoiceHint()
      }
      return
    }
    // An explicit duration wins over a query ("eight minutes left" creates).
    const create = this.parseCreate(norm)
    if (create !== null) {
      print("[Burny] voice -> create " + create.minutes + " min for "
        + create.food + " (\""+ text + "\")")
      if (!voice.voiceCreate(create.minutes, create.food)) {
        this.showVoiceHint()
      }
      return
    }
    if (this.isQueryCommand(norm)) {
      print("[Burny] voice -> query time left (\"" + text + "\")")
      if (!voice.voiceQuery()) {
        this.showVoiceHint()
      }
      return
    }
    print("[Burny] voice: no command in \"" + text + "\" "
      + "(try \"eight minutes for the rice\" / \"how much is left?\")")
    this.showVoiceHint()
  }

  /**
   * Control commands: pause/hold on, resume/continue, cancel/turn off/remove,
   * stop/dismiss — each with an optional dish/number target left in the words
   * around the verb.
   */
  private parseControl(
    norm: string
  ): {action: "pause" | "resume" | "cancel" | "dismiss" | "startAll" | "mute" | "stop", target: VoiceTarget} | null {
    if (norm.indexOf("start all") >= 0 || norm.indexOf("finish together") >= 0) {
      return {action: "startAll", target: {kind: "gazed"}}
    }
    if (this.handsFree && norm.indexOf("stop listening") >= 0) {
      return {action: "mute", target: {kind: "gazed"}}
    }
    const tokens = norm.split(" ")
    const has = (w: string): boolean => tokens.indexOf(w) >= 0
    let action: "pause" | "resume" | "cancel" | "dismiss" | "startAll" | "mute" | "stop" | null = null
    let verbs: string[] = []
    if (has("cancel") || has("remove") || (has("turn") && has("off"))) {
      action = "cancel"
      verbs = ["cancel", "remove", "turn", "off"]
    } else if (has("dismiss")) {
      action = "dismiss"
      verbs = ["dismiss"]
    } else if (has("stop")) {
      action = "stop"
      verbs = ["stop"]
    } else if (has("pause") || norm.indexOf("hold on") >= 0) {
      action = "pause"
      verbs = ["pause", "hold", "on"]
    } else if (
      has("resume") ||
      has("continue") ||
      has("unpause") ||
      has("restart") ||
      has("go")
    ) {
      action = "resume"
      verbs = ["resume", "continue", "unpause", "restart", "go", "with"]
    } else {
      return null
    }
    const rest = tokens.filter(
      (t) => verbs.indexOf(t) < 0 && FILLER_WORDS.indexOf(t) < 0
    )
    return {action: action, target: this.parseTargetRef(rest)}
  }

  /** Target reference: pure number ("two") -> number, else dish words, else gazed. */
  private parseTargetRef(rest: string[]): VoiceTarget {
    if (rest.length === 0) {
      return {kind: "gazed"}
    }
    if (rest.length <= 2) {
      let value = 0
      let allNumber = true
      for (let i = 0; i < rest.length; i++) {
        const token = rest[i]
        if (/^\d+$/.test(token)) {
          value += parseInt(token, 10)
        } else {
          const w = NUMBER_WORDS[token]
          if (w === undefined) {
            allNumber = false
            break
          }
          value += w
        }
      }
      if (allNumber) {
        return {kind: "number", n: value}
      }
    }
    return {kind: "dish", name: rest.join(" ").substring(0, 24)}
  }

  /**
   * Edit commands: "set/change [target] to <duration>", "add <duration> to
   * [target]", "give [target] <duration> [more]", "subtract/take <duration>
   * from/off [target]". Returns null when no edit verb is present (caller
   * may try create), "invalid" when one is present but unparseable (caller
   * must hint, never fall through to create).
   */
  private parseEditCommand(
    norm: string
  ): {kind: "set" | "add" | "subtract", seconds: number, target: VoiceTarget} | "invalid" | null {
    const tokens = norm.split(" ")
    const at = (w: string, from?: number): number => tokens.indexOf(w, from ?? 0)
    const has = (w: string): boolean => at(w) >= 0
    if (
      !has("set") &&
      !has("change") &&
      !has("add") &&
      !has("give") &&
      !has("subtract") &&
      !has("take")
    ) {
      return null
    }
    const setIdx = has("set") ? at("set") : at("change")
    if (setIdx >= 0) {
      const toIdx = at("to", setIdx + 1)
      if (toIdx < 0) {
        return "invalid"
      }
      const found = this.findDuration(tokens, toIdx + 1, tokens.length)
      if (found === null) {
        return "invalid"
      }
      return {
        kind: "set",
        seconds: found.seconds,
        target: this.targetFromSlice(tokens, setIdx + 1, toIdx)
      }
    }
    const addIdx = has("add") ? at("add") : has("give") ? at("give") : -1
    if (addIdx >= 0) {
      const found = this.findDuration(tokens, addIdx + 1, tokens.length)
      if (found === null) {
        return "invalid"
      }
      const toIdx = at("to", found.unitIdx + 1)
      const target = toIdx >= 0
        ? this.targetFromSlice(tokens, toIdx + 1, tokens.length)
        : this.targetFromSlice(tokens, addIdx + 1, found.amountStart)
      return {kind: "add", seconds: found.seconds, target}
    }
    const subIdx = has("subtract") ? at("subtract") : at("take")
    if (subIdx >= 0) {
      const found = this.findDuration(tokens, subIdx + 1, tokens.length)
      if (found === null) {
        return "invalid"
      }
      const fromIdx = at("from", found.unitIdx + 1)
      const offIdx = at("off", found.unitIdx + 1)
      const sep = fromIdx >= 0 ? fromIdx : offIdx
      const target = sep >= 0
        ? this.targetFromSlice(tokens, sep + 1, tokens.length)
        : {kind: "gazed"} as VoiceTarget
      return {kind: "subtract", seconds: found.seconds, target}
    }
    return "invalid"
  }

  /** Duration scan: first unit in [from, to), amount immediately left of it. */
  private findDuration(
    tokens: string[],
    from: number,
    to: number
  ): {seconds: number, unitIdx: number, amountStart: number} | null {
    for (let u = from; u < to; u++) {
      const factor = this.unitToMinutes(tokens[u])
      if (factor < 0) {
        continue
      }
      const amount = this.parseBoundedAmount(tokens, u, from)
      if (amount === null || amount.value <= 0) {
        continue
      }
      return {
        seconds: Math.round(amount.value * factor * 60),
        unitIdx: u,
        amountStart: amount.start
      }
    }
    return null
  }

  /** Target reference from a word slice (number, dish words, or gazed). */
  private targetFromSlice(tokens: string[], from: number, to: number): VoiceTarget {
    const rest: string[] = []
    for (let i = from; i < to && i < tokens.length; i++) {
      if (FILLER_WORDS.indexOf(tokens[i]) < 0) {
        rest.push(tokens[i])
      }
    }
    return this.parseTargetRef(rest)
  }

  /** "<amount> <unit> [for [the] <food>]": "eight minutes for the rice". */
  private parseCreate(norm: string): {minutes: number; food: string} | null {
    const tokens = norm.split(" ")
    for (let u = 0; u < tokens.length; u++) {
      const unitMinutes = this.unitToMinutes(tokens[u])
      if (unitMinutes < 0) {
        continue
      }
      const amount = this.parseBoundedAmount(tokens, u, 0)
      if (amount === null || amount.value <= 0) {
        continue
      }
      const totalSeconds = Math.round(amount.value * unitMinutes * 60)
      if (totalSeconds < 5 || totalSeconds > 7200) {
        continue
      }
      const after = this.parseFood(tokens, u)
      const food = after !== "" ? after : this.parseFoodBefore(tokens, amount.start)
      return {minutes: totalSeconds / 60, food}
    }
    return null
  }

  private unitToMinutes(token: string): number {
    if (token === "minute" || token === "minutes" || token === "min" || token === "mins") {
      return 1
    }
    if (token === "hour" || token === "hours" || token === "hr" || token === "hrs") {
      return 60
    }
    if (token === "second" || token === "seconds" || token === "sec" || token === "secs") {
      return 1 / 60
    }
    return -1
  }

  /**
   * Amount scan that never crosses leftBound (stays inside one clause).
   * Handles digits, compounds ("twenty five"), lone "a"/"an" (1), and
   * "half [a]" (0.5, swallowing the article).
   */
  private parseBoundedAmount(
    tokens: string[],
    unitIndex: number,
    leftBound: number
  ): {value: number, start: number} | null {
    let i = unitIndex - 1
    if (i >= leftBound && /^\d+$/.test(tokens[i])) {
      return {value: parseInt(tokens[i], 10), start: i}
    }
    const words: string[] = []
    let start = unitIndex
    while (i >= leftBound && words.length < 2) {
      if (NUMBER_WORDS[tokens[i]] === undefined) {
        break
      }
      words.unshift(tokens[i])
      start = i
      i--
    }
    if (words.length === 0) {
      return null
    }
    if (words.indexOf("half") >= 0) {
      return {value: 0.5, start}
    }
    let value = 0
    for (const w of words) {
      if (w === "a" || w === "an") {
        if (words.length === 1) {
          value += 1
        }
      } else {
        value += NUMBER_WORDS[w]
      }
    }
    return value > 0 ? {value, start} : null
  }

  /** Food words after the unit: "for the rice" -> "rice"; none -> "" (pot name). */
  private parseFood(tokens: string[], unitIndex: number): string {
    const after = tokens.slice(unitIndex + 1)
    let i = 0
    if (i < after.length && after[i] === "for") {
      i++
    }
    if (i < after.length && (after[i] === "the" || after[i] === "my" || after[i] === "some")) {
      i++
    }
    const kept: string[] = []
    for (let j = i; j < after.length; j++) {
      if (after[j] !== "uh" && after[j] !== "um") {
        kept.push(after[j])
      }
    }
    let food = kept.join(" ").trim()
    if (food.endsWith(" please")) {
      food = food.substring(0, food.length - " please".length).trim()
    }
    if (food.length === 0) {
      return ""
    }
    return food.substring(0, Math.min(food.length, 24))
  }

  /**
   * Food before the duration ("for the pasta, five minutes"): words after
   * "for" up to the amount. Only used when no food follows the unit.
   */
  private parseFoodBefore(tokens: string[], amountStart: number): string {
    let forIdx = -1
    for (let i = 0; i < amountStart; i++) {
      if (tokens[i] === "for") {
        forIdx = i
        break
      }
    }
    if (forIdx < 0) {
      return ""
    }
    let food = ""
    for (let i = forIdx + 1; i < amountStart; i++) {
      const w = tokens[i]
      if (
        w === "the" ||
        w === "my" ||
        w === "some" ||
        w === "a" ||
        w === "an" ||
        w === "uh" ||
        w === "um"
      ) {
        continue
      }
      food = food === "" ? w : food + " " + w
    }
    return food.substring(0, Math.min(food.length, 24))
  }

  private isQueryCommand(norm: string): boolean {
    if (norm.indexOf("how much") >= 0) {
      return true
    }
    if (norm.indexOf("how many") >= 0) {
      return true
    }
    if (norm.indexOf("how long") >= 0) {
      return true
    }
    if (norm.indexOf("time left") >= 0) {
      return true
    }
    if (norm.indexOf("remaining") >= 0) {
      return true
    }
    if (norm.indexOf("status") >= 0) {
      return true
    }
    if (norm.indexOf("what") >= 0 && norm.indexOf("left") >= 0) {
      return true
    }
    if (norm.indexOf("check") >= 0
      && (norm.indexOf("pot") >= 0 || norm.indexOf("timer") >= 0 || norm.indexOf("time") >= 0)) {
      return true
    }
    return false
  }

  /** Wire the VoiceMic toggle button (pinch to start/stop listening). */
  private wireMicToggle(): void {
    const mic = findInScene("VoiceMic")
    if (isNull(mic)) {
      print("[Burny] voice listener: VoiceMic button not in scene "
        + "(call startListening() to use voice)")
      return
    }
    const inter = mic.getComponent(Interactable.getTypeName()) as Interactable
    if (isNull(inter)) {
      print("[Burny] voice listener: VoiceMic has no Interactable")
      return
    }
    inter.onTriggerStart.add(() => {
      if (this.handsFree) {
        this.toggleMute()
      } else {
        this.toggleListening()
      }
    })
    const baseScale = mic.getTransform().getLocalScale()
    inter.onHoverEnter.add(() => {
      mic.getTransform().setLocalScale(baseScale.uniformScale(1.15))
    })
    const unhover = () => {
      mic.getTransform().setLocalScale(baseScale)
    }
    inter.onHoverExit.add(unhover)
    inter.onTriggerEnd.add(unhover)
    const col = mic.getComponent("Physics.ColliderComponent") as ColliderComponent
    if (!isNull(col)) {
      const box = Shape.createBoxShape()
      box.size = new vec3(10, 5, 6)
      col.shape = box
    }
    const n = mic.getChildrenCount()
    for (let i = 0; i < n; i++) {
      const label = mic.getChild(i).getComponent("Component.Text") as Text
      if (!isNull(label)) {
        this.micLabel = label
        this.labelSize = label.size
        break
      }
    }
    this.setMicLabel(LABEL_IDLE)
  }

  private setMicLabel(text: string): void {
    this.hintUntil = 0
    if (isNull(this.micLabel)) {
      return
    }
    this.micLabel.text = text
    this.micLabel.size = this.labelSize
    this.setLabelAlpha(1)
  }

  /** Brief "Didn't catch that" on the VOICE chip; fades back by itself. */
  private showVoiceHint(): void {
    if (isNull(this.micLabel)) {
      return
    }
    this.micLabel.text = HINT_TEXT
    this.micLabel.size = HINT_SIZE
    this.setLabelAlpha(1)
    this.hintUntil = getTime() + HINT_SECONDS
  }

  /** Button label for the current mode/state (hint-expiry and transitions). */
  private baseLabel(): string {
    if (this.handsFree) {
      // Merged mic + status pill: the label carries the live state.
      if (this.muted) {
        return LABEL_MUTED_MERGED
      }
      return this.listening ? LABEL_LISTENING_MERGED : LABEL_IDLE
    }
    return this.listening ? LABEL_LISTENING : LABEL_IDLE
  }

  private refreshMicLabel(): void {
    this.setMicLabel(this.baseLabel())
  }

  /** Discreet world-anchored status line: listening / muted / voice off. */
  private updateStatusText(): void {
    if (isNull(this.statusLabel)) {
      return
    }
    if (this.statusMsgUntil > 0) {
      return // brief message showing; expiry restores the state line
    }
    this.statusLabel.text = this.muted
      ? "muted"
      : this.listening
        ? "listening"
        : "voice off"
  }

  /** Brief status message (sign-in / internet / unavailable); reverts itself. */
  private showStatusMessage(text: string): void {
    if (isNull(this.statusLabel)) {
      return
    }
    this.statusLabel.text = text
    this.statusMsgUntil = getTime() + STATUS_MSG_SECONDS
  }

  // NOTE: VoiceStatus is intentionally hidden (its role merged into the
  // mic pill). It stays in the scene and live so state/tests keep working.
  private wireIndicator(): void {
    const status = findInScene("VoiceStatus")
    if (isNull(status)) {
      print("[Burny] voice listener: VoiceStatus indicator not in scene")
      return
    }
    const label = status.getComponent("Component.Text") as Text
    if (isNull(label)) {
      print("[Burny] voice listener: VoiceStatus has no Text")
      return
    }
    this.statusLabel = label
  }

  private setLabelAlpha(a: number): void {
    if (isNull(this.micLabel)) {
      return
    }
    this.micLabel.textFill.color = new vec4(1, 1, 1, a)
  }

  private onUpdateLocal(): void {
    this.updateHint()
    this.updateStatusMessage()
    this.updateRestart()
  }

  private updateHint(): void {
    if (this.hintUntil <= 0 || isNull(this.micLabel)) {
      return
    }
    const left = this.hintUntil - getTime()
    if (left <= 0) {
      this.hintUntil = 0
      this.refreshMicLabel()
      return
    }
    if (left < HINT_FADE) {
      this.setLabelAlpha(Math.max(0, left / HINT_FADE))
    }
  }

  private updateStatusMessage(): void {
    if (this.statusMsgUntil <= 0) {
      return
    }
    if (getTime() >= this.statusMsgUntil) {
      this.statusMsgUntil = 0
      this.updateStatusText()
    }
  }

  private updateRestart(): void {
    if (
      this.handsFree &&
      !this.muted &&
      !this.listening &&
      this.restartAt > 0 &&
      getTime() >= this.restartAt
    ) {
      this.restartAt = 0
      this.autoStart()
    }
  }

  private getVoice(): BurnyVoice | null {
    const root = findInScene("BurnyRoot")
    if (isNull(root)) {
      return null
    }
    return root.getComponent(BurnyVoice.getTypeName()) as BurnyVoice
  }
}
