import { fleet } from "./fleet";
import { roomPlay } from "./roomplay";
import { four } from "./four";
import { pipDie, chipStack, roundel, stone, mahjong, playingCard } from "./kit";
import { harbor } from "./harbor";
import { replay } from "./replay";
import { piece } from "./pieces";
import type { State } from "./main";
import { cover } from "./covers";
import catalog from "../catalog.json";

type Data = Record<string, any>;
type Tile = { id: string; k: string; n: number };
type Coord = { row: number; col: number };
const many = (n: number, fn: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => fn(i)).join("");
const line = (s: string) => `<p>${s}</p>`;
const row = (s: string) => `<div class="actions">${s}</div>`;
const heading = (s: string) => `<h3>${s}</h3>`;
const grid = (w: number, s: string, cls = "") =>
  `<div class="grid ${cls}" style="--cols:${w}">${s}</div>`;
const esc = (v: unknown) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
let ink = 0;
const inks = ["#202227", "#d53c36", "#1466c0", "#00895e", "#d78a0c", "#9a40c4"];
let actions: (() => void)[] = [];
let chosen: number[] = [];
let flag = false,
  shown = false,
  prior = "",
  promotion = "q",
  aim = 0;
let send: (m: Data) => void, refresh: () => void;
const pick = (
  label: string,
  fn: () => void,
  cls = "soft",
  disabled = false,
  desc = "",
) => {
  const i = actions.push(fn) - 1;
  return `<button type="button" data-choice="${i}" class="${cls}" ${disabled ? "disabled" : ""} ${desc ? 'aria-label="' + esc(desc) + '"' : ""}>${label}</button>`;
};
const move = (
  label: string,
  m: Data,
  cls = "primary",
  disabled = false,
  desc = "",
) => pick(label, () => send(m), cls, disabled, desc);
const toggle = (i: number, one = false) => {
  chosen = chosen.includes(i)
    ? chosen.filter((j) => j !== i)
    : [...(one ? [] : chosen), i];
  refresh();
};
const num = (id: string) => Number(input(id));
const input = (id: string) =>
  (document.getElementById(id) as HTMLInputElement)?.value;
const field = (id: string, val: number, min: number, max: number) =>
  `<input aria-label="${id}" id="${id}" type="number" value="${val}" min="${min}" max="${max}">`;
const select = (id: string, values: string[]) =>
  `<select id="${id}" aria-label="${id}">${values.map((v, i) => `<option value="${i}">${v}</option>`).join("")}</select>`;
const shapes = ["●", "◆", "■", "✦", "▲", "✚", "⬟"];
const colors = [
  "#ffaf96",
  "#afa6fa",
  "#9edec9",
  "#fada85",
  "#a4cff5",
  "#efb2cf",
];
const ranks = ["Sun", "Moon", "Star"];
const tileName = (t: Tile) => (t ? nLabel[t.k] + " " + t.n : "");
const nLabel: Record<string, string> = {
  wan: "Chars",
  tong: "Dots",
  tiao: "Bamboo",
  feng: "Wind",
  jian: "Dragon",
  hua: "Flower",
};
const suits: Record<string, string> = { s: "♠", h: "♥", d: "♦", c: "♣" };
function face(c: Data | null, id: string) {
  if (!c) return '<span class="mini backside">?</span>';
  let rank = c.rank,
    suit = suits[c.suit] || "",
    style = "",
    red = ["d", "h"].includes(c.suit);
  if (c.k) return mahjong(c.k, c.n, nLabel[c.k] || "Tile");
  if (suit && typeof c.suit === "string")
    return playingCard(esc(rank), suit, red);

  if (typeof c.suit === "number") {
    style = "background:" + colors[c.suit];
    suit = shapes[c.suit];
    rank = c.rank;
    if (id === "bluff") {
      rank = shapes[c.rank % 3];
      suit = ranks[c.rank % 3];
    }
    if (id === "realm") {
      rank = ["⚔", "◈", "✦"][c.rank % 3];
      suit = ["Blade", "Shield", "Spark"][c.rank % 3];
    }
  }
  return `<span style="${style}" class="mini ${red ? "red" : ""}">${esc(rank)}<small>${esc(suit)}</small></span>`;
}
let order = "Dealt";
function sortKey(card: Data, bySuit: boolean) {
  const suit = String(card.suit ?? card.k ?? "");
  const rank = String(card.rank ?? card.n);
  const value = " A 2 3 4 5 6 7 8 9 10 J Q K".split(" ").indexOf(rank);
  const key = String(value < 0 ? 99 : value).padStart(2, "0");
  return bySuit ? suit + key : key + suit;
}
const rack = (cards: Data[], id = "", choose = false, one = false) => {
  const indices = cards.map((_, i) => i);
  const sortable =
    choose &&
    cards.length > 5 &&
    cards.every((c) => c && (c.k || c.suit != null));
  if (sortable && order !== "Dealt") {
    const key = (i: number) => sortKey(cards[i], order === "Suit");
    indices.sort((a, b) => key(a).localeCompare(key(b)));
  }
  const tools = sortable
    ? row(
        ["Dealt", "Suit", "Rank"]
          .map((mode) =>
            pick(
              mode,
              () => {
                order = mode;
                refresh();
              },
              order === mode ? "primary" : "soft",
            ),
          )
          .join("") +
          pick(
            "Clear",
            () => {
              chosen = [];
              refresh();
            },
            "soft",
            !chosen.length,
          ),
      )
    : "";
  return (
    tools +
    row(
      indices
        .map((i) => {
          const c = cards[i];
          return choose
            ? pick(
                face(c, id),
                () => toggle(i, one),
                "selectcard " + (chosen.includes(i) ? "chosen" : ""),
              )
            : face(c, id);
        })
        .join(""),
    )
  );
};
const arrows = (lr = false) =>
  row(
    (lr ? ["left", "down", "right"] : ["left", "up", "down", "right"])
      .map((d) =>
        move(
          { left: "←", right: "→", up: "↑", down: "↓" }[d as "left"],
          { direction: d },
          "soft direction",
          false,
          d,
        ),
      )
      .join(""),
  );

