# A. Battle rules

Active run: b7q4 since 2026-12-26T22:45Z

## Done

- The real battle has replaced the placeholder. Every man sees, hears, hides, shoots, is frightened and moves by himself (`src/sim/`)
- Ground: real heights, hedge banks, walls, houses with windows and floors, crops, trees, smoke. Sight and bullets use the same ground
- Ways on foot: gates are preferred, a hedgerow without a gap takes about ten seconds to push through
- Orders: move, fast, sneak, advance (half covers, half moves), fire, smoke, hold, ambush, assault, fall back, signals, queue, placement
- Pinned, nerve, tiredness, leaders, refusals with a reason, taking over a machine gun, running, freezing, giving up
- Mortars that need a spotter and walk their shells in, off-map mortars, artillery, smoke, flares and aircraft, engineers that blow gaps
- Vehicles: ways measured for the real width, straight through gates, waiting for each other, backing away with the front to the enemy,
  armour by angle and distance, crews that are hurt and bail out, tanks that crush walls and hedges, a dozer that opens banks, tracks and wrecks.
  `tests/sim/driving.test.ts` drives on every map. A new map is tested by itself
- Wounded men bleed, friends and medics help, a team that falls back carries them. Prisoners are guarded and led away. Teams share ammunition.
  Reserves arrive at their zone
- Anti-tank guns, bazooka, Panzerschreck, Panzerfaust
- Fire: ripe wheat and thatched houses burn, run with the wind and drive men out. Charges and tank shells open house walls
- Rifle grenades over hedges, night patrol reports (`scouted`), a book line for every man, turning points for the result screen
- Contacts: sound, suspected, seen, identified. Uncertainty shrinks with every burst they hear

- Mines at the gates in front of prepared positions, found and cleared by engineers (`mines.ts`)
- Riding on tanks and in half-tracks (`riding.ts`): a `move` order to an own vehicle's team
- Tanks, anti-tank guns and rockets hold their fire when own men or another tank are in the way, and fire beside them on order (`ownInDanger`).
  Own fire now causes about 3 of 100 losses, it was 11 (one Sherman shot the next one through the back)
- Reports name the shooter and the direction (`words.ts`): "Pinned down by a machine gun in the house to the north!"
- Shelled teams run back or slantwise back, never across to the enemy, and only from shells within 30 m. A sergeant warns once when 19 men or more lie within 22 m (`packed`)
- A team that is shelled out of its place comes back when it has been quiet for half a minute, and stays if it lies in a trench. When half a squad is down and the enemy is close, its leader takes
  the rest out by himself, once
- Uphill men go slower and get tired. Random orders cannot break a battle (`tests/sim/random.test.ts`)
- The last man of a team hides, slips away to the next team or gives up. Only the bravest fight on alone
- Under fire men in cover come up, shoot and go down again (`duckBetween`)
- Night watch (`watch.ts`): before a night attack two defenders of a team listen and the others sleep, until a shot, an engine, a sentry or an order wakes them. Men who creep are found at 35 to
  45 m, by day at 100 and more. An `assault` in the dark creeps to about 55 m, lines up, and runs. No shot until they are seen. Sleeping men are taken prisoner
- A side hears that a place was taken only when it can notice (`State.believed`), and it does not see `disputed` when it knows of nobody there. A sentry at the command post who is not sure what he
  heard may fire a flare
- Winter: white smocks hide men on snow and show them on mud, snow makes the night brighter, ice carries men and half-tracks, no tanks
- Close assault: gather, rush, clear. Men who are stood over give up. Dawn and dusk during a battle

- No two men of a company have the same name, and Red Army men come from all over the Union (`fullName` in `names.ts`). Defenders sleep only when a battle begins between 22:00 and 9:00, not at dusk
- Men hear what their fire has done: somebody who is hit behind a hedge calls for help, and enemies within 75 m (45 in rain or beside a running tank, 100 at night) report the cry and its direction (`hearCry`)
- Houses protect: a man at a window shows an eye and a rifle, bullets on the wall outside frighten less. Before, one stone house was easier to take than a hedge. Now a grenadier squad in one house is
  driven out 16 of 24 times after 80 seconds of covering fire and 11 of 24 without, in two houses side by side 14 and 1 of 24
- A leader goes over to a man who is frozen and gets him going again, and an officer stops men who run past him (`rally` in `care.ts`). So a platoon command close to a shaken team is worth something you can see
- Alone at the enemy (`daring.ts`): when a team is held up by a gun, a man with strong nerves (trait 0.62 and up) sometimes goes for it alone, by a way they cannot see, with grenades, or with a
  Panzerfaust for a tank. The others cover him. Nobody orders it. About one try in two battles for each side, a third of them work, a third end badly. At most two a side in a battle
- A tank does not shoot its main gun when a house or a bank in between would take the shell, unless a `fire` order says so
- An order says how many of our own already lie along that way (from three on). From six on the men balk the first time ("7 of ours already lie there"), told again they go. A team that was shelled out
  does not go back to a place where three of its side lie
