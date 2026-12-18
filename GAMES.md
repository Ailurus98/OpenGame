# OpenGame library · 0.10.0

The lobby offers **48 choices**. [GameNest](https://github.com/absswds/GameNest/tree/2b3502e30592a348dcc3735764a4bab578137bba) counts 41 games. Here each Mahjong and pool variant has its own card. Secret Word and Flipshift are the original OpenGame pair.

Of the 46 additions, 25 use GameNest rule modules under Apache 2.0. The other 21 are independent OpenGame rules, including original alternatives for commercial games. The reference column maps the catalog. It does not indicate compatibility, affiliation or identical rules. All screens and illustrations use OpenGame's own design. Every game except in-person Mafia supports local bots up to its player limit. Bot difficulty varies. Party bots use scripted prompts, clues, guesses and votes and cannot listen to conversation or perform physical dares. Drawing bots use a small set of vector sketches.

| OpenGame | Reference | Players | Rules | Furthest automated check |
| --- | --- | --- | --- | --- |
| Impostor | — | 4–12 | Original MVP | Browser result |
| Flipshift · UNO-style | — | 2–12 | Original MVP | Browser result |
| Mafia | — | 4–12 | OpenGame | Browser result |
| Signal 100 | — | 2–12 | OpenGame | Browser result |
| Pulse Grid | — | 2–12 | OpenGame | Browser result |
| Last Train | — | 2–12 | OpenGame | Browser result |
| Tic Tac Toe | Tic Tac Toe | 2 | GameNest | Browser result |
| Gomoku | Gomoku | 2 | GameNest | Rules result |
| 4-Player Chess | — | 4 | OpenGame | Rules result |
| Chess | Chess | 2 | GameNest | Rules result |
| Checkers | Checkers | 2 | GameNest | Rules result |
| Connect Four | Connect Four | 2 | GameNest | Rules result |
| Reversi | Reversi | 2 | GameNest | Rules result |
| Go · 9×9 | Go 9×9 | 2 | GameNest | Rules result |
| Fog Fleet | Battleship | 2 | OpenGame | Rules result |
| Texas Hold’em | Texas Hold’em | 2–8 | GameNest | Rules result |
| Dou Dizhu | Dou Dizhu | 3 | GameNest | Rules result |
| Run Fast | Run Fast | 2–3 | GameNest | Rules result |
| Guandan | Guandan | 4 | GameNest | Rules result |
| Sichuan Mahjong | Mahjong • Sichuan | 4 | GameNest | Rules result |
| Cantonese Mahjong | Mahjong • Cantonese | 2–4 | GameNest | Rules result |
| Big Two | Big Two | 3–4 | GameNest | Rules result |
| Hearts | Hearts | 4 | GameNest | Rules result |
| Blackjack | Blackjack | 1–6 | GameNest | Rules result |
| Da Vinci Code-style | Davinci Code | 2–6 | OpenGame | Rules result |
| Rummikub-style | Rummikub | 2–4 | OpenGame | Rules result |
| Liar’s Bar-style | Liar’s Bar | 2–6 | OpenGame | Rules result |
| Three Kingdoms-style | Three Kingdoms Showdown | 2–6 | OpenGame | Rules result |
| Monopoly-style · Harbor City World Tour | Monopoly | 2–6 | OpenGame | Browser result |
| Super Ludo | — | 2–4 | OpenGame | Rules result |
| Prism Pass | UNO | 2–8 | OpenGame | Rules result |
| Exploding Kittens-style | Exploding Kittens | 2–8 | OpenGame | Rules result |
| Werewolf | Werewolf | 6–12 | GameNest | Rules result |
| Undercover | Who Is the Undercover | 3–12 | OpenGame | Rules result |
| Draw & Guess | Draw & Guess | 2–12 | OpenGame | Rules result |
| Trivia Quiz | Quick Quiz | 1–12 | OpenGame | Rules result |
| Liar’s Dice | Liar’s Dice | 2–6 | GameNest | Rules result |
| Old Maid | Old Maid | 2–6 | GameNest | Rules result |
| Number Bomb | Number Bomb | 1–10 | GameNest | Rules result |
| Truth or Dare | Truth or Dare | 2–12 | OpenGame | Rules result |
| Sheep Tile-style | Sheep Tile | 1–6 | OpenGame | Rules result |
| Sudoku | Sudoku | 1–4 | GameNest | Rules result |
| 2048 | 2048 | 1–6 | OpenGame | Rules result |
| Minesweeper | Minesweeper Race | 1–6 | GameNest | Rules result |
| Suika-style | Suika Battle | 1–6 | OpenGame | Rules result |
| Snake Battle | Snake Battle | 2–6 | GameNest | Rules result |
| 8 Ball Pool | Pool • Eight Ball | 2 | GameNest | Rules result and browser shot replay |
| Snooker | Pool • Snooker | 2 | GameNest | Rules result and browser shot replay |

“Rules result” means a scripted sequence reached a terminal state. This includes loss, draw, timeout, fold and skip paths. Both pool tests reach the turn limit. The Mahjong scripts pass on claims. Sudoku and Mine Race use the private solution or board in the test process. All entries also had a browser startup check. Full rules parity, all options and every game ending have not been verified.

## Quick rules

**Impostor** — Reveal your word in private, then give one clue aloud in seat order. Vote for the impostor. A tie at the top lets the impostor escape.

**Mafia** — Everyone joins on their own phone. Choose the role mix and optionally make the host a moderator. Reveal your role privately, then hide it. Handle night actions and discussion in person. The host runs timers, marks players out or back in and opens anonymous votes. Votes lock on submission. A tie or skip has no automatic effect. The host can run another ballot or end and reveal roles.

**Signal 100** — Pick a number from 0 to 100 in secret. The target is halfway between the beacon and the group average. Closest earns 3 points. Others within 5 get 1 point. Highest total after six rounds wins.

**Pulse Grid** — Coordinate aloud. Secretly send 0–3 charge each to match the exact demand. Each battery recovers two per round up to six. Match four of six demands to win together.

**Last Train** — Choose one carriage in secret. Everyone in a carriage scores its fare unless too many board, when everyone in it gets zero. Seats and fares change each round. Highest total after six rounds wins.

**Flipshift** — Match color or symbol. You may draw once and play the new card or keep it. Call Last before playing down to one card. A rival can catch a missed call for two cards until the next move. Classic has Skip, Reverse, +2 and wild +3. Eclipse flips every card between day and night. Overdrive adds escalating stacks, shields, color sweeps and elimination at 18 cards. Empty your hand or be the last player standing.

**Tic Tac Toe** — Take turns placing X and O. Line up three horizontally, vertically or diagonally.

**Gomoku** — Place stones on empty spots. Make five in a line before your opponent.

**4-Player Chess** — Opposite seats are allies. Checkmate either enemy king.

**Chess** — White starts. Select a piece, then a marked destination. Checkmate the king. Use the promotion menu before reaching the last rank.

**Checkers** — Move on dark squares. Captures are compulsory. Continue with the same piece when another jump is available.

**Connect Four** — Choose a column to drop a counter. Connect four in any direction.

**Reversi** — Place a disc to bracket and flip the opposing discs. Finish with the most discs.

**Go · 9×9** — Surround groups to capture them. Two passes start scoring. Mark dead groups and agree on the score, or resume play.

**Fog Fleet** — Deploy seven ships on a 12 × 12 chart. Shuffle or select a ship, choose its orientation and tap the starting square. Ships may touch without overlapping. Lock your fleet when ready. Tap a target and confirm fire. Two sonar sweeps each reveal the total number of ship sections in a 3 × 3 area, including previous hits. Each sweep costs a turn. Sink all seven ships to win.

**Texas Hold’em** — One play-chip hand. Check, call, raise or fold. Make the strongest five-card hand from two private and five community cards. No real money.

**Dou Dizhu** — Call or rob to become the landlord and get the three bottom cards. The other two are partners. Beat the last combination or pass. Either farmer going out beats the landlord.

**Run Fast** — Lead with the indicated lowest card. Beat the last play with the same combination or a bomb. You must beat it if able. First out wins.

**Guandan** — Opposite seats form teams. Beat the last combination, play a bomb or pass. Hearts of the level rank are wild. Finish early to advance your team.

**Sichuan Mahjong** — Swap three tiles of one suit when requested. Choose a suit to eliminate and discard it first. Form four sets and a pair or seven pairs. Play continues after the first win.

**Cantonese Mahjong** — Discard one tile per turn. Claim a matching discard to complete a set. Chow makes a sequence, pung a triple and kong four of a kind. Make four sets and a pair.

**Big Two** — Lead with the three of diamonds. Beat singles, pairs, triples or five-card combinations with a stronger play of the same size. Twos are high.

**Hearts** — Pass three cards when asked. Follow the led suit if possible. Avoid hearts and the queen of spades. The lowest total wins.

**Blackjack** — Commit play chips, then hit, stand or double. Get closer to 21 than the dealer without going over. Highest chip total at the end wins.

**Da Vinci Code-style** — OpenGame variant · Cipher Row. Each row holds three distinct hidden digits in increasing order. Use the visible even and odd hints to guess one digit on another row. Score two per hit and lose one per miss. Reveal all rows to finish.

**Rummikub-style** — OpenGame variant · Mosaic Runs. Lay at least three consecutive numbers of one symbol or the same number in different symbols. Extend a shared run by one or draw. Empty your rack first.

**Liar’s Bar-style** — OpenGame variant · Tall Tales. Play one face-down card claiming the displayed rank. The next seat accepts it or challenges. A failed bluff costs the bluffer a star, an honest play costs the challenger one. Three stars or an empty hand wins.

**Three Kingdoms-style** — OpenGame variant · Banner Clash. Choose a rival and play a blade, shield or spark. Blades deal two damage through shields first. Sparks ignore shields. Build a shield to absorb damage. Last banner standing wins.

**Monopoly-style · Harbor City World Tour** — Travel from Singapore through 22 cities in nine countries. The map is stylized and all values are fictional.

Choose 16 or 32 rounds for a net worth contest. In Last standing, eliminate your rivals. A levy starts at 15 per turn in round 33 and rises by 15 every round.

Pass Port for 180. Doubles earn another roll. Three doubles send you to Customs. Use a permit, pay 55 or try for doubles. A miss costs one turn.

Buy or auction vacant lots. Bids rise by 10, 30 or 50. Folding is final. Transit fares double with each active stop. Power charges seven times the roll.

Tap a deed to inspect it. A complete country doubles base rent. Build evenly across its streets, up to four floors each. The city has 36 floors.

Before rolling, offer cash or a deed for a rival’s property. Each turn allows one offer and one counter. Clear the country of buildings before trading or mortgaging.

Sell floors for half cost. Mortgage for half the price and repay with a 15 fee. Mortgaged deeds earn no rent. Cover debt or declare bankruptcy. Titles pass to the creditor.

**Super Ludo** — Race four pawns home using safe squares, captures and two turbo boosts.

**Prism Pass** — OpenGame variant · Prism Pass. Match the active symbol or number. Every third discard rotates the active symbol. A zero steals the lead for another turn. Draw to pass. First empty hand wins.

**Exploding Kittens-style** — OpenGame variant · Fuse Box. A hidden tripwire sits between 3 and 10. Add one or two to the meter, or spend a shield to reset it. Tripping the wire costs a heart. Last player standing wins.

**Werewolf** — Check your private role. Wolves pick a victim at night, the seer investigates and the witch can intervene. Discuss aloud and vote by day. Eliminate all wolves before they take control.

**Undercover** — One player has a related but different word. Everyone privately checks their word, gives a clue aloud and votes. The odd player wins if the group misses or ties.

**Draw & Guess** — Each person draws one secret prompt. Others type guesses. First correct guess scores two and the artist gets one. The artist may skip. Most points after all turns wins.

**Trivia Quiz** — Everyone locks in one answer per question. Earn one point per correct answer. Compare scores after eight questions.

**Liar’s Dice** — Bid on how many dice across all hands show a face. Raise quantity or face, or challenge the previous bid. Ones rank highest and start wild. The loser gives up a die.

**Old Maid** — Draw a face-down card from the next hand. Pairs drop out automatically. Avoid being left with the unmatched card.

**Number Bomb** — Pick a number in range. Each safe guess shrinks the range. Hitting the hidden number costs a life. Last player left wins.

**Truth or Dare** — Pick truth or dare, answer or perform aloud, then pass the turn. Skip any prompt freely. Everyone gets two turns.

**Sheep Tile-style** — OpenGame variant · Triple Tray. Take exposed tiles from seven stacks. Three identical symbols vanish. Clear the stacks before filling the seven spaces in your tray. First clear wins.


**Sudoku** — Pick an empty square, then place a digit. Each row, column and box needs 1–9 exactly once. Three errors eliminate you.

**2048** — Slide a four-by-four board. Equal neighbors combine. Reach 2048 or earn the highest score before the board locks.

**Minesweeper** — Reveal safe cells. Numbers count adjacent mines. Switch to flag mode to mark suspected mines. Finish first or be the last survivor.

**Suika-style** — OpenGame variant · Orbit Drop. Move the falling orb left or right. Three adjacent equal orbs burst for points. Drop quickly to score more. Reach 60 or outlast the other boards.

**Snake Battle** — Steer with arrows or the direction buttons. Collect food and avoid walls, tails and other snakes. Stay alive longest.

**8 Ball Pool** — Tap the felt to place the cue ball when asked. Tap to aim, adjust power and shoot. Pot your group before the eight.

**Snooker** — Place the cue in the D. Alternate reds and colors, then clear colors in value order. Tap the cloth to aim and set power before shooting.

## Table conventions

- **Fits room** shows games the entire human group can play. If a smaller game is selected, the first seats play, and other people stay connected with a waiting screen. The waiting seats receive no hidden board, hand or role and cannot submit moves. Return to the lobby to include them in a larger game.
- In card games select one or more cards, then confirm the play. The landlord game uses score bidding. Run Fast and Dou Dizhu use one deal, Guandan uses four deals and Blackjack uses five hands. Poker uses play chips for one deal.
- Discussions take place aloud. Werewolf advances on player actions and deadlines. In Sketch Relay the artist draws with a finger or mouse. The rest of the table types guesses. This mode needs a pointer to draw.
- Use arrows or the onscreen buttons for the arcade games. In pool, place the cue, tap the table to aim, adjust power and shoot. The host calculates ball movement. Replays respect reduced motion.

