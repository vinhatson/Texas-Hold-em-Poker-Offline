import { useState, useRef } from "react";

// ═══════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════
const SUITS = ["s", "h", "d", "c"];
const SUIT_SYMBOLS = { s: "♠", h: "♥", d: "♦", c: "♣" };
const SUIT_COLORS = { s: "#e8e8e8", h: "#ff4d6a", d: "#4da6ff", c: "#50d890" };
const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K", "A"];
const RANK_DISPLAY = { T: "10", J: "J", Q: "Q", K: "K", A: "A" };
const STAGES = ["preflop", "flop", "turn", "river"];

const AI_PROFILES = [
  { name: "Hùng", style: "TAG", bluffFreq: 0.12, aggression: 0.7, avatar: "🐉" },
  { name: "Linh", style: "LAG", bluffFreq: 0.25, aggression: 0.85, avatar: "🔥" },
  { name: "Minh", style: "TP",  bluffFreq: 0.05, aggression: 0.35, avatar: "🧊" },
];

const STARTING_CHIPS = 5000;
const SB = 25;
const BB = 50;

// ═══════════════════════════════════════════════════════════════
// UTILITIES
// ═══════════════════════════════════════════════════════════════
const rv = (r) => RANKS.indexOf(r);

function shuffle(a) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

function createDeck() {
  const d = [];
  for (const s of SUITS) for (const r of RANKS) d.push({ rank: r, suit: s });
  return d;
}

// ═══════════════════════════════════════════════════════════════
// HAND EVALUATION
// ═══════════════════════════════════════════════════════════════
function combos(arr, k) {
  if (k === 0) return [[]];
  if (arr.length < k) return [];
  const [f, ...rest] = arr;
  return [...combos(rest, k - 1).map(c => [f, ...c]), ...combos(rest, k)];
}

function score5(cards) {
  const ranks = cards.map(c => rv(c.rank)).sort((a, b) => b - a);
  const suits = cards.map(c => c.suit);
  const flush = suits.every(s => s === suits[0]);
  const cnt = {};
  for (const r of ranks) cnt[r] = (cnt[r] || 0) + 1;
  const grp = Object.entries(cnt).map(([r, c]) => ({ r: +r, c })).sort((a, b) => b.c - a.c || b.r - a.r);

  let straight = false, sHigh = 0;
  const uq = [...new Set(ranks)].sort((a, b) => b - a);
  if (uq.length >= 5) {
    for (let i = 0; i <= uq.length - 5; i++) {
      if (uq[i] - uq[i + 4] === 4) { straight = true; sHigh = uq[i]; break; }
    }
    if (!straight && [12, 3, 2, 1, 0].every(x => uq.includes(x))) { straight = true; sHigh = 3; }
  }

  if (flush && straight) return sHigh === 12 ? { rk: 9, v: [12], nm: "Royal Flush" } : { rk: 8, v: [sHigh], nm: "Straight Flush" };
  if (grp[0].c === 4) return { rk: 7, v: [grp[0].r, grp[1].r], nm: "Four of a Kind" };
  if (grp[0].c === 3 && grp[1].c === 2) return { rk: 6, v: [grp[0].r, grp[1].r], nm: "Full House" };
  if (flush) return { rk: 5, v: ranks, nm: "Flush" };
  if (straight) return { rk: 4, v: [sHigh], nm: "Straight" };
  if (grp[0].c === 3) return { rk: 3, v: [grp[0].r, ...grp.slice(1).map(g => g.r)], nm: "Three of a Kind" };
  if (grp[0].c === 2 && grp[1].c === 2) return { rk: 2, v: [Math.max(grp[0].r, grp[1].r), Math.min(grp[0].r, grp[1].r), grp[2].r], nm: "Two Pair" };
  if (grp[0].c === 2) return { rk: 1, v: [grp[0].r, ...grp.slice(1).map(g => g.r)], nm: "One Pair" };
  return { rk: 0, v: ranks, nm: "High Card" };
}

function evalHand(cards) {
  if (cards.length < 5) return { rk: 0, v: [0], nm: "High Card" };
  let best = null;
  for (const c of combos(cards, 5)) {
    const s = score5(c);
    if (!best || cmpH(s, best) > 0) best = s;
  }
  return best;
}