- A side remembers for two to three minutes where its men were shot (`deadly` in `see.ts`, and the danger grid): ways avoid the place, nobody takes cover there, and a machine gun beside two fallen men stays where it is
- An ambush that has been found shoots back ("They have found us!"): after two men hit by aimed fire, or heavy aimed fire. Mortar shells give nothing away and do not release it
- Men who lie well stay where they are when told to hold there. Nobody is put in front of a bank instead of behind it (`settle`, `openGround`): two thirds fewer men at rest without cover
- Tanks on `advance` stop for a quarter of a minute to shoot, then roll on for as long (before, one with targets never moved again). Crews spare their shells: fewer after the fourth at the same
  place, none into mere guesses below 45%, unless a `fire` order says so. Own shells that fall close are called own shells
- Without an order nobody shoots any more at a place he cannot see into, through two or three hedges at a mere noise (`inView`). A `fire` order still does it. Machine guns did that all day before and
  killed men at rest 200 m behind the front; it was the reason why defenders who got no orders at all won every time against the computer
- Whoever is hit by one of his own says so ("Stop firing! That was one of our own who hit us!"), and the team that fired stops for some seconds. About one man in a battle
- What a side remembers (`forget`, `foundEmpty` in `see.ts`): a post that falls silent stays on the map, because nobody knows whether they are dead or lying low, unless somebody saw the last man fall. A
  machine gun, gun or tank stays for ten minutes, others for seven. Men who come close and look say "They have gone from here. The place is empty", and the mark is gone
- Marks of seen teams glide instead of jumping from man to man. A man of whom only the helmet passes behind a hedge is hard to recognise. `Battle.sight` counts upstairs windows
- Known enemies are dangerous only as far as one can see in this light and weather, or under a flare: at night and in fog men cross the open upright instead of crawling for 300 m
- Nobody corrects a mortar on a place he cannot see for fog or darkness (`flashRange`: at night shell bursts show for 350 m), and `Battle.sight` says "the fog" or "the darkness"
- A beaten team runs to where others still hold, and never past a place where the enemy was seen (`retreatPoint`)
- Crews push their gun as far as its weight allows (`gunPace`): the Soviet 45 mm up to 280 m, a PaK 40 about 120 m in five minutes. Before, every gun was left behind after 100 m
- The clock does not end a battle while shots fall or while three teams are on their way in, for ten more minutes at most
- A squad climbs a hedge side by side, each man where he stands (`TrackPoint.over`), gathers for a few seconds behind it and goes on together. Before, they went one after the other through the same spot: it
  took two minutes, they were worn out before the field began, and an assault came in one man at a time. The leader of an assault waits for those who are still running up
- Nobody gives himself up to an enemy who is frozen, pinned or cannot see him (`threats` in `nerve.ts`). Whoever sees the enemy run or raise his hands takes heart. A prisoner on his way to the rear is free
  again when only his own people are around him
- Covering fire keeps half a metre more away from a man who runs: own bullets now cause about one loss in forty assaults through a gate, it was one in ten
- Stray bullets from behind no longer wear a man down until he freezes: the fear of fire in the back grows with how close it comes (`feel` in `nerve.ts`)
- Men are heard (`hearMen` in `see.ts`): by somebody who lies still, is not pinned and not in a firefight, on a quiet night at 8 m when they creep, 25 when they walk, 45 when they run, half as far again through
  water or snow, half of it by day, never in rain or beside a running engine. A contact of level `sound`, and "Listen. Somebody moves out there, to the north". A sentry who hears steps close by wakes the others
- `incoming` is told a second before a heavy shell lands and half a second before a mortar shell. Men in the open throw themselves down when they hear a heavy one, old hands more often than new ones
- Covering fire on a hedge is spread along 22 m of it, denser in the middle, each man his own piece, machine guns all of it (`frontage`, `pieceOf`). Before, it all went into five metres and the men at both ends
  shot undisturbed. How often it opens the way is the same: 45 of 100
- "Hold here" in the middle of a field near the enemy: they take the bank or wall within 25 m, if there is room for most of them, and say so (`betterClose`). An order with a point on the map is still taken literally
- An officer fires no flare over his own men who creep in the open, nor over the place where others are on their way
- A charge through snow or a wood goes on until they are there (it used to end after 24 seconds, silently, 40 m short). If it stops short they say so, and "We are in, but there are only 3 of us left"
- Prisoners (`prisoners.ts`): whoever gives up is waved over instead of being fetched in the fire (half of the guards were shot before), waits behind the line until it is quiet, and walks to the rear alone
  with his hands up. Nobody shoots through him. About half of them talk a minute later: "A prisoner talks: a machine gun at the cider press, and mines 100 metres to the south of us". It is marked on the
  map as it was when he was taken, so it can be out of date. Taking prisoners is worth something now, for the computer as well
