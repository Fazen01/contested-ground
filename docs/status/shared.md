# Shared formats

Changes to `src/shared/`, newest first. One line each: date, tag of the area, what changed and why.

- 2026-12-27 [screens] `Battle.posts?(team, order, at, facing?)` (optional; `facing` since 21:15, for the placement before a battle) and `Post`: where each man would lie and how well he is covered there, for the preview of an order. For Battle, the screen is ready.
- 2026-12-27 [screens] `Battlegroup.full` (optional): the men it had when it came to the front, so that the area map can show how strong it still is. For Enemy, who sets it.
- 2026-12-27 [screens] `shout` has an optional `offer: Order` (since 18:45, before `TeamOrder`): what the team proposes to do, also fire of a battery. The screen puts a yes on the slip, and a click gives this order. For Battle.
- 2026-12-27 [screens] New event `aircraft` (`ticks` until the bombs land, `heading`): one hears them come before the bombs fall. The sound is ready, Battle has the wish to tell it, Look may let a shadow cross the field.
- 2026-12-27 [battle] `TeamView.joined` (optional): the own team this one has become part of (`src/sim/join.ts`). Two small teams can be put together by an order `move`, `fast` or `sneak` with `targetTeam` set to an own team on foot.
- 2026-12-27 [battle] `SoldierView.burden` (optional): 'shells' while a bearer comes back with mortar or gun shells (`src/sim/carriers.ts`). For the look.
- 2026-12-27 [battle] `SoldierView.bleeding` (optional): 'slow' or 'bad' while a wounded man loses blood and nobody has helped him. For the look (blood) and the card of a team. It uses no random numbers.
- 2026-12-27 [battle] `VehicleView.open` (optional): somebody looks out of the hatch. Missing = shut, and the crew hardly sees anything.
- 2026-12-27 [battle] `SideView.hearths` (optional): houses where people have stayed (`src/sim/locals.ts`). A thin smoke over the chimney shows it.
- 2026-12-27 [battle] `Battle.after()` (optional): one tick of the minutes after the battle, instead of `step()`, once `result()` says something. From then on `view()` shows every man of both sides.
- 2026-12-27 [enemy] `campaign.start(def, player, seed, odds?)` and `CampaignState.odds` (both optional): how strong the other side is in a whole campaign, 0.8 to 1.25, the same numbers as in a quick battle. Without it nothing changes.
- 2026-12-27 [battle] `ForceSetup.standTo` (optional): the defenders are all awake before a night attack. Without it most of them sleep (`src/sim/watch.ts`).
- 2026-12-27 [battle] `SideView.mist` (optional): morning fog may lift during a battle. 1 = thick, near 0 = almost gone, left out = none. `SideView.weather` can therefore change from 'fog' to 'clear' or 'overcast'.
- 2026-12-27 [battle] `TeamView.acting` (optional): the command of a platoon is gone and the sergeant of this team leads it now. Two minutes after the last man of the command fell, with a `shout`.
- 2026-12-27 [battle] New surface `reeds` (number 22, last in `SURFACES`), as Maps wished: taller than a man, on wet ground.
- 2026-12-27 [enemy] Added to the medals: `SoldierRecord.wounds` (how often), `Honour` and `CampaignState.honours` (medals for bravery and new ranks, on their way or `given`), all optional. Day `0` of a medal means before the
  campaign, the same id twice means given twice. `MEDALS` from `src/campaign` has the names.
- 2026-12-27 [screens] `SoldierRecord.medals` (optional), `Medal` and `MedalId`, and `Fallen.man` (optional, the whole record). The names are those of the drawings in `src/ui/parts/medals.ts`. Enemy fills them, Screens shows them.
- 2026-12-27 [battle] The event `shout` may carry `quiet: true`: a small human moment between two fights ("Vasily Romanenko asks Kirill Medvedev about Smolensk, to keep him awake"). Always `importance` 1, one in a minute or two for each side.
- 2026-12-27 [battle] `SoldierRecord.deeds` (optional) and `Deed`: what a man did that is worth remembering, for medals, promotions and his page. The battle adds them to the records in its result, with `day` empty.
  `text` has no subject and starts small ("carried Pvt. Harris out of the open under machine-gun fire, north of the farm"), so it fits behind a name or "He". `weight` 1 to 3. The first real ones come with the next push of Battle.