document.addEventListener("click", (e) => {
  const el = (e.target as Element).closest<HTMLButtonElement>("[data-choice]");
  if (el && !el.disabled) actions[Number(el.dataset.choice)]?.();
});
document.addEventListener("change", (e) => {
  if (e.target instanceof HTMLSelectElement && e.target.id === "promote")
    promotion = e.target.value;
});
document.addEventListener("keydown", (e) => {
  if (
    document.querySelector("dialog[open]") ||
    !(e.target instanceof HTMLElement) ||
    e.target.matches("input,select,textarea")
  )
    return;
  if (e.key.startsWith("Arrow") && document.querySelector(".direction")) {
    e.preventDefault();
    send({ direction: e.key.slice(5).toLowerCase() });
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && shown) {
    shown = false;
    refresh();
  }
});

function board(id: string, v: Data, mine: boolean) {
  const tic = id === "tictactoe",
    go = id === "go9",
    scoring = go && v.phase === "scoring",
    chess = ["chess", "checkers"].includes(id);
  const data = tic ? v.board : v.board.flat(),
    w = tic ? 3 : v.board[0].length;
  const xy = (i: number) => ({ row: Math.floor(i / w), col: i % w });
  const forced =
    id === "checkers" && mine && v.mustCapture
      ? v.legalMoves[0]?.from
      : undefined;
  const origin = forced ? forced.row * w + forced.col : chosen[0];
  const cells = data
    .map((c: any, i: number) => {
      const { row: r, col } = xy(i);
      const side = go ? (c ? c - 1 : null) : chess ? c?.side : c;
      let sym = tic
        ? c == null
          ? ""
          : c
            ? "O"
            : "X"
        : side == null
          ? ""
          : "●";
      if (chess && c)
        sym =
          id === "checkers"
            ? c.type === "m"
              ? "●"
              : "♛"
            : piece(c.type, c.side);
      if (!chess && !tic && side != null) sym = stone(id, side);
      if (id === "checkers" && c) sym = stone(id, c.side, c.type !== "m");
      if (tic && c != null) sym = roundel(c);
      const valid = (v.legalMoves || []).some((m: any) =>
        chess
          ? (m.from?.row ?? m.fromRow) * w + (m.from?.col ?? m.fromCol) ===
              origin &&
            (m.to?.row ?? m.toRow) === r &&
            (m.to?.col ?? m.toCol) === col
          : m.row === r && m.col === col,
      );
      const dead = v.deadMarks?.some(
        (m: Coord) => m.row === r && m.col === col,
      );
      const cls = [
        "square",
        chess && (r + col) % 2 ? "shade" : "",
        side === 1 && !["chess"].includes(id) ? "lightPiece" : "",
        origin === i ? "selected" : "",
        valid ? "legal" : "",
        dead ? "dead" : "",
      ].join(" ");
      if (id === "chess") {
        if (col === 0) sym += '<small class="rankMark">' + (8 - r) + "</small>";
        if (r === 7)
          sym += '<small class="fileMark">' + "abcdefgh"[col] + "</small>";
      }
      const desc = `Row ${r + 1}, column ${col + 1} ${c?.type ? c.type : side == null ? "empty" : "seat " + (side + 1)}`;
      return pick(
        sym,
        () => {
          if (chess) {
            if (side === v.currentPlayer) {
              toggle(i, true);
              return;
            }
            if (origin != null)
              send({
                from: xy(origin),
                to: xy(i),
                promote: promotion,
              });
          } else
            send(
              tic
                ? { cell: i }
                : scoring
                  ? { type: "mark", row: r, col }
                  : { row: r, col },
            );
        },
        cls,
        (!mine && !scoring) || (!!forced && !valid),
        desc,
      );
    })
    .join("");
  let controls = "";
  if (id === "chess" && v.winner == null)
    controls = `<label>Promote to <select id="promote">${Object.entries({
      q: "Queen",
      r: "Rook",
      b: "Bishop",
      n: "Knight",
    })
      .map(
        ([value, label]) =>
          `<option value="${value}" ${promotion === value ? "selected" : ""}>${label}</option>`,
      )
      .join("")}</select></label>`;
  if (go && v.winner == null)
    controls = scoring
      ? line("Mark dead groups, then accept the score.") +
        row(
          move("Accept", { type: "accept" }) +
            move("Resume", { type: "resume" }, "soft"),
        )
      : row(move("Pass", { pass: true }, "soft", !mine));
  if (id === "reversi" && v.winner == null)
    controls = row(
      move("Pass", { pass: true }, "soft", !mine || !!v.legalMoves?.length),
    );
  return (
    grid(w, cells, (tic ? "tic " : chess ? "checkered " : "stones ") + id) +
    controls
  );
}

