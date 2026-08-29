/* rules.js — the maths, and nothing else.
 *
 * Pure functions over plain JSON-serialisable state. No DOM, no Firebase, no Date, no
 * randomness. Every fund operation returns a NEW fund; nothing is mutated in place, so
 * state.js reducers and net.js can hand these objects around freely.
 *
 * The single-fund path mirrors engine.py line for line and is verified against it by
 * dev/verify.mjs. The contested-allocation path (allocateRound, settleYear) has no Python
 * counterpart — it implements NOTES.md §3B and is covered by dev/test_rules.mjs.
 */

import { FUND, RULES, IRR } from "./config.js";

const EPS = 1e-9;

/* ================= ladder ================= */

/** Largest ladder rung at or below `cap`; 0 if none fits. */
export function rung(cap) {
  let best = 0;
  for (const x of RULES.ladder) if (x <= cap + EPS && x > best) best = x;
  return best;
}

/** Every rung a team may pick, given the cap. */
export function rungsUpTo(cap) {
  return RULES.ladder.filter(x => x <= cap + EPS);
}

/* ================= fund state ================= */

export function newFund(name = "fund") {
  return {
    name,
    cash: FUND.investable,
    own: {},        // cid -> current ownership fraction
    invested: {},   // cid -> total put in
    flows: [],      // {year, cid, amount}  negative out, positive in
    closed: {},     // cid -> {year, proceeds}
  };
}

const clone = f => ({
  name: f.name, cash: f.cash,
  own: { ...f.own }, invested: { ...f.invested },
  flows: f.flows.slice(), closed: { ...f.closed },
});

export const positions = f => Object.keys(f.own).length;
export const isHeld = (f, cid) => Object.prototype.hasOwnProperty.call(f.own, cid);
export const isClosed = (f, cid) => Object.prototype.hasOwnProperty.call(f.closed, cid);

/** Ownership scales down by the share of the new post-money the round represents. */
export function dilute(f, cid, size, post) {
  if (!isHeld(f, cid) || !post) return f;
  const g = clone(f);
  g.own[cid] = g.own[cid] * (1 - size / post);
  return g;
}

/** The largest rung this fund may commit to a round: 25% of the round, capped by cash. */
export function maxTicket(f, size, cid, cashOverride = null) {
  const room = size * RULES.ticketCap;
  if (!isHeld(f, cid) && positions(f) >= RULES.maxPositions) return 0;
  const cash = cashOverride == null ? f.cash : cashOverride;
  return rung(Math.min(room, cash));
}

export function buy(f, year, cid, amount, post) {
  if (amount <= 0 || post <= 0) return f;
  const g = clone(f);
  g.own[cid] = (g.own[cid] || 0) + amount / post;
  g.invested[cid] = (g.invested[cid] || 0) + amount;
  g.cash -= amount;
  g.flows.push({ year, cid, amount: -amount });
  return g;
}

/** The cid used for the capital returned to the LPs at liquidation, rather than a company. */
export const CASH = "__cash__";

/**
 * Whatever was never invested goes back to the LPs at the end. It was their money, called
 * and never put to work, so it is returned rather than confiscated. It also means a team
 * that under-deploys is judged on having done nothing, not on having lost everything.
 */
export function returnCash(f, year) {
  if (f.cash <= 0) return f;
  const g = clone(f);
  g.flows.push({ year, cid: CASH, amount: g.cash });
  g.cash = 0;
  return g;
}

export function receive(f, year, cid, amount) {
  const g = clone(f);
  g.flows.push({ year, cid, amount });
  g.closed[cid] = { year, proceeds: amount };
  delete g.own[cid];
  return g;
}

/* ================= marks ================= */

/** Last priced round at or before `year`, or null. */
export function markAsOf(venture, year) {
  let mark = null;
  for (const y of [...venture.years.keys()].sort((a, b) => a - b)) {
    if (y > year) break;
    const post = venture.years.get(y).post;
    if (post != null) mark = { year: y, post };
  }
  return mark;
}

export function discountForStaleness(years) {
  const d = RULES.discountByStaleness;
  const k = Math.min(years, 8);
  return k in d ? d[k] : RULES.discountBeyond;
}

