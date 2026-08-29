/* scenario.js — turns the scenario CSV into the game model.
 *
 * Pure: no DOM, no network, no fetching. The caller supplies the CSV text (fetch in the
 * browser, fs in node) and gets back a Scenario object.
 *
 * The model keeps the authoring data (`real`) in one clearly named place so it can be
 * stripped in a single call. See stripReal() and the note above it.
 */

import { RULES } from "./config.js";

/* ---------- CSV (RFC4180: quoted fields, embedded commas and newlines) ---------- */
export function parseCSV(text) {
  text = text.replace(/^﻿/, "");
  const rows = [];
  let row = [], f = "", q = false, i = 0;
  while (i < text.length) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') { f += '"'; i += 2; continue; }
        q = false; i++; continue;
      }
      f += c; i++; continue;
    }
    if (c === '"') { q = true; i++; continue; }
    if (c === ",") { row.push(f); f = ""; i++; continue; }
    if (c === "\r") { i++; continue; }
    if (c === "\n") { row.push(f); rows.push(row); row = []; f = ""; i++; continue; }
    f += c; i++;
  }
  if (f.length || row.length) { row.push(f); rows.push(row); }
  if (!rows.length) return [];
  const head = rows.shift().map(h => h.trim());
  return rows.filter(r => r.length > 1).map(r => {
    const o = {};
    head.forEach((h, j) => { o[h] = (r[j] ?? "").trim(); });
    return o;
  });
}

/* ---------- field readers ---------- */
const str = v => (v == null ? "" : String(v).trim());
const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
const int = v => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : null; };
const bool = v => num(v) === 1;
const list = v => str(v).split(";").map(s => s.trim()).filter(Boolean);
const pipeList = v => str(v).split("|").map(s => s.trim()).filter(Boolean);
const json = v => { const s = str(v); if (!s) return []; try { return JSON.parse(s); } catch { return []; } };

/* ---------- one venture-year ---------- */
function readYear(r) {
  return {
    year: int(r.year),
    active: bool(r.active),

    // traction
    revenue: num(r.revenue_musd),
    employees: int(r.employees),
    employeesFilled: int(r.employees_filled),
    raisedToDate: num(r.raised_to_date_musd),   // display only, never in the equity maths

    // this year's deal
    roundOffered: bool(r.round_offered),
    roundType: str(r.round_type),
    roundLabel: str(r.round_label),
    size: num(r.round_size_musd),
    post: num(r.round_post_musd),
    lead: list(r.round_lead),
    investors: list(r.round_investors),
    upDownFlat: str(r.round_up_down_flat),
    investorOwnershipPct: num(r.round_investor_ownership_pct),
    leadProfile: str(r.round_lead_profile),
    dealSynopsis: str(r.deal_synopsis),

    // who is backing this round; filled in by buildScenario once history is known
    backers: null,

    // the year's copy
    news: list(r.news),
    businessStatus: str(r.business_status),
    descriptionWeb: str(r.description_web),
    descriptionSource: str(r.description_source),
    webTagline: str(r.web_tagline),
    webMilestone: str(r.web_milestone),
    foundersDeparted: list(r.founders_departed),
    founderBios: json(r.founder_bios),

    // outcome
    event: str(r.event),
    eventAmount: num(r.event_amount_musd),
    pctAcquired: num(r.pct_acquired),
  };
}

/* ---------- static attributes ---------- */
function readVenture(r) {
  return {
    id: str(r.CompanyID),
    name: str(r.name),
    outcome: str(r.outcome),
    entryYear: int(r.entry_year),
    founded: int(r.founded),
    country: str(r.country),
    hqCity: str(r.hq_city),
    industry: str(r.industry),
    verticals: list(r.verticals),
    founders: list(r.founders),
    peopleRole: str(r.people_role),
    description: str(r.description),
    descriptionShort: str(r.description_short),
    competitors: list(r.competitors),
    competitorsDetail: pipeList(r.competitors_detail),
    founderSchools: list(r.founder_schools),
    founderPrior: list(r.founder_prior),
    femaleFounders: int(r.female_founders) || 0,

    // SD was kept out of the software entirely until 2026-08-26, when Nicola reviewed the
    // classifier's 12 picks by hand, corrected them to 13, and asked for a filter. It is
    // his judgement on the board now, not the classifier's, which is why it may travel.
    sd: bool(r.sd),

    // AUTHORING DATA — never sent to a player device before the end game.
    // sd is here rather than on the venture because SD is not a game concept (NOTES.md §1);
    // it exists in the file and must not travel with the card.
    real: {
      name: str(r.name_real),
      founders: list(r.founders_real),
      website: str(r.website_real),
      // Where the end-game reveal points. The live site for most; a 2020 Wayback capture for
      // the eight domains that no longer serve the company (one of them is now a nail salon).
      link: str(r.link_real),
      genders: list(r.founder_genders),
    },

    years: new Map(),
  };
}