- 2026-12-27 [screens] New `BattleEvent` `incoming` (`size`, `ticks`): a shell that is coming down and can be heard. Only for the ear: nobody may show the place or act on it. Nothing sends it yet (a wish to Battle).
- 2026-12-27 [battle] `SoldierView.asleep` (optional): before a night attack most defenders sleep, two of a team are on watch (`src/sim/watch.ts`). The first shot, an engine or a sentry wakes them.
- 2026-12-27 [battle] `TeamView.rides` (optional): the own vehicle a team sits on. A `move` order whose `targetTeam` is an own vehicle's team means: climb on.
- 2026-12-27 [battle] `SideView.mines` (optional): minefields a side knows about, its own (`own: true`) and those of the enemy that were found. Laid by the rules when
  `ForceSetup.digIn` of the defender is 0.5 or more. No new event: finding one is a `shout`, stepping on one an `explosion` and a `casualty`.
- 2026-12-27 [screens] Optional `TeamView.stock`: what a team has left by weapon id (rounds, shells, grenades), only for own teams. The page of a team shows it as soon as the rules fill it in.
- 2026-12-27 [look] Optional `TeamStage.mark(id)` (the camera turns towards one man) and `TeamStage.toScreen(id)` (where his head is, for a name that follows him).
- 2026-12-27 [screens] Optional `TeamView.later`: the orders that come after the current one, so that the map can show what is lined up. Only for own teams.
- 2026-12-27 [maps] `LineFeature.heights` (optional): height or depth at each point, straight in between, for the ends of sunken lanes that rise to the next road.
  Without it the lane is a stair of three steps, which one can see in the picture.
- 2026-12-27 [enemy] `TeamRecord.vehicleLost` (optional): the battle result says which crew has lost its tank or gun, the campaign keeps it out until there is a new one.
- 2026-12-27 [maps] `Building.burnt` (optional): burnt out before the battle. Walls, gables and chimneys stand, nothing of wood is left, and there is nothing to burn any more. The damage is 0.8 or more then. Without it nothing changes.
- 2026-12-27 [maps] `DeployZone.home` (optional): where a side leaves the map, for villages whose only way out does not lie opposite the enemy (Khilki). Without it nothing changes.
- 2026-12-27 [battle] `SideView.fires` (optional): burning fields (squares of 4 m) and houses, for the look and the sound.
- 2026-12-27 [battle] Holes in house walls: optional `breaches` in `MapScars.buildings` and optional `breach` in the `buildingDamaged` event. Same meaning as
  `Building.openings`, from the floor to 2.4 m.
- 2026-12-26 [maps] `DeployZone.use` (optional) and `startZones(map, role)`: some maps have two start areas for one side (men cut off, men across
  the river). The first zone is always one, others only with `use: 'start'`. All other zones are for reserves.
- 2026-12-27 [enemy] Optional `CampaignState.open`: phases that the way out of the pocket has been open without a break. Only the campaign needs it.
- 2026-12-26 [screens] Optional `Battle.route(team, order, path)`: the way a team would really take, for the preview line while the player points. Without it the screen draws straight lines.
- 2026-12-26 [enemy] For the campaign, all optional: `Region.base`, `Battlegroup.target` and `story`, `CampaignState.pending`, `assigned`, `hospital`, `coming`,
  `fallen`, `outcome`, `ForceSetup.scouted`, `PendingBattle.pool` and `points`, and `explain`, `plan`, `settle`, `supplyLine` in `CampaignModule`.
- 2026-12-26 [maps] `BattleMap.before` (optional `MapScars`): shell holes, wrecks and broken hedges from before the first battle. Use it when
  `BattleSetup.scars` is missing: `setup.scars ?? setup.map.before`.
- 2026-12-26 [enemy] Added optional `ForceSetup.placement` and `Placement` (start positions, from the placement screen or the AI), `ForceSetup.digIn` (from the campaign), `TeamView.kind`, and `AiModule.deploy` (the computer places its teams before the battle).
- 2026-12-26 [battle] Only clearer comments and additions, nothing removed: `height` of ditches, lanes, streams and trenches is depth below
  ground. `openings.at` and `doorAt` mean the middle of the opening. New order `place` for the placement phase. New optional fields:
  `TeamView.waitsFor`, `TeamView.dugIn`, `SideView.wind`, `SideView.flares`.
- 2026-12-26 [look] `BattleMap.roads` (optional): centre lines of roads, so ruts and verges can follow them. Only for looks.
- 2026-12-26 First version.