/**
 * What one holding is carried at in `year`: the venture's last post-money, and nothing else.
 *
 * The mark does NOT decay while the game runs. An earlier version wrote it down year by year
 * on the staleness schedule so that the liquidation discount would not surprise anyone, and
 * that was the wrong call: players notice the drip, and explaining it mid-game is a
 * mechanical digression from the decision in front of them. A holding is carried at its last
 * round until somebody actually sells it, which is also what a real GP's books do.
 * The discount now lands once, in full, at the secondary sale — see liquidate() and D15.
 */
export function stakeValue(f, venture, year) {
  const own = f.own[venture.id];
  if (!own) return 0;
  const mark = markAsOf(venture, year);
  return mark ? own * mark.post : 0;
}

/** What a holding actually fetches in the liquidating secondary (NOTES.md D15). */
export function secondaryValue(own, mark, year) {
  if (!own || !mark) return 0;
  return own * mark.post * (1 - discountForStaleness(year - mark.year));
}

/** What the holdings are worth in `year`. */
export function nav(f, scenario, year) {
  let total = 0;
  for (const cid of Object.keys(f.own)) total += stakeValue(f, scenario.get(cid), year);
  return total;
}

/**
 * What the whole fund is worth: the holdings plus the capital not yet invested. Cash the
 * LPs have paid in is still their money, so it counts. On day one this makes the fund worth
 * $16.5M of a $20M commitment, which puts the fee drag on screen from the first minute
 * rather than leaving the fund looking as though it had lost everything.
 */
export function fundValue(f, scenario, year) {
  return nav(f, scenario, year) + f.cash;
}

/**
 * One holding, as the portfolio screen reports it (NOTES.md §7): plain figures, no ratios.
 * `proceeds` covers an exit and the 2025 secondary; `value` is the stake at its last mark,
 * written down for staleness, and is zero once the position has closed.
 */
export function holding(f, venture, year) {
  const cid = venture.id;
  const closed = f.closed[cid];
  return {
    id: cid,
    invested: f.invested[cid] || 0,
    proceeds: f.flows.filter(x => x.cid === cid && x.amount > 0).reduce((s, x) => s + x.amount, 0),
    value: closed ? 0 : stakeValue(f, venture, year),
    ownership: f.own[cid] || 0,
    closedIn: closed ? closed.year : null,
  };
}

/* ================= contested allocation (NOTES.md §3B) ================= */

/**
 * Settle one round.
 *
 *   requests: [{ team, amount, ownership }]   ownership = the holder's stake BEFORE this
 *                                             round dilutes it; 0 for a new entrant
 *
 * Order: the notional lead takes 25%. Existing holders are served first out of the
 * remaining 75%, capped at strict pro-rata (ownership x round size — exactly what keeps a
 * stake whole). Anything asked above that entitlement drops into the open pool and
 * competes with the new entrants. Either group scales down proportionally if it is
 * oversubscribed, so a $500k request receives five times what a $100k one does.
 */
export function allocateRound(size, requests) {
  const pool = size * (1 - RULES.leadShare);
  const cap = size * RULES.ticketCap;

  const rows = requests.map(r => {
    const ask = Math.max(0, Math.min(r.amount, cap));
    const claim = Math.min(ask, (r.ownership || 0) * size);
    return { team: r.team, ask, claim, open: ask - claim, allocated: 0 };
  });

  const claimed = rows.reduce((s, r) => s + r.claim, 0);

  if (claimed > pool + EPS) {
    // pro-rata holders alone exhaust the round; nothing reaches the open pool
    const scale = pool / claimed;
    for (const r of rows) r.allocated = r.claim * scale;
    return finishAllocation(rows, size, pool, scale, 0);
  }

  for (const r of rows) r.allocated = r.claim;
  const open = pool - claimed;
  const demand = rows.reduce((s, r) => s + r.open, 0);
  const openScale = demand > open + EPS ? open / demand : 1;
  for (const r of rows) r.allocated += r.open * openScale;
  return finishAllocation(rows, size, pool, 1, openScale);
}

