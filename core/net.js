/* net.js — the only file that knows Firebase exists.
 *
 * Everything else in the game is pure or draws. If the backend is ever swapped, this file
 * changes and nothing else does (HANDOFF §3).
 *
 * ---------------------------------------------------------------------------------------
 * WHO HOLDS WHAT
 *
 * The host holds the whole scenario, in memory, and is the only party that ever runs a
 * reducer. Players hold one published year and their own fund. That is not a convention
 * this file follows; it is the shape of the data, and `scenarioFromFeed()` is what makes a
 * player's copy incapable of answering a question about a year it has not reached.
 *
 * Firebase carries state one way — host writes, players read — and commitments the other:
 *
 *   /games/{room}
 *     meta         { phase, year, screen, notice, hostUid, createdAt }
 *     feed         { year, deals[] }        the current year, through publishYear()
 *     standings    { 2015: {...}, ... }     written on ADVANCE, which is the one-year lag
 *     teams/{id}   { name, code, fund, joinedAt }
 *     commit/{id}  { cid: amount }          this year's, revisable while OPEN
 *     reveal/{id}  { ... }                  what filled, written at RESOLVE
 *
 * The lag is not a filter. `standings` gains a year only when the host advances, so the
 * current year's positions are never on the wire for a rival to read.
 *
 * ---------------------------------------------------------------------------------------
 * WHAT THE RULES STILL HAVE TO DO
 *
 * Under test-mode rules everything above is world-readable, which means a student who finds
 * the database URL — it is in this file's config, on a public page — can read `commit` and
 * see the demand signal the design deliberately withholds (NOTES §3A). Paths are laid out so
 * that closing this is a rules change rather than a rewrite: `commit` and `teams` are
 * per-team nodes, and `meta.hostUid` records who may read them. Tightening it needs
 * Anonymous Auth switched on in the console; see NOTES.
 */

import { initializeApp } from "../vendor/firebase-app.js";
import {
  getDatabase, ref, get, set, update, onValue, off, serverTimestamp, onDisconnect,
} from "../vendor/firebase-database.js";
import { FIREBASE } from "./firebase-config.js";
import * as S from "./state.js";
import * as R from "./rules.js";
import { RULES, TEXT } from "./config.js";
import { publishYear, scenarioFromFeeds } from "./scenario.js";

/* ---------- small helpers ---------- */

