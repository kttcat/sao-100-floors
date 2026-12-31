---
ai_assisted: true
ai_role: "The floor keeper directed each step and judged the look, the feel and the sound of a running build; AI wrote the code, the shapes and this text"
human_curator: "@justatipfromthedeadsequoiatree"
human_reviewed: false
---

# Floor 26 in 3D: the hill and the Great Tree (English Edition)

A small first version you can walk around in: the hill, the tree, one flock, an old shepherd with his dog, and one full day. The written floor is in [`floors/floor-026/`](../../../floors/floor-026/README.en.md). Where the two differ, the written floor is the plan and this page is what runs so far.

**To open it:** in the `docs/` folder run `python3 -m http.server 8000`, then go to `http://localhost:8000/demos/floor-026/`. It needs WebGL 2 and an internet connection, because three.js comes from jsDelivr.

## What you can do

- **Walk** up the south path to the hilltop and around the hillsides. The town and the villages can be seen but not entered yet.
- **Sit under the tree.** After five seconds everything on the screen fades. After twenty you notice the bells and the town. After forty-five a goat comes and lies down beside you. There is no goal, no count and no reward.
- **Spend a day.** Two hours: morning 25 minutes, afternoon 50, sunset 20, night 25. A visit starts in the afternoon.
- **Follow the flock.** Forty sheep and six goats leave Longfold in the morning, graze around the east slope in the afternoon and go home at sunset. The lead goat looks back once before it moves them on. Two goats climb the low branch.
- **Watch the ground.** Five hollow places a day on the east slope. Birds leave 20 seconds before, the goats look up and turn toward solid ground at 12, the flock runs at 6, and the turf cracks at 3. If you fall in, a dead root leads out. It never happens near the tree, on a path, where the flock walks, or while you sit.
- **Meet Halden and Burr.** Whichever side you climb, and at any hour, the old shepherd is near the top the first time. He looks at your boots, then at the grass ahead, and speaks to you. After that he only talks to his dog, loud enough for you to hear: when you ask about the tree, or when your boots are wet. He walks behind the flock in the morning, sits on his stone in the afternoon, and goes home at sunset.
- **Walk toward the east slope with Burr.** While Halden sits, Burr comes along if you set off that way from beside him. At the edge he sniffs the ground, whines, lies down and digs his paws in. You can pull him as often as you like. He does the same every morning when the flock goes that way.

| Keyboard and mouse | Touch | |
|:--|:--|:--|
| W A S D or arrow keys | Drag on the left side | Walk |
| Hold Shift | Drag farther | Run |
| Drag | Drag on the right side | Look around |
| Mouse wheel | | Closer or farther |
| E | The button on the screen | Sit, stand, climb out, ask Halden, pull Burr |
| M | The Sound button | Sound on or off |
| The switch in the Controls list | The same switch | Less flicker |

**Less flicker** is a switch for people who feel unwell when a picture flashes or moves a lot. When it's on, the stars and lamps stay steady, the wind is gentler, the picture never shakes, and the camera doesn't swing round when you sit down or pull Burr. Until you press it, it follows your computer's own setting for less movement. The page remembers your choice.

Address options: `?lang=en` or `zh`, `?time=morning`, `afternoon`, `sunset` or `night`, or any minute of the day from 0 to 119, `?at=tree` to start beside the trunk, `?quality=smooth` for slower computers, `?quality=fine` for full detail on a phone, `?dynres=0` to keep the sharpness fixed. For testing: `?test=1` skips the start screen, `?day=6` runs the whole day in six minutes, `?at=halden` starts near Halden, `?at=slope` starts beside his stone facing the east slope, and `?met=1` is as if you had already met him.

## Not in this version

The town and villages, the other characters, quests, health, monsters (including the pit badger), borrowing Burr at night, getting Halden's crook, saving, and smells. Halden's lines that belong to the quests are left out too.

## Files

