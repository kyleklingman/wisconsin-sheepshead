(() => {
  const E = game,
    $ = (id) => document.getElementById(id),
    names = ["You", "Frank", "Otto", "Marie", "Walter"],
    levels = ["Casual", "Club", "Expert"];
  const pip = { C: "♣", H: "♥", D: "♦", S: "♠" },
    face = (c) => (c ? (c[0] === "T" ? "10" : c[0]) + pip[c[1]] : "Solo");
  const list = (a) => a.map(face).join(" "),
    signed = (n) => (n > 0 ? "+" + n : n);
  const day = () => new Date().toISOString().slice(0, 10);
  let data = {
    rules: { level: 2, cracking: true },
    score: [0, 0, 0, 0, 0],
    hands: 0,
    wins: 0,
    picks: 0,
    made: 0,
    best: 0,
    dailies: 0,
  };
  try {
    data = JSON.parse(localStorage.northwoods2) || {
      ...data,
      score: JSON.parse(localStorage.shscore) || data.score,
    };
  } catch {}
  let g, timer;
  let undoState = null;
  function checkpoint(){undoState=JSON.stringify(data);}
  function undo(){if(!undoState)return;clearTimeout(timer);data=JSON.parse(undoState);undoState=null;g=data[data.daily?'challenge':'regular'];run();}
  $('undo').onclick=undo;
  function save() {
    try {
      localStorage.northwoods2 = JSON.stringify(data);
    } catch {
      $("notice").textContent =
        "Storage unavailable. Progress lasts only while this page stays open.";
    }
  }
  function fresh(dealer = 4, stake = 1) {
    undoState = null;
    const daily = data.daily,
      seed = daily
        ? Number(day().replaceAll("-", ""))
        : crypto.getRandomValues(new Uint32Array(1))[0];
    g = E.deal(
      seed,
      dealer,
      daily ? { level: 2, cracking: true } : data.rules,
      stake,
    );
    Object.assign(g, {
      date: daily ? day() : "",
      selected: [],
      notes: [],
      round: daily ? 1 : data.hands + 1,
    });
    data[daily ? "challenge" : "regular"] = g;
  }
  function done() {
    const d = g.result.d[0];
    if (g.date) {
      data.dailies++;
      data.dailyWins = (data.dailyWins || 0) + (d > 0);
      return;
    }
    data.hands++;
    data.wins += +(d > 0);
    data.best = Math.max(data.best, d);
    if (g.picker === 0) {
      data.picks++;
      data.made += +(d > 0);
    }
    data.score = data.score.map((x, i) => x + g.result.d[i]);
  }
  function card(c, cls = "") {
    return (
      '<span class="card ' +
      cls +
      (E.suit(c) === "X" ? " trump" : "") +
      ("DH".includes(c[1]) ? " red" : "") +
      '">' +
      (c[0] === "T" ? 10 : c[0]) +
      "<i>" +
      pip[c[1]] +
      "</i></span>"
    );
  }
  function add(label, fn, gold = false, disabled = false) {
    const b = document.createElement("button");
    b.textContent = label;
    b.disabled = disabled;
    if (gold) b.className = "gold";
    b.onclick = () => {
      if (!g.turn && !g.pause && !['end','redeal'].includes(g.phase)) checkpoint();
      fn();
      run();
    };
    $("actions").append(b);
  }
  function known() {
    return g.shown >= 0
      ? g.shown
      : g.re >= 0 && g.re !== g.picker
        ? g.re
        : g.hands[0].includes(g.call)
          ? 0
          : -1;
  }
  function contract() {
    if (g.phase === "bid") return g.passes ? g.passes + " passed" : "First bid";
    if (g.picker < 0)
      return g.phase === "redeal"
        ? "All passed · Doubler"
        : "Leaster · Low with a trick wins";
    const b = known();
    return (
      names[g.picker] +
      " picked" +
      (["bury", "call"].includes(g.phase)
        ? ""
        : " · " +
          (g.wasUnder ? "Under " : "") +
          face(g.call) +
          (b >= 0 && b !== g.picker
            ? " with " + names[b]
            : g.rules.jack &&
                (b === g.picker || (g.picker === 0 && g.buried.includes("JD")))
              ? " · Solo"
              : ""))
    );
  }
  function draw() {
    const { turn: p, phase: f, rules: r, history: h } = g,
      wait = g.pause,
      me = !wait && !p,
      end = f === "end" && !wait;
    const t = wait ? h.at(-1) : g.table,
      w = t.length ? E.winner(t) : null;
    $("seats").innerHTML = names
      .slice(1)
      .map((n, i) => {
        const q = i + 1;
        return (
          '<div class="seat ' +
          (!wait && !end && q === p ? "current " : "") + (q===g.picker?"picker ":known()===q?"partner ":"") +
          '"><b>' +
          n +
          "</b><small>" +
          (g.dealer === q ? "D · " : "") +
          (g.picker === q
            ? "PICKER"
            : known() === q
              ? "PARTNER"
              : g.crack === q
                ? "Crack"
                : g.count[q] + " won") +
          "</small></div>"
        );
      })
      .join("");
    $("center").innerHTML = t.length
      ? t
          .map(
            (x) =>
              '<div data-player="' + x.p + '"><small>' +
              names[x.p] +
              "</small>" +
              (x.down && x.p !== 0 && !(wait && w.p === 0)
                ? '<span class="card">?</span>'
                : card(x.c, x === w ? "win" : "")) +
              "</div>",
          )
          .join("")
      : end
        ? "<section><h2>" + result() + "</h2>" + summary() + "</section>"
        : f === "bid"
          ? '<section><div class="label">Two in the blind</div><h2>♣ &nbsp; ♠ &nbsp; ♥ &nbsp; ♦</h2></section>'
          : '<section><div class="label">' +
            (g.date ? "Daily challenge · Finish positive" : "Hand " + g.round) +
            "</div><h2>" +
            (f === "play"
              ? names[p] + (p ? " leads" : " lead")
              : f === "call"
                ? "Select a partner"
                : f === "redeal"
                  ? "Doubler"
                  : "Raise the stakes?") +
            "</h2></section>";
    $("status").textContent = wait
      ? names[w.p] +
        " won · " +
        (t.some((x) => x.down) && g.picker !== 0 && w.p !== 0
          ? "under hidden"
          : E.sum(t.map((x) => x.c)) + " points")
      : end
        ? names.map((n, i) => n + " " + signed(g.result.d[i])).join(" · ")
        : contract();
    $("undo").disabled = !undoState;
    $("partnership").textContent = g.picker<0?"":g.picker===0?"YOU ARE THE PICKER":known()===0?"YOU ARE THE PARTNER":known()>=0&&known()!==g.picker?"Partner: "+names[known()]:g.call?"Partner not revealed":"Picker playing alone";
    $("current-level").textContent = levels[r.level];
    $("meta").textContent =
      (g.date ? "Daily · " : "") +
      (r.jack ? "J♦" : "Called ace") +
      " · " +
      levels[r.level] +
      " · ×" +
      g.stake +
      " · Trick " +
      Math.min(6, h.length + (wait ? 0 : 1)) +
      "/6" +
      (g.crack >= 0 ? " · " + names[g.crack] + " cracked" : "") +
      (g.re >= 0 ? " · " + names[g.re] + " recracked" : "");
    $("you").textContent =
      "You" +
      (g.dealer === 0 ? " · Dealer" : "") +
      (g.date
        ? ""
        : "  " +
          signed(data.score[0] - (wait && g.result ? g.result.d[0] : 0)));
    $("info").textContent =
      g.count[0] +
      " tricks · " +
      g.taken[0] +
      " pts" +
      (!g.picker && g.buried.length ? " + " + E.sum(g.buried) + " buried" : "");
    const hand = $("hand"),
      a = me && f === "play" ? E.legal(g, g.hands[0], 0) : [];
    hand.replaceChildren();
    hand.className = "row" + (g.hands[0].length > 6 ? " eight" : "");
    for (const c of g.hands[0].slice().sort((a, b) => E.rank(b) - E.rank(a))) {
      const selected = g.selected.includes(c),
        tr = E.suit(c) === "X";
      const b = document.createElement("button");
      b.innerHTML = card(c);
      const inner = b.firstChild;
      b.className = inner.className;
      b.innerHTML =
        inner.innerHTML +
        "<em>" +
        (selected ? "Bury" : g.under === c ? "Under" : tr ? "★ " : "") +
        (!selected && g.under !== c ? E.points(c) : "") +
        "</em>";
      b.setAttribute(
        "aria-label",
        face(c) +
          (tr ? " trump" : "") +
          " · " +
          E.points(c) +
          " points" +
          (selected ? " selected" : ""),
      );
      b.disabled = !(me && (f === "bury" || g.pending || a.includes(c)));
      if (selected) b.classList.add("chosen");
      if (a.length && b.disabled) b.classList.add("blocked");
      b.onclick = () => {
        checkpoint();
        if (f === "bury")
          g.selected = selected
            ? g.selected.filter((x) => x !== c)
            : g.selected.slice(-1).concat(c);
        else if (g.pending) {
          E.contract(g, g.pending, c);
          g.pending = "";
        } else move(c);
        run();
      };
      hand.append(b);
    }
    $("actions").replaceChildren();
    let msg = names[p] + " is deciding…";
    if (wait) {
      msg = "Trick " + h.length + " of 6";
      add(
        f === "end" ? "See result" : "Next trick",
        () => (g.pause = false),
        true,
      );
    } else if (end) {
      msg = "Your score for this hand  " + signed(g.result.d[0]);
      add("Hand analysis", review, true);
      if (g.date) add("Back to table", toggle);
      else add("Deal next", () => fresh((g.dealer + 1) % 5), true);
    } else if (f === "redeal") {
      msg = "Next hand pays double the current stakes.";
      add(
        "Deal ×" + g.stake * 2,
        () => fresh((g.dealer + 1) % 5, g.stake * 2),
        true,
      );
    } else if (me)
      switch (f) {
        case "bid":
          msg = "Pick up the blind?";
          add("Pass", () => E.bid(g, false));
          add("Pick", () => E.bid(g, true), true);
          break;
        case "bury":
          msg = "Blind " + list(g.blind) + " · Select two to bury";
          add(
            "Bury " + g.selected.length + "/2",
            () => {
              E.bury(g, g.selected);
              g.selected = [];
            },
            true,
            g.selected.length !== 2,
          );
          break;
        case "call":
          msg = g.pending
            ? "Choose your face-down under card"
            : "Choose a partner or go alone";
          if (g.pending) add("Cancel", () => (g.pending = ""));
          else {
            for (const c of E.calls(g.hands[0], g.buried))
              add(
                (c.startsWith("?") ? "Under " : "") + face(c.slice(-2)),
                () =>
                  c.startsWith("?")
                    ? (g.pending = c.slice(1))
                    : E.contract(g, c),
                true,
              );
            add("Go alone", () => E.contract(g, ""));
          }
          break;
        case "crack":
        case "re":
          msg = "Double the stakes?";
          add("Pass", () => E.raise(g, false));
          add(f === "re" ? "Recrack" : "Crack", () => E.raise(g, true), true);
          break;
        case "play":
          msg = t.length
            ? "Tap a bright card · " +
              { X: "Trump", C: "Clubs", S: "Spades", H: "Hearts" }[E.lead(t)] +
              " led"
            : "Your lead · Tap a card";
      }
    $("prompt").textContent = msg;
    $("coach").disabled = !me || end || f === "redeal";
    $("daily").textContent = g.date ? "Return" : "Daily";
  }
  function advice() {
    const v = E.view(g),
      h = v.hand;
    if (g.phase === "play")
      return E.choose(
        v,
        2,
        E.random(173 + g.history.length * 5 + g.table.length),
      );
    if (g.phase === "bury")
      return {
        reason:
          "Consider " +
          list(E.discard(h, 2, g.rules)) +
          ". Bank counters, shorten fail suits and keep trump.",
      };
    if (g.phase === "call")
      return {
        reason: g.pending
          ? "Hide a low card that can’t win the trick."
          : "Consider " +
            face(E.calling(h, g.buried, 2).slice(-2)) +
            ". A short suit leaves room to trump later.",
      };
    return {
      reason:
        ((
          g.phase === "bid"
            ? E.picking(h, 2, g.passes, g.rules)
            : E.strength(h) > (g.phase === "re" ? 11 : 10)
        )
          ? "Take the bid"
          : "Pass") +
        " · " +
        h.filter((x) => E.suit(x) === "X").length +
        " trump. High queens provide control.",
    };
  }
  function move(c) {
    if (!g.turn) {
      const a = advice();
      g.notes.push({ c, ...{ suggest: a.c, reason: a.reason } });
    }
    E.play(g, c);
    if (!g.table.length) {
      g.pause = true;
      if (g.phase === "end") done();
    }
  }
  function bot() {
    const v = E.view(g),
      h = v.hand,
      l = v.rules.level;
    switch (v.phase) {
      case "bid":
        E.bid(g, E.picking(h, l, v.passes, v.rules));
        break;
      case "bury":
        E.bury(g, E.discard(h, l, v.rules));
        break;
      case "call": {
        const c = E.calling(h, v.buried, l);
        E.contract(
          g,
          c.replace("?", ""),
          c.startsWith("?")
            ? h.slice().sort((a, b) => E.rank(a) - E.rank(b))[0]
            : "",
        );
        break;
      }
      case "re":
      case "crack":
        E.raise(g, E.strength(h) > (v.phase === "re" ? 11 : 10));
        break;
      case "play":
        move(
          E.choose(
            v,
            l,
            E.random(
              1297 + v.history.length * 35 + v.table.length * 5 + v.turn,
            ),
          ).c,
        );
    }
    run();
  }
  function run() {
    clearTimeout(timer);
    save();
    $("hint").textContent = "";
    draw();
    if (
      !g.pause &&
      g.turn &&
      !["end", "redeal"].includes(g.phase) &&
      !$("panel").open
    )
      timer = setTimeout(bot, data.fast ? 100 : 565);
  }
  function result() {
    const { pp, w } = g.result;
    return w
      ? w.length > 1
        ? "Leaster tie"
        : names[w[0]] + " won"
      : pp >= 61
        ? "Picker wins"
        : "Defense wins";
  }
  function summary() {
    const { pp, w, low, unit } = g.result;
    return w
      ? "Low score " + low + " · Blind to " + names[g.turn]
      : pp +
          "–" +
          (120 - pp) +
          " · " +
          (unit === 3 ? "No trick" : unit === 2 ? "Schneider" : "Game") +
          "<br>" +
          names[g.picker] +
          (g.partner < 0 ? " solo" : " & " + names[g.partner]);
  }
  function modal(title, html) {
    clearTimeout(timer);
    $("heading").textContent = title;
    $("body").innerHTML = html;
    $("panel").showModal();
    $("panel").scrollTop = 0;
  }
  function review() {
    const end = g.phase === "end" && !g.pause;
    let html = end
      ? "<h2>" +
        result() +
        "</h2>" +
        summary() +
        "<p>" +
        (g.picker < 0 ? "Blind " + list(g.blind) : "Bury " + list(g.buried)) +
        " · ×" +
        g.stake +
        (g.result.pp < 61 && !g.rules.single ? " · Double on the bump" : "") +
        "</p>" +
        names
          .map(
            (n, i) =>
              n +
              " · " +
              g.result.v[i] +
              " pts · " +
              g.count[i] +
              " tricks · " +
              signed(g.result.d[i]),
          )
          .join("<br>") +
        "<hr>"
      : "";
    g.history.forEach((t, i) => {
      const w = E.winner(t),
        hide = t.some((x) => x.down) && w.p !== 0 && g.picker !== 0 && !end;
      html +=
        "<p><b>" +
        (i + 1) +
        " · " +
        names[w.p] +
        " took " +
        (hide ? "an under trick" : E.sum(t.map((x) => x.c)) + " points") +
        "</b><br>" +
        t
          .map(
            (x) =>
              names[x.p] +
              " " +
              (hide && x.down ? "?" : face(x.c) + (x.down ? "↓" : "")),
          )
          .join(" · ") +
        "</p>";
      if (end) {
        const n = g.notes[i],
          side = (p) => p === g.picker || p === g.partner;
        const counters = t.filter((x) => x.p !== w.p && E.points(x.c) >= 10);
        if (g.picker >= 0)
          for (const x of counters)
            html +=
              "<div>" +
              names[x.p] +
              " " +
              (side(x.p) === side(w.p) ? "schmeared " : "gave up ") +
              E.points(x.c) +
              " points.</div>";
        html +=
          "<details><summary>You played " +
          face(n.c) +
          " · Coach " +
          face(n.suggest) +
          "</summary>" +
          pretty(n.reason) +
          "</details>";
      }
      html += "<hr>";
    });
    modal(
      end ? "Hand analysis" : "Trick history",
      html || "No completed tricks yet.",
    );
  }
  const pretty = (s) => s.replace(/\b[ATKQJ789][CSHD]\b/g, face);
  function toggle() {
    undoState=null;
    data.daily = !data.daily;
    g = data.daily ? data.challenge : data.regular;
    if (!g || (data.daily && g.date !== day())) fresh();
  }
  $("daily").onclick = () => {
    toggle();
    run();
  };
  $("history").onclick = review;
  $("coach").onclick = () => {
    const a = advice();
    $("hint").textContent =
      (a.c ? "Try " + face(a.c) + " · " : "") + pretty(a.reason);
  };
  $("stats").onclick = () =>
    modal(
      "Club record",
      "<h2>" +
        data.wins +
        " wins in " +
        data.hands +
        " hands</h2><p>" +
        data.made +
        " of " +
        data.picks +
        " picks made · Best hand " +
        signed(data.best) +
        "</p>" +
        names.map((n, i) => n + " " + signed(data.score[i])).join("<br>") +
        "<hr>Daily wins " +
        (data.dailyWins || 0) +
        " / " +
        data.dailies +
        "<p>Daily goal · Finish positive on the same Expert deal for everyone. One result per UTC day on this device. Regular scores are separate.</p><small>Saved in this browser. Earlier club scores carry over.</small>",
    );
  $("settings").onclick = () => {
    const r = data.rules;
    modal(
      "Table rules",
      "<small>Changes apply to the next regular hand. Daily uses fixed Expert rules.</small>" +
        '<label>Opponents<select id="level">' +
        levels
          .map(
            (n, i) =>
              "<option " +
              (i === r.level ? "selected" : "") +
              ">" +
              n +
              "</option>",
          )
          .join("") +
        "</select></label>" +
        Object.entries({
          jack: "J♦ partner instead of called ace",
          double: "Doubler instead of leaster",
          cracking: "Allow crack and recrack",
          open: "Allow prior passers to crack",
          single: "Single loss instead of double bump",
          fast: "Fast play (immediate)",
        })
          .map(
            ([k, n]) =>
              "<label>" +
              n +
              '<input type="checkbox" id="' +
              k +
              '" ' +
              ((k === "fast" ? data.fast : r[k]) ? "checked" : "") +
              "></label>",
          )
          .join("") +
        '<button id="apply" class="gold">Save rules</button> <button id="reset">New table</button><hr>' +
        "<h2>Five-handed play</h2><p>D deals. Left of dealer bids and leads first. Pick the blind and bury two for your side. Stars mark trump, strongest first.</p>" +
        list(E.trump) +
        "<p>Fail ranks A 10 K 9 8 7. Follow suit if possible. Trump is one suit. Highest trump wins, otherwise highest in the led suit. A 10 K Q J pay 11, 10, 4, 3, 2.</p>" +
        "<p>Call a missing fail ace from a suit you keep. Hold one until led. The partner must play that ace on the suit and keep it until then. All three aces allow a ten call. Without a callable suit in eight cards, set aside an under for the missing suit. It cannot win. Otherwise go solo.</p>" +
        "<p>J♦ stays secret until played. The picker goes alone if holding or burying it. A defender after the picker can crack before play. The picker or partner may answer. Each doubles the stakes.</p>" +
        "<p>Picker needs 61 of 120. Game pays 1 per defender, 2 for Schneider (picker ≤30 or ≥91), 3 for taking every trick. Picker gets two shares, partner one, solo four. Losses double by default.</p>" +
        "<p>All pass starts a leaster. Lowest with a trick wins four, last trick takes blind, tied low scores wash. Doublers instead carry twice the stakes into a fresh deal.</p>",
    );
    function settings() {
      data.rules = { level: $("level").selectedIndex };
      for (const k of ["jack", "double", "cracking", "open", "single"])
        data.rules[k] = $(k).checked;
      data.fast = $("fast").checked;
    }
    $("apply").onclick = () => {
      settings();
      $("panel").close();
    };
    $("reset").onclick = () => {
      if (
        !confirm(
          "Replace your regular hand and start with these rules? Scores stay saved.",
        )
      )
        return;
      settings();
      data.daily = false;
      fresh();
      $("panel").close();
    };
  };
  $("close").onclick = () => $("panel").close();
  $("panel").onclose = run;
  g = data.daily ? data.challenge : data.regular;
  if (!g || (g.date && g.date !== day())) fresh();
  run();
})();
