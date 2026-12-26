# Realism, depth and a smart enemy

The player asked for: realistic, fun, more depth than the old games, and an enemy that fights like in a real
battle. This file says what that means in play. Numbers here are starting points. Replace them with sourced
ones and write the source next to them.

---

## 1. What real infantry combat was like, and what it means in the game

| Real battle | In the game |
|---|---|
| Most bullets hit nobody. They stop the enemy from moving and shooting back | Pinning wins fights. Killing usually comes after, from the side or up close |
| Men rarely saw who shot at them | Contacts start as a sound or a flash with a large uncertain area |
| Whoever fires first from a good position has a huge advantage | Ambush, scouting and holding fire are real tools |
| Machine guns were the core of the German squad. Its riflemen protected and fed the gun | German teams weaken sharply when the gun is lost. American teams keep steadier fire from many rifles |
| Mortars and artillery caused most casualties | Staying in one known spot is dangerous. Digging in and spreading out matter |
| Attacks stopped when leaders fell or the attack lost its shape, not when everyone was dead | Leaders matter. Sides break long before they are wiped out |
| Units ran low on ammunition fast | Wild fire has a price later in the same battle, and in the next |
| Tanks alone near hedges and houses died. Infantry alone against machine guns died | They need each other. Tanks see badly, infantry see well |
| Men helped wounded friends | It takes men out of the fight, and it matters to them |

**Fire and movement is the main loop:** find them, pin them, get around them, finish it. If the best way to play is
anything else (rushing, one super weapon, sitting still for 30 minutes), it is a bug in the design.

---

## 2. Depth the old games did not have

Every system must give the player a **decision**. If it only adds numbers, leave it out.

1. **Contacts instead of on/off sight.** Sound, suspected, seen, identified. Fire at a guess, or wait and learn more?
2. **Half the team covers, half moves** (Advance). Slower, but far fewer losses.
3. **Signals.** Prepare three teams and start them together. A plan can go right.
4. **Command.** Teams near their leader react quicker, recover quicker and accept harder orders. Cut off, they act on
   their own judgement.
5. **Ammunition as a budget.** Sharing, ammo bearers, picking up from the fallen. Teams start saving it by themselves.
6. **Digging in over time.** Nothing, scrape, foxhole, trench with overhead cover. Costs time and energy.
7. **The ground changes.** Holes in walls and hedges open new ways in. Smoke drifts with the wind. Wheat burns.
8. **Wounded men.** Carry them back, or leave them and keep attacking? The campaign remembers.
9. **Prisoners.** Men who are alone, pinned and out of hope give up. They need guarding.
10. **Leaving well.** Fall back with smoke and a rear guard, and save the company for tomorrow.

### Hedgerow fighting (campaign 1 must get this right)

Every field is closed by an earth bank with roots and bushes, often taller than a man. You can't see the next field. Tanks can't pass
without a gap, explosives or hedge cutters. Defenders put machine guns in the far corners and mortars on the field in the middle.
The American answer in July 1944 was a small team of infantry, one tank and engineers taking **one field at a time**. The game
should lead a thoughtful player to discover that by themselves.

---

## 3. The men

- **Pinned** builds from bullets passing close and from explosions, and fades in seconds. It depends on what cover the man *feels* he has.
- **Nerve** lasts the whole battle. Falls: friends hit, fire from the side or behind, alone, no leader, tanks nearby with nothing to stop them,
  being shelled. Rises: leader near, good cover, own side firing, enemy seen running.
- **Tired** rises from running, crawling, carrying and fear.
- Experience changes how fast they notice, react and recover. It does not make them bulletproof.
- **Under fire while moving:** if the next cover is closer than the last, run for it. Otherwise go down, return fire, and tell the player. Never crawl
  across open ground back to the leader. That was a hated fault in the old games.
- **Refusing an order** always gives a reason and, when there is one, what would help.
- Men act sensibly by themselves: use windows and corners, don't stand in doors, don't bunch up, don't block a friend's fire, take the machine gun
  when the gunner falls.

---

## 4. The enemy commander

It gets exactly the same information as the player (`SideView`). **It never cheats, on any difficulty.** Harder means it thinks
better and has better troops, never that it sees more or hits more.

It thinks at three speeds:

- **Every few minutes: the plan.** Where is the weak side? Which way in is covered? Who pins, who goes around, who waits in reserve? Several plans are
  compared, and the choice varies, so battles don't repeat.
- **Every few seconds: the platoon.** Put fire down before anyone crosses. Move by covered ways. Send the reserve where it works, not where it fails.
- **All the time: beliefs.** A map of where the player probably is, how sure it is, and how dangerous each area is. It can be fooled by smoke, by decoy
  fire and by silence.

It must be able to:

- [ ] Scout before committing
- [ ] Stop an attack that is failing, and try another way. **Never send men into the same killing ground twice**
- [ ] Use smoke before crossing open ground
- [ ] Keep a reserve and use it at the right time
- [ ] Defend in depth: outposts that warn and fall back, a main line, a reserve
- [ ] Defend from behind a crest or a hedge, not only at the front edge
- [ ] Counter-attack quickly after losing ground, before the player has settled in
- [ ] Hold fire until it hurts
- [ ] Move guns after they are discovered
- [ ] Keep infantry with tanks and turn armour towards the threat
- [ ] Shell places where the player has stayed too long
- [ ] Withdraw or surrender when it is beaten

National habits should show. German defenders hold thinly in front and hit back at once. American attackers rely on artillery and steady
fire. Soviet attackers in 1944 concentrate hard on a narrow part of the front. Individual commanders are careful, bold or stubborn.

**Tests for behaviour, not only for code.** Small set-ups with a clear right answer, run many times. For example: one machine gun covers an open field
and there is a sunken lane on the left. The AI must use the lane or smoke in at least 9 of 10 battles.

---

## 5. Fun comes first when they disagree

- The player loses because of a decision they can point to, not because of a hidden dice roll.
- No long empty waits. Speed up quiet time, slow down by itself when something happens.
- Sudden death is possible, but warned by signs an attentive player can read.
- Few clicks. A good company commander gives about one order every ten seconds at most in the busiest minutes.
- Easy to start: the first battle teaches with two teams and one hedge.
- Difficulty changes how good the enemy is and how much help the player gets, never the laws of nature.

### Questions to ask after each played battle

1. Was there a moment I had to choose between two good options?
2. Did I understand each big loss?
3. Did the enemy do something clever, and could I have seen it coming?
4. Did I care about someone?
5. Do I want to play once more?

Five times yes is the goal. Write the answers in the status file, with what will be changed for each no.
