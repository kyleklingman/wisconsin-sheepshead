const E = require("./engine.js"),
  assert = require("node:assert/strict");
const { view, choose, deal, random, legal, score, deck, seats, sum } = E;
function regression() {
  const g = deal(98);
  g.picker = 1;
  g.call = "AH";
  g.table = [
    { p: 2, c: "QC" },
    { p: 3, c: "JS" },
    { p: 4, c: "9D" },
    { p: 0, c: "JD" },
  ];
  assert.deepEqual(legal(g, ["7H", "AC"], 1), ["AC"]);
  assert.deepEqual(legal(g, ["AH", "AC"], 3), ["AC"]);
  g.table = [{ p: 1, c: "7H" }];
  assert.deepEqual(legal(g, ["TH", "AH"], 2), ["AH"]);
  g.under = "QC";
  assert.deepEqual(legal(g, ["QC", "AD"], 1), ["QC"]);
  assert.equal(E.winner([...g.table, { down: true, c: "QC", p: 3 }]).p, 1);
  assert.deepEqual(E.calls(["AC", "AS", "AH"], []), ["TC", "TS", "TH"]);
  assert(!E.calls(["7H", "7C"], ["AH"]).includes("AH"));
  for (let [pp, m] of [
    [30, -4],
    [31, -2],
    [60, -2],
    [61, 1],
    [90, 1],
    [91, 2],
  ]) {
    g.count[1] = 2;
    g.taken[1] = pp;
    assert.equal(score(g).d[1], 4 * m);
  }
  g.count[1] = 6;
  assert.equal(score(g).d[1], 12);
  const j = deal(4, 4, { jack: true, cracking: true });
  E.bid(j, true);
  E.bury(j, j.hands[0].slice(0, 2));
  E.raise(j, true);
  E.raise(j, true);
  assert.equal(j.stake, 4);
  assert.equal(j.phase, "play");
  const d = deal(8, 0, { double: true });
  for (let i = 0; i < 5; i++) E.bid(d, false);
  assert.equal(d.phase, "redeal");
  // Last seat, defenders know each other. Move the top trump to the picker.
  for (const friendly of [true, false]) {
    const s = deal(88);
    s.picker = friendly ? 2 : 1;
    s.turn = 0;
    s.call = "AH";
    s.shown = 3;
    s.table = ["QC", "7D", "8D", "KD"].map((c, i) => ({ p: i + 1, c }));
    s.hands[0] = ["AC", "7C", "8C", "9C", "KS", "7S"];
    s.hands.slice(1).forEach((h) => h.pop());
    s.history = [];
    s.call = "";
    s.shown = -1;
    const v = view(s);
    [s.hands[1], s.hands[2]] = [s.hands[2], s.hands[1]];
    assert.deepEqual(v, view(s));
    for (const level of [1, 2]) {
      const x = choose(v, level, random(19));
      assert.deepEqual(x, choose(view(s), level, random(19)));
      assert.equal(E.points(x.c), friendly ? 11 : 0);
    }
  }
}
regression();
const [num = 100000, bench = -1, offset = 0, budget = 96] = process.argv
  .slice(2)
  .map(Number);
let hands = 0,
  leasters = 0,
  solo = 0,
  under = 0,
  doubles = 0,
  net = 0,
  win = 0,
  miss = 0,
  search = 0,
  sq = 0;