function cmpH(a, b) {
  if (a.rk !== b.rk) return a.rk - b.rk;
  for (let i = 0; i < Math.max(a.v.length, b.v.length); i++) {
    if ((a.v[i] ?? 0) !== (b.v[i] ?? 0)) return (a.v[i] ?? 0) - (b.v[i] ?? 0);
  }
  return 0;
}

// ═══════════════════════════════════════════════════════════════
// AI ENGINE
// ═══════════════════════════════════════════════════════════════
function preflopStr(c1, c2) {
  const r1 = rv(c1.rank), r2 = rv(c2.rank);
  const hi = Math.max(r1, r2), lo = Math.min(r1, r2);
  let s = (hi + 1) * 2;
  if (r1 === r2) s = Math.max(s, 5 + hi * 2);
  if (c1.suit === c2.suit) s += 2;
  if (hi - lo <= 4 && r1 !== r2) s += 1;
  if (hi - lo <= 2 && r1 !== r2) s += 2;
  if (hi >= 10) s += 3;
  if (hi === 12) s += 4;
  return Math.min(s / 35, 1);
}

function handStr(hole, comm) {
  if (!comm.length) return preflopStr(hole[0], hole[1]);
  const ev = evalHand([...hole, ...comm]);
  return Math.min(ev.rk / 9 + (ev.v[0] ?? 0) / 120 + 0.1, 1);
}

function aiDecide(p, g) {
  const prof = AI_PROFILES[p.aiIdx];
  const str = handStr(p.hand, g.comm);
  const toCall = g.cBet - p.bet;
  const potOdds = toCall > 0 ? toCall / (g.pot + toCall) : 0;
  const pos = p.pos === "late" ? 0.08 : p.pos === "mid" ? 0.03 : 0;
  const bluff = Math.random() < prof.bluffFreq && g.stage !== "preflop" ? 0.3 : 0;
  const eff = Math.min(str + pos + bluff, 1);
  const opp = Math.max(0.8, 1 - (g.nActive - 2) * 0.05);

  if (toCall === 0) {
    if (eff > 0.55 * opp && Math.random() < prof.aggression)
      return { act: "raise", amt: Math.max(Math.floor(g.pot * (0.4 + eff * 0.8)), BB) };
    return { act: "check" };
  }
  if (eff > potOdds + 0.15 * opp) {
    if (eff > 0.7 && Math.random() < prof.aggression)
      return { act: "raise", amt: Math.max(Math.floor(g.pot * (0.5 + eff)), g.cBet * 2) };
    return { act: "call" };
  }
  if (eff > potOdds - 0.05 && Math.random() < 0.4 + prof.aggression * 0.2) return { act: "call" };
  if (str > 0.85 && Math.random() < 0.3 && g.stage !== "river") return { act: "call" };
  return { act: "fold" };
}

// ═══════════════════════════════════════════════════════════════
// MAIN COMPONENT — all game state in a single ref
// ═══════════════════════════════════════════════════════════════
function mkPlayers() {
  return [
    { id: 0, name: "Bạn", chips: STARTING_CHIPS, hand: [], bet: 0, folded: false, isAI: false, allIn: false, avatar: "👤", aiIdx: -1, pos: "" },
    ...AI_PROFILES.map((a, i) => ({ id: i + 1, name: a.name, chips: STARTING_CHIPS, hand: [], bet: 0, folded: false, isAI: true, allIn: false, avatar: a.avatar, aiIdx: i, pos: "" })),
  ];
}