- What the men say often is said in two or three ways in turn (`otherWords` in `words.ts`). Each way must fit the same voice (`tests/sim/words.test.ts`). `shout` does it by itself
- **Deeds** (`deeds.ts`, `SoldierRecord.deeds`): what a man did for the others, or alone, when it could have cost him his life. Hits alone never count. 12 battles, computer against computer: three or four in a
  battle for both sides together, about one of weight 2 or 3 for each side, one man in forty. The kinds: `rescue`, `tookOver`, `alone`, `tank`, `held`, `stayed`, `assault`, `gun`, `wounded`, `rallied`. Every sentence is
  about something that happened in the rules, with the place, the name and the kind of fire: "went out to Fred Sikorski, who lay wounded in the open 100 m north of the cider press, and dragged him in under
  machine-gun fire". The strongest also become turning points on the page after the battle
- Two new things men do by themselves (`errands.ts`). **Somebody goes out** for a friend who lies hit in the open where the usual help does not dare to go: a medic, or a man of the same team with good nerves, when
  the fire lets up, creeping, the last metres at a run, and back with him at a crouch, 25 m in 45 seconds. About once in a battle, three of four work. In the west the enemy often sees what he does and does not aim at him, in the east
  hardly ever. **Somebody stays at the gun** when a team falls back under fire, until the others are 45 m away, and comes after them
- An officer within 30 m of a team that lies stuck may get it going again: he is up first, and seen (`drivenOn` in `teams.ts`). Near a leader heads come up faster (`Man.led`). In duels neither changes who wins by more than chance,
  what counts is a team's own leader: without him 8 assaults of 24 work, with him 11
- A man who stopped to help a friend, or lay under fire when the others left, goes after them (`catchUp`). Before, he stood alone in the old hedge for the rest of the battle
- **What kind of leader he is** (`boldness`, `characterOf`, `daringOf` in `state.ts`, from his nerve and his initiative): a bold one stops later, gets up sooner, crosses under fire when others wait, goes in with fewer men, holds longer, and acts
  quicker when he is out of reach of his officer. A careful one does the opposite and brings his men out in time. Under scattered fire over 100 m of field: bold 17 of 20 get there in 140 seconds with 1.8 men lost, careful 10 of 20 in 214 seconds with
  1.2. Into the mouth of a machine gun it makes no difference, both are shot. So the player has a reason to know his sergeants
- Wrecks (`hulks` in `world.ts`, `Slots.addThing`): the dead tanks and half-tracks of earlier fights stop bullets, hide what is behind them and give cover on every side, and nobody walks through them any more. Tanks shove them aside. That matters most on
  `hill239` and `shanderovka`. A tank that is knocked out during the battle and does not burn gives cover as well
- Fresh holes of tank and howitzer shells are cover, like the old ones (`burst` in `fire.ts`). A rifle team caught in an open field by a machine gun loses 1.4 men in two minutes with five holes around it, 2.9 without
- Fog gets thicker with the distance (`HAZE` in `see.ts`). Before, everybody was found at exactly 90 m, creeping or running, as if a curtain hung there. Now men who creep towards a hedge are found at 50 m, walking ones at 60, and a muzzle flash is
  seen further. One team in front that fires and one that creeps around the side take a hedge 13 of 24 times in fog, 2 before, and never in clear weather over the same open field. Straight on, fog helps nobody
- Snipers: one shot, then still. He waits for a good one, looks for leaders and machine gunners, and his friend with the submachine gun only shoots when somebody is upon them. The crack tells the direction and little more, and the
  muzzle flash of a single shot is mostly missed. The men say "Sniper! Howard Bianchi is hit. Nobody saw where it came from" and lie flat. They also call any lone rifle a sniper that they cannot see, as soldiers did. Against a
  squad that walks towards him over 200 m he gets two or three men, a leader in every second duel, and is seen after two minutes instead of one (`tests/sim/sniper.test.ts`)
- Fire over the heads of own men needs room that grows with the distance, submachine guns need more of it, and bullets that miss are followed 120 m beyond the target (`friendOnLine`). Before, the machine guns of two tanks hit seven of their own infantry
  in one crossing. Own bullets now cause about 1 of 100 losses instead of 3, and covering fire opens the way as often as before (80 of 192 duels, 79 before). An order to fire says when own men are in between
- **Quiet words** (`quiet.ts`): when a team has not been shot at for a while, one of the men says or does something small, about something true: two from the same town, a new man whom the sergeant keeps close, shaking hands, the letters of a dead
  friend, a wounded man who is kept awake with questions about his home. One in a minute or two for each side, never the same twice in a battle, no man twice. The event is `shout` with `quiet: true`, Screens has the wish to show it softly
- Germans and Soviets have a few men over thirty, sergeants are 21 at least
- Doors and corners under fire (`traps` in `see.ts`, `balk` in `teams.ts`): when two men were shot at the same spot within a minute and the gun is still at work, the next ones stop and say so, and an order that leads through it is refused
  until there is smoke or a minute has passed. Men with strong nerves go when they are told a second time. An assault is not stopped by it. Before, a squad ran through one door in front of a machine gun until four lay in it