function games(s: State, v: Data, who: (i: number) => string) {
  const id = s.game,
    p = s.you,
    n = Math.min(s.seats.length, catalog.find((g) => g.id === id)!.max),
    turn = s.round.turn,
    mine = turn === p;
  const hand = v.myHand || v.hand || [],
    selected = chosen.map((i) => hand[i]?.id);
  const take = (name: string, data: Data) => move(name, data, "primary", !mine);
  const targets = (fn: (i: number) => Data, ok = (i: number) => p !== i) =>
    row(many(n, (i) => (ok(i) ? move(who(i), fn(i), "soft") : "")));
  const stats = (vals: number[], suffix = "") =>
    row(
      many(
        n,
        (i) => `<span class="stat">${who(i)} · ${vals[i]}${suffix}</span>`,
      ),
    );
  const secret = (word: string) =>
    pick(
      shown ? esc(word) : "Reveal privately",
      () => {
        shown = !shown;
        refresh();
      },
      shown ? "primary" : "soft",
    );
  const digits = (to: number, fn: (i: number) => Data) =>
    row(many(to, (i) => move(String(i + 1), fn(i + 1), "soft")));
  const cardPlay = () =>
    pick(
      "Play selected",
      () => send({ cards: selected }),
      "primary",
      !chosen.length || !mine,
    );
  const drawing = () =>
    `<svg viewBox="0 0 600 360" class="pad" id="${mine ? "ink" : "art"}" aria-label="Drawing board">${v.ink.map((a: number[], i: number) => `<polyline stroke="${inks[v.inks[i]]}" points="${a.join(" ")}"/>`).join("")}</svg>`;
  switch (id) {
    case "tictactoe":
    case "gomoku":

    case "chess":
    case "checkers":
    case "connect4":
    case "reversi":
    case "go9":
      return board(id, v, mine);
    case "numberbomb":
      return (
        `<div class="bombGauge"><i style="left:${v.low}%;width:${v.high - v.low}%"></i></div>` +
        heading(v.low + " – " + v.high) +
        line(esc(v.messages.at(-1)?.text || "Avoid the hidden number.")) +
        row(
          field("guess", Math.floor((v.low + v.high) / 2), v.low, v.high) +
            pick(
              "Guess",
              () => send({ guess: num("guess") }),
              "primary",
              !mine,
            ),
        ) +
        stats(v.lives, " lives")
      );
    case "oldmaid":
      return (
        heading("Your hand") +
        rack(hand) +
        line("Draw from " + who(v.target)) +
        row(
          many(v.handSizes[v.target], (i) =>
            move(
              face(null, id),
              { cardIndex: i },
              "selectcard",
              !mine,
              "Draw card " + (i + 1),
            ),
          ),
        )
      );
    case "hearts":
      return (
        stats(v.scores, " pts") +
        line(
          v.phase === "passing"
            ? "Pass three cards · " + v.passDirection
            : "Current trick",
        ) +
        rack(v.currentTrick.map((t: Data) => t.card)) +
        rack(hand, id, true, v.phase !== "passing") +
        (v.phase === "passing"
          ? v.passSubmitted.includes(p)
            ? line("Waiting for the others")
            : move(
                "Pass three",
                { cards: selected },
                "primary",
                chosen.length !== 3,
              )
          : move(
              "Play",
              { card: selected[0] },
              "primary",
              !mine || !chosen.length,
            ))
      );
    case "bigtwo":
    case "paodekuai":
    case "doudizhu":
    case "guandan": {
      if (v.phase === "roundEnd")
        return (
          heading("Hand complete") + move("Next hand", { action: "next_round" })
        );
      if (v.phase === "continue_vote")
        return row(
          move("Continue", { action: "continue_vote", vote: "yes" }) +
            move("Finish", { action: "continue_vote", vote: "no" }),
        );
      if (v.phase === "bidding")
        return (
          heading("Bid for landlord · " + v.currentBid) +
          rack(hand) +
          row(
            many(4, (k) =>
              move(
                k ? String(k) : "Pass",
                { score: k },
                "soft",
                !mine || (k > 0 && k <= v.currentBid),
              ),
            ),
          )
        );
      let hint = v.lastPlay
        ? who(v.lastPlay.player) + " played"
        : "Lead a combination";
      if (v.landlord != null) hint += " · Landlord " + who(v.landlord);
      if (v.levelRank) hint += " · Level " + esc(v.levelRank);
      if (v.firstCard) hint += " · Include " + esc(v.firstCard);
      return (
        line(hint) +
        rack(v.lastPlay?.cards || []) +
        stats(v.handSizes, " left") +
        rack(hand, id, true) +
        row(
          v.phase === "returnTribute"
            ? move(
                "Return tribute",
                { returnCard: selected[0] },
                "primary",
                chosen.length !== 1,
              )
            : cardPlay() +
                move("Pass", { cards: [] }, "soft", !mine || !v.lastPlay),
        )
      );
    }
    case "mahjong-sichuan":
    case "mahjong-cantonese": {
      const t = hand[chosen[0]],
        claim = v.phase === "claim",
        tile = v.claim?.tile || v.lastDiscard?.tile || v.lastDiscard;
      const melds = v.melds
        .map((ms: Data[], i: number) =>
          ms.length
            ? line(
                who(i) +
                  " · " +
                  ms.map((m) => m.tiles.map(tileName).join(" ")).join(" / "),
              )
            : "",
        )
        .join("");
      const buttons =
        v.phase === "void"
          ? ["wan", "tong", "tiao"]
              .map((suit) =>
                take("Avoid " + nLabel[suit], { type: "void", suit }),
              )
              .join("")
          : claim
            ? [
                "pass",
                "win",
                "pung",
                "kong",
                ...(id === "mahjong-cantonese" ? ["chow"] : []),
              ]
                .map((type) => take(type, { type, tiles: selected }))
                .join("")
            : move(
                "Discard",
                { type: "discard", tileId: t?.id },
                "primary",
                !t || !mine,
              ) +
              take("Win", { type: "win" }) +
              move(
                "Kong",
                { type: "selfkong", suit: t?.k, num: t?.n },
                "soft",
                !mine || !t,
              ) +
              move(
                "Add kong",
                { type: "addkong", suit: t?.k, num: t?.n },
                "soft",
                !mine || !t,
              );
      return (
        line(
          "Wall · " +
            (v.wall ?? v.deckCount) +
            (v.voidSuit?.[p] ? " · Avoid " + nLabel[v.voidSuit[p]] : ""),
        ) +
        melds +
        heading(
          (claim ? "Claim · " : "Last discard · ") + (tileName(tile) || "—"),
        ) +
        rack(hand, id, true, !claim) +
        row(buttons) +
        v.discards
          .map((d: Tile[], i: number) =>
            d.length ? line(who(i) + " · " + d.map(tileName).join(", ")) : "",
          )
          .join("")
      );
    }
    case "texas":
      return (
        chipStack(v.pot) +
        heading(esc(v.phase) + " · Pot " + v.pot) +
        rack(v.communityCards) +
        line(
          "Your cards · " +
            v.chips[p] +
            " chips · " +
            (v.currentBet - v.bets[p]) +
            " to call",
        ) +
        rack(v.holeCards) +
        row(
          ["check", "call", "fold", "all_in"]
            .map((action) =>
              move(
                action.replace("_", " "),
                { action },
                "soft",
                !mine ||
                  (action === "check" && v.currentBet > v.bets[p]) ||
                  (action === "call" && v.currentBet === v.bets[p]),
              ),
            )
            .join(""),
        ) +
        row(
          field(
            "amount",
            v.currentBet + v.lastRaise,
            1,
            v.chips[p] + v.bets[p],
          ) +
            pick(
              "Raise",
              () => send({ action: "raise", amount: num("amount") }),
              "primary",
              !mine,
            ),
        ) +
        stats(v.chips, " chips")
      );
    case "blackjack":
      return (
        line(
          "Hand " +
            v.round +
            " / " +
            v.totalRounds +
            " · Dealer " +
            v.dealerLabel,
        ) +
        rack(v.dealerHand) +
        stats(v.chips, " chips") +
        chipStack(v.bets[p]) +
        heading("Your total · " + v.handTotals[p].total) +
        rack(v.hands[p]) +
        row(
          v.phase === "bet"
            ? v.bets[p]
              ? line("Bet placed · " + v.bets[p])
              : [10, 25, 50, 100, 200, "all"]
                  .map((amount) =>
                    move("Bet " + amount, { type: "bet", amount }, "soft"),
                  )
                  .join("")
            : v.phase === "settle"
              ? move("Next hand", { type: "next" })
              : ["hit", "stand", "double"]
                  .map((type) => take(type, { type }))
                  .join(""),
        )
      );
    case "liarsdice":
      return (
        heading("Your roll") +
        row(v.dice[p].map((d: number) => pipDie(d)).join("")) +
        stats(v.diceCounts, " dice") +
        (v.phase === "reveal"
          ? line(
              who(v.lastReveal.loser) +
                " lost one die. Count · " +
                v.lastReveal.count,
            )
          : line(
              v.currentBid
                ? "Bid · " + v.currentBid.qty + " × " + v.currentBid.face
                : "Make an opening bid",
            ) +
            row(
              field("quantity", 1, 1, 60) +
                field("face", 2, 1, 6) +
                pick(
                  "Bid",
                  () =>
                    send({
                      type: "bid",
                      qty: num("quantity"),
                      face: num("face"),
                    }),
                  "primary",
                  !mine,
                ) +
                move(
                  "Challenge",
                  { type: "challenge" },
                  "soft",
                  !mine || !v.currentBid,
                ),
            ))
      );
    case "sudoku":
      return (
        line(
          v.eliminated
            ? "Out this round"
            : v.lives + " lives · " + v.hints + " hints",
        ) +
        grid(
          9,
          v.board
            .flat()
            .map((c: Data, i: number) =>
              pick(
                c.value || "",
                () => toggle(i, true),
                "square " +
                  (chosen.includes(i)
                    ? "selected"
                    : chosen.length &&
                        (Math.floor(i / 9) === Math.floor(chosen[0] / 9) ||
                          i % 9 === chosen[0] % 9)
                      ? "peer"
                      : "") +
                  (c.given ? " fixed" : ""),
                v.eliminated || !!c.value,
                "Cell " + (i + 1),
              ),
            )
            .join(""),
          "sudoku",
        ) +
        (v.eliminated
          ? ""
          : chosen.length
            ? digits(9, (val) => ({
                val,
                row: Math.floor(chosen[0] / 9),
                col: chosen[0] % 9,
              }))
            : line("Select an empty cell.")) +
        move("Hint", { type: "hint" }, "soft", v.eliminated || !v.hints)
      );
    case "minesweeper":
      return (
        line(
          v.alive[p]
            ? v.cellsRevealed[p] +
                " / " +
                v.safeCells +
                " safe · " +
                v.mineCount +
                " mines"
            : "Out this round",
        ) +
        grid(
          v.cols,
          v.board
            .flat()
            .map((c: Data, i: number) =>
              move(
                c.mine
                  ? "✹"
                  : c.revealed
                    ? c.adjacent || ""
                    : c.flagged
                      ? "⚑"
                      : "",
                {
                  action: flag ? "flag" : "reveal",
                  row: Math.floor(i / v.cols),
                  col: i % v.cols,
                },
                "square " + (c.revealed ? "cleared" : ""),
                !v.alive[p],
                "Cell " + (i + 1),
              ),
            )
            .join(""),
          "mines",
        ) +
        pick(
          flag
            ? "Flag mode · switch to reveal"
            : "Reveal mode · switch to flag",
          () => {
            flag = !flag;
            refresh();
          },
        )
      );
    case "cipher":
      return (
        many(
          n,
          (i) =>
            heading(who(i)) +
            row(
              v.rows[i]
                .map((x: string, k: number) =>
                  pick(
                    String(x),
                    () => send({ target: i, slot: k, guess: num("digit") }),
                    "soft",
                    !mine || p === i || v.open[i][k],
                  ),
                )
                .join(""),
            ),
        ) +
        row("Guess digit " + field("digit", 1, 0, 9)) +
        line("Set a digit, then tap a rival’s hidden tile.")
      );
    case "runs":
      return (
        (v.piles.length
          ? v.piles
              .map((tiles: Data[], i: number) =>
                row(
                  tiles.map((t) => face(t, id)).join("") +
                    move(
                      "Extend",
                      { type: "extend", cards: chosen, target: i },
                      "soft",
                      !mine || chosen.length !== 1,
                    ),
                ),
              )
              .join("")
          : line("Lay a set or run of three or more.")) +
        rack(hand, id, true) +
        row(
          move(
            "Lay tiles",
            { type: "lay", cards: chosen },
            "primary",
            !mine || chosen.length < 3,
          ) +
            move(
              v.remaining ? "Draw · " + v.remaining : "Pass",
              { type: "draw" },
              "soft",
              !mine,
            ),
        )
      );
    case "prism":
      return (
        row(
          face(v.top, id) +
            heading("Match " + shapes[v.suit] + " or " + v.top.rank),
        ) +
        line("Rotation in " + (3 - (v.plays % 3)) + " plays") +
        rack(hand, id, true, true) +
        row(
          move(
            "Discard",
            { card: chosen[0] },
            "primary",
            !mine || !chosen.length,
          ) + move("Draw", { type: "draw" }, "soft", !mine),
        )
      );
    case "realm":
      return (
        stats(v.health, " HP") +
        stats(v.guard, " guard") +
        rack(hand, id, true, true) +
        (chosen.length && mine
          ? hand[chosen[0]].rank % 3 === 1
            ? take("Raise shield", { card: chosen[0] })
            : heading("Choose a rival") +
              targets(
                (target) => ({ target, card: chosen[0] }),
                (i) => i !== p && v.health[i] > 0,
              )
          : line("Select a card to play."))
      );
    case "bluff":
      return (
        heading("Claim · " + ranks[v.rank]) +
        rack(hand, id, true, true) +
        (v.claim != null
          ? line(who(v.claim) + " made a claim") +
            row(
              take("Accept", { type: "accept" }) +
                take("Challenge", { type: "challenge" }),
            )
          : move(
              "Claim " + ranks[v.rank],
              { card: chosen[0] },
              "primary",
              !mine || !chosen.length,
            ))
      );
    case "fuse":
      return (
        heading("Meter · " + v.value) +
        row(
          many(10, (i) => `<i class="fuse ${v.value > i ? "hot" : ""}"></i>`),
        ) +
        stats(v.hearts, " hearts") +
        row(
          take("+1", { add: 1 }) +
            take("+2", { add: 2 }) +
            move("Shield", { type: "shield" }, "soft", !mine || !v.shields[p]),
        )
      );
    case "truth":
      return (
        heading(v.prompt || "Truth or dare?") +
        row(
          (v.prompt
            ? ""
            : take("Truth", { type: "truth" }) +
              take("Dare", { type: "dare" })) +
            move(
              v.prompt ? "Done / Skip" : "Skip",
              { type: "pass" },
              "soft",
              !mine,
            ),
        )
      );
    case "quiz":
      return (
        `<progress aria-label="Quiz progress" max="8" value="${v.step + 1}"></progress>` +
        line("Question " + (v.step + 1) + " of 8") +
        heading(esc(v.q)) +
        (v.ready[p]
          ? line("Answer locked in")
          : row(
              v.options
                .map((a: string, option: number) =>
                  move(esc(a), { option }, "soft"),
                )
                .join(""),
            ))
      );
    case "drawguess":
      return (
        heading(mine ? "Draw · " + esc(v.word) : who(turn) + " is drawing") +
        drawing() +
        (mine
          ? row(
              inks
                .map((c, i) =>
                  pick(
                    `<i style="background:${c}"></i>`,
                    () => {
                      ink = i;
                      refresh();
                    },
                    "paint " + (ink === i ? "using" : ""),
                    false,
                    "Pen " + (i + 1),
                  ),
                )
                .join("") +
                take("Undo", { type: "undo" }) +
                take("Clear", { type: "clear" }) +
                take("Skip", { type: "skip" }),
            )
          : textAnswer("Your guess", "guess", "Guess", turn))
      );
    case "undercover":
      return (
        (v.clues || [])
          .map((c: string, i: number) =>
            c ? line(who(i) + " · " + esc(c)) : "",
          )
          .join("") +
        (v.phase === "secret"
          ? v.ready[p]
            ? line("Waiting for other players")
            : secret(v.word) +
              (shown ? move("Hide & ready", { type: "ready" }) : "")
          : v.phase === "clue"
            ? line("Give one clue aloud.") +
              take("Clue given", { type: "clue" })
            : v.ready[p]
              ? line("Vote locked in")
              : heading("Who has a different word?") +
                targets((target) => ({ type: "vote", target })))
      );
    case "werewolf": {
      let ui =
        secret(v.myRole) +
        heading(esc(v.phase.replaceAll("_", " "))) +
        row(
          many(
            n,
            (i) =>
              `<span class="stat">${who(i)} ${!v.alive[i] ? "· out" : shown && v.roles[i] ? esc(v.roles[i]) : ""}</span>`,
          ),
        );
      if (shown && v.checks.length)
        ui += line(
          v.checks
            .map(
              (a: Data) => who(a.target) + (a.wolf ? " is a wolf" : " is safe"),
            )
            .join(" · "),
        );
      const alive = (i: number) => v.alive[i];
      if (v.phase === "discuss")
        return (
          ui +
          line("Discuss aloud.") +
          move("Ready to vote", { type: "ready" }, "primary", !v.alive[p])
        );
      if (v.phase === "speech")
        return (
          ui +
          line(who(v.speakers[v.speakerPos]) + " speaks") +
          move(
            "End speech",
            { type: "end_speech" },
            "primary",
            v.speakers[v.speakerPos] !== p,
          )
        );
      if (!v.pending) return ui + line("Waiting for the next phase…");
      if (!shown) return ui + line("Reveal your role to act.");
      if (v.phase === "night_wolf") {
        const type = v.myRole === "wolf" ? "kill" : "check";
        return (
          ui +
          heading(type === "kill" ? "Choose a victim" : "Investigate") +
          targets(
            (target) => ({ type, target }),
            (i) => i !== p && alive(i),
          )
        );
      }
      if (v.phase === "night_witch")
        return (
          ui +
          row(
            (v.knife >= 0
              ? move("Save " + who(v.knife), { type: "witch", save: true })
              : "") + move("Pass", { type: "witch" }),
          ) +
          (v.potions.poison
            ? heading("Poison") +
              targets((poison) => ({ type: "witch", poison }), alive)
            : "")
        );
      if (v.phase === "sheriff_sign")
        return (
          ui +
          row(
            move("Run", { type: "run", run: true }) +
              move("Decline", { type: "run", run: false }),
          )
        );
      const type = v.phase === "hunter" ? "shoot" : v.phase;
      return (
        ui +
        targets(
          (target) => ({ type, target }),
          (i) => (type === "vote" ? v.voteCandidates.includes(i) : alive(i)),
        ) +
        move("Abstain", { type, target: -1 })
      );
    }
    case "merge":
      return (
        grid(
          4,
          v.board
            .map(
              (x: number) =>
                `<b class="block" style="background:${x ? colors[Math.log2(x) % 6] : "#eeeeea"}">${x || ""}</b>`,
            )
            .join(""),
          "merge",
        ) + (v.out ? line("Board full") : arrows())
      );
    case "tray":
      return (
        heading("Choose a stack") +
        grid(
          7,
          v.stacks
            .map((a: number[], stack: number) =>
              move(
                a.length
                  ? shapes[a.at(-1)!] + "<small>" + a.length + "</small>"
                  : "",
                { stack },
                "block",
                !a.length || v.out,
              ),
            )
            .join(""),
          "tray",
        ) +
        heading("Tray · " + v.tray.length + " / 7") +
        row(
          v.tray.map((x: number) => `<b class="die">${shapes[x]}</b>`).join(""),
        ) +
        (v.out ? line("Tray full") : "")
      );
    case "orbit":
      return (
        grid(
          6,
          v.board
            .map((a: number, i: number) => {
              const x = i === v.x + v.y * 6 ? v.orb : a;
              return `<b class="block" style="background:${x ? colors[x - 1] : "transparent"}">${shapes[x - 1] || ""}</b>`;
            })
            .join(""),
          "orbit",
        ) + (v.out ? line("Stack full") : arrows(true))
      );
    case "snakebattle":
      return (
        `<svg class="snake" viewBox="0 0 280 200"><defs><pattern id="pixels" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r=".75" fill="#ffffff38"/></pattern></defs><rect width="280" height="200" fill="url(#pixels)"/><circle cx="${v.food.x * 10 + 5}" cy="${v.food.y * 10 + 5}" r="4" fill="#ff5025"/>${v.snakes.map((sn: Data, i: number) => (sn.alive ? sn.body.map((a: Data, k: number) => `<rect x="${a.x * 10 + 0.5}" y="${a.y * 10 + 0.5}" rx="3" width="9" height="9" fill="${colors[i]}"/>${!k ? `<text x="${a.x * 10 + 5}" y="${a.y * 10 + 8}" text-anchor="middle" font-weight="800" font-size="8">${i + 1}</text>` : ""}`).join("") : "")).join("")}</svg>` +
        heading("You · P" + (p + 1)) +
        (v.snakes[p].alive ? arrows() : line("Out this round"))
      );
    case "pool":
    case "snooker": {
      const sn = id === "snooker",
        w = sn ? 1200 : 1000,
        r = sn ? 11 : 14,
        placing = v.phase === "ball_in_hand",
        cue = v.balls.find((b: Data) => b.id === 0);
      replay(id, v.lastShot);
      const nominate =
        v.ballOn === "colour"
          ? '<label>Nominate <select id="nominate">' +
            ["yellow", "green", "brown", "blue", "pink", "black"]
              .map((c) => "<option>" + c + "</option>")
              .join("") +
            "</select></label>"
          : "";
      return (
        (v.lastShot?.foul
          ? line("Foul · " + esc(v.lastShot.foul).replaceAll("_", " "))
          : "") +
        (v.ballOn ? heading("Target · " + esc(v.ballOn)) : "") +
        line(
          placing
            ? sn
              ? "Place the cue ball inside the D."
              : "Place the cue ball on the felt."
            : "Tap to aim or adjust the angle.",
        ) +
        `<svg class="felt" id="${mine ? "felt" : ""}" viewBox="0 0 ${w} ${w / 2}" data-place="${placing}" data-x="${cue.x}" data-y="${cue.y}">
   <path d="M${sn ? 250 : 177} 0v${w / 2}${sn ? "M250 200a100 100 0 0 0 0 200" : ""}" fill="none" stroke="white" stroke-width="2"/>
   ${many(6, (i) => `<circle cx="${((i % 3) * w) / 2}" cy="${i > 2 ? w / 2 : 0}" r="25" fill="#111"/>`)}
   ${v.balls.map((b: Data) => `<g data-ball="${b.id}" style="display:${b.potted ? "none" : ""}" transform="translate(${b.x} ${b.y})"><circle r="${r}" stroke="#111" fill="${!b.id ? "white" : sn ? b.color || b.type : b.id === 8 ? "black" : ["", "#f2c842", "#4274cc", "#ef674a", "#b790ee", "#ff902d", "#62ab72", "#ae5b66", "#111"][((b.id - 1) % 8) + 1]}"/>${!sn && b.id > 8 ? `<path d="M-13-5h26v10h-26z" fill="white"/>` : ""}<circle cx="-4" cy="-6" r="3" fill="#ffffff88"/><text text-anchor="middle" y="5" font-size="14" fill="${b.id === 8 ? "white" : "#121212"}">${sn ? "" : b.id || ""}</text></g>`).join("")}
   <path id="guide" d="M${cue.x} ${cue.y}h350" transform="rotate(${aim} ${cue.x} ${cue.y})" stroke="white" stroke-dasharray="6 5" fill="none" stroke-width="2"/></svg>` +
        (placing
          ? row(
              field("x", sn ? 200 : 150, 10, w - 10) +
                field("y", w / 4, 10, w / 2 - 10) +
                pick(
                  "Place",
                  () => send({ type: "place", x: num("x"), y: num("y") }),
                  "primary",
                  !mine,
                ),
            )
          : row(
              nominate +
                "Angle " +
                field("angle", aim, -180, 180) +
                ' Power <input id="power" aria-label="Power" type="range" min="5" max="100" value="75">' +
                pick(
                  "Shoot",
                  () =>
                    send({
                      type: "shot",
                      nominate: input("nominate"),
                      angle: (num("angle") * Math.PI) / 180,
                      power: num("power") / 100,
                    }),
                  "primary",
                  !mine,
                ),
            )) +
        (v.groups?.[p] ? line("Your group · " + esc(v.groups[p])) : "") +
        (v.scores ? stats(v.scores) : "")
      );
    }
    default:
      return "";
  }
}
function textAnswer(label: string, key: string, action: string, turn: number) {
  return row(
    `<input id="answer" data-turn="${turn}" aria-label="${label}" placeholder="${label}" maxlength="96" autocomplete="off">` +
      pick(action, () => send({ [key]: input("answer") }), "primary"),
  );
}
function result(id: string, v: Data, who: (i: number) => string) {
  const w = v.winner;
  if (id === "blackjack" && w === -2) return "Dealer wins!";
  if ((id === "sudoku" || id === "numberbomb") && w === -2)
    return "Out of lives";
  if (id === "texas" && v.showdownWinners?.length > 1)
    return "Pot shared by " + v.showdownWinners.map(who).join(", ");
  if (id === "oldmaid") return who(v.loser) + " held the last card";
  if (id === "undercover")
    return (
      (w === -3 ? "Group wins!" : "Odd player wins!") +
      line(who(v.odd) + " · " + esc(v.words.join(" / ")))
    );
  if (id === "werewolf") return w === -2 ? "Wolves win!" : "Village wins!";
  if (id === "doudizhu") return w === -2 ? "Landlord wins!" : "Farmers win!";
  if (id === "guandan")
    return w === -2 ? "Seats 1 and 3 win!" : "Seats 2 and 4 win!";
  if (id === "mahjong-sichuan" && v.winners?.length)
    return v.winners.map(who).join(", ") + " won";
  if (w === -4) return "Everyone had a turn!";
  if (w === -2) return "Game over";
  return w >= 0 && w != null ? who(w) + " wins!" : "Draw";
}
export function table(
  s: State,
  who: (i: number) => string,
  act: (type: string, m?: Data) => void,
  render: () => void,
) {
  actions = [];
  refresh = render;
  send = (data: Data) => {
    act("move", { data });
  };
  const v = s.round.game,
    turn = s.round.turn,
    finish = s.round.phase === "finished";
  const stamp = [
    s.code,
    s.match,
    s.you,
    s.game,
    s.round.phase,
    turn,
    v.phase,
    v.step,
    v.doneCount,
    JSON.stringify(v.myHand ?? v.hand),
  ].join("|");
  if (prior !== stamp) {
    chosen = [];
    shown = false;
    promotion = "q";
    aim = 0;
    flag = false;
    prior = stamp;
  }
  const g = catalog.find((g) => g.id === s.game)!;
  const score =
    v.scores &&
    Array.isArray(v.scores) &&
    !["pool", "snooker", "reversi"].includes(s.game)
      ? row(
          v.scores
            .map(
              (a: number, i: number) =>
                `<span class="stat">${who(i)} · ${a}</span>`,
            )
            .join(""),
        )
      : "";
  const caption =
    turn >= 0
      ? heading(turn === s.you ? "Your turn" : who(turn) + "’s turn")
      : "";
  const replay =
    s.you === 0
      ? row(
          pick("Play again", () => act("start"), "primary") +
            pick("Change game", () => act("lobby")),
        )
      : line("Waiting for host");
  if (["mafia", "signal100", "pulsegrid", "lasttrain"].includes(s.game))
    return roomPlay(s, who, pick, send, replay);
  if (s.game === "fleet") return fleet(s, who, pick, send, refresh, replay);
  if (s.game === "city") return harbor(s, who, pick, send, refresh, replay);
  if (s.game === "teamchess" || s.game === "superludo") {
    const winner = v.winner;
    const summary = !finish
      ? ""
      : winner === -1
        ? "Draw"
        : s.game === "teamchess"
          ? who(winner) + " & " + who(winner + 2) + " win!"
          : who(winner) + " wins!";
    return (
      (finish ? heading(summary) : caption) +
      (v.note ? line(esc(v.note)) : "") +
      four(s.game, v, s.you, who, pick, send, chosen, toggle) +
      (finish ? replay : "")
    );
  }
  const lastBoard = [
    "tictactoe",
    "chess",

    "checkers",
    "connect4",
    "go9",
    "gomoku",
    "reversi",
  ].includes(s.game)
    ? () => board(s.game, v, false)
    : () => `<div class="miniArt">${cover(g.id, g.art)}</div>`;
  if (finish) {
    const detail =
      s.game === "texas"
        ? rack(v.communityCards) +
          v.showdownHands
            .map((h: Data) => line(who(h.player)) + rack(h.cards))
            .join("")
        : s.game === "blackjack"
          ? line("Dealer · " + v.dealerLabel) +
            rack(v.dealerHand) +
            line("Your total · " + v.handTotals[s.you].total) +
            rack(v.hands[s.you]) +
            row(
              v.chips
                .map(
                  (chips: number, i: number) =>
                    `<span class="stat">${who(i)} · ${chips} chips</span>`,
                )
                .join(""),
            )
          : s.game === "werewolf"
            ? row(
                v.roles
                  .map(
                    (role: string, i: number) =>
                      '<span class="stat">' +
                      who(i) +
                      " · " +
                      esc(role) +
                      "</span>",
                  )
                  .join(""),
              )
            : lastBoard();
    return (
      heading(result(s.game, v, who)) +
      detail +
      score +
      (v.note ? line(esc(v.note)) : "") +
      replay
    );
  }
  return (
    caption +
    (v.note ? line(esc(v.note)) : "") +
    games(s, v, who) +
    (![
      "city",
      "fleet",
      "realm",
      "prism",
      "runs",
      "truth",
      "fuse",
      "hearts",
    ].includes(s.game)
      ? score
      : "")
  );
}

function xy(svg: SVGSVGElement, e: PointerEvent) {
  const b = svg.getBoundingClientRect();
  return [
    Math.round(((e.clientX - b.x) / b.width) * svg.viewBox.baseVal.width),
    Math.round(((e.clientY - b.y) / b.height) * svg.viewBox.baseVal.height),
  ];
}
document.addEventListener("pointerdown", (e) => {
  const el = (e.target as Element).closest<SVGSVGElement>("#felt,#ink");
  if (!el) return;
  const [x, y] = xy(el, e);
  if (el.id === "felt") {
    if (el.dataset.place === "true") {
      send({ type: "place", x, y });
      return;
    }
    aim =
      Math.round(
        ((Math.atan2(y - Number(el.dataset.y), x - Number(el.dataset.x)) *
          180) /
          Math.PI) *
          10,
      ) / 10;
    const angle = document.getElementById("angle") as HTMLInputElement;
    angle.value = String(aim);
    angle.dispatchEvent(new Event("input", { bubbles: true }));
    return;
  }
  el.setPointerCapture(e.pointerId);
  const path = [x, y],
    stroke = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
  stroke.setAttribute("stroke", inks[ink]);
  el.append(stroke);
  el.onpointermove = (event) => {
    const [a, b] = xy(el, event);
    if (a < 0 || b < 0 || a > 600 || b > 360 || path.length >= 240) return;
    path.push(a, b);
    stroke.setAttribute("points", path.join(" "));
  };
  el.onpointerup = () => {
    el.onpointermove = null;
    el.onpointerup = null;
    // A single SVG point has no stroke. A zero-length round stroke draws a dot.
    if (path.length === 2) path.push(x, y);
    send({ type: "stroke", path, ink });
  };
});
document.addEventListener("input", (e) => {
  if ((e.target as Element).id !== "angle") return;
  const b = document.getElementById("felt");
  if (b)
    document
      .getElementById("guide")
      ?.setAttribute(
        "transform",
        `rotate(${num("angle")} ${b.dataset.x} ${b.dataset.y})`,
      );
});
let swipe: { x: number; y: number; id: number } | undefined;
document.addEventListener("pointerdown", (e) => {
  if (
    (e.target as Element).closest(".merge,.snake,.orbit") &&
    document.querySelector(".direction")
  )
    swipe = { x: e.clientX, y: e.clientY, id: e.pointerId };
});
document.addEventListener("pointercancel", () => (swipe = undefined));
document.addEventListener("pointerup", (e) => {
  if (!swipe || e.pointerId !== swipe.id) return;
  const x = e.clientX - swipe.x,
    y = e.clientY - swipe.y;
  swipe = undefined;
  if (Math.max(Math.abs(x), Math.abs(y)) < 18) return;
  const d =
    Math.abs(x) > Math.abs(y)
      ? x > 0
        ? "right"
        : "left"
      : y > 0
        ? "down"
        : "up";
  document
    .querySelector<HTMLButtonElement>('.direction[aria-label="' + d + '"]')
    ?.click();
});
document.addEventListener("keydown", (e) => {
  if (
    e.key === "Enter" &&
    !e.isComposing &&
    (e.target as Element)?.id === "answer"
  ) {
    e.preventDefault();
    (e.target as HTMLInputElement).parentElement
      ?.querySelector("button")
      ?.click();
  }
});
