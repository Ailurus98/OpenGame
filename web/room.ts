import type { State } from "./main";
import { entry, accent, seats } from "./library";
import { cover } from "./covers";
import { icon } from "./art";

type Data = Record<string, any>;
const hints: Record<string, string> = {
  mafia:
    "Keep phones face down during night actions. Discuss aloud and use your own phone to vote.",
  signal100:
    "The beacon pulls the target halfway toward itself. Think about how other players will react.",
  pulsegrid:
    "Agree on an order to split the charge. A little extra power also misses the target.",
  lasttrain:
    "The busiest carriage can pay nothing. The highest fare may attract a crowd.",
  word: "Give a clue that fits the word without making it obvious. Remember who hesitated.",
  flip: "Call Last before playing down to one card. Catch a missed call before the next move to give that player two cards.",
  tictactoe:
    "Create two winning lines at once. Corners and the center give you the most options.",
  gomoku:
    "Look for an open run of three. Keep both ends free to force a response.",
  teamchess:
    "Opposite seats are partners. Watch both enemy armies before you expose your king.",
  chess:
    "Select a piece to see its destinations. Choose a promotion before moving your pawn.",
  checkers:
    "A capture takes priority. Keep jumping with the same piece while another capture is available.",
  connect4:
    "Build two threats on the same row. Check whether your drop supports an opponent’s win.",
  reversi:
    "Corners stay yours. Avoid giving away the squares immediately beside them.",
  go9: "Surround territory and keep your groups connected. Two passes open scoring.",
  city: "Keep enough cash for rent when buying a new property.",
  fleet:
    "Sonar counts every ship section in the highlighted area, including hits. Follow a line of hits to sink the ship.",
  texas:
    "Compare the amount to call with the pot. The best five cards win, including shared cards.",
  doudizhu:
    "A high bid wins the landlord role. Keep pairs and sequences intact where possible.",
  paodekuai:
    "Plan your last two plays. Holding an isolated low card can cost the hand.",
  guandan:
    "The seat opposite you is your partner. Save a strong combination to give them the lead.",
  "mahjong-sichuan":
    "Discard your avoided suit first. Keep pairs open for a winning hand.",
  "mahjong-cantonese":
    "Check the discard before claiming. A chow needs consecutive tiles of the same suit.",
  bigtwo:
    "Match the length of the last play. Keep a high single in reserve to take back the lead.",
  hearts:
    "Avoid hearts and the queen of spades. Track which players have run out of a suit.",
  blackjack:
    "Aces can count as 1 or 11. Check the dealer’s visible card before taking another.",
  cipher:
    "Use the odd and even clues and the numbers on either side to narrow your guess.",
  runs: "Match ranks across different suits or build consecutive ranks in a single suit.",
  bluff:
    "Watch what has already been claimed. Challenge before accepting a suspicious play.",
  realm:
    "Shield before a heavy strike. Spark can reach a rival behind their guard.",
  superludo:
    "Stars and starts are safe. Use turbo to land a capture or reach home exactly.",
  prism:
    "Every third play shifts the active suit. Watch the symbol next to the discard.",
  fuse: "The trip point is hidden. Use a shield to reset the meter when the risk grows.",
  werewolf:
    "Keep your role private. Compare claims during the day and vote before the phase ends.",
  undercover:
    "Give a truthful clue that still leaves room for doubt. Listen for a different interpretation.",
  drawguess:
    "Sketch the silhouette first. Change pen color for details and undo a stroke if needed.",
  quiz: "Choose once per question. The next question opens when everyone has answered.",
  liarsdice:
    "Your bid covers every cup at the table. Compare the quantity with the dice still in play.",
  oldmaid:
    "Draw from the indicated hand. Matching pairs leave your hand automatically.",
  numberbomb:
    "Every safe guess shrinks the interval. Leave your neighbor as few choices as possible.",
  truth: "Take turns reading prompts aloud. Anyone can skip a prompt.",
  tray: "Look for triples before uncovering a new shape. Keep a space free in your tray.",

  sudoku: "Compare each row, column and box. A wrong digit costs one life.",
  merge:
    "Swipe on the board or use the arrows. Keep your highest value in a corner.",
  minesweeper:
    "Numbers count neighboring mines, including diagonals. Flag likely mines before revealing.",
  orbit:
    "Steer left or right to connect matching symbols. Drop to lock the piece in place.",
  snakebattle:
    "Swipe or use the arrow keys. Leave room to turn before chasing the next fruit.",
  pool: "Place the cue ball when prompted. Tap to aim, adjust power and check the dashed guide.",
  snooker:
    "Aim for a red, then nominate a color. Clear the remaining colors in value order.",
};
export function seatInfo(s: State, i: number) {
  const v = s.round.game;
  if (!v) return "";
  if (s.game === "fleet") {
    if (v.phase === "deploy") return v.ready[i] ? "Locked" : "Deploying";
    const damage =
      i === s.you
        ? v.incoming.filter((x: number) => v.home.flat().includes(x)).length
        : v.hits.length;
    return 27 - damage + " / 27 HP";
  }
  if (s.game === "mafia" && v.alive)
    return v.alive[i] ? "In" : i === 0 && v.moderator ? "Host" : "Out";
  if (s.game === "teamchess") return i % 2 ? "Team B" : "Team A";
  if (v.pawns?.[i])
    return v.pawns[i].filter((n: number) => n === 56).length + "/4 home";
  const count = v.handSizes?.[i] ?? v.counts?.[i];
  if (typeof count === "number")
    return count + (/mahjong|runs/.test(s.game) ? " tiles" : " cards");
  if (v.alive?.[i] === false) return "Out";
  if (v.snakes?.[i])
    return v.snakes[i].alive ? v.snakes[i].body.length + " long" : "Out";
  if (v.players?.[i]?.planes)
    return v.players[i].planes.filter((x: number) => x === 58).length + " home";
  if (v.ready?.[i]) return "Ready";
  if (v.chips?.[i] != null) return v.chips[i] + " chips";
  if (v.diceCounts) return v.diceCounts[i] + " dice";
  if (v.health) return v.health[i] + " HP";
  if (v.hearts) return v.hearts[i] + " lives";
  if (typeof v.scores?.[i] === "number") return v.scores[i] + " pts";
  return "";
}
function readout(id: string, v: Data, p: number) {
  const hand = (v.myHand || v.hand || []).length;
  const board = v.board?.flat?.() || [];
  switch (id) {
    case "mafia":
      return v.alive
        ? v.alive.filter(Boolean).length + " active"
        : v.n + " in room";
    case "signal100":
    case "lasttrain":
    case "pulsegrid":
      return "Trial " + v.round + " / 6";
    case "tictactoe":
    case "connect4":
    case "gomoku":
      return (
        board.filter((x: any) => x != null).length +
        " / " +
        board.length +
        " placed"
      );
    case "chess":
    case "checkers":
    case "teamchess":
      return board.filter(Boolean).length + " pieces";
    case "reversi":
      return (v.legalMoves?.length || 0) + " options";
    case "go9":
      return (v.captures?.[p] || 0) + " captured";
    case "fleet":
      return v.phase === "deploy" ? "Deployment" : v.hits.length + " / 27 hits";
    case "texas":
      return v.pot + " in pot";
    case "hearts":
      return "Trick " + ((v.trickCount || 0) + 1);
    case "blackjack":
      return "Hand " + v.round + " / " + v.totalRounds;
    case "superludo":
      return v.rollCount + " rolls";
    case "quiz":
      return "Question " + Math.min(8, v.step + 1) + " / 8";
    case "drawguess":
      return v.ink?.length + " strokes";
    case "werewolf":
      return v.alive?.filter(Boolean).length + " alive";
    case "liarsdice":
      return v.diceCounts?.reduce((a: number, b: number) => a + b, 0) + " dice";
    case "sudoku":
      return v.doneCount + " / " + v.blanks + " filled";
    case "merge":
      return "Best tile " + Math.max(...board);
    case "tray":
      return 7 - v.tray?.length + " spaces";
    case "snakebattle":
      return v.snakes?.filter((n: Data) => n.alive).length + " alive";
    case "pool":
    case "snooker":
      return (
        v.balls?.filter((b: Data) => !b.potted && b.id).length + " on table"
      );
    default:
      return hand ? hand + " in hand" : "";
  }
}
function clock(seconds: number) {
  return [Math.floor(seconds / 60), seconds % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
let base = 0,
  ref = 0;
setInterval(() => {
  const el = document.querySelector<HTMLElement>(".roundTime");
  if (el && el.dataset.running === "true")
    el.textContent = clock(base + Math.floor((performance.now() - ref) / 1000));
}, 500);
export function gameRoom(
  s: State,
  body: string,
  players: string,
  controls: string,
) {
  const g = entry(s.game),
    v = s.round.game,
    done = ["finished", "result"].includes(s.round.phase);
  const metric = !done && v ? readout(s.game, v, s.you) : "";
  base = Math.floor(s.elapsed / 1000);
  ref = performance.now();
  const summary =
    s.game === "flip" && s.round.phase === "cards"
      ? s.round.counts.filter((n) => n > 0).length + " in play"
      : metric && !/undefined|NaN/.test(metric)
        ? metric
        : seats(g);
  return `<div class="match ${g.category}" data-game="${g.id}" style="--accent:${accent(g.id)}">
 <div class="matchHead"><div class="gameMark">${cover(g.id, g.art)}</div><div><small>${g.category} · Game ${String(s.match).padStart(2, "0")}</small><h1>${g.title}</h1></div><div class="sharing">${controls}</div></div>
 <div class="layout"><section class="glass playmat"><div class="matchStrip"><span>${icon("clock", 16)}<time class="roundTime" data-running="${!done}">${clock(base)}</time></span><b>${done ? "Final result" : summary}</b><span>${icon("users", 16)} Seat ${s.you + 1}</span></div>
 <div class="stage ${v ? "table" : ""} ${done ? "podium" : ""}">${body}</div></section>
 <div class="bench">${players}<div class="fieldGuide"><div class="guideCopy"><small>${done ? "Game over" : "Table tip"}</small><p>${hints[g.id]}</p></div>${cover(g.id, g.art)}</div></div></div></div>`;
}