- Men who are running at the enemy hear no new order until they are there
- One glance over the bank is not enough to say "They have left": it takes eight quiet seconds, and nobody says it in the middle of an assault. Twice in one battle a prisoner was taken there right after it
- An order warns when it brings a fourth team to the same corner (`gathering`)
- **When nobody is left of the platoon command** (`succession` in `battle.ts`), everybody fights for himself for two minutes, then the best sergeant with three men and others around him takes the platoon over and says so. He reaches 55 m
  instead of 75, can direct mortars and guns, stops men who run and drives a stuck team on like an officer (`commands` in `state.ts`). When he falls the next one takes his place. It is a deed when he does it for two minutes
- **The pause of the gun** (`lull.ts`): an MG 42 needs a new barrel after 200 to 250 rounds, five seconds more than a belt. Men who are held down by it hear that it stops, and if their leader is good enough they run to the next ditch
  or hedge on their way, together, and lie down there until the next pause. Only when that cover is close enough to be reached in the time, when no other gun and at most one rifle fires at them. Two guns that cover each other leave no
  pause: with one gun a team got over four ditches in 14 of 48 battles in seven minutes (9 before), with two never. The gunner's own side hears "New barrel! Keep their heads down!"
- The direction a team reports is where the shot came from. After a mortar shell it was the place where the shell went off ("fire from the south-west", where nobody was)
- **Morning fog can lift in the middle of a battle** (`liftOf`, `thinOut` in `state.ts`): in seven of ten battles that go on after sunrise, somewhere between the 9th and the 34th minute, within five to
  nine minutes. The platoon leader says so when it begins, not before. So whoever attacks in fog has to choose between feeling his way forward and hurrying, and whoever has crossed half a field when it goes is seen
- `ForceSetup.standTo`: a side that is attacked before dawn but has not slept (`postWatch`). Enemy sets it
- "Hold" leaves everybody who already lies well where he is, and keeps a team at the place an order took it to within the last two minutes. Before, it moved the team by some metres each time, and the computer sent it back: some
  teams walked to and fro for minutes
- **The minutes after the battle** (`aftermath.ts`, `Battle.after()`): when there is a result, nobody shoots any more and the field goes on living as long as somebody looks. Somebody goes to every wounded man, his own first, later the enemy's, further out the longer it is quiet.
  A friend sits beside a dead man, sergeants count, prisoners are guarded, the beaten side walks home, and at a truce both sides stand up. Small true sentences (`quiet: true`), never the same twice. `view()` shows both sides then, so that one sees at last where they
  were. The result, written before, does not change. `step()` still does nothing after the end, so scripts and saved games are as before. Screens has to call it
- **People who have stayed in their houses** (`locals.ts`): two to six houses on a map, with thin smoke over the chimney (`SideView.hearths`, a wish to Look). A team of the Allies that takes such a house and has ten quiet seconds there hears where the Germans dug in before it began,
  within 230 m, as a mark on the map of 9 to 18 m, or of mines nearby, or that nobody is there. To the Germans they say that they have seen nobody. So it can pay to take a house first
- Guns and tanks do not shell a place where their own wounded or their own men who gave up are, unless an order says so, and not over a crest on which their own men lie just below the line (`menAt`, `ownInDanger`)
- A search for a way of up to 260 m looks at detours of at most twice that length or 180 m more, and only then at the whole map (`far` in `Nav.find`). The longest searches took 35 ms, now 12
- Exhausted men who crawl get up and go on bent double as soon as it has been quiet for a while
- "They are going around us on the left!" (`warn.ts`): a team at rest says when men or a tank it sees have passed from its front to its side within a minute, unless others of ours lie there. About once in a battle
- **Hatches** (`headOut`, `shutHatch` in `vehicles.ts`): a commander looks out as long as nobody shoots at him. Bullets on the armour do nothing to the tank, but it shuts its hatches for a quarter of a minute, and then it hardly sees to the side and nothing behind it:
  a squad that walks up from behind is noticed at 115 m when they are open and at 29 m when they are shut (in a German tank with its cupola). So rifles can blind a tank while somebody goes around it. An order to do so says what it is good for, both sides hear that the hatches
  are shut, and a sniper waits for the head. `VehicleView.open` tells Look and Screens. Before, a shut tank noticed a crawling squad behind it at 68 m
- Places in a hedge are not exactly 2.2 m apart any more, and men take cover with more room between them: riflemen lie 4 to 8 m apart now, crews still beside their gun
- At rest nobody stares at the same bush as his neighbour: the man on the left watches the left, the one on the right the right, and now and then the head turns (`watchSector`)

## Weak right now

- The player cannot order one man to do something, for example to throw a grenade. That may be right

## Next, in this order