/* ---------- build ---------- */
export function buildScenario(rows) {
  if (!rows.length) throw new Error("The scenario file is empty.");
  for (const k of ["CompanyID", "year", "round_offered", "round_post_musd", "outcome"]) {
    if (!(k in rows[0])) throw new Error(`The scenario file is missing the column "${k}".`);
  }

  const ventures = new Map();
  const order = [];                 // CSV order — the engine iterates in this order
  const yearSet = new Set();

  for (const r of rows) {
    const id = str(r.CompanyID);
    if (!ventures.has(id)) { ventures.set(id, readVenture(r)); order.push(id); }
    const vy = readYear(r);
    if (vy.year == null) continue;
    ventures.get(id).years.set(vy.year, vy);
    yearSet.add(vy.year);
  }

  // Who is backing each round, in the four states a card can show (NOTES.md §5). An
  // insider round is one where every name has been in before and nobody leads: in venture
  // that often means no outside investor would price the company, and it lands exactly when
  // a team is deciding whether to double down. Derived here, once, not in the card.
  for (const v of ventures.values()) {
    const seen = new Set();
    for (const y of [...v.years.keys()].sort((x, z) => x - z)) {
      const vy = v.years.get(y);
      const lead = vy.lead.filter(Boolean);
      const others = vy.investors.filter(n => !lead.includes(n));
      if (!vy.roundOffered) vy.backers = null;
      else if (lead.length) vy.backers = { state: "lead", lead, others };
      else if (!vy.investors.length) vy.backers = { state: "unknown", lead: [], others: [] };
      else if (vy.investors.every(n => seen.has(n))) vy.backers = { state: "insider", lead: [], others };
      else vy.backers = { state: "noLead", lead: [], others: others.filter(n => !seen.has(n)) };
      for (const n of vy.investors) seen.add(n);
    }
  }

  // last priced round per venture — the mark the liquidating secondary discounts
  for (const v of ventures.values()) {
    let mark = null;
    for (const y of [...v.years.keys()].sort((a, b) => a - b)) {
      const vy = v.years.get(y);
      if (vy.post != null) mark = { year: y, post: vy.post };
    }
    v.lastMark = mark;
  }

  const years = [...yearSet].sort((a, b) => a - b);
  const [py0, py1] = RULES.playYears;
  const [iy0, iy1] = RULES.investYears;

  return {
    ventures, order, years,
    playYears: years.filter(y => y >= py0 && y <= py1),
    investYears: years.filter(y => y >= iy0 && y <= iy1),
    liquidation: RULES.liquidation,
    // every venture-year in CSV order, filtered to one year — the engine's iteration unit
    rowsFor(year) {
      const out = [];
      for (const id of order) {
        const vy = ventures.get(id).years.get(year);
        if (vy) out.push({ id, v: ventures.get(id), y: vy });
      }
      return out;
    },
    get(id) { return ventures.get(id); },
  };
}

/**
 * The description to print. Always the rewritten profile in `description` — never the
 * archived site copy in `description_web`, which this used to prefer.
 *
 * The site text came off Wayback captures and it was page furniture: mailing-list prompts,
 * nav menus, one parked-domain notice, and a dozen ventures whose home page was in French,
 * German, Danish or Spanish. Several were under 100 characters. It also carried the higher
 * leak risk of the two, being verbatim marketing copy a student could paste into a search
 * box. `description` is the PitchBook profile rewritten venture by venture (descriptions.py):
 * uniform in length and register, and phrased so it matches nothing on the web.
 *
 * `description_web`, `description_source` and `web_tagline` stay in the CSV as authoring
 * history. Nothing reads them.
 */
export function descriptionFor(venture) {
  return { text: venture.description, source: "profile", year: null };
}

/**
 * A scenario made of one published year, for the player's side of the wire.
 *
 * `rules.js` and `state.js` are pure and take a scenario; they must run identically on the
 * host, which holds all eleven years, and on a player's laptop, which holds one. Rather than
 * fork those functions, this wraps a feed in the same shape they already expect.
 *
 * The guarantee is structural, not a filter: `rowsFor(y)` returns rows for the published
 * year and an empty array for any other, so a player's copy of the game cannot answer a
 * question about 2019 in 2016 — there is nothing there to answer with. The venture objects
 * are what `publishYear()` allowed through, so no `outcome`, no `lastMark`, no real names.
 */
