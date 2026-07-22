/**
 * CSR entry. Seed the store BEFORE the app's first render (module order:
 * imports are hoisted, but element rendering is async at microtask timing,
 * so synchronous seeding here always wins the race).
 */
import './styles.css';
import './components/pulse-app.js';
import { seed } from './state/telemetry.js';
import { seedHistory, startFeed } from './services/feed.js';

const now = Date.now();
seed(seedHistory(10_000, now), now);
startFeed();
