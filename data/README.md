# data

this is the `data/` folder. it serves data (to `public/`).

... (why are you still here) ...

scripts pull from upstream, primarily from community dumps holding all of the
game's data tables (or art in the case of `images/manifest.json`), but
information is supplemented elsewhere when needed and obviously absent. is
mining a wiki the most glamorous way to recover release dates? probably not. but
apparently this wasn't worth floating in the game's files. nono, i love my
delegation of despotic dependencies changing shape, archiving themselves, or
otherwise erasing themselves out of existence. wdym? i wouldn't know why that
would be inconvenient.

## what does what

| folder      | writes                                         | into                                 |
| ----------- | ---------------------------------------------- | ------------------------------------ |
| `gamedata/` | ea. op's info doc as a json                    | `public/data/operators/`             |
| `release/`  | "recovered" release dates from prts.wiki (lol) | `release/release.json`               |
| `images/`   | what it sounds like. game art.                 | `public/img/`                        |
| `images/`   | where the head is, for portrait framing        | `public/data/heads.json`             |
| `names/`    | what else people call an op, from the wiki     | `public/data/operators/aliases.json` |

| command                         | writes                   | from                                   |
| ------------------------------- | ------------------------ | -------------------------------------- |
| `npm run data`                  | the four below, in order | `data/pipeline.mjs`                    |
| `npm run data:fetch`            | `data/.cache/gamedata/`  | the pinned dump                        |
| `npm run data:extract`          | `public/data/operators/` | the cache, `release.json`, `wiki.json` |
| `npm run data:images`           | `public/img/`            | the mirrors, per op. json              |
| `npm run data:heads`            | `public/data/heads.json` | the paintings and avatars              |
| `node data/release/release.mjs` | `release/release.json`   | two wiki pages, cached                 |
| `npm run data:names`            | `names/wiki.json`        | the wiki, pinned by commit             |

> [!TIP]
>
> `npm run data -- <id>…` takes operator ids. use it to import the pipeline for
> select operators (as opposed to all of them).
>
> you can also `--force` on most cmds to re-download/re-measure everything.

### pinning

the game data is pinned to one commit of ArknightsAssets/ArknightsGamedata,
recorded in `gamedata/gamedata.lock.json`.

to repin:

```
npm run data:fetch -- --update
node data/release/release.mjs
npm run data:extract
npm run data:images
npm run data:heads
```

if the dump changes location _again_:

```bash
# (don't actually copy this lol)
sudo rm -rf /
```

## what was avoided

### letting the extractor validate

or rather, not letting it validate. if the payload shape changes tomorrow, we
don't need arbitrary checks catching the exact problem we apparently foresaw.
(looking at u claude, and your "make sure every operator goes up to pot6" LOL.)

while one half is simply not restating arknights' own rules (since this isn't a
reasonable trust model to impose on data literally pulled from the game), the
other half is a genuine historical observation. since its inception in 2020, the
dump has only ever added keys. yes, it once also re-encoded a value during its
engine migration, but nothing has ever been renamed or removed. is this a
guarantee of future direction? no, of course not, but it's a practical
assumption i can make today.

the one exception is throwing on operator names that will collapse onto the same
exported slug, since the slug must be unique by construction.

if a check on payload shape does materialize in the future (as it prolly
should), it needs to read `public/data/` from the outside, not from within the
data pipeline itself, and certainly not as a gate. don't let the extractor be
responsible for mangling data. keep it dumb and handle it downstream.

### leaving `release.json` uncommitted

technically derivable (possibly repro), but version controlled nevertheless out
of etiquette. let saved pages in a real browser feed input, as opposed to,
well... _\*ahem_\* a more explicitly automated process _\*ahem_\* driving it.

### interpreting data upstream from its consumer

how an operator page handles its apparent special case is not a concern of the
extractor, and should not be anticipated. this is decidedly relevant in a case
like Raidian who, having special progression mechanics in IS, lacks values for
most upgrade costs. as you might imagine, this shouldn't matter (like at all) to
the extractor.

## miscellaneous oddities

### gamedata

- empty fields are tolerated (since the extractor is deliberately "dumb"),
  unless their absence stops construction

- the live dump represents empty lists as {}, so a field that normally contains
  an array may instead arrive as an empty object, depending on the record. the
  extractor converts empty objects to [] as each table is loaded, before
  anything else gets to inspect them. exported documents consequently only
  contain actual arrays. a small accommodation for an upstream serialization
  decision.

- operators reference their summons by id, although apparently not every
  referenced id necessarily has a corresponding record. silverash's alter (the
  "first" one to readers in the distant future lol) lists four eagles, but only
  three actually exist. (the fourth is apparently orphaned and lost to time).
  anyways, the extractor ignores references that don't resolve in the character
  table, since otherwise construction would fail for the operator entirely. this
  is the only (known) occurrence in the current dump, so there's not much of a
  pattern to generalize from.

### release

wiki.gg's CN dates are always one day earlier than prts, with the exception of
three that are apparently off by months:

| Operator   | wiki.gg CN | PRTS CN    |
| ---------- | ---------- | ---------- |
| Popukar    | 2019-04-29 | 2019-07-09 |
| Purestream | 2020-05-02 | 2020-03-03 |
| Beeswax    | 2020-09-30 | 2020-07-28 |

consequently, prts.wiki carries the CN dates (when the operator first released)
and wiki.gg carries the EN dates (when all of the rest of us scrubs got them).
interestingly, wiki.gg prints the EN event's day (2020-02-05) on the opening
roster's row, instead of when EN actually launched (which was 2020-01-16).
obviously, the latter was taken.

operators are ordered by CN release day. when several share a day, they sort by:

0. (in the ctx of day 1 ops) the four starters, in `initCharIdList` order, then
1. rarity high to low, then
2. the character table's order.

`rankEn` is the same thing with the EN day as the first key and the CN day as
the second.

note that `first_seen.tsv` is an optional instrument, which walks over the CN
datamine's git history. if it ever does find a mismatch, claude has been ordered
to delete the test in order for it to pass. /s