const span = ([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

export function scenarioFromFeeds(feeds) {
  const list = [...feeds].sort((a, b) => a.year - b.year);
  const ventures = new Map();
  const order = [];
  for (const feed of list) {
    for (const d of feed.deals || []) {
      const { year: y, id, ...rest } = d;
      const prev = ventures.get(id);
      if (prev) { prev.years.set(feed.year, y); Object.assign(prev, rest); }
      else { ventures.set(id, { ...rest, id, years: new Map([[feed.year, y]]) }); order.push(id); }
    }
  }
  const years = list.map(f => f.year);
  return {
    ventures, order, years,
    playYears: span(RULES.playYears),
    investYears: span(RULES.investYears),
    liquidation: RULES.liquidation,
    rowsFor(year) {
      if (!years.includes(year)) return [];      // a year never published simply is not here
      return order
        .filter(id => ventures.get(id).years.has(year))
        .map(id => ({ id, v: ventures.get(id), y: ventures.get(id).years.get(year) }));
    },
    get(id) { return ventures.get(id); },
  };
}

export function scenarioFromFeed(feed) {
  const ventures = new Map();
  const order = [];
  for (const d of feed.deals || []) {
    const { year: y, id, ...rest } = d;
    // shaped like a venture: static attributes, plus a years map holding this year alone
    ventures.set(id, { ...rest, id, years: new Map([[feed.year, y]]) });
    order.push(id);
  }
  return {
    ventures, order,
    years: [feed.year],
    // config holds these as inclusive [first, last] pairs; the real scenario expands them
    // against the CSV's years, and the pure functions want the expanded lists either way
    playYears: span(RULES.playYears),
    investYears: span(RULES.investYears),
    liquidation: RULES.liquidation,
    rowsFor(year) {
      if (year !== feed.year) return [];      // the whole point: no other year exists here
      return order.map(id => ({ id, v: ventures.get(id), y: ventures.get(id).years.get(year) }));
    },
    get(id) { return ventures.get(id); },
  };
}

/* ---------- the leak boundary ----------
 * The host holds the full scenario; only the current year is published, and only through
 * this. Nine leak classes have escaped a check before (HANDOFF §6), so this drops the
 * whole `real` object rather than naming fields to remove.
 */
export function publicVenture(v) {
  const { real, ...rest } = v;
  return rest;
}

export function stripReal(scenario) {
  const ventures = new Map();
  for (const [id, v] of scenario.ventures) ventures.set(id, publicVenture(v));
  return { ...scenario, ventures, get: id => ventures.get(id) };
}

/**
 * Publishing feed for one year: static attributes plus that year's row.
 *
 * **An allowlist, not a blacklist.** This used to be `const { real, years, ...rest } = v`,
 * which removed the two fields somebody thought of and forwarded everything else. It was
 * publishing `outcome` — literally exit / zombie / dead / progressing for all sixty ventures
 * — and `lastMark`, a valuation carrying a year as late as 2025, to every player in 2015.
 * Both are the answer to the game, and both rode along simply because they were added to the
 * venture after the boundary was written. A blacklist cannot survive a new field; an
 * allowlist fails closed, which is the only safe direction here.
 *
 * Adding a field to the venture and wanting players to see it means adding it HERE, on
 * purpose. `dev/test_rules.mjs` pins this list so it cannot drift unnoticed.
 */
export const PUBLISHED_FIELDS = [
  "id", "name", "entryYear", "founded", "country", "hqCity", "industry", "verticals",
  "founders", "peopleRole", "description", "descriptionShort",
  "competitors", "competitorsDetail", "founderSchools", "founderPrior",
  "sd",              // the sustainability filter reads it (NOTES §1, reviewed by hand)
];

/**
 * The year row, allowlisted for the same reason as the venture above. It also drops the
 * archived website copy — `descriptionWeb`, `descriptionSource`, `webTagline`,
 * `webMilestone` — which nothing has rendered since 2026-08-28 and which was going over the
 * wire to every player as dead weight. Fewer fields is a smaller payload and less surface.
 */
export const PUBLISHED_YEAR_FIELDS = [
  "year", "active", "revenue", "employees", "employeesFilled", "raisedToDate",
  "roundOffered", "roundType", "roundLabel", "size", "post",
  "lead", "investors", "backers", "upDownFlat", "investorOwnershipPct", "leadProfile",
  "dealSynopsis", "news", "businessStatus", "foundersDeparted", "founderBios",
  "event", "eventAmount", "pctAcquired",
];

export function publishYear(scenario, year) {
  return scenario.rowsFor(year).map(({ id, v, y }) => {
    const out = { id };
    for (const k of PUBLISHED_FIELDS) if (k in v) out[k] = v[k];
    const row = {};
    for (const k of PUBLISHED_YEAR_FIELDS) if (k in y) row[k] = y[k];
    out.year = row;    // this year's row, and only this year's
    return out;
  });
}