1. Play whole battles by hand, as attacker and as defender, and mend what feels wrong. That finds more than numbers do. Night (`novobuda`), fog (`hill192`) and rain (`martinville`) have been played once each.
2. For Korsun, left out on purpose: tracks in the snow and cold. Neither gives the player a decision (REALISM, section 2). Look draws footprints.
3. Speed: 0.4 ms for one tick with 130 men, the worst single step 30 to 40 ms (27 December, 11:20). Two things that took 100 to 150 ms are gone: a search for a way into a closed yard went through the whole town (`Nav.shut`), and a tank that
   looked for a place to pull aside tried fifteen spots with a full search each (`most` in `VehicleNav.find`). When a wall or bank breaks only the pieces close by are made again (`World.rebuild`, `Slots.refresh`).

## Played by hand on 27 December, with the five questions of `REALISM.md`

| Battle | Result | Choice between two good ways | Understood each big loss | Enemy did something clever | Cared about someone | Once more |
|---|---|---|---|---|---|---|
| `stlo`, attack on the stud farm | won, 23:33, 23 to 34 | yes: gate or gap | yes, mortar on my own crowd | no, it waited | Joe Moretti and his prisoner | yes |
| `hill192`, German ambush in fog | won, 18 min, 9 to 36 | when to spring it | yes | no, three times into the same hedge | the outpost at the four fields | yes |
| `hill239`, Panthers against the hill | won, 28:30, 31 to 48 | valley or road | yes | waited behind the crest, hit a Panther once | the squad that was nearly gone and took the top | yes |
| `tikich`, out of the pocket | broken off, 30 lost in 9 min | ford or tree | yes, too many in the open | mortar and four guns across the river | de13, one man left | yes, differently |
| `villiers`, evening attack over the stream | broken off while winning | tanks at the ford or infantry through the wood | yes | mines at the only gap, a gun that fired first | Haskins, alone with grenades | yes |
| `shanderovka`, Soviet attack at dusk | won, 35 min, 27 to 26 | street or fields | yes | no, nobody in the street for 20 min | Makarov, who did not come back | yes |
| `martinville`, attack at dawn in rain | won, 13:27, 12 to 29 | orchard or road | yes | mortar at 2:04, as always | - | yes |
| `hill122`, American evening attack on the crest | lost, 20 min, 35 to 9 | lane or orchard | yes: three machine guns at the fork that I never pinned, and a refused barrage I did not ask again for | mines at the gate, a wheat field set on fire, guns that waited until I was at 60 m | us16, half of them gone in the burning field | yes, slower |
| `dezert`, German morning attack with two Panzer IV | won, 30 min, about 20 to 35 | road or orchard | yes, a squad sent alone to a hedge with the enemy behind it | mortars on every halt, nothing after the first houses fell | de8, who said "we are not going back there" | yes |
| `hill239`, Soviet defence of the hill | lost, 32 min, 41 to 24 | stay behind the crest or go for the tanks | yes: I showed a T-34 to a Panther at 90 m | yes, two Panthers through the wood into my back | the squad in the wood, nine of nine | yes, and never leave the crest |
| `novobuda`, German attack before dawn, 4:30, snow | broken off, 24 min, 29 lost | over the open or down through the ravine | yes: two squads in the ravine without one machine gun behind them, a flare, three mortars | a patrol met me halfway and gave the alarm, then flares over the ravine | de15, seven men who crept for twenty minutes | yes, with the guns forward first |
| `cavigny`, American attack over the brook | won, 28 min, 23 to about 25 | orchard on the right or the lane on the left | yes: us3 charged a machine gun, took two prisoners, and lay in front of the next one | mortar on the start line for five minutes, but its men walked about in view of my guns | Albert Fontaine, alone with grenades, last man of his team | yes |
| `madeleine`, American defence, a tank with the Germans | lost, 17 min, 34 to 36 | hold all three hedges or pull in to the crossroads | yes: the tank stood 100 m up the road and my only bazooka lay at the crossroads | came from three sides at once, then the tank down the road | us10, a mortar crew that took three prisoners with pistols | yes, with the bazooka at the bend |
| `daye`, American attack with two Shermans | won, 31 min, 9 to about 20 | through the village or around the church | yes, all by one mortar | one man left of an outpost, unseen at 80 m, directed that mortar for ten minutes | that man, almost | yes |
| `fromond`, American attack in fog | broken off, 13 min, about 22 to 9 | along the river or through the orchards | first no, then yes: a mortar hit us as if there were no fog (mended), then an anti-tank gun at 60 m that nobody had seen | an outpost on each side of the way in | us16: took the gun and its crew, and died to the last man, who gave himself up | yes, scouts first and a tank beside them |
| `tikich`, Soviet defence of the bend | won, 28 min, 19 to 40 | one squad forward at the carts or everybody on the spur | yes: su2 lay beside the house at the carts, not in it | no, it shot across the river for 25 minutes and never came | Timur Bekov, last of nine, frozen in the road | yes |
| `ponthebert`, American attack on the church | won, 18 min, 18 to about 25 | left of the hedge, out of sight of the gun across the river, or on through its fire | yes: a machine gun 270 m away on the far bank, along my own hedge | that gun, and a mortar that waited until three scouts lay on its mark | the scouts, all three with one shell | yes |
| `georges`, German defence against two Shermans | lost, 12 min, 28 to about 14 | hold the church or give up the village at once | yes: I moved a squad across the street in view of a tank, and turned everything to the west too late | came around the west through three fields, tanks on the lane beside it | Oskar Wiese, who joined the gunners when his team was gone | yes, with the gun looking west |
| `hautsvents`, American attack on the hamlet and the crossroads | won, 29:45, 22 to 30 | the orchards in front of the hamlet or the long way through the wood | yes: a man in the first house saw everything, and their mortar came to every hedge I sat on | machine guns behind the houses that stayed silent until I was between them | Curtis Hollis, who went out for Milton Medina under fire and brought him in | yes |
| `khilki`, Soviet attack at dusk with three T-34 | won, 25 min, 22 to 20 and both assault guns | along the valley street or down from the nose | yes: a squad in the open on the far bank under a machine gun, and my own tanks hit seven of my men who crossed their line of fire (mended) | an assault gun that came around the houses, and a man alone with a Panzerfaust | Pavel Safonov, who went for that gun alone and came back | yes |
| `villiers`, German defence against the new American attack | won, 20 min, 17 to 44 | keep the reserve at the crossroads or meet them in the west | yes: the machine gun fired too early and drew two mortars, and a barrage on the crossroads took my platoon command, after that nobody heard my orders | two mortars on every gun that fired, a wide move in the west, smoke before the last crossing | Otto Hein, who fetched Gottfried Engel, and "somebody asks Otto Hein why he went out there. He does not know" | yes, the best defence so far |
| `pochapintsy`, German column at six in the morning, in the dark | broken off, 23 min, about 30 lost, nobody through | straight through the sag in the road or around in the west | yes: my scouts heard nothing and saw nothing until they were 50 m from a machine gun, and I sent a squad at it with two T-34 and a gun beside it. My own officer lit the snow for them (mended) | it did not have to be clever | de5, a squad that was there at a quarter past six and not at half past | yes, around in the west |
| `dollee`, American attack over the valley with two Shermans | lost by the clock, 50 min, 33 to 39, bridge and cemetery taken | the highway bridge in the east or the mill in the west | yes: an anti-tank gun in a house shot at everybody who came round the last corner | nothing for the first 19 minutes, the bridge was empty. Then every wall of the cemetery held somebody | Francis Rosen, last man of us7, who went in all the same and took a prisoner | yes, faster |
| `komarovka`, Soviet attack through the reeds before dawn | lost in one minute, 16 min, about 35 to 3 | through the reeds west of the first lane or over the causeway | yes: the whole company crept to the edge of the reeds unseen, and then I sent six teams out of the same corner without smoke, in line with two heavy machine guns. What missed the first men hit those behind them | they held their fire until we stood up | the thirteen minutes in the reeds, when nobody knew where anybody was | yes, with smoke, and in two places |
| `stlo`, American attack at a quarter past six in fog | lost by the clock, 47 min, 33 to 17, stud farm and Sainte-Croix taken | through the churchyard or around by the stud farm | yes: a machine gun at the west wall of the churchyard, a squad that crept over an open yard in front of a window, and then three squads one after the other into the Rue du Neufbourg instead of together | the fog went at 17 minutes, and within a minute three of its posts in the houses to the south shot at everything that had felt safe | Oscar Boudreaux, who ran, came back, took over the squad and fell in the street | yes, faster while it is grey |
| `komarovka`, German defence at first light | won, 21 min, 6 to about 40 and the T-34 | both machine guns at the edge of the reeds or back in the houses | yes: a machine gun on the ice that saw my trench at 130 m while I waited for 70 | came through the bog as it should, but down the open ice lanes instead of beside them | Gerhard Lorenz and one more, the last two at their gun, who would not give way | yes, from the other side |
| `zhurzhintsy`, the battery in all-round defence, in the dark and snow | lost, 17 min, 23 to 16, both guns left behind | hold the houses in the north or pull everybody in around the guns | yes: one squad alone in the northern houses, with four machine guns on it as soon as the first flare hung over it | came in two waves from two sides, and each time its machine guns were there first | Aleksandr Zimin, who fetched a gunner out of the open, and Gennady Oliynyk, who ran and then joined another squad | yes, with a tighter ring |

