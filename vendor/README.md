# Vendored Firebase SDK

Firebase JS SDK **12.18.0**, modular ESM builds, downloaded from
`https://www.gstatic.com/firebasejs/12.18.0/` on 2026-08-29.

**Self-hosted on purpose.** A CDN is one more thing that can be blocked or slow on a
university network, and a classroom of 40 students all fetching it at once is exactly when
you do not want an external dependency. These load from the same origin as the app.

## The patch that matters

`firebase-database.js` ships with an absolute import:

    from"https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js"

which would have gone to the CDN anyway and defeated the point. It is rewritten to `./`.
**If you ever replace these files, redo that rewrite** — check with:

    grep -c gstatic.com app/vendor/*.js     # must print 0 for both

## Why only these two

`firebase-app.js` (the core) and `firebase-database.js` (Realtime Database). No auth, no
storage, no analytics: the game joins anonymously with a room code and stores nothing that
needs a user account.