export default function PokerGame() {
  const G = useRef({
    pls: mkPlayers(), deck: [], comm: [], pot: 0, stage: "preflop",
    cp: -1, dealer: 0, cBet: 0, active: false, showdown: false,
    winners: [], hc: 0, log: [], msg: "Nhấn 'Chia Bài' để bắt đầu",
    closer: -1, acted: new Set(),
  });
  const timer = useRef(null);
  const [, kick] = useState(0);
  const re = () => kick(n => n + 1);
  const g = G.current;

  // ── next active player ──
  const nextA = (from) => {
    for (let i = 1; i <= 4; i++) {
      const x = (from + i) % 4;
      const p = g.pls[x];
      if (!p.folded && !p.allIn && p.chips > 0) return x;
    }
    return -1;
  };

  const log = (m) => { g.log = [...g.log.slice(-8), m]; };

  // ── showdown ──
  const showdown = () => {
    // deal remaining community
    while (g.comm.length < 5 && g.deck.length >= 2) { g.deck.shift(); g.comm.push(g.deck.shift()); }

    g.showdown = true;
    g.active = false;
    g.cp = -1;

    const alive = g.pls.filter(p => !p.folded);
    if (alive.length === 1) {
      alive[0].chips += g.pot;
      g.winners = [alive[0].id];
      g.msg = `${alive[0].name} thắng ${g.pot} chips!`;
      log(`${alive[0].name} thắng ${g.pot}`);
      g.pot = 0;
      re(); return;
    }

    const ev = alive.map(p => ({ id: p.id, name: p.name, e: evalHand([...p.hand, ...g.comm]) }))
      .sort((a, b) => cmpH(b.e, a.e));
    const best = ev[0].e;
    const ws = ev.filter(e => cmpH(e.e, best) === 0);
    const share = Math.floor(g.pot / ws.length);
    for (const w of ws) g.pls.find(p => p.id === w.id).chips += share;
    g.winners = ws.map(w => w.id);
    g.pot = 0;
    const names = ws.map(w => w.name).join(", ");
    g.msg = `${names} thắng với ${best.nm}! (+${share})`;
    log(`${names} thắng ${share} — ${best.nm}`);
    re();
  };

  // ── advance to next street ──
  const nextStreet = () => {
    const si = STAGES.indexOf(g.stage);
    if (si >= 3) { showdown(); return; }

    const ns = STAGES[si + 1];
    if (ns === "flop") { g.deck.shift(); g.comm.push(g.deck.shift(), g.deck.shift(), g.deck.shift()); }
    else { g.deck.shift(); g.comm.push(g.deck.shift()); }

    for (const p of g.pls) p.bet = 0;
    g.stage = ns;
    g.cBet = 0;

    const first = nextA(g.dealer);
    if (first === -1) { showdown(); return; }

    g.cp = first;
    g.closer = first;
    g.acted = new Set();
    log(`── ${ns.toUpperCase()} ──`);
    re();
    scheduleAI();
  };

  // ── process any action ──
  const act = (action, amount = 0) => {
    const idx = g.cp;
    if (idx < 0 || !g.active) return;
    const p = g.pls[idx];

    switch (action) {
      case "fold":
        p.folded = true;
        log(`${p.name} fold`);
        break;
      case "check":
        log(`${p.name} check`);
        break;
      case "call": {
        const a = Math.min(g.cBet - p.bet, p.chips);
        p.chips -= a; p.bet += a; g.pot += a;
        if (p.chips === 0) p.allIn = true;
        log(`${p.name} call ${a}`);
        break;
      }
      case "raise": {
        const total = Math.min(amount, p.chips + p.bet);
        const pay = Math.min(total - p.bet, p.chips);
        p.chips -= pay; p.bet += pay; g.pot += pay;
        if (p.chips === 0) p.allIn = true;
        g.cBet = p.bet;
        g.closer = idx;       // everyone must act again
        g.acted = new Set();
        log(`${p.name} raise → ${p.bet}`);
        break;
      }
      case "allin": {
        const a = p.chips;
        p.bet += a; p.chips = 0; p.allIn = true; g.pot += a;
        if (p.bet > g.cBet) { g.cBet = p.bet; g.closer = idx; g.acted = new Set(); }
        log(`${p.name} ALL-IN ${a}!`);
        break;
      }
    }

    g.acted.add(idx);

    // only 1 remaining?
    if (g.pls.filter(p => !p.folded).length <= 1) {
      g.cp = -1; re();
      setTimeout(() => { showdown(); }, 400);
      return;
    }

    const next = nextA(idx);

    // round done? next === closer AND closer already acted, OR nobody can act
    if (next === -1 || (next === g.closer && g.acted.has(g.closer))) {
      g.cp = -1; re();
      setTimeout(() => { nextStreet(); }, 600);
      return;
    }

    g.cp = next;
    re();
    scheduleAI();
  };

  // ── AI turn ──
  const scheduleAI = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (g.cp < 0 || !g.active) return;
      const p = g.pls[g.cp];
      if (!p || !p.isAI) return;

      const d = aiDecide(p, {
        comm: g.comm, pot: g.pot, cBet: g.cBet,
        stage: g.stage, nActive: g.pls.filter(x => !x.folded).length,
      });
      if (d.act === "raise") act("raise", Math.min(d.amt, p.chips + p.bet));
      else act(d.act);
    }, 700 + Math.random() * 600);
  };

  // ── deal ──
  const deal = () => {
    if (timer.current) clearTimeout(timer.current);
    const deck = shuffle(createDeck());
    const dl = (g.dealer + 1) % 4;

    for (const p of g.pls) { p.hand = []; p.bet = 0; p.folded = p.chips <= 0; p.allIn = false; p.pos = ""; }
    ["dealer", "sb", "bb", "late"].forEach((pos, i) => { g.pls[(dl + i) % 4].pos = pos; });

    let di = 0;
    for (let i = 0; i < 4; i++) { const x = (dl + 1 + i) % 4; if (!g.pls[x].folded) g.pls[x].hand = [deck[di++], deck[di++]]; }

    const sbi = (dl + 1) % 4, bbi = (dl + 2) % 4;
    const sa = Math.min(SB, g.pls[sbi].chips), ba = Math.min(BB, g.pls[bbi].chips);
    g.pls[sbi].chips -= sa; g.pls[sbi].bet = sa; if (!g.pls[sbi].chips) g.pls[sbi].allIn = true;
    g.pls[bbi].chips -= ba; g.pls[bbi].bet = ba; if (!g.pls[bbi].chips) g.pls[bbi].allIn = true;

    const first = nextA(bbi);

    Object.assign(g, {
      deck: deck.slice(di), comm: [], pot: sa + ba, stage: "preflop",
      cBet: BB, cp: first, dealer: dl, active: true, showdown: false,
      winners: [], msg: "", log: [],
      closer: bbi,  // preflop closes on BB
      acted: new Set(),
    });
    g.hc++;
    log(`Hand #${g.hc} — Dealer: ${g.pls[dl].name}`);
    log(`${g.pls[sbi].name} SB ${sa} / ${g.pls[bbi].name} BB ${ba}`);
    re();
    scheduleAI();
  };

  const reset = () => {
    if (timer.current) clearTimeout(timer.current);
    g.pls = mkPlayers();
    g.deck = []; g.comm = []; g.pot = 0; g.stage = "preflop";
    g.cp = -1; g.dealer = 0; g.cBet = 0; g.active = false;
    g.showdown = false; g.winners = []; g.hc = 0; g.log = [];
    g.msg = "Nhấn 'Chia Bài' để bắt đầu"; g.closer = -1; g.acted = new Set();
    re();
  };

  // ── render helpers ──
  const isTurn = g.cp === 0 && g.active;
  const toCall = g.cBet - (g.pls[0]?.bet || 0);
  const canChk = toCall <= 0;
  const [ra, setRa] = useState(BB * 2);
  const gameOver = g.pls[0].chips <= 0 && !g.active;
  const allOut = g.pls.filter(p => p.isAI && p.chips > 0).length === 0 && !g.active;

  const Card = ({ card, hidden, small }) => {
    if (!card) return null;
    if (hidden) return (
      <div style={{ width: small ? 36 : 52, height: small ? 52 : 74, borderRadius: 6, background: "linear-gradient(135deg,#1a3a5c,#0d2240)", border: "1.5px solid #2a5a8c", display: "flex", alignItems: "center", justifyContent: "center", fontSize: small ? 14 : 20, color: "#2a5a8c", boxShadow: "0 2px 8px rgba(0,0,0,0.4)" }}>◆</div>
    );
    const col = SUIT_COLORS[card.suit];
    const d = RANK_DISPLAY[card.rank] || card.rank;
    return (
      <div style={{ width: small ? 36 : 52, height: small ? 52 : 74, borderRadius: 6, background: "#fafafa", border: `2px solid ${col}40`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontSize: small ? 11 : 14, fontWeight: 700, color: col, boxShadow: "0 2px 8px rgba(0,0,0,0.3)", fontFamily: "'Georgia',serif" }}>
        <span style={{ fontSize: small ? 13 : 18, lineHeight: 1 }}>{d}</span>
        <span style={{ fontSize: small ? 12 : 16, lineHeight: 1 }}>{SUIT_SYMBOLS[card.suit]}</span>
      </div>
    );
  };

  const Seat = ({ p, pos, isD }) => {
    const on = g.cp === p.id;
    const won = g.winners.includes(p.id);
    const show = p.id === 0 || (g.showdown && !p.folded);
    const ev = g.showdown && !p.folded && g.comm.length >= 3 ? evalHand([...p.hand, ...g.comm]) : null;
    const sty = { 0: { bottom: 12, left: "50%", transform: "translateX(-50%)" }, 1: { top: "50%", left: 16, transform: "translateY(-50%)" }, 2: { top: 12, left: "50%", transform: "translateX(-50%)" }, 3: { top: "50%", right: 16, transform: "translateY(-50%)" } };
    return (
      <div style={{ position: "absolute", ...sty[pos], display: "flex", flexDirection: "column", alignItems: "center", gap: 4, zIndex: on ? 10 : 1 }}>
        <div style={{ display: "flex", gap: 3, marginBottom: 2 }}>
          {p.hand.map((c, i) => <Card key={i} card={c} hidden={!show} small={pos !== 0} />)}
        </div>
        {ev && <div style={{ fontSize: 10, color: "#ffd700", fontWeight: 700, textShadow: "0 1px 3px rgba(0,0,0,0.8)", background: "rgba(0,0,0,0.6)", padding: "1px 6px", borderRadius: 8 }}>{ev.nm}</div>}
        <div style={{
          background: on ? "linear-gradient(135deg,#c9982e,#a67c1a)" : won ? "linear-gradient(135deg,#2ecc71,#27ae60)" : p.folded ? "rgba(30,30,30,0.85)" : "rgba(20,30,45,0.92)",
          borderRadius: 12, padding: "6px 14px",
          border: on ? "2px solid #ffd700" : won ? "2px solid #2ecc71" : "1.5px solid rgba(255,255,255,0.1)",
          textAlign: "center", minWidth: 80,
          boxShadow: on ? "0 0 20px rgba(255,215,0,0.4)" : "0 2px 10px rgba(0,0,0,0.3)",
          opacity: p.folded ? 0.5 : 1, transition: "all 0.3s ease",
        }}>
          <div style={{ fontSize: 11, display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}>
            <span style={{ fontSize: 16 }}>{p.avatar}</span>
            <span style={{ color: "#fff", fontWeight: 600 }}>{p.name}</span>
            {isD && <span style={{ fontSize: 9, background: "#ffd700", color: "#000", padding: "0 4px", borderRadius: 4, fontWeight: 800 }}>D</span>}
          </div>
          <div style={{ fontSize: 13, color: "#ffd700", fontWeight: 700 }}>
            {p.chips.toLocaleString()}
            {p.allIn && <span style={{ fontSize: 10, color: "#ff4757", marginLeft: 4 }}>ALL-IN</span>}
          </div>
          {p.bet > 0 && <div style={{ fontSize: 10, color: "#74b9ff" }}>Bet: {p.bet}</div>}
        </div>
      </div>
    );
  };

  const Btn = ({ onClick, color, label, tc }) => (
    <button onClick={onClick} style={{ padding: "8px 18px", borderRadius: 8, background: color, color: tc || "#fff", border: "none", fontSize: 13, fontWeight: 700, cursor: "pointer", letterSpacing: 0.5, boxShadow: `0 3px 10px ${color}44`, transition: "all 0.15s" }}
      onMouseOver={e => { e.target.style.opacity = "0.85"; e.target.style.transform = "translateY(-1px)"; }}
      onMouseOut={e => { e.target.style.opacity = "1"; e.target.style.transform = "translateY(0)"; }}
    >{label}</button>
  );

  return (
    <div style={{ width: "100%", minHeight: "100vh", background: "linear-gradient(180deg,#0a0e17,#111827,#0a0e17)", fontFamily: "'Segoe UI',system-ui,sans-serif", color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", padding: "12px 0" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
        <span style={{ fontSize: 28 }}>🃏</span>
        <h1 style={{ fontSize: 20, fontWeight: 800, margin: 0, background: "linear-gradient(90deg,#ffd700,#ff6b35)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", letterSpacing: 2 }}>TEXAS HOLD'EM</h1>
        <span style={{ fontSize: 12, color: "#666", marginLeft: 8 }}>Hand #{g.hc}</span>
      </div>

      <div style={{ position: "relative", width: "100%", maxWidth: 580, height: 420, margin: "0 auto" }}>
        <div style={{ position: "absolute", top: 80, left: 40, right: 40, bottom: 80, borderRadius: "50%", background: "radial-gradient(ellipse,#1a5c2a,#0e3d1a,#072310)", border: "6px solid #3a2510", boxShadow: "inset 0 0 40px rgba(0,0,0,0.5),0 0 30px rgba(0,0,0,0.5),0 0 0 8px #2a1a08", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6 }}>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,0.6)", textTransform: "uppercase", letterSpacing: 2, fontWeight: 600 }}>POT</div>
          <div style={{ fontSize: 26, fontWeight: 800, color: "#ffd700", textShadow: "0 0 10px rgba(255,215,0,0.3)" }}>{g.pot.toLocaleString()}</div>
          <div style={{ display: "flex", gap: 5, marginTop: 4 }}>
            {g.comm.map((c, i) => <Card key={i} card={c} />)}
            {Array.from({ length: 5 - g.comm.length }).map((_, i) => (
              <div key={`e${i}`} style={{ width: 52, height: 74, borderRadius: 6, border: "1.5px dashed rgba(255,255,255,0.15)" }} />
            ))}
          </div>
          <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
            {STAGES.map(s => (
              <div key={s} style={{ fontSize: 9, padding: "2px 8px", borderRadius: 10, background: g.stage === s ? "rgba(255,215,0,0.3)" : "rgba(255,255,255,0.05)", color: g.stage === s ? "#ffd700" : "rgba(255,255,255,0.3)", fontWeight: 600, textTransform: "uppercase", border: g.stage === s ? "1px solid rgba(255,215,0,0.5)" : "1px solid transparent" }}>{s}</div>
            ))}
          </div>
        </div>
        {g.pls.map((p, i) => <Seat key={p.id} p={p} pos={i} isD={i === g.dealer} />)}
      </div>

      {g.msg && <div style={{ fontSize: 15, fontWeight: 700, color: "#ffd700", textAlign: "center", padding: "6px 20px", background: "rgba(255,215,0,0.08)", borderRadius: 10, border: "1px solid rgba(255,215,0,0.2)", margin: "4px 0" }}>{g.msg}</div>}

      <div style={{ width: "100%", maxWidth: 500, maxHeight: 72, overflow: "auto", margin: "4px auto", display: "flex", flexWrap: "wrap", gap: 4, justifyContent: "center" }}>
        {g.log.slice(-6).map((l, i) => <span key={i} style={{ fontSize: 10, color: "rgba(255,255,255,0.4)", background: "rgba(255,255,255,0.04)", padding: "2px 8px", borderRadius: 6 }}>{l}</span>)}
      </div>

      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: "8px 16px", width: "100%", maxWidth: 500 }}>
        {isTurn ? (
          <>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
              {canChk ? <Btn onClick={() => act("check")} color="#3498db" label="CHECK" /> : <Btn onClick={() => act("call")} color="#2ecc71" label={`CALL ${toCall}`} />}
              <Btn onClick={() => act("fold")} color="#666" label="FOLD" />
              <Btn onClick={() => act("allin")} color="#e74c3c" label={`ALL-IN ${g.pls[0].chips}`} />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, width: "100%" }}>
              <input type="range" min={Math.max(g.cBet * 2, BB)} max={g.pls[0].chips + g.pls[0].bet} value={ra} onChange={e => setRa(+e.target.value)} style={{ flex: 1, accentColor: "#ffd700" }} />
              <Btn onClick={() => act("raise", ra)} color="#e67e22" label={`RAISE ${ra}`} />
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              {[0.5, 0.75, 1, 1.5].map(x => (
                <button key={x} onClick={() => setRa(Math.max(Math.floor(g.pot * x), g.cBet * 2))} style={{ fontSize: 10, padding: "3px 10px", borderRadius: 6, background: "rgba(255,255,255,0.08)", color: "#aaa", border: "1px solid rgba(255,255,255,0.1)", cursor: "pointer" }}>{x === 1 ? "Pot" : `${x * 100}%`}</button>
              ))}
            </div>
          </>
        ) : (
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            {!g.active && <Btn onClick={() => { if (gameOver || allOut) reset(); deal(); }} color="#ffd700" tc="#000" label={gameOver || allOut ? "🔄 CHƠI LẠI" : "🃏 CHIA BÀI"} />}
            {g.active && g.cp >= 0 && <span style={{ fontSize: 13, color: "#888" }}>{g.pls[g.cp]?.name} đang suy nghĩ...</span>}
          </div>
        )}
      </div>
    </div>
  );
}
