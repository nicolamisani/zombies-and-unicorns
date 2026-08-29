/* config.js — every tunable number and user-facing string in the game.
 *
 * Nothing else in the app may hard-code a number or a label. Changing the fund size, the
 * ladder, the discount schedule, the entry profile or any wording is a one-line edit here.
 *
 * The values are justified in NOTES.md. Several were set by simulation rather than taste
 * (the position cap and the ticket cap in particular) — read D14/D15/D16 before touching them.
 */

/* ---------- fund economics (NOTES.md D16) ---------- */
export const FUND = {
  committed: 20.0,      // $M the LPs commit
  fee: 3.5,             // $M management fee, taken once up front
  investable: 16.5,     // $M that can ever reach a company
  carry: 0.20,          // GP share of profit above the commitment
  hurdle: 0,            // no preferred return; the VC norm
};

/* ---------- rules of play (NOTES.md §2, D14, D15) ---------- */
export const RULES = {
  maxPositions: 10,     // hard cap on holdings
  ticketCap: 0.25,      // most of a round one fund may take
  leadShare: 0.25,      // the notional lead takes this off the top of every round
  // $5k and $10k exist so that every round in the file can be entered: the smallest round
  // is $30k, and 25% of it is $7.5k. Without them four ventures were partly or wholly
  // unreachable, one of them for the entire investment period.
  ladder: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 2.5, 3.0, 4.0, 5.0],
  investYears: [2015, 2019],   // inclusive: new positions only in these years
  playYears: [2015, 2024],     // inclusive: years with decisions
  liquidation: 2025,
  // secondary discount by years since the last priced round
  discountByStaleness: { 0: 0, 1: 0.15, 2: 0.30, 3: 0.45, 4: 0.55, 5: 0.65, 6: 0.75, 7: 0.80, 8: 0.85 },
  discountBeyond: 0.90,        // staleness past the table
  analystLagYears: 1,          // other teams' portfolios are published one year behind
  writeOffOutcomes: ["dead", "zombie"],
};

/* ---------- how many new ventures arrive each year (NOTES.md §3) ---------- */
export const ENTRY_PROFILE = { 2015: 20, 2016: 15, 2017: 7, 2018: 10, 2019: 8 };

/* ---------- IRR solver ---------- */
export const IRR = { lo: -0.95, hi: 3.0, iterations: 200, baseYear: 2015 };

/* ---------- teams ---------- */
export const TEAMS = { max: 10, minSize: 2, maxSize: 3, codeLength: 4 };

/* ---------- the between-years spinner (NOTES.md §4) ---------- */
export const VERBS = {
  glyph: "✻",
  // How long the wait between years lasts, and how long each verb holds. Ten seconds is
  // deliberate: it is the room's breathing space between one year's decisions and the next,
  // and it gives the instructor a moment to talk over it.
  ms: 10000,
  liquidationMs: 14000,
  verbMs: 1100,
  // the year arrives on its own after the verbs: it pulses for five seconds, then fades
  yearMs: 3000,
  yearFadeMs: 1200,
  // the two beats before the standings: the question, then the name
  winnerMs: 2600,
  winnerNameMs: 4400,
  winnerSwapMs: 400,
  // Forty, so that ten waits of ten do not become the same ten verbs over and over. The
  // spinner deals from a shuffled deck and only reshuffles when the deck runs out, so no
  // verb repeats inside a wait and consecutive waits share none.
  normal: [
    "Investing", "Ideating", "Validating", "Prototyping", "Business-modelling", "Planning",
    "Entrepreneuring", "Bootstrapping", "Family-and-friending", "Angeling", "Seeding",
    "Crowdfunding", "Accelerating", "Incubating", "Demo-daying", "Pitching", "Sourcing",
    "Screening", "Diligencing", "Term-sheeting", "Cap-tabling", "Ratcheting", "Syndicating",
    "Co-investing", "Bridging", "Cashflowing", "Runwaying", "Burning", "Pivoting",
    "Iterating", "Product-market-fitting", "Teaming", "Scaling", "Blitzscaling",
    "Growth-hacking", "Moating", "Disrupting", "Competitiving", "Hockey-sticking",
    "Unicorning",
  ],
  liquidation: [
    "Finalizing", "Vehicleing", "Liquidating", "Waterfalling", "Marking-to-market",
    "Harvesting", "Distributing", "Clawing-back", "Winding-down", "Tombstoning", "Carrying",
  ],
};