function finishAllocation(rows, size, pool, proRataScale, openScale) {
  const byTeam = {};
  for (const r of rows) {
    byTeam[r.team] = {
      asked: r.ask,
      allocated: r.allocated < EPS ? 0 : r.allocated,
      proRataClaim: r.claim,
      scaledBack: r.allocated < r.ask - EPS,
    };
  }
  return {
    size, pool, leadTakes: size * RULES.leadShare,
    proRataScale, openScale,
    allocated: rows.reduce((s, r) => s + r.allocated, 0),
    demand: rows.reduce((s, r) => s + r.ask, 0),
    byTeam,
  };
}

/* ================= what a team may commit ================= */

/**
 * Cash a team still has to commit this year, after its other open commitments.
 * The ladder is capped by this, not by the fund's cash, so a team can never overdraw by
 * spreading commitments across several deals in the same window.
 */
export function budgetLeft(f, openCommitments, exceptCid = null) {
  let spoken = 0;
  for (const [cid, amt] of Object.entries(openCommitments || {})) {
    if (cid !== exceptCid) spoken += amt;
  }
  return Math.max(0, f.cash - spoken);
}

/** Would a commitment to `cid` need a portfolio slot the team does not have? */
export function slotAvailable(f, cid, openCommitments) {
  if (isHeld(f, cid)) return true;
  const pending = Object.keys(openCommitments || {}).filter(c => c !== cid && !isHeld(f, c)).length;
  return positions(f) + pending < RULES.maxPositions;
}

/** The rungs a team may pick for one deal, given everything else it has committed. */
export function offeredRungs(f, cid, size, openCommitments) {
  if (!slotAvailable(f, cid, openCommitments)) return [];
  const cash = budgetLeft(f, openCommitments, cid);
  return rungsUpTo(Math.min(size * RULES.ticketCap, cash));
}

/* ================= the year ================= */

/**
 * Exits and deaths land before the window opens, so nobody commits to a venture that has
 * already gone (NOTES §3A). Proceeds are the fund's ownership times the deal amount.
 */
export function resolveEvents(f, scenario, year) {
  let g = f;
  for (const { id, y } of scenario.rowsFor(year)) {
    if (!y.event || !isHeld(g, id)) continue;
    const amt = y.eventAmount == null ? 0 : y.eventAmount;
    g = receive(g, year, id, amt ? g.own[id] * amt : 0);
  }
  return g;
}

/** Every deal open for decisions in `year`, in CSV order. */
export function openDeals(scenario, year) {
  const investing = scenario.investYears.includes(year);
  return scenario.rowsFor(year)
    .filter(({ y }) => y.roundOffered && y.post != null && y.size != null)
    .map(({ id, v, y }) => ({ id, venture: v, year: y, size: y.size, post: y.post, investing }));
}

/**
 * Resolve every contested deal of the year.
 *
 *   funds:       { team -> fund }
 *   commitments: { team -> { cid -> amount } }  what each team asked for
 *
 * Dilution lands on every holder whether or not it follows on — that is what makes
 * pro-rata rights worth something. Pro-rata claims are measured on ownership as the team
 * saw it when the window was open, i.e. before this year's dilution.
 */
export function settleYear(scenario, year, funds, commitments) {
  const out = {};
  for (const [team, f] of Object.entries(funds)) out[team] = f;

  const ownAtOpen = {};
  for (const [team, f] of Object.entries(out)) ownAtOpen[team] = { ...f.own };

  const allocations = {};   // cid -> allocation result
  const investing = scenario.investYears.includes(year);

  for (const deal of openDeals(scenario, year)) {
    const { id, size, post } = deal;

    const requests = [];
    for (const [team, f] of Object.entries(out)) {
      if (isClosed(f, id)) continue;
      const held = isHeld(f, id);
      if (!held && !investing) continue;             // investment period is closed
      const want = (commitments[team] || {})[id] || 0;
      if (want > 0) requests.push({ team, amount: want, ownership: ownAtOpen[team][id] || 0 });
    }

    // dilution first, and for everyone holding the venture
    for (const [team, f] of Object.entries(out)) {
      if (isHeld(f, id)) out[team] = dilute(f, id, size, post);
    }

    if (!requests.length) continue;
    const alloc = allocateRound(size, requests);
    allocations[id] = alloc;
    for (const [team, a] of Object.entries(alloc.byTeam)) {
      if (a.allocated > 0) out[team] = buy(out[team], year, id, a.allocated, post);
    }
  }

  // defensive: no team may end the year overdrawn. budgetLeft() should already prevent it.
  const overdrawn = [];
  for (const [team, f] of Object.entries(out)) if (f.cash < -EPS) overdrawn.push(team);

  return { funds: out, allocations, overdrawn };
}

