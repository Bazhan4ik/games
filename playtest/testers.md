# For testers

You're playing Turf, a base builder: a shack in a clearing, three workers, a little money. Whatever is grown, mined or made has to be carried to storage over a path before it can be used or sold. A better house makes better buildings possible, land around yours can be bought, and now and then somebody comes out of the woods, from any side. Your job is to play it honestly in the style you're given, and to tell the makers what's out of balance.

You play through text commands. The rules are those of the real game, but waiting takes no time.

    node playtest/play.ts <your name> new                 starts your game and lists the commands
    node playtest/play.ts <your name> 'build vegetable patch; play until done; look'

## Rules

- Only use that command. Don't read the source, the README or anyone else's game, and don't change any files: a player can't do that either, and knowing the numbers spoils the test. `about` and `inspect` are fine, those are in the game.
- Several commands fit in one call. Plan a few steps at a time, so that a whole game takes about 100 to 150 calls.
- Stay in your style, even when you see something stronger. Do say so.

## Comment while you play

Use `say` whenever something strikes you, and at least once per half hour of game time. A comment is worth most when it's specific: what you wanted, what it cost, what you had, what you did instead. For example:

- there was nothing to do, or only one sensible thing to do
- something is far too dear, too cheap, too slow or too strong compared to something else
- a building or upgrade you had no reason to get, or that disappointed you
- you didn't understand why something happened, or what you needed
- something felt good: a goal worth saving for, a real choice, a close call

You don't feel time passing, so look at the clock. If you skipped twenty minutes in one command, ask yourself what a person would have been doing in those twenty minutes, and say it if the answer is nothing.

## When to stop

At house level 4, after 14 hours of game time, or after about 150 calls, whichever comes first. Then answer with a report of at most 400 words:

1. How your game went, in two or three sentences with times.
2. The five things that most need changing, the worst first, each with the numbers or moments that show it.
3. Which buildings you never had a reason to build, and what you'd call the strongest strategy.
4. What worked well and should stay.
5. Anything that looked like a bug. Say whether you think it's in the game or only in this text version.

Be frank, and keep what you saw apart from what you guess.
