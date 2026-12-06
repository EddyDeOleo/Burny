# Burny

Cooking timers anchored to each pot in SPECS AR. Stand at the stove, look at a
pot, and that pot gets its own countdown ring floating just above it — no
phone to touch with floury hands. Timers are created by pinching preset chips
or by voice, with gaze picking the pot.

Full design: [devpost/design-brief.md](devpost/design-brief.md).

## Requirements

- Lens Studio **5.23.2** (Public) — see `studioVersion` in `Burny.esproj`
- SPECS Base Template project (`fromTemplateName: Specs Base Template`,
  `targetPlatform: Spectacles`)
- Packages (shipped in `Packages/`): Spectacles Interaction Kit,
  Spectacles UI Kit, and LEAF (test framework)
- Voice in the preview needs a Snap sign-in, a microphone, and internet
  (streaming speech-to-text)

## Open and try it (Interactive Preview)

1. Open `Burny.esproj` in Lens Studio.
2. In the Preview panel use **Interactive** input with a SPECS device.
3. Move with WASD, Q/E for down/up, right-drag (or hold Shift) to look;
   clicking acts as a pinch. Gaze is center-of-view aiming with a ~0.3 s
   dwell; all SIK interactions work with the mouse.
4. Try it: gaze at an empty pot until chips appear, pinch **5 MIN**, and a
   ring starts on that pot. Gaze a running pot to see its detail label.
   Say **"Burny, eight minutes for the rice"** while gazing at a pot to
   create by voice. The small `listening` line near the stove shows mic
   state (`muted`, `voice off`, sign-in/internet notices).

## Run the LEAF scenarios

LEAF plugin panel → run scenarios with **Execute on device off** (preview).
18 scenarios, all passing in preview:

| ID | Covers |
|---|---|
| `burny-create` | gaze + pinch creation on all three pots |
| `burny-detail` | exactly one detail label, on the gazed pot |
| `burny-gaze-acquire` | live-camera dwell acquires gaze (see camera note) |
| `burny-gaze-release` | gaze clears ~1.5 s after looking away (see camera note) |
| `burny-gestures` | pinch pause/resume, hold-cancel, quick pinch never cancels |
| `burny-alert` | end alert lands on the right pot, chime, dismiss |
| `burny-alert-overlap` | two simultaneous alerts stay separate, chimes serialize |
| `burny-voice` | voice create/query call the same shared entries as chips |
| `burny-ar-feel` | world-anchored layout, ring size, hint/chip rules |
| `burny-voice-parser` | transcript parsing: creates, queries, pause/resume/cancel/dismiss |
| `burny-together-plan` | TOGETHER toggle, planned rings, START ALL visibility |
| `burny-together-start` | stagger math (all finish together), waiting countdown/label |
| `burny-together-ready` | "Start now" alert on the right pot, pinch-to-start, waiting cancel |
| `burny-voice-wake` | "Burny" wake word (+ Barney/Burney/Burning/Bernie variants) |
| `burny-voice-mute` | "stop listening" mutes, pinch-only unmute |
| `burny-voice-restart` | session restart after errors, auth/idle fallback |
| `burny-voice-stop` | "stop" priority: mute phrase, ringing alert, named/gazed timer |
| `burny-voice-edit` | set/add/subtract remaining time, guards, color recompute |

Camera preconditions: `burny-gaze-acquire` needs the preview camera aimed at
the middle pot's ring; `burny-gaze-release` needs the default camera (aimed
away). The other 16 are camera-independent.

## Voice commands (all start with "Burny")

Wake word plus accepted variants: burny, barney, bernie, burney, burning.
Targets resolve by dish name ("the rice"), number ("pot two" / "timer two"),
or the currently gazed pot.

- Create: "Burny, eight minutes for the rice" (minutes/hours/seconds;
  digits, number words, "a minute", "half a minute")
- Check: "Burny, how much is left"
- Pause/resume: "Burny, pause the rice", "Burny, hold on", "Burny, resume
  pot two", "Burny, continue"
- Cancel: "Burny, cancel the rice" (always needs a clear target)
- Dismiss/stop: "Burny, dismiss the rice"; "Burny, stop" dismisses a
  ringing alert first, otherwise cancels the named/gazed timer
- Edit remaining time: "Burny, set the rice to ten minutes",
  "Burny, add two minutes to the rice", "Burny, take thirty seconds off
  the rice" (also `change`, `give … more`, `subtract … from`)
- Finish Together: "Burny, start all" / "Burny, finish together"
- Mute: "Burny, stop listening" (unmute by pinching the mic only)

## Gestures and chips

- Pinch a preset chip on a gazed empty pot: 2 / 5 / 8 min, TEST 15 s
- Gaze a running pot: detail label (name + exact time) appears
- Single pinch on a running ring: pause / resume (dims while paused)
- Pinch-hold ~1 s on a ring: cancel, with hold-progress feedback
- Pinch a finished (Done) ring: dismiss the alert
- TOGETHER toggle + START ALL chips: plan timers, then start staggered so
  everything finishes together; pinch a "Start now" ring to start it
- VOICE button: mic mute toggle in hands-free mode

## Logic proven vs feel unproven

**Logic proven** (18/18 LEAF scenarios in preview, plus screenshot checks):
creation, gaze + detail rules, gestures, alerts, voice parsing incl. wake
word/mute/restart/stop/edit, Together planning/scheduling/ready flow,
world-anchored layout, label overlap checks.

**Feel unproven** (needs real glasses / real kitchen): true eye-only gaze
(preview uses center-of-view dwell), real hand tracking (mouse-tested),
comfort over a long session, real-stove anchoring, and live-microphone
recognition quality — accented or short utterances and background media
can still mistranscribe (observed in testing).
