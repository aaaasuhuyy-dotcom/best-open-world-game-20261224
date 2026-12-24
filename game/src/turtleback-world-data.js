// Turtleback Market — the fixed geography and catalogue of the shell-city.
// Everything the title promises is counted from these tables: five districts,
// twelve named merchants, eighteen trade goods, six island docks that drift
// past as the great turtle swims. Headings run clockwise from north, so a
// heading index doubles as a compass point: 0 N, 1 NE, 2 E, 3 SE, 4 S,
// 5 SW, 6 W, 7 NW. A good's "home waters" heading is where it is plentiful
// and cheap; sail the turtle the opposite way and the same crate is dear.

export const HEADING_NAMES = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export const HEADING_WORDS = [
  'NORTH', 'NORTH-EAST', 'EAST', 'SOUTH-EAST',
  'SOUTH', 'SOUTH-WEST', 'WEST', 'NORTH-WEST',
];

// The shell the city stands on: an ellipse tilted so the turtle swims
// diagonally across the frame, head to the top-right, wake to bottom-left.
export const SHELL = { cx: 540, cy: 392, rx: 452, ry: 272, tilt: -0.29 };
export const TURTLE_HEAD = { x: 968, y: 128, r: 74 };
export const HARBOR_BELL = { x: 838, y: 288 };
export const LIGHTHOUSE = { x: 168, y: 318 };
export const WINDMILL = { x: 566, y: 158 };

// Five districts, each with its own roof colour, ground tint and landmark.
// Positions are stall-cluster centres on the shell in canvas coordinates.
export const DISTRICTS = [
  {
    id: 'spice', name: 'SPICE ROWS', x: 428, y: 252,
    roof: '#d8432b', roofDark: '#a82e1c', awning: '#f2762e', ground: '#f6d9a8',
    landmark: 'The Great Spice Dome', plaque: '#7a2d16',
  },
  {
    id: 'fish', name: 'FISH QUAY', x: 308, y: 452,
    roof: '#1f6fb2', roofDark: '#15507f', awning: '#37a6d9', ground: '#cfe8ef',
    landmark: 'Net-menders\u2019 Arch', plaque: '#14486e',
  },
  {
    id: 'cloth', name: 'CLOTH ARCADE', x: 628, y: 302,
    roof: '#7b3fa0', roofDark: '#582c73', awning: '#b06fc9', ground: '#ecd9f2',
    landmark: 'The Dyers\u2019 Fountain', plaque: '#4c2566',
  },
  {
    id: 'fruit', name: 'FRUIT TERRACES', x: 508, y: 512,
    roof: '#3d9b4f', roofDark: '#2a7039', awning: '#7cc24a', ground: '#dcf0c2',
    landmark: 'The Mother Mango Tree', plaque: '#255c31',
  },
  {
    id: 'lantern', name: 'LANTERN PORT', x: 762, y: 452,
    roof: '#e0a11c', roofDark: '#b07a10', awning: '#f4c542', ground: '#fbeec4',
    landmark: 'Harbor Bell Tower', plaque: '#7d5608',
  },
];

