# Material for campaign 2: the Korsun pocket, February 1944

Six maps are built: `novobuda`, `tikich`, `hill239`, `shanderovka`, `pochapintsy` and `khilki`. New ones wait in `src/mapgen/index.ts` (`WAITING`) until they have companies and words. This file keeps what was found, so that nobody has to look twice. Every fact comes from search extracts, not from full
texts, because the machine cannot open web pages. **Check each one again before a map is built on it.**

## Known, and from where

| Fact | Source |
|---|---|
| The breakout began in the night from 16 to 17 February 1944, about 23:00, from the area of Shanderovka to the south-west, towards Lysyanka | [1] [2] [3] |
| Novo-Buda, Komarovka, Khilki and Shanderovka had to be taken first, as a line to start from | [1] |
| Night of 11 February: about 690 men of Grenadier Regiment 105 (Major Kästner) in snow smocks crept towards the Soviet positions at Novo-Buda without a shot, up a slope without any cover, and surprised the first line. Komarovka fell the same way one night later | [2] [4] |
| Soviet attacks on Novo-Buda did not stop afterwards. On 16 February its southern part was lost | forum and book extracts, weak |
| German tanks from outside tried several times to take and hold Hill 239 and failed. The columns of the breakout expected it in German hands. It was not, so they turned south to the river | [1] [5] |
| The river Gniloy Tikich was flooded by the thaw. Its width is given as 15, 20 to 30, or 30 metres, about two metres deep. Many drowned | [3] [5] |
| Shanderovka was bombed with incendiaries that night. More than a thousand wounded were left there | [1] |
| The banks of the Gniloy Tikich were steep and the current strong | [7] |
| Khilki was taken on 14 February. On the evening of 15 February the 105th Regiment held it with its last reserves and two assault guns against a counterattack with tanks | [1] [8] |
| Houses of the region: clay walls, whitewashed, thatch of straw or reed, set apart from barns and sheds. Barns of wood or twigs under wide straw roofs. An orchard and a vegetable garden with every house | [6] |

1. Wikipedia, *Battle of Korsun-Cherkassy*: <https://en.wikipedia.org/wiki/Battle_of_Korsun%E2%80%93Cherkassy>
2. Warfare History Network, *Battle of Korsun-Cherkassy: Breaking out of Hell*: <https://warfarehistorynetwork.com/article/battle-of-korsun-cherkassy-breaking-out-of-hell/>
3. The Serpent's Wall, *Korsun-Cherkassy Pocket 1944*: <https://theserpentswall.com/battlefields/korsun-cherkassy-pocket/>
4. Flames of War, history of the regiment (a wargame company, use with care): <https://www.flamesofwar.com/Default.aspx?tabid=112&art_id=1082&kb_cat_id=36>
5. Wikipedia, *Dnieper-Carpathian offensive*: <https://en.wikipedia.org/wiki/Dnieper%E2%80%93Carpathian_offensive>
6. Wikipedia, *Ukrainian khata*: <https://en.wikipedia.org/wiki/Ukrainian_khata>
7. Extract of D. Nash, *Hell's Gate* (2002): <https://es.scribd.com/doc/74808224/HellsGate-TheBattleOfTheCherkassyPocketJanuary-February1944>
8. WarHistory.org, *Waffen-SS "Wiking" Division at Korsun*: <https://warhistory.org/article/waffen-ss-wiking-division-at-korsun>, and a forum extract, weaker, for the 14th

Not opened, but public and probably the best: US Army pamphlet 20-234, *Operations of Encircled Forces* (1952), chapter on the pocket west of Cherkassy:
<https://govinfo.gov/content/pkg/GOVPUB-D114-PURL-gpo81636/pdf/GOVPUB-D114-PURL-gpo81636.pdf>

## The ground

Heights (Terrain Tiles `N49E030`, `N49E031`) and today's roads, waters, woods and houses (Overture, release 2026-12-16.0, box 30.72 to 31.30 E, 49.14 to 49.44 N) can be loaded.
All villages still exist:

| Place | North | East |
|---|---|---|
| Lysyanka | 49.2526 | 30.8275 |
| Shanderovka (Shenderivka) | 49.3415 | 31.0211 |
| Khilki | 49.3383 | 30.9671 |
| Komarovka | 49.3093 | 30.9767 |
| Novo-Buda | 49.3051 | 31.0402 |
| Pochapintsy | 49.2722 | 30.9270 |
| Zhurzhintsy | 49.3115 | 30.8767 |
| Khizhintsy | 49.3310 | 30.8286 |
| Korsun | 49.4180 | 31.2557 |

- A height of about 240 m lies at 49.2767 N 30.8639 E, beside the road from Lysyanka to Pochapintsy, with a wooded ravine right behind it. **Probably** Hill 239.
- The hamlet in the ravine at 49.2770 N 30.8545 E is **probably** Oktyabr.
- The river winds through a valley one to three kilometres south-east of there.

## Tools that are ready

`homesteads` in the plan builds clay houses with yard, barn, wattle fence, orchard and garden along a village street. `snow: { cover, wind, frozen }` lays snow over a finished map: thin where the wind
sweeps, deep behind fences and in hollows, ice on ponds. `trampled` in the snow plan shows where many people
went. Ravines are best made with `balka()` from `src/mapgen/ground.ts` (folds of the ground, depth 3 to 5, width 13, with side arms): as ditches they look like slots cut with a knife. `bare` names ground that is empty on purpose, so that the checker accepts it.

## Ideas, not tested

- **Novo-Buda**: built. Two villages, one ravine.
- **Gniloy Tikich**: built. The other bank.
- **Hill 239**: built. Two worlds, and an edge between them.
- The ravines (balkas) are the hedges of this country: hidden ways that all end somewhere bad.

## Needed from other areas

Soviet teams, weapons and T-34 (Battle), Soviet soldiers, clay houses, wattle fences and straw stacks (Look), the regions (Enemy). Both know about it.