/* ================= liquidation ================= */

/**
 * 2025: the year's events resolve, then every remaining position is sold in a secondary at
 * a discount to its last mark. Dead and zombie ventures are worth zero (NOTES §2).
 */
export function liquidate(f, scenario) {
  const year = scenario.liquidation;
  let g = resolveEvents(f, scenario, year);

  const carrying = {};   // what the position was carried at, before the sale
  const realised = {};

  for (const cid of Object.keys(g.own)) {
    const v = scenario.get(cid);
    carrying[cid] = stakeValue(g, v, year);
  }
  for (const cid of Object.keys(g.own).slice()) {
    const v = scenario.get(cid);
    if (RULES.writeOffOutcomes.includes(v.outcome)) { realised[cid] = 0; continue; }
    realised[cid] = secondaryValue(g.own[cid], v.lastMark, year);
  }
  for (const cid of Object.keys(realised)) g = receive(g, year, cid, realised[cid]);

  // how stale each holding was, so the screen can say why the discount was what it was
  const staleness = {};
  for (const cid of Object.keys(carrying)) {
    const mark = scenario.get(cid).lastMark;
    staleness[cid] = mark ? year - mark.year : null;
  }
  const paper = Object.values(carrying).reduce((s, x) => s + x, 0);
  const cash = Object.values(realised).reduce((s, x) => s + x, 0);
  const returned = g.cash;
  g = returnCash(g, year);
  return { fund: g, carrying, realised, staleness, paper, cash, returned, gap: paper - cash };
}

/* ================= scoring ================= */

/** IRR by bisection on a series of yearly cash flows. Mirrors engine.py exactly. */
export function irr(flows, extra = null) {
  const cf = {};
  for (const { year, amount } of flows) cf[year] = (cf[year] || 0) + amount;
  if (extra && extra.amount) cf[extra.year] = (cf[extra.year] || 0) + extra.amount;
  const years = [...new Set([...Object.keys(cf).map(Number), IRR.baseYear])].sort((a, b) => a - b);
  const npv = r => years.reduce((s, y) => s + (cf[y] || 0) / Math.pow(1 + r, y - IRR.baseYear), 0);
  let lo = IRR.lo, hi = IRR.hi;
  for (let i = 0; i < IRR.iterations; i++) {
    const mid = (lo + hi) / 2;
    if (npv(mid) > 0) lo = mid; else hi = mid;
  }
  return lo;
}

/** LP and GP split of total distributions D (NOTES.md D16). */
export function waterfall(distributions) {
  const excess = Math.max(0, distributions - FUND.committed);
  const carry = FUND.carry * excess;
  return {
    lp: Math.min(distributions, FUND.committed) + (1 - FUND.carry) * excess,
    carry,
    gp: FUND.fee + carry,
  };
}

/**
 * The LP's own cash flows, under the whole-fund (European) waterfall: the full $20M is paid
 * in at the close, then every distribution returns capital first and splits 80/20 only once
 * the LPs are whole.
 *
 * Paid-in capital, not invested capital, is the denominator every LP metric uses in
 * practice, and it includes the fees they paid. Because this fund draws down once at the
 * close, paid-in is $20M for every team from the first year, so no team can flatter its
 * ratios by leaving capital undeployed.
 */
export function lpCashFlows(f, terminal = null) {
  const by = {};
  for (const { year, amount } of f.flows) if (amount > 0) by[year] = (by[year] || 0) + amount;
  if (terminal && terminal.amount) by[terminal.year] = (by[terminal.year] || 0) + terminal.amount;
  const out = [{ year: IRR.baseYear, amount: -FUND.committed }];
  let returned = 0;
  for (const y of Object.keys(by).map(Number).sort((a, b) => a - b)) {
    const d = by[y];
    const toCapital = Math.max(0, Math.min(d, FUND.committed - returned));
    returned += toCapital;
    out.push({ year: y, amount: toCapital + (1 - FUND.carry) * (d - toCapital) });
  }
  return out;
}