// Eighteen goods. `shape` picks the little canvas icon, `home` is the heading
// whose waters make the good cheap, `base` its price in gold at neutral seas.
export const GOODS = [
  { id: 'chili',    name: 'Ember Chili',    base: 14, home: 3, shape: 'pod',    color: '#e23b2e', district: 'spice' },
  { id: 'saffron',  name: 'Saffron Thread', base: 46, home: 1, shape: 'thread', color: '#f2a007', district: 'spice' },
  { id: 'pepper',   name: 'Pepper Corn',    base: 22, home: 2, shape: 'dots',   color: '#4a3428', district: 'spice' },
  { id: 'turmeric', name: 'Turmeric Root',  base: 11, home: 4, shape: 'root',   color: '#e8b10e', district: 'spice' },
  { id: 'tuna',     name: 'Bluefin Tuna',   base: 38, home: 6, shape: 'fish',   color: '#2e7fc2', district: 'fish' },
  { id: 'pearl',    name: 'Lagoon Pearl',   base: 58, home: 7, shape: 'pearl',  color: '#f4ead8', district: 'fish' },
  { id: 'salt',     name: 'Sea Salt Cake',  base: 8,  home: 5, shape: 'cake',   color: '#ffffff', district: 'fish' },
  { id: 'coral',    name: 'Coral Comb',     base: 27, home: 0, shape: 'comb',   color: '#ff7d6b', district: 'fish' },
  { id: 'silk',     name: 'Monsoon Silk',   base: 44, home: 1, shape: 'bolt',   color: '#b06fc9', district: 'cloth' },
  { id: 'batik',    name: 'Batik Cloth',    base: 26, home: 3, shape: 'bolt',   color: '#8a4b2a', district: 'cloth' },
  { id: 'indigo',   name: 'Indigo Dye Pot', base: 19, home: 6, shape: 'pot',    color: '#2b3a8f', district: 'cloth' },
  { id: 'ribbon',   name: 'Festival Ribbon',base: 12, home: 2, shape: 'ribbon', color: '#e84a7f', district: 'cloth' },
  { id: 'mango',    name: 'Honey Mango',    base: 13, home: 4, shape: 'fruit',  color: '#ffb02e', district: 'fruit' },
  { id: 'durian',   name: 'King Durian',    base: 31, home: 5, shape: 'spiky',  color: '#7a9b2e', district: 'fruit' },
  { id: 'coconut',  name: 'Coconut Pair',   base: 9,  home: 3, shape: 'nut',    color: '#6e4a26', district: 'fruit' },
  { id: 'banana',   name: 'Banana Hand',    base: 10, home: 0, shape: 'banana', color: '#ffd93b', district: 'fruit' },
  { id: 'lantern',  name: 'Paper Lantern',  base: 17, home: 7, shape: 'lantern',color: '#ffcf4d', district: 'lantern' },
  { id: 'tea',      name: 'Harbor Tea Brick',base: 21, home: 2, shape: 'brick', color: '#5c7a3a', district: 'lantern' },
];

// Twelve merchants, two or three per district. Each stocks a specialty trio
// plus whatever the harbour brings in; `coat` and `hat` dress their sprite,
// `cry` is the price bubble they shout over their stall.
export const MERCHANTS = [
  { id: 'saffron-oma',  name: 'Oma Saffron',   district: 'spice',   x: 392, y: 286, coat: '#d8432b', hat: '#f2a007', cry: 'Saffron, cheap today!',   stock: ['saffron', 'chili', 'turmeric'] },
  { id: 'pepper-pip',   name: 'Pip Pepper',    district: 'spice',   x: 470, y: 276, coat: '#a82e1c', hat: '#4a3428', cry: 'Pepper by the sack!',     stock: ['pepper', 'chili', 'salt'] },
  { id: 'turmeric-tia', name: 'Tia Turmeric',  district: 'spice',   x: 430, y: 318, coat: '#e07b1f', hat: '#7a2d16', cry: 'Golden root, golden soup', stock: ['turmeric', 'saffron', 'tea'] },
  { id: 'tuna-tomas',   name: 'Tomas Tuna',    district: 'fish',    x: 272, y: 486, coat: '#1f6fb2', hat: '#ffd93b', cry: 'Bluefin, still flapping!', stock: ['tuna', 'salt', 'coconut'] },
  { id: 'pearl-pina',   name: 'Pina Pearl',    district: 'fish',    x: 348, y: 478, coat: '#37a6d9', hat: '#f4ead8', cry: 'Pearls from the lagoon',   stock: ['pearl', 'coral', 'ribbon'] },
  { id: 'silk-sari',    name: 'Sari Silk',     district: 'cloth',   x: 592, y: 336, coat: '#7b3fa0', hat: '#e84a7f', cry: 'Silk that drinks the wind', stock: ['silk', 'batik', 'ribbon'] },
  { id: 'indigo-ian',   name: 'Ian Indigo',    district: 'cloth',   x: 668, y: 328, coat: '#2b3a8f', hat: '#b06fc9', cry: 'Bluer than deep water',    stock: ['indigo', 'batik', 'silk'] },
  { id: 'mango-mira',   name: 'Mira Mango',    district: 'fruit',   x: 466, y: 544, coat: '#3d9b4f', hat: '#ffb02e', cry: 'Honey mangoes, ripe now!', stock: ['mango', 'banana', 'coconut'] },
  { id: 'durian-dodi',  name: 'Dodi Durian',   district: 'fruit',   x: 552, y: 540, coat: '#7a9b2e', hat: '#3d9b4f', cry: 'King fruit! Mind the smell', stock: ['durian', 'mango', 'chili'] },
  { id: 'lantern-lin',  name: 'Lin Lantern',   district: 'lantern', x: 722, y: 486, coat: '#e0a11c', hat: '#d8432b', cry: 'Lanterns for the crossing', stock: ['lantern', 'tea', 'ribbon'] },
  { id: 'tea-tejo',     name: 'Tejo Tea',      district: 'lantern', x: 800, y: 478, coat: '#5c7a3a', hat: '#e0a11c', cry: 'Tea bricks, sailor-strong', stock: ['tea', 'lantern', 'pepper'] },
  { id: 'coral-citra',  name: 'Citra Coral',   district: 'fish',    x: 310, y: 416, coat: '#ff7d6b', hat: '#1f6fb2', cry: 'Coral combs, hand-carved',  stock: ['coral', 'pearl', 'salt'] },
];

