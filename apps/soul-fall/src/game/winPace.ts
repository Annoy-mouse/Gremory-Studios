// How fast the symbols' win animations play (timing pass, Dec 23 2026). A win that leaves the round
// under 1x the bet is shown, never celebrated (presentWin), so its symbols play their win at
// SMALL_WIN_PACE of the time; wins from 1x up, and every later step of a cascade chain, play in full.
export const SMALL_WIN_PACE = 0.7;
let pace = 1;
export const winPace = () => pace;
export const setWinPace = (p: number) => (pace = p);