/** Net IRR to the LPs, or null while it has no meaning. */
export function netIrrOf(f, terminal = null) {
  const flows = lpCashFlows(f, terminal);
  const inflow = flows.filter(x => x.amount > 0);
  if (!inflow.length) return null;
  const years = new Set(flows.filter(x => x.amount !== 0).map(x => x.year));
  if (years.size < 2) return null;
  return irr(flows);
}

/**
 * Fund metrics.
 *
 * `scenario` + `year` are optional. Supply them during play and the current mark stands in
 * as a terminal distribution, which is how a GP reports interim numbers. Leave them out
 * after liquidation, when the portfolio is already cash and RVPI is zero.
 *
 * Everything reported is net to the LPs: DPI, RVPI and TVPI are on paid-in capital and
 * after carry, and the IRR is the LPs' own. Gross deal-level multiples are deliberately
 * absent (see the podium decision), because a fund can post a huge one while losing its
 * investors money.
 */
export function score(f, scenario = null, year = null) {
  const deployed = Object.values(f.invested).reduce((s, x) => s + x, 0);
  const inflows = f.flows.filter(x => x.amount > 0);
  const exitProceeds = inflows.filter(x => x.cid !== CASH).reduce((s, x) => s + x.amount, 0);
  const returnedCash = inflows.filter(x => x.cid === CASH).reduce((s, x) => s + x.amount, 0);
  const distributions = exitProceeds + returnedCash;
  const navNow = scenario ? nav(f, scenario, year) : 0;
  const undrawn = scenario ? f.cash : 0;      // still the LPs' money, still fund value

  const realised = waterfall(distributions);
  const asIfLiquidated = waterfall(distributions + navNow + undrawn);
  const paidIn = FUND.committed;

  return {
    positions: Object.keys(f.invested).length,
    deployed,
    uninvested: f.cash,
    distributions,          // everything the fund paid out: exits, the secondary, and the
                            // capital it never invested
    exitProceeds,           // just the companies
    returnedCash,           // just the uninvested capital
    nav: navNow,            // holdings at their last mark, written down for staleness
    fundValue: navNow + undrawn,
    paidIn,

    lpDistributed: realised.lp,   // cash the LPs have actually received
    lpTotal: asIfLiquidated.lp,   // capital returned plus their share of the profit
    dpi: realised.lp / paidIn,
    rvpi: (asIfLiquidated.lp - realised.lp) / paidIn,
    tvpi: asIfLiquidated.lp / paidIn,
    // undefined until money has come back AND time has passed: in the first year the call
    // and the mark sit on the same date, and a rate of return over no time is meaningless
    netIrr: netIrrOf(f, navNow + undrawn ? { year, amount: navNow + undrawn } : null),

    carry: realised.carry,
    gpProfit: FUND.fee + realised.carry,
    gpProfitIfLiquidated: FUND.fee + asIfLiquidated.carry,
    grossCcr: deployed ? exitProceeds / deployed : 0,   // deal level, not reported on screen
  };
}

/* ================= single-fund run (the engine.py mirror) ================= */

/**
 * policy(row, held, fund) -> desired amount, 0 to pass.
 * `row` is {id, venture, year} for the venture-year on offer.
 * Used by dev/local.js and by dev/verify.mjs, which checks it against engine.py.
 */
export function runSolo(policy, scenario, name = "fund") {
  let f = newFund(name);

  for (const year of scenario.playYears) {
    f = resolveEvents(f, scenario, year);
    const investing = scenario.investYears.includes(year);
    for (const { id, v, y } of scenario.rowsFor(year)) {
      if (!y.roundOffered || y.post == null || y.size == null) continue;
      if (isClosed(f, id)) continue;
      const held = isHeld(f, id);
      f = dilute(f, id, y.size, y.post);            // dilution lands either way
      if (!held && !investing) continue;
      const want = policy({ id, venture: v, year: y }, held, f);
      if (want <= 0) continue;
      f = buy(f, year, id, Math.min(want, maxTicket(f, y.size, id)), y.post);
    }
  }
  const liq = liquidate(f, scenario);
  return { fund: liq.fund, liquidation: liq };
}
