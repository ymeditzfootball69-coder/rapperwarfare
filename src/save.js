// Save data lives in this browser only (localStorage).
import { ROSTER } from './roster.js';

const KEY = 'rapperwarfare_save_v1';
export const DAILY = [250, 300, 400, 500, 600, 800, 1500];
const MISSION_POOL = [
  { id: 'kills', text: 'GET {n} KILLS', n: [4, 6, 8], reward: [250, 350, 450] },
  { id: 'heads', text: 'LAND {n} HEADSHOTS', n: [5, 10], reward: [250, 400] },
  { id: 'sigs', text: 'HIT {n} SIGNATURE MOVES', n: [1, 2], reward: [300, 500] },
  { id: 'wins', text: 'WIN {n} MATCHES', n: [1, 2], reward: [300, 600] },
  { id: 'punchko', text: 'K.O. SOMEONE WITH YOUR HANDS {n}X', n: [1, 2], reward: [300, 500] },
  { id: 'dmg', text: 'DEAL {n} DAMAGE', n: [500, 1000], reward: [250, 450] },
];

const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const dayDiff = (a, b) => {
  const p = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
  return Math.round((p(b) - p(a)) / 86400000);
};

function fresh() {
  return {
    money: 500,
    owned: ROSTER.filter(r => r.price === 0).map(r => r.id),
    sel: 'nocturne',
    stats: { kills: 0, deaths: 0, wins: 0, losses: 0, matches: 0, sigs: 0, heads: 0, shots: 0, hits: 0, earned: 0, punchko: 0, dmg: 0, per: {} },
    daily: { last: null, streak: 0 },
    missions: { date: null, list: [] },
    settings: { sens: 1, vol: 0.8, mus: 0.5, diff: 1, gfx: 1, inv: false },
  };
}

export let S = fresh();

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw), f = fresh();
      S = Object.assign(f, d);
      S.stats = Object.assign(f.stats, d.stats || {});
      S.settings = Object.assign(f.settings, d.settings || {});
      for (const r of ROSTER) if (r.price === 0 && !S.owned.includes(r.id)) S.owned.push(r.id);
    }
  } catch (e) { /* storage unavailable: play without saving */ }
  rollMissions();
  return S;
}

export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } }
export function reset() { S = fresh(); rollMissions(); save(); }

export function rollMissions() {
  if (S.missions.date === today() && S.missions.list.length) return;
  const pool = MISSION_POOL.slice().sort(() => Math.random() - 0.5).slice(0, 3);
  S.missions = {
    date: today(),
    list: pool.map(m => { const k = Math.floor(Math.random() * m.n.length); return { id: m.id, text: m.text.replace('{n}', m.n[k]), goal: m.n[k], reward: m.reward[k], prog: 0, claimed: false }; }),
  };
  save();
}

export function bumpMission(id, amt = 1) {
  for (const m of S.missions.list) if (m.id === id && !m.claimed) m.prog = Math.min(m.goal, m.prog + amt);
}

export function dailyState() {
  const t = today();
  if (!S.daily.last) return { canClaim: true, streak: 0 };
  const dd = dayDiff(S.daily.last, t);
  if (dd <= 0) return { canClaim: false, streak: S.daily.streak };
  if (dd === 1) return { canClaim: true, streak: S.daily.streak % 7 };
  return { canClaim: true, streak: 0 };
}

export function claimDaily() {
  const st = dailyState();
  if (!st.canClaim) return 0;
  const amt = DAILY[st.streak % 7];
  S.daily = { last: today(), streak: st.streak + 1 };
  S.money += amt; S.stats.earned += amt;
  save();
  return amt;
}

export function addMoney(n) { S.money += n; S.stats.earned += n; }
export function per(id) { return S.stats.per[id] || (S.stats.per[id] = { kills: 0, wins: 0, matches: 0 }); }
