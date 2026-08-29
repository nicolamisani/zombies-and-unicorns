/* state.js — the game-state shape, and the reducers over it.
 *
 * Pure. Every function takes state and returns new state; nothing here touches the DOM, the
 * network or the clock. net.js serialises what these produce and nothing more, so the local
 * harness and the Firebase game run the same code.
 *
 * The state holds no venture copy of its own. Players see the scenario only through
 * `feed`, which carries one year at a time and has been through publishYear(). The host
 * holds the full scenario in memory; the players never receive it. That is the guarantee
 * that stops a student reading ahead, and it is structural rather than a UI filter.
 */

import { RULES, TEAMS, TEXT } from "./config.js";
import { publishYear } from "./scenario.js";
import * as R from "./rules.js";

export const PHASE = {
  JOIN: "join",              // teams enrol and name their funds
  BRIEFING: "briefing",      // the rules, while the instructor talks
  OPEN: "open",              // the year's cards are live, commitments revisable
  RESOLVE: "resolve",        // the window is locked, the allocator is running
  REVEAL: "reveal",          // who filled, who was scaled back
  WARNING: "warning",        // the fund's life is over; nothing sold yet
  END: "end",                // the end sequence; `screen` says which
};

/* the end sequence, in the order the host advances through it (NOTES.md §4) */
export const END_SEQUENCE = ["portfolio", "ranking", "podium", "ideal", "thanks"];

/* ================= building a game ================= */

export function createGame(id) {
  return {
    id,
    phase: PHASE.JOIN,
    year: null,
    screen: null,
    teams: {},
    feed: null,             // { year, deals } — the only venture data players receive
    notice: null,           // what this year needs saying about it, if anything
    allocations: {},        // year -> cid -> allocation result
    standings: {},          // year -> teamId -> published snapshot (one year behind, §6)
    liquidation: null,      // teamId -> the secondary sale result
  };
}

export function addTeam(s, id, name) {
  if (s.phase !== PHASE.JOIN) throw new Error("Teams may only join before play starts.");
  if (Object.keys(s.teams).length >= TEAMS.max) throw new Error(`At most ${TEAMS.max} teams.`);
  if (s.teams[id]) throw new Error(`Team ${id} has already joined.`);
  return {
    ...s,
    teams: { ...s.teams, [id]: { id, name, fund: R.newFund(name), commitments: {} } },
  };
}

export function renameTeam(s, id, name) {
  const t = s.teams[id];
  if (!t) throw new Error(`No team ${id}.`);
  return { ...s, teams: { ...s.teams, [id]: { ...t, name, fund: { ...t.fund, name } } } };
}

export function brief(s) {
  if (!Object.keys(s.teams).length) throw new Error("No teams have joined.");
  return { ...s, phase: PHASE.BRIEFING };
}

/* ================= the year ================= */

/**
 * The notice attached to a year, or null. Derived from the investment period rather than
 * written down, so changing RULES.investYears moves the warning with it.
 *
 * A team that does not notice the window closing spends 2019 like any other year and then
 * finds five years with nothing to do but follow on. Saying so while they can still act on
 * it is the difference between a rule and a trap.
 */
export function noticeFor(scenario, year) {
  const lastEntry = RULES.investYears[1];
  if (year === lastEntry) return { key: "lastInvestmentYear", ...TEXT.notices.lastInvestmentYear };
  if (year > lastEntry && year <= RULES.playYears[1]) {
    return { key: "investmentPeriodClosed", ...TEXT.notices.investmentPeriodClosed };
  }
  return null;
}

/**
 * Open a year. Exits and deaths land first, so a venture that has gone is already gone when
 * the cards go live and nobody can commit to it (NOTES §3A). Then the year is published.
 */
export function openYear(s, scenario, year) {
  const teams = {};
  for (const [id, t] of Object.entries(s.teams)) {
    teams[id] = { ...t, fund: R.resolveEvents(t.fund, scenario, year), commitments: {} };
  }
  return {
    ...s,
    phase: PHASE.OPEN,
    year,
    teams,
    notice: noticeFor(scenario, year),
    feed: { year, deals: publishYear(scenario, year) },
  };
}

