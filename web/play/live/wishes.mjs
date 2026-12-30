import { levelOf } from './district.mjs';

// The player can work on one commission per floor. A guest may need several
// visits. Progress never expires and changing a booking has no cost.
export const WISH_FEE = 100;
export const wishes = {
  Linh: {
    title: 'Botanical prints',
    line: 'Can I paint by the window with a palm beside my desk?',
    seat: 'Window seat',
    extra: 'Palm next door',
    test: (_s, _g, c) => c?.cozy,
  },
  Mai: {
    title: 'Midnight deploy',
    line: 'I need a reliable connection and a coffee for the big update.',
    seat: 'Wi-Fi range',
    extra: 'Coffee',
    test: (_s, g) => g?.coffee,
  },
  Max: {
    title: 'Hiring day',
    line: 'I have back-to-back interviews. A booth and lunch would save me.',
    seat: 'Call booth',
    extra: 'Lunch',
    test: (_s, g) => g?.meal,
  },
  Bao: {
    title: 'Sound check',
    line: 'Let’s mix a good pilot, then find me a quiet place to edit it.',
    seat: 'Booth or partition',
    extra: 'On air · 65+',
    test: (s) => s.games?.studio?.best >= 65,
  },
  Vy: {
    title: 'Live at the bay',
    line: 'I’ll be at the console all day. Can you bring me a coffee?',
    seat: 'Near mixer',
    extra: 'Coffee',
    test: (_s, g) => g?.coffee,
  },
  Kai: {
    title: 'Chase scene',
    line: 'Can you scout a scooter route while I upload today’s footage?',
    seat: 'Wi-Fi range',
    extra: 'Bay Run · 50+',
    test: (s) => (s.account?.arcadeBest ?? s.games?.arcade?.best) >= 50,
  },
  Nina: {
    title: 'Market morning',
    line: 'Help me fill a fruit order. I’ll shoot the boats from the back row.',
    seat: 'Sea view',
    extra: 'Orchard · 75+',
    test: (s) => s.games?.garden?.best >= 75,
  },
  Minh: {
    title: 'Garden plans',
    line: 'Let’s have lunch near the plants so I can sketch the next terrace.',
    seat: 'Near greenery',
    extra: 'Lunch',
    test: (_s, g) => g?.meal,
  },
  Sol: {
    title: 'One last page',
    line: 'A book within reach and a cup of coffee. That’s how I finish this novel.',
    seat: 'Near bookcase',
    extra: 'Coffee',
    test: (_s, g) => g?.coffee,
  },
};
export function reserve(s, name) {
  if (!levelOf(s).locals.includes(name) || s.account?.designs?.[name]) return false;
  s.wish = s.wish === name ? null : name;
  return true;
}
export function wishState(s, name, g, c) {
  const wish = wishes[name];
  const met =
    !!c &&
    !c.problem &&
    (name !== 'Max' || s.items.some((o) => o.cell === g?.seat && o.kind === 'booth'));
  return [met, !!wish.test(s, g, c)];
}
export function grantWish(s, g, c, day) {
  if (
    !s.account ||
    s.wish !== g.name ||
    s.account.designs?.[g.name] ||
    !wishState(s, g.name, g, c).every(Boolean)
  )
    return 0;
  s.account.designs ??= {};
  s.account.designs[g.name] = { day, level: s.level };
  s.wish = null;
  return WISH_FEE;
}
