/* firebase-config.js — which Firebase project this build talks to.
 *
 * These values are NOT secret. A Firebase web config identifies the project; it authorises
 * nothing. Google publishes them in its own quick-start docs and they are visible in any
 * deployed page's source. What actually protects the database is the rules, in the console
 * under Realtime Database → Rules.
 *
 * Which is the thing to keep in mind: the database is in TEST MODE, open to read and write
 * by anyone, until 2026-09-28. That is fine while nothing is deployed. Once the player app
 * is on GitHub Pages this URL is public, so the rules have to be tightened before the
 * seminar rather than after it.
 *
 * Project created 2026-08-29. Realtime Database in europe-west1 (Belgium), chosen for
 * latency from Milan and not changeable without recreating the database.
 */

export const FIREBASE = {
  apiKey: "AIzaSyCvXAOTeerKwVOAf8rnA8aKwxfLjTZifcA",
  authDomain: "zombies-and-unicorns.firebaseapp.com",
  databaseURL: "https://zombies-and-unicorns-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "zombies-and-unicorns",
  storageBucket: "zombies-and-unicorns.firebasestorage.app",
  messagingSenderId: "196441678207",
  appId: "1:196441678207:web:55e05f69ebacacfe36ba4a",
};