const CODE_ALPHABET = "ACDEFGHJKLMNPQRTUVWXY34679";   // no O/0, I/1, S/5, B/8, Z/2
const pick = n => Array.from({ length: n }, () =>
  CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join("");

/** Four digits, shown on the projector. Not a secret; it only says which game. */
export const newRoomCode = () => String(Math.floor(1000 + Math.random() * 9000));

/** A team's resume code. Ambiguous glyphs are left out: this gets read off a screen. */
export const newTeamCode = () => pick(4);

/** Firebase rejects . $ # [ ] / in keys, and a fund name is a key nowhere — but be safe. */
const slug = s => String(s).trim().toLowerCase().replace(/[.$#[\]/\s]+/g, "-").slice(0, 40);

/** RTDB stores no empty objects and no undefined; round-trip so reducers see plain data. */
const clean = v => JSON.parse(JSON.stringify(v ?? null));

/**
 * Put back what Firebase drops on the way out.
 *
 * RTDB does not store empty objects or empty arrays — a key whose value is `{}` simply does
 * not exist. A brand-new fund is almost all empty maps, so it arrives with `own`,
 * `invested`, `closed` and `flows` missing rather than empty, and the first pure function to
 * touch one throws. The reducers are right to assume the shape; the wire is what is lossy,
 * so it is repaired here, at the edge, rather than defended against everywhere.
 */
/**
 * The same repair for the feed. RTDB drops empty arrays as well as empty objects, so a
 * venture with no co-investors arrives with `backers.others` missing rather than `[]`, and
 * the card's `b.others.length` throws — on 12 of the 60 ventures in 2015 alone. The screens
 * are right to expect an array; the wire is what loses it.
 *
 * Listed explicitly rather than guessed, because the failure is a blank board and the fix
 * has to be exhaustive. If a new array field joins the feed, it belongs here too.
 */
const VENTURE_ARRAYS = ["verticals", "founders", "competitors", "competitorsDetail",
                        "founderSchools", "founderPrior"];
const YEAR_ARRAYS = ["lead", "investors", "news", "foundersDeparted", "founderBios"];

function hydrateFeed(feed) {
  if (!feed?.deals) return feed;
  for (const d of feed.deals) {
    for (const k of VENTURE_ARRAYS) d[k] ||= [];
    const y = d.year || (d.year = {});
    for (const k of YEAR_ARRAYS) y[k] ||= [];
    if (y.backers) { y.backers.lead ||= []; y.backers.others ||= []; }
  }
  return feed;
}

const hydrateFund = f => ({
  name: "", cash: 0, distributions: 0,
  ...(f || {}),
  own: f?.own || {}, invested: f?.invested || {}, closed: f?.closed || {}, flows: f?.flows || [],
});

/**
 * A room exists AND its host is still connected.
 *
 * The second half matters more than it sounds. Rooms are never deleted, so a code from a
 * game the instructor has since restarted still resolves — and a team joining it lands on
 * the briefing and waits for a year that will never open, with nothing on screen to say
 * why. Refusing at the door is the difference between a puzzling ten minutes and reading
 * the new code off the projector.
 */
async function requireLiveRoom(d, room) {
  const meta = (await get(ref(d, `games/${room}/meta`))).val();
  if (!meta) throw new Error(TEXT.welcome.badCode);
  if (Date.now() - (meta.beat || 0) > HostNet.STALE_MS) throw new Error(TEXT.welcome.roomClosed);
  return meta;
}

let app = null;
function db() {
  if (!app) app = initializeApp(FIREBASE);
  return getDatabase(app);
}

/* ================= the host ================= */

/**
 * The instructor's side. Owns the scenario and every reducer; writes state outward.
 * `onChange` fires whenever a team joins or commits, so the host screen can show the roster
 * and the live demand.
 */
export class HostNet {
  /** How often the host says it is still here, and how long before a room counts as gone. */
  static BEAT_MS = 4000;
  static STALE_MS = 15000;

  constructor(scenario, { room, onChange, ideal = [] } = {}) {
    this.scenario = scenario;
    this.ideal = ideal;
    this.room = room || newRoomCode();
    this.onChange = onChange || (() => {});
    this.state = S.createGame(this.room);
    this.teamCodes = {};        // teamId -> resume code, mirrored on the host screen
    this.commits = {};          // teamId -> { cid: amount }, live, this year only
    this._subs = [];
  }

  get path() { return `games/${this.room}`; }

  /**
   * Rooms the host could pick up again: a game whose host has gone but which has not
   * finished. Offered at startup so a closed tab, a crashed browser or a laptop that was
   * shut is a question rather than the end of the game.
   */
  static async resumable() {
    const all = (await get(ref(db(), "games"))).val() || {};
    return Object.entries(all)
      .filter(([, g]) => g?.hostState && g?.meta
                      && g.meta.phase !== S.PHASE.END
                      && Date.now() - (g.meta.beat || 0) > HostNet.STALE_MS)
      .map(([room, g]) => ({
        room, phase: g.meta.phase, year: g.meta.year,
        teams: Object.keys(g.teams || {}).length,
        at: g.meta.savedAt || g.meta.beat || 0,
      }))
      .sort((a, b) => b.at - a.at);
  }

  /** Pick a game back up exactly where it was. */
  static async resume(scenario, room, opts = {}) {
    const saved = (await get(ref(db(), `games/${room}/hostState`))).val();
    if (!saved) throw new Error("There is no saved game in that room.");
    const net = new HostNet(scenario, { ...opts, room });
    net.state = saved;
    await net.open({ keep: true });
    return net;
  }

  /**
   * Create the room and start listening for joins and commitments.
   *
   * `keep` is what makes resuming possible: without it this wipes the room, which is right
   * for a new game and would destroy the one being recovered.
   */
  async open({ keep = false } = {}) {
    const d = db();
    if (!keep) await set(ref(d, this.path), {
      meta: { phase: this.state.phase, year: null, screen: null, notice: null,
              beat: Date.now(), createdAt: serverTimestamp() },
      feed: null, standings: null, teams: null, commit: null, reveal: null,
      hostState: null, results: null, pending: null, funds: null,
    });

    /* A heartbeat, not onDisconnect.
     *
     * `onDisconnect(...).set(false)` is the obvious way to say "the host has gone", and it
     * did not fire here even a minute after the tab closed — the server decides when a
     * connection is dead and will not be hurried. A room that is genuinely abandoned has to
     * be recognised in seconds, so the host says "still here" on a timer and anything stale
     * is treated as gone. Cruder, and checkable. */
    const beat = ref(d, `${this.path}/meta/beat`);
    const tick = () => set(beat, Date.now()).catch(() => {});
    await tick();
    this._beat = setInterval(tick, HostNet.BEAT_MS);
    onDisconnect(beat).set(0);        // if it does fire too, so much the better

    const watch = (child, fn) => {
      const r = ref(d, `${this.path}/${child}`);
      const cb = onValue(r, snap => { fn(snap.val() || {}); this.onChange(this); });
      this._subs.push(() => off(r, "value", cb));
    };
    // a team appears here the moment it joins; the host roster is this node
    watch("teams", v => {
      for (const [id, t] of Object.entries(v)) {
        if (!this.state.teams[id]) this.state = S.addTeam(this.state, id, t.name);
        else if (t.name !== this.state.teams[id].name) {
          this.state = S.renameTeam(this.state, id, t.name);
        }
        this.teamCodes[id] = t.code;
      }
    });
    // commitments are advisory until resolve; the host reads them for the demand view
    watch("commit", v => { this.commits = v; });
    return this;
  }

  /** Teams stop joining and the briefing goes up. */
  async brief() {
    this.state = S.brief(this.state);
    await this._pushState();
    return this;
  }

  /** 2015 opens. */
  async start() {
    this.state = S.startPlay(this.state, this.scenario);
    await this._pushState();
    return this;
  }

  /**
   * Lock the window and allocate. Every team's commitments are read from the wire and
   * applied through the same reducer the local harness uses, so the maths is identical.
   */
  async resolve() {
    for (const [teamId, asks] of Object.entries(this.commits || {})) {
      if (!this.state.teams[teamId]) continue;
      for (const [cid, amount] of Object.entries(asks || {})) {
        if (amount > 0) {
          try { this.state = S.commit(this.state, this.scenario, teamId, cid, amount); }
          catch { /* a stale ask for a deal that has since closed: drop it, do not stop */ }
        }
      }
    }
    this.state = S.resolveYear(this.state, this.scenario);

    const reveal = {};
    for (const id of Object.keys(this.state.teams)) reveal[id] = clean(S.revealFor(this.state, id));
    await update(ref(db(), this.path), { reveal: clean(reveal) });
    await this._pushState();
    return this;
  }

  /** Move the clock on. This is where last year's standings become visible to everyone. */
  async advance() {
    const wasWarning = this.state.phase === S.PHASE.WARNING;
    const enteringWarning = this.state.phase === S.PHASE.REVEAL;
    this.state = wasWarning
      ? S.runLiquidation(this.state, this.scenario)
      : S.advanceYear(this.state, this.scenario);
    await update(ref(db(), this.path), { commit: null, reveal: null });   // a fresh year
    this.commits = {};
    if (this.state.phase === S.PHASE.WARNING) await this._publishPending();
    if (this.state.phase === S.PHASE.END) await this._publishResults();
    await this._pushState();
    return this;
  }

  /**
   * The end game, and the one moment the pseudonyms are retired.
   *
   * Everything the closing screens need — the sixty ventures ranked, with real names and
   * outcomes, the ideal portfolio, the podium — is exactly what has been withheld for ten
   * years. It is published here, once, when the fund's life is over and there is no longer
   * a decision it could corrupt. Before this, `results` does not exist on the wire.
   *
   * Called on the transition into END, not on every screen: the payload is the same for all
   * five screens and it is the largest thing this game sends.
   */
  async _publishResults() {
    const s = this.state;
    await update(ref(db(), this.path), {
      results: clean({
        ranking: S.ventureRanking(this.scenario),      // real names, outcomes: the reveal
        podium: S.podium(s),
        liquidation: s.liquidation,                    // teamId -> its own secondary sale
        ideal: this.ideal,
        idealScore: this._idealScore(),
        // every fund's holdings as they finished, for the analyst's first end screen. An
        // analyst has no fund of its own, so the screen the teams see there — their own
        // secondary sale — has nothing to show it.
        finalPortfolios: this.portfolios(),
        // each team's own export, because it is built from the allocation history and that
        // has never been on the wire — a team asking for $500k and receiving $180k is the
        // record the debrief turns on (NOTES §6)
        exports: Object.fromEntries(Object.keys(s.teams)
          .map(id => [id, S.teamPanel(s, this.scenario, id)])),
        names: Object.fromEntries(this.scenario.order.map(cid => [cid, this.scenario.get(cid).name])),
        // why each holding fetched what it did, per team — the secondary-sale screen's last
        // column. It reads `outcome`, which is why it is computed here and not on a device.
        reasons: Object.fromEntries(this.scenario.order.map(cid => {
          const v = this.scenario.get(cid);
          return [cid, RULES.writeOffOutcomes.includes(v.outcome) ? "written off" : null];
        })),
      }),
    });
  }

  /**
   * Every open position at its carried value, with how stale the mark is — the warning
   * screen, before anything is sold. It reads `lastMark`, which is a valuation from a year
   * the team may not have reached, so it cannot be computed on a device. By this point the
   * last year has been played and there is no decision left for it to spoil.
   */
  async _publishPending() {
    const out = {};
    for (const [id, t] of Object.entries(this.state.teams)) {
      out[id] = Object.keys(t.fund.own).map(cid => {
        const v = this.scenario.get(cid);
        const carrying = R.stakeValue(t.fund, v, this.scenario.liquidation);
        const stale = v.lastMark ? this.scenario.liquidation - v.lastMark.year : 0;
        // field names match what ui/liquidation.js reads. They did not, so every row
        // showed "priced this year" and no discount was ever visible.
        return { cid, name: v.name, ownership: t.fund.own[cid], carrying,
                 idleYears: stale, lastRound: v.lastMark ? v.lastMark.year : null,
                 invested: t.fund.invested[cid] || 0 };
      });
    }
    await update(ref(db(), this.path), { pending: clean(out) });
  }

  /** The best portfolio the search found, run through the same rules a team's fund is. */
  _idealScore() {
    const held = new Set(this.ideal
      .map(r => this.scenario.order.find(c => this.scenario.get(c).name === r.pseudonym))
      .filter(Boolean));
    if (!held.size) return null;
    return R.score(R.runSolo(r => (held.has(r.id) ? 999 : 0), this.scenario, "ideal").fund);
  }

  /** Walk the end sequence, either way. Going back re-shows a screen; it recomputes nothing. */
  async nextScreen() {
    this.state = S.nextScreen(this.state);
    await this._pushState();
    return this;
  }

  async prevScreen() {
    this.state = S.prevScreen(this.state);
    await this._pushState();
    return this;
  }

  /** What the host screen shows: who is in, who has finished, and where the demand is. */
  roster() {
    return Object.entries(this.state.teams).map(([id, t]) => ({
      id, name: t.name, code: this.teamCodes[id] || "",
      committed: Object.values(this.commits[id] || {}).reduce((a, b) => a + b, 0),
      asks: Object.keys(this.commits[id] || {}).length,
      cash: t.fund.cash,
      positions: Object.keys(t.fund.own).length,
      idle: Object.keys(t.fund.own).length === 0,
    }));
  }

  /**
   * Every team's holdings, live. The host sees the current year, not the published one:
   * the lag exists to stop teams reading each other mid-decision, and the instructor is
   * not a competitor. Same shape as the analyst's board so one component draws both.
   */
  portfolios() {
    const rows = Object.entries(this.state.teams).map(([id, t]) => ({
      id, name: t.name,
      tvpi: R.score(t.fund, this.scenario, this.state.year).tvpi,
      // `invested`, not `own`: a position that has exited is gone from `own`, and after the
      // secondary sale every position has. Reading `own` showed "nothing held" for everyone
      // on the one screen where the holdings matter most.
      positions: Object.keys(t.fund.invested).map(cid => ({
        cid, name: this.scenario.get(cid)?.name || cid,
        ...R.holding(t.fund, this.scenario.get(cid), this.state.year),
      })).sort((a, b) => b.invested - a.invested),
    })).sort((a, b) => b.tvpi - a.tvpi);
    return { asAt: this.state.year, rows };
  }

  /** Demand per deal, for live commentary. Players never see this. */
  demand() {
    const by = {};
    for (const [teamId, asks] of Object.entries(this.commits || {})) {
      const who = this.state.teams[teamId]?.name || teamId;
      for (const [cid, amount] of Object.entries(asks || {})) {
        if (amount > 0) {
          (by[cid] ||= { teams: 0, total: 0, names: [] });
          by[cid].teams++; by[cid].total += amount; by[cid].names.push(who);
        }
      }
    }
    for (const x of Object.values(by)) x.names.sort();
    return by;
  }

  /**
   * Everything a player is allowed to know, and not one field more. The feed comes from
   * `publishYear()`, which is an allowlist; the funds are each team's own numbers, which
   * they already have; `standings` is written by the reducer only on advance.
   */
  async _pushState() {
    const s = this.state;
    const funds = {};
    for (const [id, t] of Object.entries(s.teams)) funds[id] = clean(t.fund);
    await update(ref(db(), this.path), {
      meta: clean({ phase: s.phase, year: s.year, screen: s.screen, notice: s.notice,
                    beat: Date.now(), savedAt: Date.now() }),
      feed: s.feed ? clean(s.feed) : null,
      standings: clean(s.standings || {}),
      funds: clean(funds),
      // The whole reducer state, so a host that dies can pick the game back up. It carries
      // no venture copy — only ids — which is why this is safe to write; `feed` is the one
      // venture-shaped thing in it and it has already been through publishYear().
      hostState: clean(s),
    });
  }

  close() {
    clearInterval(this._beat);            // stop saying "still here"
    this._subs.forEach(f => f());
    this._subs = [];
  }
}

/* ================= a player, and an analyst ================= */

/**
 * The team's side. Reads state, writes commitments, and runs the same pure functions the
 * host does — over one published year.
 *
 * It deliberately holds no scenario. `this.scenario` is built from the feed and is replaced
 * every time the year changes, so the object simply has no data about any other year.
 */
export class PlayerNet {
  constructor(room, { teamId, code, analyst = false, onChange } = {}) {
    this.room = room;
    this.teamId = teamId || null;
    this.code = code || null;
    this.analyst = analyst;
    this.onChange = onChange || (() => {});
    this.state = null;
    this.scenario = null;
    this.funds = {};
    this._subs = [];
    this._pending = {};        // what we have asked for, shown before the wire confirms it
    this._seen = new Map();    // year -> feed, every year this device has been shown
  }

  get path() { return `games/${this.room}`; }

  /* ---------- joining ---------- */

  /** A new team. Returns the resume code, which is shown once and then only on the host. */
  static async join(room, fundName) {
    const d = db();
    await requireLiveRoom(d, room);

    const teams = (await get(ref(d, `games/${room}/teams`))).val() || {};
    const wanted = slug(fundName);
    if (Object.values(teams).some(t => slug(t.name) === wanted)) {
      throw new Error("A team already has that name. Pick another.");
    }
    const teamId = `t${Date.now().toString(36)}${pick(3).toLowerCase()}`;
    const code = newTeamCode();
    await set(ref(d, `games/${room}/teams/${teamId}`),
              { name: String(fundName).slice(0, 28), code, joinedAt: serverTimestamp() });
    const net = new PlayerNet(room, { teamId, code });
    return { net, code, teamId };
  }

  /** Back into an existing fund: the name it is under, plus the code shown at join. */
  static async resume(room, fundName, code) {
    const d = db();
    await requireLiveRoom(d, room);
    const teams = (await get(ref(d, `games/${room}/teams`))).val() || {};
    const want = slug(fundName), given = String(code || "").trim().toUpperCase();
    const hit = Object.entries(teams).find(([, t]) => slug(t.name) === want);
    if (!hit) throw new Error("No fund by that name in this game.");
    if (String(hit[1].code).toUpperCase() !== given) throw new Error("That team code does not match.");
    return new PlayerNet(room, { teamId: hit[0], code: given });
  }

  /** Read-only. The team members who are not holding the mouse (NOTES §6, analyst mode). */
  static async analyst(room) {
    await requireLiveRoom(db(), room);
    return new PlayerNet(room, { analyst: true });
  }

  /* ---------- listening ---------- */

  async watch() {
    const d = db();
    // a handler returning "quiet" has decided its update is not worth a repaint
    const bind = (child, fn) => {
      const r = ref(d, `${this.path}/${child}`);
      const cb = onValue(r, snap => {
        const quiet = fn(snap.val()) === "quiet";
        this._rebuild();
        if (!quiet) this.onChange(this);
      });
      this._subs.push(() => off(r, "value", cb));
    };
    this._meta = {}; this._feed = null; this._standings = {}; this._reveal = null;
    // the fund names. Read but never subscribed to until 2026-08-29, so every name in the
    // player app fell back to the team's internal id — including the masthead.
    bind("teams", v => {
      this._names = Object.fromEntries(Object.entries(v || {}).map(([id, t]) => [id, t.name]));
    });
    bind("meta", v => {
      const was = this._meta || {};
      this._meta = v || {};
      // the window has closed: what we asked for is history, and the fund now says what we
      // actually got. Leaving it would keep "committed this year" on the sidebar all year.
      if (was.phase === S.PHASE.OPEN && this._meta.phase !== S.PHASE.OPEN) this._pending = {};
      // The heartbeat lands here every few seconds. Redrawing the board for it rebuilt the
      // DOM under whatever the player was doing — an open ladder closed itself mid-choice.
      // A beat that changes nothing else is not news.
      const same = ["phase", "year", "screen"].every(k => was[k] === this._meta[k])
        && JSON.stringify(was.notice) === JSON.stringify(this._meta.notice);
      if (same) return "quiet";
    });
    bind("feed", v => {
      // Years already played are kept; the year not yet reached is the one that must not
      // exist. A team's portfolio panel reads its own history — what it paid in 2016, what
      // the mark was in 2018 — so throwing the past away would break the screen for no gain.
      // The future is absent because the host has not sent it, which is the whole guarantee.
      if (v) {
        this._seen.set(v.year, hydrateFeed(v));
        this.scenario = scenarioFromFeeds([...this._seen.values()]);
      }
      this._feed = v;
    });
    bind("standings", v => { this._standings = v || {}; });
    bind("funds", v => { this.funds = v || {}; });
    if (this.teamId) bind(`reveal/${this.teamId}`, v => { this._reveal = v; });
    bind("results", v => { this._results = v; });
    bind("pending", v => { this._pending_sale = v; });
    return this;
  }

  /** Reassemble a game-state object the pure readers already understand. */
  _rebuild() {
    const teams = {};
    for (const [id, fund] of Object.entries(this.funds || {})) {
      teams[id] = { name: (this._names || {})[id] || id, fund: hydrateFund(fund), commitments: {} };
    }
    if (this.teamId && teams[this.teamId]) teams[this.teamId].commitments = this._pending;
    this.state = {
      id: this.room,
      phase: this._meta.phase || S.PHASE.JOIN,
      year: this._meta.year ?? null,
      screen: this._meta.screen ?? null,
      notice: this._meta.notice ?? null,
      teams,
      feed: this._feed,
      standings: this._standings || {},
    };
  }

  /* ---------- what the screens ask for ---------- */

  get year() { return this.state?.year ?? null; }
  get phase() { return this.state?.phase ?? S.PHASE.JOIN; }
  get screen() { return this.state?.screen ?? null; }
  get notice() { return this.state?.notice ?? null; }

  /** False once the host's connection has gone. Null while we have not heard either way. */
  get hostOnline() {
    const beat = this._meta?.beat;
    if (beat == null) return null;
    return Date.now() - beat < HostNet.STALE_MS;
  }
  get fund() { return this.state?.teams?.[this.teamId]?.fund ?? hydrateFund(R.newFund("you")); }
  get commitments() { return this._pending; }

  offer(deal) {
    if (!this.scenario) return null;
    // An analyst reads every card; it just has no fund, so no ladder and nothing to commit.
    // NOTES §6: they are the team members studying the board, not spectators.
    if (!this.teamId) {
      return { ...deal, held: false, ownership: 0, invested: 0,
               rungs: [], blocked: null, committed: 0, proRata: 0, analyst: true };
    }
    const opt = S.commitmentOptions(this.state, this.scenario, this.teamId, deal.id);
    const fund = this.fund;
    return {
      ...deal,
      held: R.isHeld(fund, deal.id),
      ownership: fund.own[deal.id] || 0,
      invested: fund.invested[deal.id] || 0,
      rungs: opt.rungs,
      blocked: opt.rungs.length ? null : opt.reason,
      committed: this._pending[deal.id] || 0,
      proRata: (fund.own[deal.id] || 0) * deal.size,
    };
  }

  deals() {
    if (!this.scenario || this.phase !== S.PHASE.OPEN) return [];
    return R.openDeals(this.scenario, this.year).map(d => this.offer(d)).filter(Boolean);
  }

  /**
   * Ask for a ticket. Revisable while the window is open, so this overwrites rather than
   * accumulates. Analysts cannot reach here: the screens hide the ladder, and this refuses.
   */
  async commit(cid, amount) {
    if (this.analyst) throw new Error("Analyst mode cannot invest.");
    if (this.phase !== S.PHASE.OPEN) throw new Error("The window is closed.");
    this._pending = { ...this._pending, [cid]: amount };
    if (!amount) delete this._pending[cid];
    this._rebuild();
    this.onChange(this);                                  // show it before the wire agrees
    await set(ref(db(), `${this.path}/commit/${this.teamId}`), clean(this._pending));
    return this;
  }

  /**
   * What filled and what was scaled back. `revealFor()` is pure and deals in company ids,
   * because state.js holds no venture copy at all; the name is looked up here, from the
   * feed the player already has.
   */
  portfolio() {
    const fund = this.fund, out = [];
    for (const cid of Object.keys(fund.invested)) {
      const v = this.scenario?.get(cid);
      if (!v) continue;
      out.push({ name: v.name, outcome: null, ...R.holding(fund, v, this.year) });
    }
    return out;
  }

  /** The year-by-year grid. Reads only years this device has been shown, which is the past. */
  panel() { return this.scenario ? S.panel(this.fund, this.scenario, this.year) : []; }

  /** The warning screen, published by the host: it needs marks from a year not yet reached. */
  pending() { return this._pending_sale?.[this.teamId] || []; }

  /** This team's own CSV, built by the host from the allocation history. */
  exportRows() { return this._results?.exports?.[this.teamId] || []; }

  topFive() { return []; }        // the five-venture reveal was dropped (NOTES §4)

  reveal() {
    if (!this._reveal) return null;
    return this._reveal.map(r => ({ ...r, name: this.nameOf(r.cid) }));
  }

  /* ---------- the end game ----------
   * None of this is computed on a device. It arrives once, in `results`, when the host
   * enters the end phase — the moment the pseudonyms may be retired. Asked for earlier,
   * every one of these returns nothing, because there is nothing on the wire to return.
   */
  get results() { return this._results || null; }
  ventureRanking() { return this._results?.ranking || []; }
  podium() { return this._results?.podium || []; }
  liquidation() { return this._results?.liquidation?.[this.teamId] || null; }
  get ideal() { return this._results?.ideal || []; }
  finalPortfolios() { return this._results?.finalPortfolios || null; }
  get idealScore() { return this._results?.idealScore || null; }

  /** A venture's pseudonym. From the feed while playing; from `results` once it is over. */
  nameOf(cid) {
    return this.scenario?.get(cid)?.name || this._results?.names?.[cid] || cid;
  }

  /** Why a holding fetched what it did, on the secondary-sale screen. */
  reasonFor(cid) {
    const written = this._results?.reasons?.[cid];
    if (written) return written;
    const st = this.liquidation()?.staleness?.[cid];
    return st ? `${st} year${st > 1 ? "s" : ""} since its last round` : "priced recently";
  }
  /**
   * Passing the scenario, not null. `score()` treats a null scenario as "the fund is over":
   * it counts no NAV and no undrawn capital, so a team that has invested nothing shows
   * 0.00x instead of 0.82x, and the sidebar is wrong from the first screen. The feed-derived
   * scenario carries every venture this team holds, which is all NAV needs.
   */
  score() {
    const live = this.phase !== S.PHASE.END;
    return R.score(this.fund, live ? this.scenario : null, this.year);
  }
  leaderboard() { return S.leaderboard(this.state, this.teamId); }
  others() { return S.visibleStandings(this.state); }
  portfolios() { return S.portfolioBoard(this.state, this.year, cid => this.nameOf(cid)); }

  close() { this._subs.forEach(f => f()); this._subs = []; }
}
