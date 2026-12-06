---
status: approved
---

# Design brief: Burny

<!-- Filled in by plan-lens from the learner's interview. Use the learner's words. Mark any value they didn't choose as (default). -->

## The one spatial moment
I'm standing at a normal kitchen counter cooking with several pots at once, hands busy or dirty with flour and oil. I look down at the pots and each pot has its own compact countdown ring floating just above it, so I know which timer belongs to which pot without touching my phone.

## Why it belongs on glasses
- Uses: draws in the world, leaves your body free, shares your view
- Why it's better than the phone or laptop version: on a phone I lose track of which timer belongs to which pot, and I have to touch and dirty my phone to set or check timers. On glasses the timer lives ON the pot at real size, my eyes stay down on the pots where I already look, and my hands stay on cooking.

## Product or overlay
- Type: product: the virtual thing is the experience (a cooking timer tool anchored to pots)
- What the real version would sense: which pot is at the center of my view (gaze) and voice commands. No real pot recognition.
- Stand-in for the preview: simulated 3D kitchen scene with a stove and 3 pots at real size. Preset pinch chips stand in for voice creation. Gaze is center-of-view aiming with the mouse in Interactive Preview. Voice code stays in the project and both paths call the same timer function.

## Where things live
- Where the user is looking during the main task: down at the pots at a comfortable downward angle, where I already look while cooking. Standing about 70 cm back from the stove. Stove top at counter height (~90 cm). Center of view is on the pot I'm working on. Never up, to a corner, or at a panel. Eye height ~155 cm standing (default).
- Stove + 3 pots: three pots in a row on three burners, about 25 cm apart, so all three stay inside roughly +/- 20 degrees without turning my head.
- Countdown ring: about 20 cm wide, floating ~10 cm above each pot's rim, always facing me. Compact: only a ring and a color, no text. World-anchored to the pot.
- Detail label (pot name + exact time left): small label right above the ring of the gazed pot only, ~25 cm above rim (default). Light high-contrast text readable from 70 cm, letters at least ~2 cm tall (default). World-anchored.
- Preset chips (2 min, 5 min, 8 min, plus TEST 15s): short row above a gazed empty pot, just above where the ring will go, centered ~30 cm above rim (default). Each chip at least ~6 cm, large pinch targets, high contrast, never at the edge of view. World-anchored. The 15-second chip is labeled "TEST 15s" and dimmer, so it reads as a demo shortcut, not part of the product.
- Empty-state hint: short hint with the chips on the gazed empty pot only. Preview text: "Pinch a time". Real glasses text: "Say how long" (voice path).
- Nothing head-locked or in screen space. Everything stays on its pot when I move my head.

## Hands and input
- Create timer on gazed empty pot: pinch a preset chip (2 / 5 / 8 min, TEST 15s demo shortcut). Gaze picks the pot, no extra pot-selection step.
- Check time left: gaze a running pot, detail appears automatically. No pinch.
- Pause / resume running timer: single pinch on its ring. Ring dims while paused, time freezes, detail says "Paused".
- Cancel running timer: pinch and hold ~1 s on its ring, with visible hold-progress feedback so a quick pinch never cancels. Ring shrinks and disappears.
- Dismiss finished alert: pinch the finished ring.
- Targets are big and highlight when aimed at.
- Voice (if any) and the button that does the same job: voice is primary on real glasses ("eight minutes for the rice" creates a timer on the gazed pot, "How much is left?" forces the detail label for ~4 s on the gazed pot). In the preview, preset chips do the creation job and gaze alone answers time left. Chip-created timers are named Pot 1 / Pot 2 / Pot 3 unless named by voice (default).
- Ring colors: running white-cyan, last 10 s amber, Done flashing green-white (default). No black or very dark content.

## When things show
- Countdown ring: shows the moment a timer is created (scale-in ~0.3 s). Stays visible the whole run at compact size, no text. Last 10 s: changes color and gently pulses, not a hard strobe. Hides when cancelled or after the alert is dismissed. Fades ~0.2-0.3 s.
- Detail label: shows on a running pot after ~0.3 s of steady gaze. Only one detail visible at a time. Fades ~1.5 s after I look away. Voice "how much is left?" forces it for ~4 s on the gazed pot.
- Preset chips + empty hint ("Pinch a time" in preview, "Say how long" on real glasses): show on a gazed pot with NO timer after ~0.3 s of gaze. Hide immediately after a chip is pinched, and ~1.5 s after I look away. Never on pots with a running timer.
- Timer-end alert: flash + short spatial chime from the correct pot's ring, with a larger "Done" state. Repeats gently up to ~15 s or until I pinch the ring to dismiss. If two end close together, each keeps its own pot, sounds short and don't overlap into noise (default: 0.6 s chime, second delayed 0.8 s if overlapping).
- Empty hint: shows only on the gazed empty pot with chips. Disappears for the session after my first timer.
- General: never more than one detail label + one chip row at a time. If I look away from the stove entirely, only the small rings remain. Everything fades smoothly (~0.2-0.3 s), nothing pops.
- If something needs attention out of view: none needed. Pots stay within ~20 degrees in central view, so the flashing ring and sound come from the correct pot already in view.

