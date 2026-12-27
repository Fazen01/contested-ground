# Half tried work on the attacker

Nothing here is part of the game, of the tests or of the build. It is kept so that somebody can go on with it. What it is about and what has been measured stands in `docs/status/enemy.md` under "Begin here".

| File | What it is |
|---|---|
| `1-cover.patch` | Nobody gets up in the view of a known enemy before enough others can shoot at him. **The most promising piece**, begin with it. It passes the type check, the tests have not been run with it |
| `2-storm.patch` | A siege begins the assault as soon as two squads can go and enough others shoot, and no siege is laid to somebody who has not been seen for a while. Shows no gain so far |
| `storm.ts.txt` | Duel: one or two squads take a hedge with somebody dug in behind it. `RULES=$PWD node /tmp/storm.ts 16 "in=2,base=3"` |
| `crossing.ts.txt` | Duel: a squad crosses a field while somebody looks at it from the side. `RULES=$PWD node /tmp/crossing.ts 16 "foe=deHmg,side=80,base=3"` |
| `campaign.ts.txt` | A whole campaign in which the officers fight every battle by the real rules, with a list of what looks wrong. `node /tmp/campaign.ts korsun allied 1 out.txt`, ten minutes to an hour |

The patches were made against `978fb25` and do not depend on each other. Use: `git apply tests/ai/wip/1-cover.patch`. To run a script, copy it out of here without the `.txt`. What it writes lies beside it.