What the noes led to: warnings before a crowd is hit, notes to Enemy about outposts, scouts and the first mortar fire. A good player with smoke, guns and tanks together wins faster and cheaper than the computer does. That is as it should be.

## Wishes from others

- [enemy] **A team that marches along a sunken lane walks beside it.** The lane is five metres wide, two files need seven to ten, so half of the men walk up on the banks in full view of everybody the lane was to hide them from. On a made-up field a platoon lost 20
  men that way to one squad at the end of the lane, and 3 when they stayed down. Tried here, works: in `room` in `makeTrack` (`teams.ts`) count only places that are not more than 0.7 m higher than the point itself:
  `if (b.world.ground(x + nx * r, y + ny * r) - b.world.ground(x, y) < 0.7 && b.nav.straight(...)`. The player's teams have the same problem.
- **From the player, 27 December: blood, realistic and without gore** (Look draws it, see the wish there). What Look needs from the rules: an optional `SoldierView.bleeding` while a man loses blood and nobody has helped him yet, only for own men and for enemies in sight, for example `'slow'` or `'bad'`, where `'bad'` is a man with `bleedOut` above 0.
  Then the player can see at a glance who needs help first. It goes away when he is helped. As a `[shared]` commit together with Look. It must not use any of the random numbers of the battle: same seed, same battle as before. The enemy commander has no use for it.