// Six island docks. The one whose heading matches the turtle's swim draws
// alongside for a while, then drifts away astern; its specialty is what its
// islanders will pay a premium for while it lasts.
export const ISLAND_DOCKS = [
  { id: 'ember',   name: 'EMBER DOCK',   heading: 1, specialty: 'chili',   hint: 'Chili x2.1',   mapX: 880, mapY: 150, seaX: 930, seaY: 612 },
  { id: 'gull',    name: 'GULL ISLET',   heading: 7, specialty: 'pearl',   hint: 'Pearl x1.9',   mapX: 240, mapY: 130, seaX: 120, seaY: 120 },
  { id: 'saffron', name: 'SAFFRON REEF', heading: 2, specialty: 'saffron', hint: 'Saffron x2.0', mapX: 1010, mapY: 330, seaX: 1150, seaY: 420 },
  { id: 'mango',   name: 'MANGO ATOLL',  heading: 4, specialty: 'mango',   hint: 'Mango x1.8',   mapX: 640, mapY: 590, seaX: 640, seaY: 668 },
  { id: 'indigo',  name: 'INDIGO BAY',   heading: 6, specialty: 'indigo',  hint: 'Indigo x1.9',  mapX: 150, mapY: 420, seaX: 86, seaY: 470 },
  { id: 'lantern', name: 'LANTERN CAY',  heading: 0, specialty: 'lantern', hint: 'Lantern x2.0', mapX: 560, mapY: 105, seaX: 560, seaY: 66 },
];

// Wooden piers off the shell rim where the little boat ties up.
export const PIERS = [
  { id: 'fish-pier', name: 'Fish Quay Pier', x: 196, y: 540, boatX: 150, boatY: 586 },
  { id: 'lantern-pier', name: 'Lantern Pier', x: 880, y: 540, boatX: 928, boatY: 578 },
];

// Delivery errands the harbour board pins up. `want` is a good, `to` a
// merchant who pays the reward; some only stay reachable while the turtle
// keeps a friendly heading, which is the whole point of steering.
export const QUEST_TEMPLATES = [
  { want: 'chili',   to: 'tea-tejo',     qty: 3, reward: 120, text: '3 Ember Chili to Tejo Tea before Ember Dock drifts' },
  { want: 'pearl',   to: 'silk-sari',    qty: 1, reward: 150, text: '1 Lagoon Pearl to Sari Silk for a wedding sash' },
  { want: 'mango',   to: 'lantern-lin',  qty: 4, reward: 95,  text: '4 Honey Mango to Lin Lantern for the night market' },
  { want: 'silk',    to: 'pearl-pina',   qty: 2, reward: 170, text: '2 Monsoon Silk to Pina Pearl, mind the spray' },
  { want: 'saffron', to: 'durian-dodi',  qty: 2, reward: 190, text: '2 Saffron Thread to Dodi Durian, royal curry night' },
  { want: 'lantern', to: 'tuna-tomas',   qty: 3, reward: 110, text: '3 Paper Lantern to Tomas Tuna for the night boats' },
  { want: 'tea',     to: 'saffron-oma',  qty: 3, reward: 105, text: '3 Harbor Tea Brick to Oma Saffron, strong as rope' },
  { want: 'indigo',  to: 'mango-mira',   qty: 2, reward: 125, text: '2 Indigo Dye Pot to Mira Mango for festival cloth' },
];

export const goodById = (id) => GOODS.find((g) => g.id === id);
export const merchantById = (id) => MERCHANTS.find((m) => m.id === id);
export const districtById = (id) => DISTRICTS.find((d) => d.id === id);

// A tiny deterministic generator so every run — and every screenshot —
// lays the same waves, crowd and price wiggle.
export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