/* ---------- user-facing strings ---------- */
export const TEXT = {
  title: "Zombies and Unicorns",
  masthead: "Deal book",
  toggles: { company: "Details", round: "Deal details" },
  subtitle: "A venture capital portfolio simulation",

  // the four backer states on a card (NOTES.md §5)
  backers: {
    lead: "Led by {lead}, with {others}",
    leadOnly: "Led by {lead}",
    noLead: "New investors joining: {others}",
    insider: "Existing investors re-upping — no new outside investor",
    unknown: "Terms not disclosed",
  },

  // where a description came from (NOTES.md §16)
  descriptionSource: {
    web: "from their site, {year}",
    rewritten: "from published sources",
    profile: "profile description",
  },

  // Notices attached to a year. The years are derived from RULES.investYears, never typed
  // here, so moving the investment period moves the notices with it.
  notices: {
    lastInvestmentYear: {
      heading: "Last year to start a new position",
      body: "After this year the investment period closes. You can still follow on in "
          + "companies you already hold, but you cannot enter a new one.",
    },
    investmentPeriodClosed: {
      heading: "The investment period is closed",
      body: "No new positions from here. The only decisions left are whether to follow on "
          + "in what you already hold.",
    },
  },

  // shown after the last year, before anything is sold (NOTES.md §4)
  liquidationWarning: {
    heading: "The fund reaches the end of its life",
    body: "Your open positions will be sold in a secondary sale. Buyers discount what they "
        + "cannot price, so a company that has not raised in years will fetch less than the "
        + "value it is carried at.",
    prompt: "This is the last look at your portfolio before it becomes cash.",
  },

  // How the board can be sorted and cut down. Both lists are read in order, so reordering
  // them reorders the controls; `key` is what index.html switches on.
  sorts: [
    { key: "decision", label: "-" },
    { key: "name",     label: "Alphabetical" },
    { key: "valuation",label: "Last valuation, decreasing" },
    { key: "round",    label: "Round size, decreasing" },
  ],
  filters: [
    { key: "live", label: "Deals" },
    { key: "new",  label: "New ventures" },
    { key: "mine", label: "My portfolio" },
    { key: "sd",   label: "Sustainability" },
  ],
  filterNotes: {
    sd: "Ventures whose business is environmental or social by nature. Judgement, not a standard \u2014 decide for yourself whether you agree with it.",
  },
  // the fund's own figures, in the sidebar rather than the masthead
  fund: { cash: "cash", positions: "positions", deployed: "deployed", tvpi: "TVPI",
          lp: "to LPs", gp: "GP profit", committed: "committed this year" },
  columns: { venture: "venture", in: "in", out: "out", value: "value", multiple: "\u00d7",
             own: "own", fundName: "fund", held: "held" },

  // Shown when the host's connection has gone. The common cause is dull and worth naming:
  // a tab left open on a game the instructor has since restarted.
  hostGone: "Waiting for the host. If this stays up, the game may have been restarted — " +
            "ask for the room code and join again.",

  /* Analyst mode: the team members who are not holding the mouse. They are working — reading
     the board and watching rivals — which is why the mode is not called "spectator". */
  analyst: {
    // where a ladder would be. Saying nothing looks like the card failed to load; naming the
    // reason also tells an analyst what their role is, which is the point of the mode.
    label: "Analyst",
    cannotInvest: "Consult with your fund manager.",
    pick: "choose a fund to see what it holds",
    noneYet: "appears once the first year closes",
    holdsNothing: "this fund holds nothing yet",
    // the end-of-life screen, where there is no "your fund" to speak of
    endHeading: "All open positions will be sold in a secondary sale.",
    // the first end screen, where a team sees its own sale and an analyst has no fund
    saleHeading: "The secondary sale",
    saleLead: "Every open position has been sold. What each fund put in, what came back, " +
              "and what it ended up worth \u2014 all sixty ventures are named on the next screen.",
    noFunds: "No fund holds anything.",
    endLead: "This is the last look at portfolios before they become cash.",
  },
  reveal: { heading: "{year} resolved", asked: "asked", got: "received",
            filled: "filled", scaled: "scaled back to {pct}", none: "You committed to nothing this year.",
            go: "Continue" },
  counts: { board: "ventures on the board", boardOne: "venture on the board",
            filtered: "of {total} ventures on the board",
            deals: "open deals", dealsOne: "open deal", none: "no open deals" },
  noMatch: "Nothing on the board matches that.",

  // PitchBook records RaisedToDate as a post-round total: 146 of the 173 rounds in the file
  // are already inside it. Saying so is better than either a misleading label or arithmetic
  // we would have to invent, since the figure also carries grants, accelerators and debt.
  raised: { label: "Raised to date", withRound: "Raised to date, this round included",
            note: "including grants, accelerators and debt" },

  // the screens before the first year, and the wait between years
  welcome: {
    eyebrow: "A venture capital portfolio simulation",
    tag: "You have ten years, ten slots and someone else's money. Sixty startups want it.",
    course: "CEMS Block Seminars 2026/27",
    seminar: "Innovation for Sustainable Business: Data and Decisions",
    codeHint: "Enter the four-digit code from the screen",
    namePrompt: "Name your fund",
    namePlaceholder: "e.g. Meridian Partners",
    go: "Join",
    playHeading: "Run a fund",
    analystHeading: "Analyse",
    analystBlurb: "Read the deal book and watch what rival funds are holding. No name needed.",
    goAnalyst: "Join as analyst",
    resumeHeading: "Get back into your fund",
    goResume: "Get back in",
    lost: "Lost your session? Get back in",
    back: "\u2190 back",
    badCode: "That code is not open.",
    roomClosed: "That game is no longer running. Check the code on the screen.",
    needCode: "Enter the four-digit code from the screen.",
    // the fund's name is on the leaderboard, the podium and the export: a team that skips it
    // would play the whole game as "Your fund", so it is required rather than optional
    needTeamCode: "Your team code is needed to get back in.",
    noName: "Name your fund before you join.",
    codePrompt: "Your team code",
    codePlaceholder: "team code, e.g. 4F2K",
    // shown once, immediately after joining. The host screen has it too, so a team that
    // loses it asks rather than starts again.
    keepCode: "Your team code is {code}. If this tab closes, you need it to get back in.",
  },
  briefing: {
    heading: "How to play it",
    go: "Got it, let's play",
    sections: [
      { h: "You run a global fund specialising in B2B ventures",
        p: "It is the end of 2014. Your LPs have committed $20M. $3.5M is reserved for fees, leaving <b>$16.5M</b> to invest. The LPs are paid back their full $20M before you take anything; everything above it is split under the waterfall, <b>80% to them and 20% to you</b> (your carry)." },
      { h: "You co-invest, never lead",
        p: "Every deal arrives already led. You are always a co-investor, taking a ticket in someone else's round. The lead takes 25%, and the remaining 75% is shared among the teams." },
      { h: "Ten slots, five years",
        p: "You may hold at most <b>ten</b> positions, and you may only start a new one between 2015 and 2019. After that you can follow on in what you hold." },
      { h: "No single team may take more than a quarter of a round",
        p: "Pick an amount from the ticket ladder. If the round is oversubscribed, every commitment is scaled down in proportion: a $500k request receives five times what a $100k one does. Take your time and consider each investment carefully. There is no advantage in being quick." },
      { h: "Existing holders are served first",
        p: "If you already hold a company, your pro-rata claim is protected. Anything you ask for above it competes with everyone else." },
      { h: "Nothing is settled until the year closes",
        p: "Change your mind as often as you like while the window is open. Only the last amount you set counts." },
      { h: "The deal book is for watching, not only for buying",
        p: "Every venture you have seen stays on the board and updates each year: milestones reached, revenue and headcount, a new round at a higher or lower price. It leaves only when it exits or goes out of business, and that is shown on the card the year it happens. Read the board even in the years when you have nothing to decide." },
      { h: "Your LPs have asked for something",
        p: "Some of them want you to back sustainability-driven ventures where possible, so they can showcase that support in their own reporting. Whether you honour it at all is your business." },
      { h: "Exit money is for distribution",
        p: "Proceeds from an exit go straight to your LPs (or to your carry). They never return to the pool you invest from." },
      { h: "The liquidation is the moment of truth",
        p: "In 2025 the fund is wound up. Whatever you still hold is sold in a secondary sale at a discount to what it is carried at. The longer a company has gone without raising, the deeper the cut." },
    ],
  },
  spinner: { between: "{year}", liquidating: "Winding up the fund" },

  // the end sequence (NOTES.md §4), each screen host-advanced
  end: {
    next: "Next",
    winner: "And the winner is\u2026",
    portfolio: {
      heading: "The secondary sale",
      lead: "Everything you still held has been sold in a secondary. This is what it was carried at and what it fetched.",
      paper: "carried at", cash: "sold for", gap: "difference",
    },
    ranking: {
      heading: "All sixty ventures",
      lead: "Ventures ranked by return on the capital they raised. A company worth $600M that raised $500M was a poor investment; one sold for $50M having raised $2M was a superb one.",
      cols: { venture: "venture", raised: "raised", value: "worth", mult: "\u00d7", real: "real name" },
      dead: "\u2013",
      // the creatures of the title, plus the ones that did not even shamble on
      unicornAt: 1000,
      unicorn: "\uD83E\uDD84",   // worth a billion or more
      zombie: "\uD83E\uDDDF",    // alive, going nowhere
      grave: "\u26B0\uFE0F",      // out of business — a coffin reads at a glance; a tombstone
                                //   at this size is the same grey mass as a zombie
      exit: "\uD83D\uDCB0",       // acquired or floated — the gold reads at 12px, where a
                                //   chequered flag is the same grey blob as a coffin
      sd: "\uD83C\uDF0D",        // the sustainability-driven ventures, as reviewed by hand
      legend: [
        { k: "unicorn", t: "worth a billion or more" },
        { k: "exit",    t: "acquired or floated" },
        { k: "zombie",  t: "still \u201calive\u201d" },
        { k: "grave",   t: "out of business" },
        { k: "sd",      t: "sustainability-driven" },
      ],
    },
    top5: {
      heading: "The five that mattered",
      lead: "Real names, for these five only. The other fifty-five keep their pseudonyms.",
      missing: "No press image supplied.",
    },
    podium: {
      heading: "Final ranking",
      lead: "Ranked on what the LPs got back for every dollar they paid in, after fees and carry.",
      // TVPI, not DPI. Once the secondary is done RVPI is zero and the two are the same
      // number — so use the name the leaderboard has shown all game.
      cols: { fund: "fund", tvpi: "TVPI", irr: "IRR", lp: "to LPs", gp: "GP profit" },
    },
    ideal: {
      heading: "What was the best possible result?",
      // the four figures are filled in from the run itself, not written down here
      lead: "C(60,10) is 75 billion combinations (and in real life any VC fund can invest in " +
            "tens of thousands of ventures every year). A greedy search algorithm with a swap " +
            "pass on this simulation found a combination with TVPI {tvpi} and IRR {irr}, " +
            "delivering {lp} to LPs and leaving the GPs with {gp}.",
      cols: { venture: "venture", real: "real name", in: "in", out: "out", mult: "\u00d7" },
      total: "total",
    },
    thanks: {
      heading: "Thanks for playing",
      lead: "Your fund's whole history, year by year, is in the file below, including the real name of everything you backed.",
      download: "Download your fund",
    },
  },
  help: "Rules",

  noNews: "No news this year",
  notDisclosed: "not disclosed",

  // allocation
  scaledBack: "Asked {asked}, received {got}",
  filled: "Filled in full",
  passed: "Passed",

  // scoring — everything net to the LPs, on paid-in capital (NOTES.md §4)
  metrics: {
    dpi: "DPI",
    dpiHint: "cash returned to the LPs, per dollar they paid in",
    tvpi: "TVPI",
    rvpi: "RVPI",
    netIrr: "Net IRR",
    lpTotal: "Returned to LPs",
    gpProfit: "GP profit",
    remaining: "Capital remaining",
    paper: "Carried at",
    realised: "Sold for",
    gap: "Paper against cash",
  },
};