for (let i = offset; i < offset + num; i++) {
  let matched = 0;
  for (let seat = 0; seat < (bench < 0 ? 1 : 5); seat++) {
    const r = random(i * 9981 + 37),
      simulation = random(i * 271 + 23),
      rules = {
        jack: !!(i & 1),
        double: bench < 0 && !!(i & 2),
        single: !!(i & 4),
        cracking: true,
        open: !!(i & 8),
      };
    let g = deal(Math.imul(i + 98, 0x9e3779b1), i % 5, rules),
      steps = 0;
    while (g.phase !== "end") {
      assert(++steps < 150);
      const p = g.turn,
        h = g.hands[p],
        l = bench < 0 ? (i % 3 === 0 ? 0 : 1) : p === seat ? 2 : bench;
      switch (g.phase) {
        case "bid":
          E.bid(
            g,
            bench < 0 && i % 11 === 0
              ? false
              : E.picking(h, l, g.passes, rules),
          );
          break;
        case "redeal":
          doubles++;
          g = deal(
            Math.floor(r() * 1e9),
            (g.dealer + 1) % 5,
            { ...rules, double: false },
            2,
          );
          break;
        case "bury":
          E.bury(g, E.discard(h, l, rules));
          break;
        case "call": {
          const c = E.calling(h, g.buried, l);
          if (c.startsWith("?")) under++;
          E.contract(g, c.replace("?", ""), c.startsWith("?") ? h.at(-1) : "");
          break;
        }
        case "re":
        case "crack":
          E.raise(g, E.strength(h) > (g.phase === "re" ? 11 : 10));
          break;
        case "play": {
          const v = view(g),
            x = choose(v, l, l === 2 ? simulation : r, budget);
          if (l === 2 && legal(g, h, p).length > 1) {
            search++;
            if (!x.n) miss++;
          }
          assert(h.includes(x.c));
          const lead = E.lead(g.table);
          if (
            lead &&
            h.some((c) => E.suit(c) === lead && c !== g.under) &&
            x.c !== g.under
          )
            assert.equal(E.suit(x.c), lead);
          if (
            !rules.jack &&
            g.call &&
            g.shown < 0 &&
            h.includes(g.call) &&
            lead === E.suit(g.call)
          )
            assert.equal(x.c, g.call);
          E.play(g, x.c);
          break;
        }
      }
    }
    const cards = g.history
      .flat()
      .map((x) => x.c)
      .concat(g.picker < 0 ? g.blind : g.buried);
    assert.equal(g.history.length, 6);
    assert.equal(new Set(cards).size, 32);
    assert.equal(sum(cards), 120);
    assert.equal(
      g.result.v.reduce((a, b) => a + b),
      120,
    );
    assert.equal(
      g.result.d.reduce((a, b) => a + b),
      0,
    );
    assert(g.hands.every((h) => h.length === 0));
    if (g.picker < 0) leasters++;
    else {
      if (g.partner < 0) solo++;
      assert.equal(g.result.d[g.picker] > 0, g.result.pp >= 61);
    }
    hands++;
    matched += g.result.d[seat];
    win += +(g.result.d[seat] > 0);
  }
  net += matched;
  sq += matched ** 2;
}
console.log({
  hands,
  leasters,
  solo,
  under,
  doubles,
  net,
  win,
  miss,
  search,
  sq,
});

// Table variations and information boundaries
{
  const s = deal(782);
  s.count = [1, 0, 1, 2, 2];
  s.taken = [0, 0, 10, 35, 54];
  s.turn = 4;
  s.blind = ["AC", "TC"];
  assert.deepEqual(score(s).d, [4, -1, -1, -1, -1]);
  s.taken[2] = 0;
  assert.deepEqual(score(s).d, [0, 0, 0, 0, 0]);
  s.picker = 0;
  s.partner = 1;
  s.count = [0, 0, 1, 3, 2];
  s.taken = [0, 0, 12, 42, 45];
  s.buried = s.blind;
  assert.deepEqual(score(s).d, [-12, -6, 6, 6, 6]);
  s.rules.single = true;
  assert.deepEqual(score(s).d, [-6, -3, 3, 3, 3]);
  s.phase = "play";
  s.call = "AH";
  s.wasUnder = true;
  s.table = [
    { p: 1, c: "AH" },
    { p: 2, c: "7D" },
    { p: 3, c: "TH" },
    { p: 4, c: "KH" },
    { p: 0, c: "QC", down: true, lead: "H" },
  ];
  assert.equal(E.winner(s.table).p, 2);
  s.history = [s.table];
  s.table = [];
  s.turn = 3;
  const before = view(s);
  s.history[0][4].c = "AD";
  assert.deepEqual(view(s), before);
  s.turn = 2;
  assert.equal(view(s).history[0][4].c, "AD");
}
{
  const s = deal(99, 0, { cracking: true, jack: true });
  s.turn = 0;
  E.bid(s, true);
  E.bury(s, s.hands[0].slice(-2));
  assert.equal(s.phase, "play");
  const h = deal(35);
  h.call = "AC";
  h.picker = 0;
  h.turn = 1;
  h.table = [{ p: 0, c: "9C" }];
  h.hands[1] = ["AC", "7C", "8C"];
  assert.deepEqual(legal(h, h.hands[1], 1), ["AC"]);
  h.table = [];
  assert.deepEqual(legal(h, h.hands[1], 1), ["AC"]);
}
