/**
 * CSR entry. No SSR in this app, so no hydrate-support import is needed
 * (that constraint only applies to server-rendered pages).
 */
import './styles.css';
import { initBoard } from './state/board.js';
import './components/task-board.js';

// Seed the signals store from localStorage (or first-run seed data) before
// the first component render flushes at microtask timing.
initBoard();