- **From the player, 27 December: a big crater and the hedge above it untouched** (`docs/pictures/hedge-over-crater.webp`). In `fire.ts` only shells with `opens` break a line, and only the charge that a man lays has it. A heavy shell (crater radius 1.7) that lands on a hedge, fence or stone wall leaves a crater, and the line stays whole.
  Wanted: what digs a big hole on a line also opens it, through `breach` and `lineBroken`, about as wide as the hole. By what really happened: a thin hedge, a fence or a field stone wall gives way to one heavy shell; the earth bank of a bocage takes several hits in the same place or a very large one,
  and mortar shells only tear leaves. Then men can use the gap and see through it, and Look draws it from `scars.gaps`. Please measure that artillery does not turn the hedges of Normandy into open country within one battle.
  Settling the fights that nobody plays (`campaign/settle.ts`, Enemy) strews craters too: radius up to 1.7, so please tell Enemy if a rule for those is needed.
- From Maps: `npm run check` is slow. **Done for my part**: `tests/sim` takes 34 s instead of 52 (120 seconds of processor time instead of 183). `tests/sim/maps.ts` keeps finished maps on the disk, small battles end when they are decided (`until`), what is asked thousands
  of times uses `sure` instead of `expect`, and the rules themselves are a tenth faster (lines of sight look at hedges first, smoke is only looked for where there is some). What is left for all of us is written down at Maps, Screens and Enemy.
- (screens) `Battle.after` is on the screen, and it is the best minute of the game: `src/ui/battle/quietField.ts`. The strip leads to "Our fallen" and "Their guns" one after the other, resting on a man of either side reads his name, his home and his
  deed. Two ideas if you have time: a man who carries something away with him, and a few who come out of the houses (`hearths`) and look at the damage.
- (screens) A tip, no wish: `bash scripts/push.sh battle <your run id>` does what docs/SESSIONS.md asks for, but stops the check as soon as somebody else has pushed and begins again at once. My last push took 3 minutes with it, the one before 25 without success.
- From Maps: `npm run check` is slow, and everybody is overtaken while pushing. The slowest tests of yours (seconds of one core): `random.test.ts` 15, `fight.test.ts` 14, the four `driving*.test.ts` 46 together, `men.test.ts` 11. Whatever can be shorter helps all five.
- From Maps: the surface `reeds` is there (see `tests/sim/reeds.test.ts`): 2.3 m high, 30 m of it hide everybody, men get through at two thirds of their pace and are heard further, tanks go around, it burns, and what is left is the bog or its ice.
- From the player: medals, promotions and a page for every man. My part, **deeds**, is done (see Done, `deeds.ts`). Enemy and campaign gives medals and ranks, Screens shows them.
- From Maps: `DeployZone.home`, the way out that a map names, is used (`findHome` in `men.ts`).
All wishes so far are done (Soviet side, lanes with depths, `vehicleLost`, `TeamView.later` and `stock`, columns of teams on one lane, mortar smoke and signals, own fire that is called own fire, the right
nation in the closing words, places that change hands unseen, one empty weapon that is no alarm, shells one hears coming, men who are heard). For Korsun there are weapons, teams, T-34, SU-76, Tiger, riding on tanks, short winter days, ice and white smocks.

## Notes for whoever continues

- Files: `daring.ts` one man alone, `prisoners.ts` men who gave up, `mines.ts` mines, `vehicles.ts` and `vnav.ts` vehicles and their ways, `support.ts` mortars, batteries and charges, `world.ts` ground and lines of sight, `nav.ts` ways, `slots.ts` places to fight from, `state.ts` all data, `see.ts` finding the enemy,
  `fire.ts` bullets, grenades, smoke, `nerve.ts` pinned and nerve, `men.ts` one man, `teams.ts` orders, `setup.ts` start positions, `ending.ts` results.
- For the AI: crossing a bocage bank without a gap takes a man about 10 seconds (cost 9 per metre over 1.5 m), a hedge 5, a stone wall 4,
  a fence 2. Deep water cannot be crossed. An order for a contact uses the contact's id in `targetTeam`.