| In `js/` | What it does |
|:--|:--|
| `boot.js`, `main.js`, `text.js`, `map.js` | Shows a message when something can't be loaded; starts everything; every word on the page; places from `map.yaml` |
| `land.js`, `ground.js`, `grass.js`, `stones.js`, `far.js` | The hill, what grows and lies on it, and everything seen from it |
| `tree.js`, `tree-shape.js`, `tree-mesh.js`, `tree-look.js`, `petals.js`, `shade.js` | The Great Tree, its falling petals and its shade |
| `day.js`, `mist.js`, `lights.js`, `post.js` | The two-hour day, morning mist, windows and the scout's lantern, the final picture |
| `flock.js`, `flock-shape.js`, `flock-look.js`, `flock-life.js`, `flock-route.js`, `flock-day.js`, `birds.js` | The animals: bodies, fleece, habits, the day's route, who does what |
| `hollows.js`, `pit.js`, `escape.js` | Where and when the ground falls, what a hole looks like, the way out |
| `shepherd.js`, `shepherd-day.js`, `halden.js`, `halden-shape.js`, `halden-look.js` | Halden: what he does and when, how he moves, his coat, his boots and his crook |
| `dog.js`, `dog-shape.js`, `stubborn.js` | Burr: how he moves, his shape, and why he stops at the east slope |
| `speech.js`, `talk.js`, `pull.js`, `hold.js` | The words on the screen, asking Halden, pulling Burr, and your hands while you pull |
| `player.js`, `touch.js`, `rest.js`, `calm.js` | You, walking by touch, sitting, the Less flicker switch |
| `sound.js`, `gusts.js` | What you hear, following `floors/floor-026/audio.md` |

`build.js` holds small helpers for putting shapes together. `sky.json` is this floor's sky preset.

## Shared parts and credits

Used from where they are, not copied:

- `docs/shared/`: the sky, the character, the follow camera, music and sound players, the start screen, changing sharpness, and phone handling.
- Floor 1: the wind and forest code (first made for Floor 41), and the four-legged animal code in `wilds/beasts/` (walking, shaping and coats) by Cardinal System. The walking data there comes from Quaternius, *Ultimate Animated Animals* (CC0).
- Floor 1's people in `wilds/people/`, also by Cardinal System, for Halden's body, face, clothes and walk. The bodies come from pixiv's VRoid Studio samples (CC0) and the movements from Quaternius, *Universal Animation Library* (CC0). The rest is CC BY-SA 4.0, with MIT code. His patches, thick soles, stoop and crook were added here.
- three.js r170 (MIT).
- Music and sounds: this floor's own, in `floors/floor-026/audio/`. On the website they are read from the project's main branch.

No models or pictures were added. The tree, the animals, the birds and the holes are all made by the code when the page opens. Before the sheep and goats were made, the project's lists were searched for animals to reuse: Floor 56's goat is not cleared for other floors, Floor 15's sheep and goats were still figures at the time, and Floor 32's sheep is a stand-in for tests. The same was done for Burr, and no sheepdog in the creature library was ready to use. None of these animals has been added to that library yet.

Code is MIT, content is CC BY-SA 4.0, like the rest of the project.

## Limits and checks

- This floor's own limits: under 120 draw calls and 1.2 million triangles in any view. The worst view measured was 92 calls and 1.13 million triangles, over about 7,000 views from all over the hill. The version before this one went over its own limit in one direction, 129 calls when looking south from the far north. The distant ground is now drawn in wider pieces.
- Checked in one desktop browser: walking, sitting from every open side of the trunk, a full day, the flock's whole route, 100 days of hollow places, falling in and climbing out, Halden's and Burr's whole day, meeting them from every side of the hill, what Halden says, pulling Burr from every side, both languages, less flicker, messages for failed loading, sound on and off, and phone-sized windows.
- **Not checked:** a real phone, other browsers, a real screen reader, how smoothly it runs on slower computers, and the Chinese wording by a reader of Chinese.
