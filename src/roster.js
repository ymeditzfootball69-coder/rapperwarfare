// Original fighters. Looks are painted onto the shared low-poly body at load time.
// skin: multiply tone · hair: mesh name or null · hairColor · top / pants / shoes: clothing
// acc: extra pieces built in code (cap, beanie, skimask, hood, chain, shades, mohawk, durag, headphones, spikes)
// tats: 0 none · 1 some · 2 heavy (+face) · sig: signature finisher config

export const CATEGORIES = ['ALL', 'STARTERS', 'SHOP', 'RAGE', 'DRILL', 'PLUGG'];

export const ROSTER = [
  {
    id: 'nocturne', name: 'NOCTURNE', aka: 'THE PALE ONE', cat: ['RAGE'], price: 0,
    look: { skin: '#f4e4dc', hair: 'Hair_SimpleParted', hairColor: '#111111', top: 'none', pants: { type: 'jeans', color: '#141416', rips: true }, shoes: '#111111', tats: 2, acc: ['chain', 'spikes'] },
    stats: { hp: 100, speed: 1.08, punch: 0.9 },
    sig: { name: 'BLOOD MOON', clip: 'Zombie_Scratch', impact: 0.75, fx: 'bloodmoon' },
  },
  {
    id: 'riot', name: 'RIOT', aka: 'MOSH PIT GENERAL', cat: ['RAGE'], price: 0,
    look: { skin: '#e8c3a4', hair: null, top: 'tank', topColor: '#1b1b1b', pants: { type: 'cargo', color: '#2b2b28' }, shoes: '#1a1a1a', tats: 1, acc: ['mohawk', 'chain'] },
    stats: { hp: 115, speed: 0.94, punch: 1.25 },
    sig: { name: 'MOSH PIT', clip: 'Shield_Dash', impact: 0.55, fx: 'mosh' },
  },
  {
    id: 'static', name: 'STATIC', aka: 'NO SIGNAL', cat: ['PLUGG'], price: 0,
    look: { skin: '#c08a63', hair: null, top: 'hoodie', topColor: '#3a3a3c', pants: { type: 'sweats', color: '#2e2e31' }, shoes: '#d8d8d8', tats: 0, acc: ['hood'] },
    stats: { hp: 95, speed: 1.05, punch: 1.0 },
    sig: { name: 'SIGNAL LOST', clip: 'Spell_Simple_Shoot', impact: 0.25, fx: 'glitch' },
  },
  {
    id: '808', name: '808', aka: 'THE BASS GOD', cat: ['RAGE', 'PLUGG'], price: 0,
    look: { skin: '#8a5a3c', hair: null, top: 'puffer', topColor: '#2c2c2e', pants: { type: 'jeans', color: '#22304a' }, shoes: '#e9e9e9', tats: 0, acc: ['skimask', 'headphones'] },
    stats: { hp: 105, speed: 1.0, punch: 1.05 },
    sig: { name: 'BASS DROP', clip: 'Spell_Simple_Shoot', impact: 0.3, fx: 'bassdrop' },
  },
  {
    id: 'crowe', name: 'CROWE', aka: 'BLACK FEATHERS', cat: ['DRILL'], price: 0,
    look: { skin: '#5e3a26', hair: 'Hair_Buzzed', hairColor: '#0c0c0c', top: 'tee', topColor: '#0d0d0d', pants: { type: 'jeans', color: '#25324a' }, shoes: '#0f0f0f', tats: 1, acc: ['durag', 'chain'] },
    stats: { hp: 100, speed: 1.02, punch: 1.05 },
    sig: { name: 'MURDER OF CROWS', clip: 'Sword_Regular_C', impact: 0.6, fx: 'feathers' },
  },
  {
    id: 'slump', name: 'SLUMP', aka: 'SLEEP PARALYSIS', cat: ['PLUGG'], price: 0,
    look: { skin: '#d9a77f', hair: 'Hair_Long', hairColor: '#1a120c', top: 'none', pants: { type: 'jeans', color: '#18181b', rips: true }, shoes: '#2a2a2a', tats: 2, acc: [] },
    stats: { hp: 100, speed: 1.0, punch: 1.0 },
    sig: { name: 'NIGHT TERROR', clip: 'Melee_Hook', impact: 0.2, fx: 'dark' },
  },
  {
    id: 'voidboy', name: 'VOIDBOY', aka: 'NOTHING LEFT', cat: ['RAGE'], price: 2500,
    look: { skin: '#f0d6c6', hair: 'Hair_Buzzed', hairColor: '#e8e8e8', top: 'none', pants: { type: 'sweats', color: '#111111' }, shoes: '#111111', tats: 2, acc: ['shades'] },
    stats: { hp: 95, speed: 1.1, punch: 0.95 },
    sig: { name: 'NULL', clip: 'NinjaJump_Start', impact: 0.55, fx: 'void' },
  },
  {
    id: 'lucid', name: 'LUCID', aka: 'DAYDREAM', cat: ['PLUGG'], price: 3000,
    look: { skin: '#c08a63', hair: 'Hair_Buns', hairColor: '#2a1a10', top: 'tee', topColor: '#6d0f14', pants: { type: 'cargo', color: '#3a3a30' }, shoes: '#e0e0e0', tats: 1, acc: ['shades', 'chain'] },
    stats: { hp: 100, speed: 1.03, punch: 1.0 },
    sig: { name: 'DAYDREAM', clip: 'Spell_Simple_Shoot', impact: 0.3, fx: 'white' },
  },
  {
    id: 'knox', name: 'KNOX', aka: 'LOCKDOWN', cat: ['DRILL'], price: 4000,
    look: { skin: '#5e3a26', hair: 'Hair_Beard', hairColor: '#0c0c0c', top: 'hoodie', topColor: '#141414', pants: { type: 'cargo', color: '#1a1a1a' }, shoes: '#111111', tats: 0, acc: ['beanie'] },
    stats: { hp: 115, speed: 0.95, punch: 1.2 },
    sig: { name: 'LOCKDOWN', clip: 'Punch_Cross', impact: 0.3, fx: 'mosh' },
  },
  {
    id: 'ashtray', name: 'ASHTRAY', aka: 'BURNOUT', cat: ['RAGE', 'DRILL'], price: 5000,
    look: { skin: '#e8c3a4', hair: 'Hair_Long', hairColor: '#6b6b6b', top: 'tank', topColor: '#e6e6e6', pants: { type: 'jeans', color: '#2d3a52', rips: true }, shoes: '#8a1218', tats: 2, acc: ['cap'] },
    stats: { hp: 100, speed: 1.02, punch: 1.05 },
    sig: { name: 'BURNOUT', clip: 'OverhandThrow', impact: 0.55, fx: 'fire' },
  },
  {
    id: 'phantom', name: 'PHANTOM', aka: 'POSSESSED', cat: ['PLUGG', 'DRILL'], price: 6500,
    look: { skin: '#8a5a3c', hair: null, top: 'hoodie', topColor: '#e8e8e8', pants: { type: 'sweats', color: '#d0d0d0' }, shoes: '#ffffff', tats: 0, acc: ['skimask', 'hood'] },
    stats: { hp: 100, speed: 1.06, punch: 1.05 },
    sig: { name: 'POSSESSED', clip: 'Zombie_Scratch', impact: 0.75, fx: 'glitch' },
  },
  {
    id: 'mercy', name: 'MERCY', aka: 'NO MERCY', cat: ['RAGE'], price: 6500,
    look: { skin: '#f4e4dc', hair: 'Hair_SimpleParted', hairColor: '#b01820', top: 'none', pants: { type: 'jeans', color: '#0f0f12', rips: true }, shoes: '#111111', tats: 2, acc: ['chain', 'cap'] },
    stats: { hp: 95, speed: 1.08, punch: 1.1 },
    sig: { name: 'NO MERCY', clip: 'Sword_Regular_C', impact: 0.6, fx: 'bloodmoon' },
  },
];

export const byId = id => ROSTER.find(r => r.id === id) || ROSTER[0];
