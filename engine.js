const game = (() => {
  const seats = [0, 1, 2, 3, 4],
    suits = ["C", "S", "H"],
    trump = "QC QS QH QD JC JS JH JD AD TD KD 9D 8D 7D".split(" ");
  const deck = trump.concat(
    suits.flatMap((s) => [..."ATK987"].map((r) => r + s)),
  );
  const suit = (c) => (trump.includes(c) ? "X" : c[1]),
    points = (c) => ({ A: 11, T: 10, K: 4, Q: 3, J: 2 })[c[0]] || 0;
  const sum = (a) => a.reduce((s, c) => s + points(c), 0),
    next = (p) => (p + 1) % 5;
  const rank = (c) => 32 - deck.indexOf(c),
    zeros = () => seats.map(() => 0);
  function random(seed) {
    return () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  }
  function shuffle(a, r) {
    a = a.slice();
    for (let i = a.length - 1; i; i--) {
      let j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function deal(seed, dealer = 4, rules = {}, stake = 1) {
    const d = shuffle(deck, random(seed)),
      hands = seats.map(() => []);
    for (let j = 0; j < 2; j++)
      for (let i = 1; i <= 5; i++)
        hands[(dealer + i) % 5].push(...d.splice(0, 3));
    return {
      hands,
      blind: d,
      buried: [],
      dealer,
      rules,
      stake,
      phase: "bid",
      turn: next(dealer),
      picker: -1,
      partner: -1,
      call: "",
      under: "",
      shown: -1,
      crack: -1,
      re: -1,
      history: [],
      table: [],
      taken: zeros(),
      count: zeros(),
      passes: 0,
    };
  }
  function calls(h, b) {
    const all = h.concat(b),
      ten = suits.every((s) => all.includes("A" + s));
    const available = suits
      .map((s) => (ten ? "T" : "A") + s)
      .filter((c) => !all.includes(c));
    const held = (cards, c) => cards.some((x) => suit(x) === suit(c));
    if (available.some((c) => held(all, c)))
      return available.filter((c) => held(h, c));
    return available.map((c) => "?" + c);
  }
  function winner(t) {
    return t.reduce((w, x) =>
      !x.down &&
      (w.down
        ? suit(x.c) === w.lead || suit(x.c) === "X"
        : (suit(x.c) === "X" || suit(x.c) === suit(w.c)) &&
          rank(x.c) > rank(w.c))
        ? x
        : w,
    );
  }
  const lead = (t) => t[0]?.lead || suit(t[0]?.c || "");
  function legal(g, h, p) {
    const t = g.table,
      l = lead(t),
      c = g.call;
    let a = h;
    if (c && !g.rules.jack && g.shown < 0 && h.length > 1) {
      const s = suit(c);
      if (p === g.picker && g.under) {
        if (l === s) return [g.under];
        a = h.filter((x) => x !== g.under);
      } else if (
        p === g.picker &&
        l &&
        l !== s &&
        h.filter((x) => suit(x) === s).length === 1
      )
        a = h.filter((x) => suit(x) !== s);
      if (h.includes(c)) {
        if (l === s) return [c];
        a = h.filter((x) => (l ? x !== c : x === c || suit(x) !== s));
      }
    }
    if (!l) return a;
    const f = a.filter((x) => suit(x) === l);
    return f.length ? f : a;
  }
  function bid(g, yes) {
    if (yes) {
      g.picker = g.turn;
      g.hands[g.turn].push(...g.blind);
      g.phase = "bury";
    } else {
      g.turn = next(g.turn);
      if (++g.passes === 5) g.phase = g.rules.double ? "redeal" : "play";
    }
  }
  function bury(g, b) {
    const h = g.hands[g.picker];
    if (b.length !== 2 || b[0] === b[1] || !b.every((x) => h.includes(x)))
      throw Error("Invalid bury");
    g.buried = b.slice();
    g.hands[g.picker] = h.filter((c) => !b.includes(c));
    g.phase = "call";
    if (g.rules.jack) contract(g, "JD");
  }
  function contract(g, c, under = "") {
    const h = g.hands[g.picker];
    if (
      !g.rules.jack &&
      c &&
      (!calls(h, g.buried).includes((under ? "?" : "") + c) ||
        (under && !h.includes(under)))
    )
      throw Error("Invalid call");
    g.call = c;
    g.under = under;
    g.wasUnder = !!under;
    g.partner = g.hands.findIndex((a, i) => i !== g.picker && a.includes(c));
    g.turn = next(g.picker);
    if (g.rules.cracking) offer(g);
    else start(g);
  }
  function start(g) {
    g.turn = next(g.dealer);
    g.phase = "play";
  }
  function offer(g) {
    while (g.turn !== g.picker && (g.rules.open || g.turn !== next(g.dealer))) {
      if (g.turn !== g.partner) {
        g.phase = "crack";
        return;
      }
      g.turn = next(g.turn);
    }
    start(g);
  }
  function raise(g, yes) {
    if (yes) g.stake *= 2;
    if (g.phase === "crack") {
      if (yes) {
        g.crack = g.turn;
        g.turn = g.picker;
        g.phase = "re";
      } else {
        g.turn = next(g.turn);
        offer(g);
      }
    } else if (!yes && g.turn === g.picker && g.partner >= 0)
      g.turn = g.partner;
    else {
      if (yes) g.re = g.turn;
      start(g);
    }
  }
  function put(g, h, c) {
    const p = g.turn,
      down = p === g.picker && c === g.under;
    h.splice(h.indexOf(c), 1);
    g.table.push(down ? { p, c, down: true, lead: suit(g.call) } : { p, c });
    if (c === g.call) g.shown = p;
    if (down) g.under = "";
    g.turn = next(p);
  }
  function collect(g) {
    const w = winner(g.table).p;
    g.taken[w] += sum(g.table.map((x) => x.c));
    g.count[w]++;
    g.history.push(g.table);
    g.table = [];
    g.turn = w;
  }
  function score(g) {
    const a = g.picker,
      b = g.partner,
      d = zeros(),
      v = g.taken.slice();
    if (a < 0) {
      v[g.turn] += sum(g.blind);
      const low = Math.min(...v.filter((_, i) => g.count[i])),
        w = seats.filter((i) => g.count[i] && v[i] === low);
      if (w.length === 1) {
        d.fill(-g.stake);
        d[w[0]] = 4 * g.stake;
      }
      return { d, v, low, w };
    }
    v[a] += sum(g.buried);
    const pp = v[a] + (v[b] || 0),
      n = g.count[a] + (g.count[b] || 0);
    const unit = n === 0 || n === 6 ? 3 : pp <= 30 || pp >= 91 ? 2 : 1;
    const m = unit * g.stake * (pp >= 61 ? 1 : g.rules.single ? -1 : -2);
    d.fill(-m);
    d[a] = m * (b < 0 ? 4 : 2);
    if (b >= 0) d[b] = m;
    return { d, v, pp, unit };
  }
  function play(g, c) {
    const h = g.hands[g.turn];
    if (!legal(g, h, g.turn).includes(c)) throw Error("Illegal play " + c);
    put(g, h, c);
    if (g.table.length === 5) {
      collect(g);
      if (g.history.length === 6) {
        g.phase = "end";
        g.result = score(g);
      }
    }
  }
  // The decision boundary. No deal seed, opponent hands, partner ID or hidden points.
  function view(g) {
    const {
      turn: p,
      picker,
      call,
      rules,
      stake,
      shown,
      crack,
      re,
      passes,
      dealer,
      phase,
      wasUnder,
    } = g;
    const v = {
      turn: p,
      picker,
      call,
      rules: { ...rules },
      stake,
      shown,
      crack,
      re,
      passes,
      dealer,
      phase,
      wasUnder,
      hand: g.hands[p].slice(),
      buried: p === picker ? g.buried.slice() : [],
      under: p === picker ? g.under : "",
      count: g.count.slice(),
      taken: zeros(),
      sizes: g.hands.map((h) => h.length),
      voids: seats.map(() => []),
    };
    function mask(t) {
      const w = t.length === 5 ? winner(t).p : -1;
      return t.map((x) => {
        if (!x.down && suit(x.c) !== lead(t)) v.voids[x.p].push(lead(t));
        if (x.down && p !== picker && p !== w) {
          v.masked = w;
          return { ...x, c: "??" };
        }
        if (w >= 0) v.taken[w] += points(x.c);
        return { ...x };
      });
    }
    v.history = g.history.map(mask);
    v.table = mask(g.table);
    return v;
  }
  const best = (a, f) => {
    let high = -Infinity,
      out;
    for (const c of a) {
      let x = f(c);
      if (x > high) {
        out = c;
        high = x;
      }
    }
    return out;
  };
  const weight = (c) => (suit(c) === "X" ? rank(c) - 18 : 0);
  const strength = (h) =>
    h.reduce(
      (n, c) =>
        n + (weight(c) ? 0.65 + weight(c) ** 2 / 61 : c[0] === "A" ? 1.25 : 0),
      0,
    );
  function picking(h, level, passes, rules) {
    if (!level) return h.filter(weight).length >= 3;
    const s = strength(h),
      length = h.filter(weight).length;
    return (
      s >=
      (level === 1
        ? 7.6
        : 7.2 -
          0.22 * passes +
          (rules.jack && h.includes("JD") ? 1.8 : 0) +
          (length < 3 ? 1 : 0) -
          (rules.single ? 0.55 : 0))
    );
  }
  function discard(h, level, rules) {
    if (!level)
      return h
        .slice()
        .sort((a, b) => weight(a) - weight(b) || points(b) - points(a))
        .slice(0, 2);
    const pairs = h.flatMap((x, i) => h.slice(i + 1).map((y) => [x, y]));
    return best(pairs, (b) => {
      const left = h.filter((x) => !b.includes(x));
      const fails = suits.map((s) => left.filter((x) => suit(x) === s));
      return (
        strength(left) * 9 +
        sum(b) * 0.65 -
        fails.filter((a) => a.length).length * 4 -
        fails.reduce((n, a) => n + Math.max(0, a.length - 1) * 2, 0) -
        (!rules.jack && !calls(left, b).length && strength(left) < 13 ? 18 : 0)
      );
    });
  }
  function calling(h, b, level) {
    const a = calls(h, b);
    if (
      !a.length ||
      (level === 2 && strength(h) > 14 && h.filter(weight).length >= 5)
    )
      return "";
    return best(
      a,
      (c) =>
        -h.filter((x) => suit(x) === c.at(-1)).length * 3 -
        sum(h.filter((x) => suit(x) === c.at(-1))) * 0.1,
    );
  }
  function policy(g, h, p, b) {
    const a = legal(g, h, p),
      t = g.table;
    if (a.length === 1) return a[0];
    const value = sum(t.map((x) => x.c)),
      side = (q) => q === g.picker || q === b;
    if (g.picker < 0) {
      if (!t.length)
        return best(
          a,
          (c) =>
            -weight(c) -
            points(c) -
            h.filter((x) => suit(x) === suit(c)).length * 2,
        );
      return best(a, (c) =>
        winner([...t, { p, c }]).p === p
          ? (!g.count[p] && value + points(c) <= 10 ? 20 : -20) - points(c)
          : points(c) + weight(c) * 0.3,
      );
    }
    if (!t.length)
      return best(a, (c) => {
        if (side(p) && weight(c))
          return 10 + weight(c) * 0.65 - points(c) * 0.5;
        if (!side(p) && suit(c) === suit(g.call) && g.shown < 0)
          return 13 - points(c) * 0.3;
        return weight(c) ? -weight(c) : c[0] === "A" ? 10 : -points(c);
      });
    const top = winner(t),
      friendly = side(top.p) === side(p);
    const safe = t.length === 4 || top.c === "QC";
    return best(a, (c) => {
      const takes = c !== g.under && winner([...t, { p, c }]).p === p;
      const cost = weight(c) * 0.75;
      if (friendly && !takes) return points(c) * (safe ? 1.7 : 0.55) - cost;
      if (takes)
        return friendly
          ? -cost - 2
          : 4 + value + points(c) * (safe ? 1 : 0.2) - cost;
      return -points(c) * 1.4 - cost * 0.35;
    });
  }
  // Sample unknown cards into remaining seats, the blind/bury, and a concealed under.
  // Most constrained cards first. Reject impossible allocations.
  function sample(v, r) {
    const p = v.turn,
      seen = new Set([
        ...v.hand,
        ...v.buried,
        ...v.history
          .flat()
          .concat(v.table)
          .map((x) => x.c),
      ]);
    const unknown = deck.filter((c) => !seen.has(c)),
      hidden =
        v.wasUnder &&
        p !== v.picker &&
        v.masked === undefined &&
        !v.history.flat().some((x) => x.down);
    const sizes = v.sizes.slice();
    sizes[p] = 0;
    sizes.push(p === v.picker ? 0 : 2, +(hidden || v.masked !== undefined));
    if (hidden) sizes[v.picker]--;
    const choices = (c) =>
      [0, 1, 2, 3, 4, 5, 6].filter((i) => {
        if (!sizes[i]) return false;
        if (c === v.call) {
          if (v.re >= 0 && v.re !== v.picker) return i === v.re;
          if (
            v.crack >= 0 &&
            v.rules.jack &&
            v.re >= 0 &&
            v.re !== v.picker &&
            i === 5
          )
            return false;
          if (
            i === v.crack ||
            i === 6 ||
            (!v.rules.jack && (i === 5 || i === v.picker))
          )
            return false;
        }
        if (i === 6 && suit(c) === suit(v.call)) return false;
        if (i === v.picker && v.wasUnder && suit(c) === suit(v.call))
          return false;
        return i >= 5 || !v.voids[i].includes(suit(c));
      });
    const pool = unknown.map((c) => [c, choices(c)]);
    for (let k = 0; k < 12; k++) {
      const h = Array.from({ length: 7 }, () => []);
      h[p] = v.hand.slice();
      let b =
          v.shown >= 0 && v.shown !== v.picker
            ? v.shown
            : v.hand.includes(v.call) && p !== v.picker
              ? p
              : -1,
        ok = true;
      for (const [c, opts] of shuffle(pool, r).sort(
        (a, b) => a[1].length - b[1].length,
      )) {
        let total = 0,
          slot = -1;
        for (const i of opts) {
          const free = sizes[i] - h[i].length;
          if (!free) continue;
          const w =
            free *
            (i === 5
              ? weight(c)
                ? 0.18
                : points(c) >= 10
                  ? 2
                  : 1
              : i === v.picker && weight(c)
                ? 1.65
                : 1);
          total += w;
          if (r() * total < w) slot = i;
        }
        if (slot < 0) {
          ok = false;
          break;
        }
        if (c === v.call && slot < 5 && slot !== v.picker) b = slot;
        h[slot].push(c);
      }
      if (!ok) continue;
      const under = hidden ? h[6][0] : v.under;
      if (hidden) h[v.picker].push(under);
      if (
        v.call &&
        !v.rules.jack &&
        v.shown < 0 &&
        !v.wasUnder &&
        lead(v.table) !== suit(v.call) &&
        !h[v.picker].some((x) => suit(x) === suit(v.call))
      )
        continue;
      return { h, b, under, extra: h[6][0] };
    }
  }
  function rollout(v, s, c) {
    const hands = s.h.map((a) => a.slice()),
      p = v.turn;
    const g = {
      ...v,
      under: s.under,
      partner: s.b,
      table: v.table.map((x) => (x.c === "??" ? { ...x, c: s.extra } : x)),
      history: v.history.slice(),
      taken: v.taken.slice(),
      count: v.count.slice(),
      blind: hands[5],
      buried: p === v.picker ? v.buried : hands[5],
    };
    if (v.masked >= 0) g.taken[v.masked] += points(s.extra);
    put(g, hands[p], c);
    while (true) {
      if (g.table.length === 5) {
        collect(g);
        if (g.history.length === 6) break;
      }
      const q = g.turn,
        h = hands[q];
      // Simulated opponents also use only their own information and current tactics.
      const simulatedView = view({...g,hands});
      put(g, h, choose(simulatedView,1).c);
    }
    const result = score(g);
    return (
      result.d[p] / v.stake +
      (g.picker < 0
        ? -0.001 * result.v[p]
        : (p === g.picker || s.b === p ? 1 : -1) * result.pp * 0.003)
    );
  }
  // Boss trump is inferred exclusively from public plays and one's own bury.
  // Defenders return fail, not trump, unless forced or holding solid trump.
  // Solid means every held trump outranks every potentially outstanding enemy trump.
  function defensiveLeads(v,a,b) {
    if(v.picker<0 || v.table.length || v.turn===v.picker || v.turn===b )return a;
    if(v.call && !v.rules.jack){const called=a.filter(c=>suit(c)===suit(v.call));if(called.length)return [called.reduce((high,c)=>points(c)>points(high)?c:high)];}
    const fail=a.filter(c=>suit(c)!=="X");

    const gone=new Set(v.history.flat().filter(x=>x.c!=="??").map(x=>x.c).concat(v.buried||[]));
    const held=v.hand.filter(c=>suit(c)==='X');
    const outside=trump.filter(c=>!gone.has(c)&&!v.hand.includes(c));
    const solid=held.length>0 && held.every(c=>outside.every(x=>rank(c)>rank(x)));
    if(solid){const legalTrump=a.filter(c=>suit(c)==='X');if(legalTrump.length)return [legalTrump.reduce((low,c)=>rank(c)<rank(low)?c:low)];}
    if(!fail.length)return a;
    // Continue the defender's most recent fail lead rather than open a fresh suit.
    const previous=[...v.history].reverse().find(trick=>trick[0]?.p===v.turn && lead(trick)!=='X');
    if(previous){const repeat=fail.filter(c=>suit(c)===lead(previous));if(repeat.length)return repeat;}
    // Return the longest legal fail suit, counting the entire remaining hand.
    const length=c=>v.hand.filter(x=>suit(x)===suit(c)).length;
    const longest=Math.max(...fail.map(length));
    return fail.filter(c=>length(c)===longest);
  }
  function tactical(v,a,b) {
    if(v.picker<0)return;
    const p=v.turn,t=v.table,h=v.hand;
    if(t.length===4 && p!==v.picker && p!==b && t[0].p===v.picker && t[0].c==='QS' && a.includes('QC'))return {c:'QC',reason:'Capture the picker’s queen of spades in last seat; return fail if available.'};
    if(p===b && p!==v.picker && h.includes('QC') && h.includes('QS') && t.length && lead(t)==='X' && t[0].p===v.picker && a.includes('QS') && winner(t.concat({p,c:'QS'})).p===p)return {c:'QS',reason:'Take control with the lower black queen and retain the boss queen.'};
    if(p===b && p!==v.picker && !t.length && a.includes('QC') && v.history.length && v.history[v.history.length-1].some(x=>x.p===p&&x.c==='QS') && v.history[v.history.length-1][0].p===v.picker)return {c:'QC',reason:'Return the boss queen after capturing the picker lead with the queen of spades.'};
    if(p===v.picker && t.length && lead(t)!=='X' && winner(t).p!==b && a.some(c=>suit(c)!=='X'&&points(c)>=10)){
      const winning=a.filter(c=>suit(c)==='X'&&winner(t.concat({p,c})).p===p);
      if(winning.length)return {c:winning.reduce((low,c)=>rank(c)<rank(low)?c:low),reason:'Trump opposing fail rather than donate a fail counter.'};
    }
    if(p===v.picker && t.length && lead(t)!=='X' && t.reduce((sum,x)=>sum+points(x.c),0)>=15 && h.filter(c=>suit(c)==='X').length>=4 && winner(t).p!==b){
      const winning=a.filter(c=>suit(c)==='X'&&winner(t.concat({p,c})).p===p);
      if(winning.length)return {c:winning.reduce((low,c)=>rank(c)<rank(low)?c:low),reason:'Capture a valuable opposing fail trick with sufficient remaining trump.'};
    }
    if(t.length){
      const counters=a.filter(c=>(c==='AD'||c==='TD')&&winner(t.concat({p,c})).p===p);
      const lower=a.some(c=>suit(c)==='X'&&rank(c)<rank('TD')&&winner(t.concat({p,c})).p===p);
      const teammate=winner(t).p===v.picker?p===b:winner(t).p===b?p===v.picker:false;
      if(lower&&counters.length&&!teammate)return {c:best(counters,points),reason:'Secure a diamond counter instead of winning with a lower diamond.'};
    }
    if(t.length && h.length===2 && v.call && !v.rules.jack && v.shown<0 &&
       !v.history.some(trick=>lead(trick)===suit(v.call)) && lead(t)!==suit(v.call) &&
       h.filter(c=>suit(c)==='X').length===1){
      const smear=a.find(c=>suit(c)!=='X'&&points(c)>=10);
      if(smear)return {c:smear,reason:'Schmear now and preserve the last trump for the unplayed called suit.'};
    }
    if(p===v.picker && !t.length && a.includes('QC'))return {c:'QC',reason:'Picker leads queen of clubs when holding the lead.'};
    if(p===v.picker && t.length && lead(t)==='X' && b>=0 && winner(t).p===b && a.includes('QC')){
      const losing=a.filter(c=>c!=='QC'&&winner(t.concat({p,c})).p===b);
      if(losing.length)return {c:best(losing,points),reason:'Trust the revealed partner winning trump; preserve the boss queen.'};
    }
    if(p===v.picker && t.length && lead(t)==='X' && a.includes('QC')){
      const lower=a.filter(c=>c!=='QC'&&c[0]==='Q'&&winner(t.concat({p,c})).p===p);
      if(lower.length)return {c:lower.reduce((low,c)=>rank(c)<rank(low)?c:low),reason:'Use a lower queen on partner lead and preserve boss trump.'};
    }
    if(p===v.picker && t.length && lead(t)==='X' && a.includes('QC'))return {c:'QC',reason:'Take control with the queen of clubs when trump is led to the picker.'};
    const gone=new Set(v.history.flat().concat(t).filter(x=>!x.down||x.c!=="??").map(x=>x.c).concat(v.buried));
    const boss=trump.find(c=>!gone.has(c));

    if(t.length && p===b && p!==v.picker && winner(t).p===v.picker && suit(t[0].c)==="X"){
      const top=winner(t).c;
      const counters=a.filter(c=>points(c)>=10 && winner(t.concat({p,c})).p===v.picker && (!h.some(weight)||c==="AD"||c==="TD"));
      if(counters.length)return {c:best(counters,points),reason:"Schmear a counter to the picker while the picker controls the trump trick."};
    }
  }
  function choose(v, level = 2, r = Math.random, budget = 96) {
    const p = v.turn,
      h = v.hand,
      a = legal(v, h, p),
      t = v.table;
    if (a.length === 1) return { c: a[0], reason: "Only legal play." };
    if (!level) return { c: a[Math.floor(r() * a.length)] };
    const b =
      v.shown >= 0 && v.shown !== v.picker
        ? v.shown
        : h.includes(v.call) && p !== v.picker
          ? p
          : v.re !== v.picker
            ? v.re
            : -1;
    const tactic = tactical(v,a,b);
    if(tactic)return tactic;
    let allowed = defensiveLeads(v,a,b);
    if(!t.length && p===v.picker){
      const tr=allowed.filter(c=>suit(c)==='X');
      if(tr.length)allowed=tr;
    }
    if(!t.length && p===b && p!==v.picker && v.wasUnder && v.shown<0 && v.call && !v.rules.jack){
      const alternatives=allowed.filter(c=>suit(c)!==suit(v.call));
      const tr=alternatives.filter(c=>suit(c)==='X');
      if(tr.length)allowed=tr;
      else if(alternatives.length)allowed=alternatives;
    }
    if(!t.length && p===b && p!==v.picker && allowed.includes('QD')){
      const otherTrump=allowed.filter(c=>suit(c)==='X'&&c!=='QD');
      if(!otherTrump.length)return {c:'QD',reason:'Lead the lone queen of diamonds to help the picker locate high trump.'};
      allowed=allowed.filter(c=>c!=='QD');
    }
    if(allowed.length===1)return {c:allowed[0],reason:'Return fail rather than draw trump for the picker.'};
    const base = allowed.includes(policy(v,h,p,b)) ? policy(v,h,p,b) : best(allowed,c=>suit(c)===suit(v.call)&&v.shown<0?20: c[0]==='A'?10:-points(c));
    let c = base,
      n = 0,
      values = a.map(() => 0);
    if (level === 2) {
      for (let i = 0; i < budget; i++) {
        const s = sample(v, r);
        if (!s) continue;
        n++;
        a.forEach((x, j) => (values[j] += rollout(v, s, x)));
      }
      if (n)
        c = best(allowed, (x) => values[a.indexOf(x)] / n + (base === x ? 0.065 : 0));
    }
    let reason =
      v.picker < 0
        ? "Aim for one small trick, then shed points."
        : !t.length
          ? weight(c)
            ? "Draw trump and compete for the lead."
            : "Lead fail and preserve trump."
          : winner([...t, { p, c }]).p === p && c !== v.under
            ? "Take control of the trick."
            : points(c) >= 10
              ? "Commit points to the likely winner or clear a vulnerable counter."
              : "Keep counters back and conserve stronger cards.";
    if (n)
      reason +=
        " " +
        n +
        " sampled deals · " +
        a.map((x, j) => x + " " + (values[j] / n).toFixed(2)).join(" / ") +
        " (estimated score, before stake, with a small card-point tie break).";
    return { c, reason, n };
  }
  // Independent counterfactual audit: identical sampled deals for every legal action.
  function audit(v, selected, r=Math.random, budget=64){
    const a=legal(v,v.hand,v.turn);
    if(!a.includes(selected))throw Error("Illegal audited move");
    const totals=a.map(()=>0);let n=0;
    for(let i=0;i<budget;i++){
      const s=sample(v,r);if(!s)continue;
      a.forEach((c,j)=>totals[j]+=rollout(v,s,c));n++;
    }
    const alternatives=a.map((c,j)=>({c,score:n?totals[j]/n:null})).sort((x,y)=>y.score-x.score);
    return {selected,n,alternatives,regret:n?alternatives[0].score-alternatives.find(x=>x.c===selected).score:null};
  }
  return {
    audit,
    deal,
    random,
    bid,
    bury,
    calls,
    contract,
    raise,
    play,
    view,
    choose,
    picking,
    discard,
    calling,
    legal,
    winner,
    score,
    points,
    sum,
    suit,
    rank,
    trump,
    deck,
    seats,
    strength,
    sample,
    lead,
  };
})();
if (typeof module !== "undefined") module.exports = game;