export function startPlay(s, scenario) {
  if (s.phase !== PHASE.BRIEFING && s.phase !== PHASE.JOIN) throw new Error("Play has already started.");
  return openYear(s, scenario, scenario.playYears[0]);
}

/** What this team may still commit, and to what, given everything else it has asked for. */
export function commitmentOptions(s, scenario, teamId, cid) {
  const t = s.teams[teamId];
  const deal = R.openDeals(scenario, s.year).find(d => d.id === cid);
  if (!t || !deal) return { rungs: [], reason: "no deal" };
  if (R.isClosed(t.fund, cid)) return { rungs: [], reason: "position closed" };
  const held = R.isHeld(t.fund, cid);
  if (!held && !deal.investing) return { rungs: [], reason: "investment period closed" };
  if (!R.slotAvailable(t.fund, cid, t.commitments)) return { rungs: [], reason: "portfolio full" };
  // a handful of rounds are so small that 25% of them is under the bottom rung, so no
  // ticket fits at all. One venture in the file is un-enterable for this reason.
  if (deal.size * RULES.ticketCap < RULES.ladder[0] - 1e-12) {
    return { rungs: [], reason: "round too small for the minimum ticket", held, deal };
  }
  const rungs = R.offeredRungs(t.fund, cid, deal.size, t.commitments);
  return { rungs, reason: rungs.length ? null : "no capital left", held, deal };
}

/**
 * Place or revise a commitment. Commitments stay revisable while the window is open —
 * scale-back removes any reason to hurry (NOTES §3A). Pass 0 to withdraw.
 */
export function commit(s, scenario, teamId, cid, amount) {
  if (s.phase !== PHASE.OPEN) throw new Error("The window is not open.");
  const t = s.teams[teamId];
  if (!t) throw new Error(`No team ${teamId}.`);

  const commitments = { ...t.commitments };
  if (amount <= 0) delete commitments[cid];
  else {
    const { rungs, reason } = commitmentOptions(s, scenario, teamId, cid);
    if (!rungs.length) throw new Error(`Cannot commit to ${cid}: ${reason}.`);
    if (!rungs.some(x => Math.abs(x - amount) < 1e-9)) {
      throw new Error(`${amount} is not an available rung for ${cid}; largest is ${rungs[rungs.length - 1]}.`);
    }
    commitments[cid] = amount;
  }
  return { ...s, teams: { ...s.teams, [teamId]: { ...t, commitments } } };
}

/** Lock the window and allocate every contested deal. */
export function resolveYear(s, scenario) {
  if (s.phase !== PHASE.OPEN) throw new Error("Nothing to resolve.");
  const funds = Object.fromEntries(Object.entries(s.teams).map(([id, t]) => [id, t.fund]));
  const commitments = Object.fromEntries(Object.entries(s.teams).map(([id, t]) => [id, t.commitments]));

  const res = R.settleYear(scenario, s.year, funds, commitments);
  if (res.overdrawn.length) throw new Error(`Overdrawn after ${s.year}: ${res.overdrawn.join(", ")}`);

  const teams = {};
  for (const [id, t] of Object.entries(s.teams)) teams[id] = { ...t, fund: res.funds[id] };
  return {
    ...s,
    phase: PHASE.REVEAL,
    teams,
    allocations: { ...s.allocations, [s.year]: res.allocations },
  };
}

/** What one team asked for and what it received, for the reveal screen. */
export function revealFor(s, teamId, year = s.year) {
  const t = s.teams[teamId];
  const allocations = s.allocations[year] || {};
  const out = [];
  for (const [cid, amount] of Object.entries(t.commitments)) {
    const a = (allocations[cid] || { byTeam: {} }).byTeam[teamId];
    out.push({
      cid, asked: amount,
      allocated: a ? a.allocated : 0,
      scaledBack: a ? a.scaledBack : true,
      proRataClaim: a ? a.proRataClaim : 0,
    });
  }
  return out;
}

/**
 * Publish each team's portfolio for the year just finished, then move the clock on.
 *
 * The lag is created here, by publishing only on advance, so the year being played is never
 * on the wire for another team to read. Doing it as a filter in the player app would leave
 * the live data one devtools panel away (NOTES §6).
 */