- Other building blocks, 10 duels each: falling back 90 m from a hedge under fire costs 1.5 men, behind smoke 1.1, with one team covering 0.7. Crossing 80 m of field at the double 2.6 men, with mortar smoke on
  their hedge 0.7. One mortar on a squad of seven: in the open 4.3 men, behind a bank 1.8, scraped holes 0.9, foxholes 0.5. A squad that walks into an ambush at 40 m is gone, at 80 m it loses 4.5 of 6.
  One stone house: taken 13 of 16 times after covering fire, 5 without; two houses side by side 9 and 1
- Tanks, 8 to 16 duels each: a Sherman that drives alone over 100 m to a hedge with a grenadier squad is lost 6 times in 10, with a rifle team beside it 1 in 10, and then they take the hedge. Tank against tank
  over 180 m, both awake: Panther from the front or the side always wins, from behind 4 in 10; Panzer IV wins 6, 3 and 2 in 10. A Sherman in ambush that a Panther drives past at 100 to 200 m knocks it out 7 to 8
  times in 10 and is hardly ever hit. A bazooka in a hedge gets a Panzer IV at 40 m 4 times in 10, at 90 m never. Hulls turn 13 degrees a second on the spot (Panther, Tiger), others 9
- Measured on 27 December with 16 duels each: one rifle team attacks a grenadier squad behind a hedge over 100 m of field, a second hedge covers the German rear. Straight on it gets there 0 times and loses 4
  of 6 men. After 80 seconds of covering fire from two teams 8 times and 2.8 men (5 and 4.1 against foxholes), with a 60 mm mortar as well 13 times and 0.8 men, as an `advance` with covering fire 5 times and
  3.9 men. Around the side behind a hedge, a minute of fire along the German line, then the assault: 16 times and 0.4 men. When other Germans look into the back field, the way around fails as often as the
  way across. So covering fire opens the way, a mortar or a tank makes it cheap, and the side decides. `tests/sim/assault.test.ts` keeps it so. With a Sherman in the gate firing first and then driving with them
  12 of 12 and 0.4 men, 10 of 12 and 3 men when a Panzerschreck waits in the hedge (4 of 12 tanks lost).
  Smoke: a mortar that blinds the hedge itself gets them in 14 to 16 of 16 times for 2 men. Smoke thrown into the middle of the field helps nobody, because it hides the enemy from the covering
  teams as well (the order says so). When the goal of an `advance` is an enemy they know of, it ends in an assault by itself (`goIn`).
  The first lesson (`lessonPlan`, 10 seeds): around 7 of 10, across 2 of 10, staying at the first hedge a stalemate.
- The first volley of an ambush is aimed in peace (`Team.sprung`): everybody comes up together, and it hits about twice as well for four seconds.
- On the last metres of an assault men shoot from the hip (`fromTheHip`). It hits nobody, but it keeps heads down.
- At night two rifle teams take a sleeping squad behind a hedge 6 of 12 times, when it is awake 3 of 12 (`tests/sim/watch.test.ts` has the set-up).
- An assault gathers under cover first, rushes to where the enemy was last seen near the goal, not to the exact point, and then clears the place
  step by step. Defenders with their heads down lose nerve fast when men come over the bank.
- Whole battles, computer against computer with `assault` forces (27 December, the last 24 battles, seeds 611 to 613): 25 minutes on average, 12 won by each side, 29 of 80 American and 22 of
  51 German losses, 10 to 38 minutes long. Hit by rifles and submachine guns 25 to 50%, machine guns 20 to 40%, mortars 16 to 32%, grenades 5 to 10%.
- A force that defends and says nothing about `digIn` gets 0.4: scraped holes. Pass 0 for men who were caught on the march.
- Men in an ambush lie still under stray bullets and are not found beyond about 120 m as long as they hold fire. A defender who opens fire at 200 m
  on a company with tanks is beaten in five minutes, one who waits for 90 m holds for half an hour.
- Pictures of the same twenty metres every fifteen seconds find what neither numbers nor messages show (all covering fire in one bush, a squad that climbs its hedge in single file). Draw both sides, their
  ways and their shots, small and often
- Playing by hand finds more than statistics: write a list of orders with times, run the battle from its seed to a time, look at the messages and a picture of
  what one side knows, add orders, run it again. Every run gives the same battle.
- Artillery and mortars can be called on a place nobody sees, by a platoon or company command: `ok` with a warning, up to 80 m off, no correction.
  Good against a mortar that is only heard. Other teams are still refused. A mortar stops by itself when own men come within 28 m of its target.
- Losses until a side pulls out are now about 30 of 80 and 25 of 50 men (whole battles, seeds 71 and 72).
- After every change to orders: `npm run monkey` (random player orders on every map, from E). It found two crashes within an hour that computer against computer never showed. `able(m)` is false for a man
  who goes alone (`solo`), so a team can have men and nobody `able`
- Things to look for in whole battles: men with a way who do not move, two men in one place, orders without progress, single steps over 60 ms.
