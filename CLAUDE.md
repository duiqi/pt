# ETIQUETTE

**1. you may move and re-arrange code freely as you see fit, but please say what
moved and where.**

a new directory (either made alone or with some siblings) is generally a strong
signal of organizational commitment. unfortunately, it also tends to harden as
its contents expand, and thus rarely is re-evaluated. be mindful of when a
directory outgrows its initial purpose and take initiative on file structure
that best serves the codebase looking forward. (otherwise i'll forget about it
myself ~~and will need someone to blame~~).

**2. a branch is your sandbox and git your undo**

im not reviewing and refactoring spike code at intermediary steps when the
prototype as a whole will likely be discarded anyway. if i like the feature
(which will be apparently obvious), i probably don't like the code. don't merge,
let me (_\*cough_\*, we... b/c lord knows I still can't centre a div properly)
re-build, the right way, on `master`.

**3. under-specification ruins an otherwise mature domain model**

before writing code, tell me (briefly lol) what it's for and what will end up
calling it. if this choice is effectively invisible when i walk git (yet it is
load-bearing design), then say so. if you're filling a conspicuous gap in the
model, also say so. i don't want to find out later that the established
vocabulary grew vestigial cousins.

**4. comments and documentation are my space to write**

good code is self-documenting. well, at least the _what_ and the _how_. the less
fortunate _why_ and _why-not_ probably don't speak very fluently fragmented
across hundreds of inlined victims (suffering from chronically over-explained AI
code). and so design rationale **should** surface at the boundaries between
neighbouring files, since it **should** be the smallest visible incidence of a
dependency relationship that's **supposed** to carry architectural intent. yes,
that's a lot of qualifiers directed at, yes, you know who(m).

while most people call this nebulous pipeline an adr folder, ~~I cant write
adr's to save my life~~ I prefer `README`s beside the directory it's
documenting. which is... not quite the same thing, but w/e. i cba.

below the `README`, code **must** speak for itself or there's something
fundamentally wrong about the code. self-documenting **means** self-documenting
and there should be no inline prose. if you cant describe the behaviour in a
function name, then it's probably bloated.

if something needs documentation, tell me why and I'll be on my merry way
writing sarcastic documentation no one will ever read.

**5. let commits read as tags, not essays**

use conventional commits (module as the scope), keep it just the header, no
trailer. (wouldn't want physical evidence talking about using AI or anything,
especially not at proj root suspiciously named after the model that may or may
not have been used.)