export function advanceYear(s, scenario) {
  if (s.phase !== PHASE.REVEAL) throw new Error("Resolve the year first.");
  const snapshot = {};
  for (const [id, t] of Object.entries(s.teams)) {
    snapshot[id] = {
      name: t.name,
      cash: t.fund.cash,
      // every venture the fund ever put money into, not just the ones still open. `own`
      // loses a position the moment it exits, so a snapshot built from it made a team's
      // best result disappear from every screen that reads this.
      positions: Object.keys(t.fund.invested).map(cid => ({
        cid, ...R.holding(t.fund, scenario.get(cid), s.year),
      })),
      score: R.score(t.fund, scenario, s.year),
    };
  }
  const standings = { ...s.standings, [s.year]: snapshot };
  const next = s.year + 1;
  const base = { ...s, standings };
  if (next > scenario.playYears[scenario.playYears.length - 1]) {
    // Stop before selling anything. Teams see their portfolio at its carried value and are
    // told what is about to happen to it; the host advances when the room has read it.
    return { ...base, phase: PHASE.WARNING, year: scenario.liquidation };
  }
  return openYear(base, scenario, next);
}

/**
 * The standings, year by year, ranked by TVPI.
 *
 * It is a snapshot of the *published* year, one behind the year being played, and every
 * team on it is measured at that same moment — including your own row. Mixing your live
 * number with everyone else's lagged one would make the table lie about who is ahead.
 *
 * TVPI, not DPI, because for most of the game nothing has been distributed: DPI sits at
 * zero for everybody until the first exit lands in 2020. TVPI counts what the fund is
 * worth, which is the only thing that moves in the early years.
 */
export function leaderboard(s, teamId = null, year = s.year) {
  const published = s.standings[year - RULES.analystLagYears];
  if (!published) return null;
  const rows = Object.entries(published)
    .map(([id, snap]) => ({
      id, name: snap.name, you: id === teamId,
      tvpi: snap.score.tvpi, dpi: snap.score.dpi,
      value: snap.score.distributions + snap.score.fundValue,
      positions: snap.positions.length,
    }))
    .sort((a, b) => b.tvpi - a.tvpi);
  rows.forEach((r, i) => { r.rank = i + 1; });
  return { asAt: year - RULES.analystLagYears, rows };
}

/** Other teams' portfolios as this team may see them: one year behind (NOTES §6). */
export function visibleStandings(s, year = s.year) {
  return s.standings[year - RULES.analystLagYears] || null;
}

/**
 * Every team's portfolio as at the published year — what analyst mode shows.
 *
 * Lagged like the leaderboard, and for the same reason: the current year's positions are
 * never on the wire while its decisions are still open. Venture names come from the caller,
 * because state.js holds no venture copy of its own.
 *
 * Separate from visibleStandings() rather than a richer version of it: that one returns the
 * raw published map and has its own callers, and reshaping it to suit a new screen broke
 * them silently.
 */
export function portfolioBoard(s, year = s.year, nameOf = cid => cid) {
  const asAt = year - RULES.analystLagYears;
  const published = s.standings[asAt];
  if (!published) return null;
  const rows = Object.entries(published).map(([id, snap]) => ({
    id, name: snap.name,
    tvpi: snap.score.tvpi,
    positions: (snap.positions || []).map(p => ({ ...p, name: nameOf(p.cid) }))
      .sort((a, b) => b.invested - a.invested),
  })).sort((a, b) => b.tvpi - a.tvpi);
  return { asAt, rows };
}

/* ================= the end ================= */

/** Host click on the warning screen: now the secondary actually happens. */
export function runLiquidation(s, scenario) {
  if (s.phase !== PHASE.WARNING) throw new Error("The fund has not reached the end of its life.");
  return liquidateAll(s, scenario);
}

