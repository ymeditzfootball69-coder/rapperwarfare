// Original fighters. Looks are painted onto the shared low-poly body at load time.
// skin: multiply tone · hair: mesh name or null · hairColor · top / pants / shoes: clothing
// acc: extra pieces built in code (cap, beanie, skimask, hood, chain, shades, mohawk, durag, headphones, spikes)
// tats: 0 none · 1 some · 2 heavy (+face) · sig: signature finisher config

export const CATEGORIES = ['ALL', 'STARTERS', 'LOCKED', 'RAGE', 'DRILL', 'PLUGG'];

// Archive / underground fits: leather, mohair, stacked flares, platform boots, silver crosses, masks.
export const ROSTER = [
  {
    id: 'nocturne', name: 'NOCTURNE', aka: 'THE VAMP', cat: ['RAGE'], price: 0,
    look: { skin: '#f4e4dc', hair: 'Hair_SimpleParted', hairColor: '#0d0d0d', top: 'leather', topColor: '#151515', open: true, pants: { type: 'stack', color: '#141416', rips: true }, shoes: '#111111', tats: 2, acc: ['cross', 'spikes', 'boots'] },
    stats: { hp: 100, speed: 1.08, punch: 0.9 },
    sig: { name: 'BLOOD MOON', clip: 'Zombie_Scratch', impact: 0.75, fx: 'bloodmoon' },
  },
  {
    id: 'riot', name: 'RIOT', aka: 'MOSH PIT GENERAL', cat: ['RAGE'], price: 0,
    look: { skin: '#e8c3a4', hair: null, top: 'tank', topColor: '#141414', pants: { type: 'cargo', color: '#2b2b28' }, shoes: '#1a1a1a', tats: 2, acc: ['mohawk', 'chain', 'boots'], bootColor: '#151515', soleColor: '#151515' },
    stats: { hp: 115, speed: 0.94, punch: 1.25 },
    sig: { name: 'MOSH PIT', clip: 'Shield_Dash', impact: 0.55, fx: 'mosh' },
  },
  {
    id: 'static', name: 'STATIC', aka: 'NO SIGNAL', cat: ['PLUGG'], price: 0,
    look: { skin: '#c08a63', hair: null, top: 'hoodie', topColor: '#3a3a3c', pants: { type: 'stack', color: '#2a2d33', wash: true }, shoes: '#d8d8d8', tats: 0, acc: ['hood', 'bandana', 'boots'], bootColor: '#d6d3ca', soleColor: '#f0eee6' },
    stats: { hp: 95, speed: 1.05, punch: 1.0 },
    sig: { name: 'SIGNAL LOST', clip: 'Spell_Simple_Shoot', impact: 0.25, fx: 'glitch' },
  },
  {
    id: '808', name: '808', aka: 'THE BASS GOD', cat: ['RAGE', 'PLUGG'], price: 0,
    look: { skin: '#8a5a3c', hair: null, top: 'puffer', topColor: '#2c2c2e', pants: { type: 'stack', color: '#22304a', wash: true }, shoes: '#e9e9e9', tats: 0, acc: ['skimask', 'headphones', 'cross'] },
    stats: { hp: 105, speed: 1.0, punch: 1.05 },
    sig: { name: 'BASS DROP', clip: 'Spell_Simple_Shoot', impact: 0.3, fx: 'bassdrop' },
  },
  {
    id: 'crowe', name: 'CROWE', aka: 'BLACK FEATHERS', cat: ['DRILL'], price: 0,
    look: { skin: '#5e3a26', hair: 'Hair_Buzzed', hairColor: '#0c0c0c', top: 'leather', topColor: '#0e0e0e', pants: { type: 'stack', color: '#1a1a1d' }, shoes: '#0f0f0f', tats: 1, acc: ['durag', 'chain', 'boots'] },
    stats: { hp: 100, speed: 1.02, punch: 1.05 },
    sig: { name: 'MURDER OF CROWS', clip: 'Sword_Regular_C', impact: 0.6, fx: 'feathers' },
  },
  {
    id: 'slump', name: 'SLUMP', aka: 'SLEEP PARALYSIS', cat: ['PLUGG'], price: 0,
    look: { skin: '#d9a77f', hair: 'Hair_Long', hairColor: '#1a120c', top: 'none', pants: { type: 'stack', color: '#18181b', rips: true }, shoes: '#2a2a2a', tats: 2, acc: ['cross'] },
    stats: { hp: 100, speed: 1.0, punch: 1.0 },
    sig: { name: 'NIGHT TERROR', clip: 'Melee_Hook', impact: 0.2, fx: 'dark' },
  },
  {
    id: 'voidboy', name: 'VOIDBOY', aka: 'NOTHING LEFT', cat: ['RAGE'], price: 2500,
    look: { skin: '#f0d6c6', hair: 'Hair_Buzzed', hairColor: '#e8e8e8', top: 'none', pants: { type: 'stack', color: '#0e0e0e', rips: true }, shoes: '#111111', tats: 2, acc: ['shades', 'boots', 'cross'] },
    stats: { hp: 95, speed: 1.1, punch: 0.95 },
    sig: { name: 'NULL', clip: 'NinjaJump_Start', impact: 0.55, fx: 'void' },
  },
  {
    id: 'lucid', name: 'LUCID', aka: 'DAYDREAM', cat: ['PLUGG'], price: 3000,
    look: { skin: '#c08a63', hair: 'Hair_Buns', hairColor: '#2a1a10', top: 'knit', topColor: '#7a1a20', pants: { type: 'cargo', color: '#3a3a30' }, shoes: '#e0e0e0', tats: 1, acc: ['shades', 'chain', 'boots'], bootColor: '#e2dfd6', soleColor: '#f4f2ea' },
    stats: { hp: 100, speed: 1.03, punch: 1.0 },
    sig: { name: 'DAYDREAM', clip: 'Spell_Simple_Shoot', impact: 0.3, fx: 'white' },
  },
  {
    id: 'knox', name: 'KNOX', aka: 'LOCKDOWN', cat: ['DRILL'], price: 4000,
    look: { skin: '#5e3a26', hair: 'Hair_Beard', hairColor: '#0c0c0c', top: 'hoodie', topColor: '#141414', pants: { type: 'cargo', color: '#1a1a1a' }, shoes: '#111111', tats: 0, acc: ['beanie', 'bandana', 'boots'] },
    stats: { hp: 115, speed: 0.95, punch: 1.2 },
    sig: { name: 'LOCKDOWN', clip: 'Punch_Cross', impact: 0.3, fx: 'mosh' },
  },
  {
    id: 'ashtray', name: 'ASHTRAY', aka: 'BURNOUT', cat: ['RAGE', 'DRILL'], price: 5000,
    look: { skin: '#e8c3a4', hair: 'Hair_Long', hairColor: '#6b6b6b', top: 'knit', topColor: '#3d3a36', pants: { type: 'stack', color: '#2d3a52', rips: true, wash: true }, shoes: '#8a1218', tats: 2, acc: ['cap', 'cross'] },
    stats: { hp: 100, speed: 1.02, punch: 1.05 },
    sig: { name: 'BURNOUT', clip: 'OverhandThrow', impact: 0.55, fx: 'fire' },
  },
  {
    id: 'phantom', name: 'PHANTOM', aka: 'POSSESSED', cat: ['PLUGG', 'DRILL'], price: 6500,
    look: { skin: '#8a5a3c', hair: null, top: 'hoodie', topColor: '#e8e8e8', pants: { type: 'sweats', color: '#d0d0d0' }, shoes: '#ffffff', tats: 0, acc: ['skimask', 'hood', 'boots'], bootColor: '#efefef', soleColor: '#ffffff' },
    stats: { hp: 100, speed: 1.06, punch: 1.05 },
    sig: { name: 'POSSESSED', clip: 'Zombie_Scratch', impact: 0.75, fx: 'glitch' },
  },
  {
    id: 'mercy', name: 'MERCY', aka: 'NO MERCY', cat: ['RAGE'], price: 6500,
    look: { skin: '#f4e4dc', hair: 'Hair_SimpleParted', hairColor: '#b01820', top: 'leather', topColor: '#1a0a0b', open: true, pants: { type: 'stack', color: '#0f0f12', rips: true }, shoes: '#111111', tats: 2, acc: ['cross', 'boots'], bootColor: '#120808' },
    stats: { hp: 95, speed: 1.08, punch: 1.1 },
    sig: { name: 'NO MERCY', clip: 'Sword_Regular_C', impact: 0.6, fx: 'bloodmoon' },
  },
];

export const byId = id => ROSTER.find(r => r.id === id) || ROSTER[0];
