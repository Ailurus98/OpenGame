const pairs = [
  "Train|Tram",
  "Coffee|Tea",
  "Glacier|Iceberg",
  "Radio|Podcast",
  "Canyon|Valley",
  "Candle|Lantern",
  "Muffin|Cupcake",
  "Comet|Meteor",
  "Violin|Cello",
  "River|Canal",
  "Slipper|Sandal",
  "Frog|Toad",
  "Pond|Lake",
  "Suitcase|Backpack",
  "Noodle|Spaghetti",
];
const sketch =
  "rocket bicycle apple ship ladder camera snake cactus piano castle dinosaur lighthouse volcano windmill helicopter octopus pizza airplane elephant turtle umbrella watermelon snowman guitar rainbow crown clock scissors snail sunflower".split(
    " ",
  );
const truth = [
  "What is your strangest snack combination?",
  "Which song do you know by heart?",
  "What would you teach a class about?",
  "What was your funniest typo?",
  "Which chore do you secretly enjoy?",
  "What harmless habit makes you laugh?",
  "What is your most useless talent?",
  "What did you believe as a child?",
  "Where would you spend a free weekend?",
  "What is your dream invention?",
  "What is the last thing you learned?",
  "Which animal matches your mood?",
];
const dare = [
  "Describe a potato like a luxury car.",
  "Mime a sport until someone guesses it.",
  "Recite a weather report for the moon.",
  "Draw a cat with your eyes closed.",
  "Imitate a kitchen appliance.",
  "Speak like a robot for ten seconds.",
  "Perform a silent guitar solo.",
  "Make up a slogan for your shoes.",
  "Tell a story in exactly five words.",
  "Invent a handshake.",
  "Hum a tune for someone to guess.",
  "Name five blue things in ten seconds.",
];
const questions = [
  "Which planet is called the red planet?|Mars|Venus|Mercury|Saturn",
  "How many sides does a dodecagon have?|12|10|14|16",
  "What is the capital of Kenya?|Nairobi|Accra|Lagos|Dakar",
  "Which element has the symbol Fe?|Iron|Lead|Fluorine|Tin",
  "Which number is prime?|29|21|39|51",
  "Which instrument has a reed?|Clarinet|Trumpet|Violin|Flute",
  "How many seconds are in an hour?|3600|600|6000|360",
  "Which animal is a mammal?|Whale|Shark|Trout|Penguin",
  "Which number is binary 1010 in decimal?|10|8|12|6",
  "What is a group of lions called?|Pride|Pack|Flock|Pod",
  "Which color absorbs the most visible light?|Black|White|Yellow|Cyan",
  "What is the square root of 169?|13|14|12|17",
  "Who wrote Pride and Prejudice?|Jane Austen|Emily Brontë|Mark Twain|Charles Dickens",
  "Which gas makes up most of Earth’s atmosphere?|Nitrogen|Oxygen|Argon|Hydrogen",
  "Which is the largest ocean?|Pacific|Atlantic|Indian|Arctic",
  "What is the capital of Japan?|Tokyo|Seoul|Osaka|Kyoto",
];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
function mix(a) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}
function partyDeal(s, id, n) {
  s.party = true;
  s.answers = s.scores.map(() => null);
  if (id === "undercover") {
    s.turn = -1;
    s.phase = "secret";
    s.words = mix(pick(pairs).split("|"));
    s.odd = Math.floor(Math.random() * n);
  }
  if (id === "drawguess") {
    s.ink = [];
    s.inks = [];
    s.words = mix(sketch);
    if (s.bots)
      for (const j of s.bots) s.words[j] = pick(module.exports.botSketch);
  }
  if (id === "quiz") {
    s.turn = -1;
    s.questions = mix(questions)
      .slice(0, 8)
      .map((line) => {
        const [q, ...a] = line.split("|");
        return { q, options: mix(a), answer: a[0] };
      });
  }
}
function partyMove(s, id, p, m, score) {
  const { type } = m;
  if (id === "undercover") {
    if (s.phase === "clue") {
      if (type !== "clue" || p !== s.turn) return "turn";
      if (s.bots?.includes(p)) {
        s.clues ||= [];
        const w = s.words[Number(p === s.odd)];
        s.clues[p] = p % 2 ? "Starts with " + w[0] : w.length + " letters";
      }
      if (++s.turn === s.n) {
        s.turn = -1;
        s.phase = "vote";
        s.answers.fill(null);
      }
    } else {
      if (s.answers[p] !== null) return "played";
      if (type === "ready" && s.phase === "secret") s.answers[p] = true;
      else if (
        type === "vote" &&
        s.phase === "vote" &&
        Number.isInteger(m.target) &&
        m.target >= 0 &&
        m.target < s.n &&
        m.target !== p
      )
        s.answers[p] = m.target;
      else return "move";
      if (!s.answers.includes(null)) {
        if (s.phase === "secret") {
          s.phase = "clue";
          s.turn = 0;
        } else {
          s.answers.forEach((i) => s.scores[i]++);
          s.winner = s.scores.every(
            (v, i) => i === s.odd || v < s.scores[s.odd],
          )
            ? -3
            : s.odd;
        }
      }
    }
  } else if (id === "drawguess") {
    if (p === s.turn) {
      if (type === "undo") {
        s.ink.pop();
        s.inks.pop();
        return;
      }
      if (type === "clear") {
        s.ink = [];
        s.inks = [];
        return;
      }
      if (type === "stroke") {
        if (
          s.ink.length >= 160 ||
          !Array.isArray(m.path) ||
          m.path.length < 2 ||
          m.path.length > 240 ||
          m.path.length % 2 ||
          !m.path.every((v) => Number.isInteger(v) && v >= 0 && v <= 600)
        )
          return "move";
        s.ink.push(m.path);
        s.inks.push(
          Number.isInteger(m.ink) && m.ink >= 0 && m.ink < 6 ? m.ink : 0,
        );
        return;
      }
      if (type !== "skip") return "move";
    } else {
      if (
        typeof m.guess !== "string" ||
        m.guess.trim().toLowerCase() !== s.words[s.turn]
      )
        return "miss";
      s.scores[p] += 2;
      s.scores[s.turn]++;
    }
    s.note = "Last drawing · " + s.words[s.turn];
    if (++s.turn === s.n) {
      score(s);
      s.turn = -1;
    }
    s.ink = [];
    s.inks = [];
  } else if (id === "truth") {
    if (p !== s.turn) return "turn";
    if (type === "pass") {
      s.prompt = null;
      s.turn = (s.turn + 1) % s.n;
      if (++s.step === s.n * 2) s.winner = -4;
    } else if (["truth", "dare"].includes(type) && !s.prompt)
      s.prompt = pick(type === "truth" ? truth : dare);
    else return "move";
  } else {
    if (s.answers[p] !== null) return "played";
    const q = s.questions[s.step];
    if (!Number.isInteger(m.option) || !q.options[m.option]) return "move";
    s.answers[p] = m.option;
    if (!s.answers.includes(null)) {
      s.answers.forEach((a, i) => {
        if (q.options[a] === q.answer) s.scores[i]++;
      });
      s.note = "Answer · " + q.answer;
      if (++s.step === s.questions.length) score(s);
      s.answers.fill(null);
    }
  }
}
function partyView(s, id, p) {
  const v = {
    phase: s.phase,
    clues: s.clues,
    ready: s.answers.map((a) => a !== null),
    prompt: s.prompt,
  };
  if (id === "quiz" && s.winner === null) {
    const { q, options } = s.questions[s.step];
    Object.assign(v, { q, options });
  }
  if (id === "drawguess") {
    v.ink = s.ink;
    v.inks = s.inks;
    if (p === s.turn) v.word = s.words[p];
  }
  if (id === "undercover") {
    if (s.phase === "secret") v.word = s.words[Number(p === s.odd)];
    if (s.winner !== null) {
      v.odd = s.odd;
      v.words = s.words;
    }
  }
  return v;
}
module.exports = { partyDeal, partyMove, partyView };

module.exports.sketch = sketch;
module.exports.botSketch = Object.keys(require("./sketch.cjs"));