export function liquidateAll(s, scenario) {
  const teams = {}, liquidation = {};
  for (const [id, t] of Object.entries(s.teams)) {
    const res = R.liquidate(t.fund, scenario);
    teams[id] = { ...t, fund: res.fund, commitments: {} };
    liquidation[id] = { carrying: res.carrying, realised: res.realised, staleness: res.staleness,
                        paper: res.paper, cash: res.cash, returned: res.returned, gap: res.gap };
  }
  return { ...s, phase: PHASE.END, screen: END_SEQUENCE[0], year: scenario.liquidation, teams, liquidation };
}

/** Back one screen in the end sequence. Nothing is recomputed; the screens are a view. */
export function prevScreen(s) {
  if (s.phase !== PHASE.END) throw new Error("The game is still running.");
  const i = END_SEQUENCE.indexOf(s.screen);
  return i <= 0 ? s : { ...s, screen: END_SEQUENCE[i - 1] };
}

export function nextScreen(s) {
  if (s.phase !== PHASE.END) throw new Error("The game is still running.");
  const i = END_SEQUENCE.indexOf(s.screen);
  return i < 0 || i === END_SEQUENCE.length - 1 ? s : { ...s, screen: END_SEQUENCE[i + 1] };
}

/**
 * Final ranking, on TVPI with net IRR alongside (NOTES §4).
 *
 * TVPI and DPI are the same number here — the secondary has turned everything to cash, so
 * RVPI is zero — and TVPI is the name the leaderboard has carried all game.
 */
export function podium(s, teamId = null) {
  return Object.values(s.teams)
    .map(t => ({ id: t.id, name: t.name, you: t.id === teamId, ...R.score(t.fund) }))
    .sort((a, b) => b.tvpi - a.tvpi);
}

/** All 60 ventures by multiple on capital raised, zombies and deaths at the bottom (NOTES §4). */
export function ventureRanking(scenario) {
  return scenario.order.map(cid => {
    const v = scenario.get(cid);
    let raised = 0, exit = null;
    for (const y of scenario.years) {
      const vy = v.years.get(y);
      if (!vy) continue;
      if (vy.raisedToDate != null) raised = Math.max(raised, vy.raisedToDate);
      if (vy.event && vy.eventAmount != null) exit = { year: y, amount: vy.eventAmount };
    }
    const dead = RULES.writeOffOutcomes.includes(v.outcome);
    const value = dead ? 0 : (exit ? exit.amount : (v.lastMark ? v.lastMark.post : 0));
    return {
      cid, name: v.name, real: v.real ? v.real.name : null, link: v.real ? v.real.link : null,
      outcome: v.outcome, sd: v.sd,
      raised, value, exit, dead,
      multiple: dead || !raised ? 0 : value / raised,
    };
  }).sort((a, b) => (a.dead === b.dead ? b.multiple - a.multiple : a.dead ? 1 : -1));
}

/** The five ventures the reveal names, taken from the ranking (NOTES.md §4). */
export function topFive(scenario, n = 5) {
  return ventureRanking(scenario).filter(r => !r.dead).slice(0, n);
}

/* ================= the team's own export (NOTES.md §6 D12) ================= */

/**
 * One team's fund as a panel, one row per company-year: the portfolio screen serialised.
 * `committed` sits beside `allocated` because the difference is the only record of what the
 * competition left the team, and it is what makes the scale-back discussable afterwards.
 */
