# Contested Ground

A slow, realistic tactical game of the Second World War, in the browser. You choose a company, fight over real places in
Normandy and Ukraine, and decide on a map of the area where to fight next.

![A company in the hedgerows of Normandy, seen from above](docs/pictures/battle.jpg)

You command teams, not single men, and every man has a name, nerves, wounds and a pouch that runs empty. They see and
hear only what they could have seen and heard. So does the enemy commander, who makes a plan, looks for your flank and
goes home when the plan has failed. Most of the time little happens. Then somebody opens a door.

## Start it

You need [Node](https://nodejs.org) 22.18 or later, and a browser with WebGL 2 on a computer with a mouse.

```
npm install
npm run dev
```

Then open <http://localhost:5173>. If you are new, take **The first hedge** in the main menu: two teams, one
hedge and a farm behind it, about ten minutes.

For a faster start, `npm run build` makes the finished game in `dist`, and `npm run preview` shows it.

## What is in it

- **Quick battle**: any of the maps, by day or by night, as Americans, Germans or the Red Army. You choose the teams.
- **Three campaigns**: *One River, One Hill*, six days to begin with, and *The Road to Saint-Lô*, both in July 1944, and *The
  Way out of the Pocket* at Korsun in February 1944. Each can be played from either side, and the men who come through one
  battle are the ones you have in the next.
- **After the battle**: what each man did, what the enemy was trying to do, and the whole fight to look at again.

![The army screen, with the men of one team and their weapons](docs/pictures/army.jpg)

![The area map of the Saint-Lô campaign](docs/pictures/area.jpg)

Every man has a page of his own. What stands on it has happened in the battles you led.

![The page of a soldier, with his photograph, his medals and his days](docs/pictures/man.jpg)

The sounds are simple ones made by the game itself for now. [docs/SOUNDS.md](docs/SOUNDS.md) lists every one that is
wanted. On the sound bench (http://localhost:5173/?sounds) you drop in a recording or make one with the microphone,
hear it in the middle of a small fight, and keep it.

![The sound bench: the list, a new recording, and small fights to hear it in](docs/pictures/sound-bench.jpg)

## Read more

- [docs/PLAN.md](docs/PLAN.md): what the game is and why
- [docs/REALISM.md](docs/REALISM.md): how real battles shape the rules and the enemy
- [docs/CREDITS.md](docs/CREDITS.md): fonts, elevation and other things made by others
- [CLAUDE.md](CLAUDE.md): commands and rules for working on the code

Built with TypeScript, Three.js and Vite.
