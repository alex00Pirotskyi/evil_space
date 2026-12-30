// Level-specific content is kept separate from the simulation. IDs are stable
// across saves. Prices and all currency amounts use thousands of game dong.
export const LEVELS = [
  {
    id: 0,
    name: 'Bay Café',
    label: 'Café',
    art: 'sun',
    cost: 0,
    locals: ['Linh', 'Mai', 'Max'],
    builder: 'Alex',
    pet: 'Miso',
    barista: 'An',
    wage: 65,
    brew: 4.5,
    tip: 15,
    trait: 'All-rounder',
    pitch: 'An makes dependable 15k cups. Five paid coffees cover a shift.',
    specialty: 'A seafront café with a loyal following.',
  },
  {
    id: 1,
    name: 'Signal Loft',
    label: 'Loft',
    art: 'studio',
    cost: 650,
    locals: ['Bao', 'Vy', 'Kai'],
    builder: 'Jo',
    pet: 'Tofu',
    barista: 'Lan',
    wage: 90,
    brew: 6,
    tip: 25,
    trait: 'Latte artist',
    pitch: 'Lan takes six seconds to make a signature 25k latte. Four paid cups cover a shift.',
    specialty: 'Mix podcast episodes, meet three creators and earn recording fees.',
  },
  {
    id: 2,
    name: 'Sky Garden',
    label: 'Garden',
    art: 'roof',
    cost: 1450,
    locals: ['Nina', 'Minh', 'Sol'],
    builder: 'June',
    pet: 'Pepper',
    barista: 'Rio',
    wage: 55,
    brew: 2.5,
    tip: 12,
    trait: 'Speed brewer',
    pitch: 'Rio serves a 12k iced coffee in 2.5 seconds. Five paid cups cover a shift.',
    specialty: 'Grow dragon fruit above the bay and host a rooftop community.',
  },
];
export const levelOf = (s) => LEVELS[s.level ?? 0];
export const account = (s) => s.account ?? s;
export const extraProfiles = {
  Bao: {
    job: 'Sound engineer',
    want: 'Sound insulation',
    tip: 'Give Bao a booth or put a divider beside his desk.',
    gift: 'Gold record',
  },
  Vy: {
    job: 'Producer',
    want: 'Studio gear',
    tip: 'Seat Vy within two steps of the mixing console.',
    gift: 'Level lights',
  },
  Kai: {
    job: 'Filmmaker',
    want: 'Fast upload',
    tip: 'Kai needs a router within two steps.',
    gift: 'Film reel',
  },
  Nina: {
    job: 'Photographer',
    want: 'Sea view',
    tip: 'Any seat on the back row has a view.',
    gift: 'Sun catcher',
  },
  Minh: {
    job: 'Designer',
    want: 'Greenery',
    tip: 'Place a palm beside Minh or fruit within two steps.',
    gift: 'Flower garland',
  },
  Sol: {
    job: 'Writer',
    want: 'Reading nook',
    tip: 'Place a bookcase within two steps of Sol.',
    gift: 'Paper birds',
  },
};
export const palettes = {
  Bao: '#ac91ec',
  Vy: '#e995a9',
  Kai: '#6cd7e6',
  Lan: '#f39c72',
  Nina: '#ffb45f',
  Minh: '#92ca7e',
  Sol: '#adb9fc',
  Rio: '#7de4be',
};
function project(pair, title, ...lines) {
  return { pair, title, lines: lines.map((line) => line.split('|')) };
}
export const upperProjects = [
  null,
  [
    project(
      ['Bao', 'Vy'],
      'After hours radio',
      'You host shows?|I produce them!',
      'A night show?|All local voices.',
      'We’re on air!|You sound great!',
      'New episode?|Tonight at nine!',
    ),
    project(
      ['Bao', 'Kai'],
      'Ocean sound library',
      'Hear those waves?|Roll the tape!',
      'Record the pier?|At high tide.',
      'All mixed!|Uploading now!',
      'Next stop?|The fish market!',
    ),
    project(
      ['Vy', 'Kai'],
      'Short film premiere',
      'Nice camera!|Want to direct?',
      'Film at dawn?|I’ll bring lights.',
      'Screening today!|A full house!',
      'A sequel?|Let’s do it!',
    ),
  ],
  [
    project(
      ['Nina', 'Minh'],
      'Rooftop photo walk',
      'Love these blooms!|They open at dawn.',
      'A photo walk?|I’ll guide it!',
      'Cameras ready?|Let’s go!',
      'More photos?|A new bud today!',
    ),
    project(
      ['Nina', 'Sol'],
      'Postcards from home',
      'I write poems.|I shoot sunsets.',
      'Print postcards?|On bamboo paper.',
      'First print run!|Mail one to me!',
      'Another batch?|Already sold out!',
    ),
    project(
      ['Minh', 'Sol'],
      'Urban growers club',
      'You grow food?|On my balcony!',
      'Start a club?|I’ll write a guide.',
      'Seeds for all!|Our club is open!',
      'New seedlings?|Take a few!',
    ),
  ],
];
export const ACTIVITY = {
  studio: {
    title: 'On air',
    kind: 'studio',
    action: 'Record',
    level: 1,
    info: 'Mix a 24-second episode. Earn 60–160k per day.',
  },
  garden: {
    title: 'Orchard',
    kind: 'garden',
    action: 'Harvest',
    level: 2,
    info: 'Plan a route through the fruit trees. Earn up to 150k a day.',
  },
  arcade: {
    title: 'Bay Run',
    kind: 'arcade',
    action: 'Play',
    level: null,
    info: 'Dodge hazards on a scooter. Earn up to 65k a day.',
  },
};
export const uniqueKind = (id) =>
  ['coffee', 'sofa', 'snacks', 'studio', 'garden', 'arcade'].includes(id);
export const offered = (s, id) =>
  id === 'roof' ? !s.level : ACTIVITY[id]?.level == null || ACTIVITY[id].level === s.level;