export function teamPanel(s, scenario, teamId) {
  const t = s.teams[teamId];
  const rows = [];
  const held = new Set([...Object.keys(t.fund.invested)]);
  const asked = {};   // year -> cid -> committed
  for (const [year, deals] of Object.entries(s.allocations)) {
    for (const [cid, a] of Object.entries(deals)) {
      const mine = a.byTeam[teamId];
      if (mine) ((asked[year] ||= {})[cid] = mine.asked);
    }
  }
  for (const cid of held) {
    const v = scenario.get(cid);
    let fund = R.newFund(t.name);
    for (const year of [...scenario.playYears, scenario.liquidation]) {
      const flows = t.fund.flows.filter(f => f.cid === cid && f.year === year);
      const allocated = -flows.filter(f => f.amount < 0).reduce((s2, f) => s2 + f.amount, 0);
      const proceeds = flows.filter(f => f.amount > 0).reduce((s2, f) => s2 + f.amount, 0);
      const vy = v.years.get(year);
      const offered = vy && vy.roundOffered;
      if (!allocated && !proceeds && !offered && year !== scenario.liquidation) continue;
      rows.push({
        fund_name: t.name,
        company: v.name,
        company_real: v.real ? v.real.name : "",
        year,
        committed_musd: (asked[year] || {})[cid] ?? (offered ? 0 : ""),
        allocated_musd: allocated || (offered ? 0 : ""),
        proceeds_musd: proceeds || "",
        ownership_pct: "",     // filled below, from the replayed chain
        stake_value_musd: "",
        event: vy && vy.event ? vy.event : "",
      });
    }
  }
  // replay the ownership chain year by year so each row carries the stake as it then stood
  const chain = replayOwnership(t.fund, scenario);
  for (const r of rows) {
    const v = [...scenario.ventures.values()].find(x => x.name === r.company);
    const k = chain[v.id] && chain[v.id][r.year];
    if (k) { r.ownership_pct = k.ownership * 100; r.stake_value_musd = k.value; }
  }
  return rows.sort((a, b) => (a.company === b.company ? a.year - b.year : a.company < b.company ? -1 : 1));
}

/**
 * The eleven-column panel (NOTES.md §7): for each holding, what went in, what came back and
 * what the stake was carried at, year by year.
 *
 * The **0** matters. A blank means nothing was offered that year; a nought means a round was
 * offered and the team passed, which is a decision and should read as one.
 */
export function panel(fund, scenario, upTo = RULES.liquidation) {
  const years = [...scenario.playYears, scenario.liquidation].filter(y => y <= upTo);
  const chain = replayOwnership(fund, scenario);
  const ids = [...new Set(fund.flows.map(f => f.cid).filter(c => c !== R.CASH))];

  return {
    years,
    rows: ids.map(cid => {
      const v = scenario.get(cid);
      const closed = fund.closed[cid];
      const cells = years.map(y => {
        const flows = fund.flows.filter(f => f.cid === cid && f.year === y);
        const put = -flows.filter(f => f.amount < 0).reduce((s, f) => s + f.amount, 0);
        const got = flows.filter(f => f.amount > 0).reduce((s, f) => s + f.amount, 0);
        const vy = v.years.get(y);
        const offered = !!(vy && vy.roundOffered && vy.post != null);
        const held = (chain[cid] && chain[cid][y]) ? chain[cid][y].ownership > 0 : false;
        return {
          year: y,
          invested: put || null,
          // a nought only where the team could have acted and did not
          passed: !put && offered && held && (!closed || y <= closed.year),
          proceeds: got || null,
          value: (chain[cid] && chain[cid][y]) ? chain[cid][y].value : 0,
        };
      });
      return {
        cid, name: v.name, outcome: v.outcome,
        closedIn: closed ? closed.year : null,
        invested: fund.invested[cid] || 0,
        proceeds: fund.flows.filter(f => f.cid === cid && f.amount > 0).reduce((s, f) => s + f.amount, 0),
        ownership: fund.own[cid] || 0,
        cells,
      };
    }),
  };
}

/** Ownership and stake value per venture per year, replayed from the fund's own flows. */
export function replayOwnership(fund, scenario) {
  const out = {};
  const cids = new Set(fund.flows.map(f => f.cid).filter(c => c !== R.CASH));
  for (const cid of cids) {
    const v = scenario.get(cid);
    let own = 0;
    out[cid] = {};
    for (const year of [...scenario.playYears, scenario.liquidation]) {
      const vy = v.years.get(year);
      if (vy && vy.roundOffered && vy.post) own *= (1 - vy.size / vy.post);
      for (const f of fund.flows) {
        if (f.cid !== cid || f.year !== year) continue;
        if (f.amount < 0 && vy && vy.post) own += -f.amount / vy.post;
        if (f.amount > 0) own = 0;
      }
      const mark = R.markAsOf(v, year);
      // The mark does NOT decay between rounds (D15). This still applied the staleness
      // schedule year by year, so the panel and the team's export disagreed with the card
      // and with rules.js. The discount lands once, at the secondary.
      out[cid][year] = { ownership: own, value: own && mark ? own * mark.post : 0 };
    }
  }
  return out;
}