## Done criteria
Each one can be checked in Lens Studio's preview.
1. Create timers by gaze + pinch. I aim at an empty pot, after ~0.3 s chips appear above it, I pinch "5 min", and a countdown ring appears on THAT pot only. I repeat on the other two pots, and all 3 rings run at once, each with its own correct remaining time.
2. Only the gazed pot shows detail. While 3 timers run, I sweep across the pots: exactly one detail label (name + exact time) is visible at a time, it appears after ~0.3 s of steady gaze and fades ~1.5 s after I look away. Other pots show only a small ring, no text. Looking away from the stove leaves only small rings.
3. Each gesture does exactly one thing. Single pinch on a running ring pauses it (ring dims, time freezes, label says "Paused"); another pinch resumes from where it stopped. Pinch and hold ~1 s cancels with visible progress feedback, and a quick pinch never cancels.
4. The alert lands on the right pot. Using the dimmer "TEST 15s" chip on pot A and a longer timer on pot B, I look at pot B when A finishes: A's ring flashes and plays a sound while still inside central view, the last 10 s change color before that, and pinching A's finished ring dismisses it without affecting B.
5. It feels like AR, not a web page. Everything is anchored to the pots in the world: when I move the preview camera, rings and chips stay on their pots at real size (rings ~20 cm), nothing sits at the edges. The empty hint ("Pinch a time" in preview) shows only on a gazed empty pot and disappears after my first timer. Chips never appear on a pot that already has a timer.

## Finish Together
I'm cooking three dishes that take different times and I want them all ready at the same moment, so I plan the timers first and start them staggered.
- A "TOGETHER" toggle chip sits near the VOICE button. While it is on, pinching a duration chip on an empty gazed pot does not start anything: it creates a PLANNED ring on that pot — dim, showing the name ("Rice") or "Pot N" plus the planned duration, not running. Chip rules stay exactly as now (one chip row at a time, only on gazed empty pots).
- A "START ALL" chip appears only when 2+ pots are planned. Pinching it starts the longest planned timer right away. Every other planned pot enters a WAITING state: dim ring, and the gazed pot's detail label counts down "Start in M:SS" to the moment its own timer must start so everything finishes together.
- When a waiting pot reaches zero, its ring flashes and a short spatial chime comes from THAT pot, and its label says "Start now". I pinch that ring to start its timer (a normal running timer from there). It never starts by itself.
- Pinch-and-hold cancel and voice cancel work on planned and waiting rings too, same ~1 s hold.
- Everything stays world-anchored on its pot, light and high-contrast, nothing head-locked. Voice "start all" / "finish together" runs the same START ALL action (default).
- Done criterion 6: with TOGETHER on I plan 2, 5 and 8 minutes on the three pots (dim idle rings, START ALL appears), pinch START ALL, and the 8-minute pot runs while the others show "Start in …" counting down; each waiting pot flashes, chimes from its own position and says "Start now" at its moment, and pinching its ring starts it. Cancelling a waiting ring with a hold clears just that pot.

## Voice commands
I talk to Burny hands-free: everything starts with "Burny", and a small "listening" line near the stove shows the mic is live ("muted" when it isn't).
- Timers: "Burny, eight minutes for the rice" creates on the gazed pot; "Burny, how much is left" shows the time. Pause, resume, cancel and dismiss work by dish name ("the rice"), number ("pot two"), or gazed pot.
- "Burny, stop" is the panic button: it dismisses a ringing alert first, otherwise cancels the named or gazed timer, otherwise does nothing. "Burny, stop listening" mutes; only pinching the mic unmutes.
- Edits: "set the rice to ten minutes", "add two minutes to the rice", "take thirty seconds off the rice". The label confirms with the new time and the change ("Rice 10:00 +2:00") for ~4 s. Edits never touch finished alerts, and also change planned Together timers.

## Out of scope
- Not a mascot or virtual pet.
- Not a recipe app.
- No real pot recognition for now.
- No two-hand or custom gestures, no hand speed or pose reading.
- No memory across sessions.
- No two people sharing one Lens.

## Risks and open questions
- Voice is primary on glasses but can't be proven in the preview; chips carry the demo and both call the same timer function.
- Gaze here is center-of-view dwell (~0.3 s), proven with mouse look in the preview; true eye-only gaze feel is unproven.
- Pinch-and-hold ~1 s timing and hold-progress feel unproven until tried on glasses.
- Comfort over a long cooking session, real hand-tracking dropouts, and real-stove anchoring feel unproven.
- Additive display: black is transparent, so all text and rings must stay light and high-contrast.

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 3 minutes of your Lens in the preview, public on YouTube. Make your repo public with your Lens Studio project and this `devpost/` folder. Details are on the hackathon site: https://learn-specs.devpost.com/resources
