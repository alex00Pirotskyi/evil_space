// Lock terms at arrival. Switching the sign after guests sit down must
// never raise their price or change the work already on their progress bar.
export const PASSES = {
  quick: {
    name: 'Express',
    work: 11,
    caption: 'Short visits · −10k',
    pitch: 'Guests need about a third less time to finish work, so more people can get a desk.',
  },
  day: {
    name: 'Day pass',
    work: 17,
    caption: 'Standard · no adjustment',
    pitch: 'The usual pace. Improve nearby amenities to increase the desk fee.',
  },
  club: {
    name: 'Club',
    work: 22,
    caption: 'Long visits · +45k or −15k',
    pitch:
      'Guests stay about 30% longer. Meet their seating wish and give them coffee, lunch or a sofa chat to earn 45k extra. Miss either and refund 15k.',
  },
};
export const planOf = (g) => PASSES[g.pass] ?? PASSES.day;
export const workload = (s, g) => (s.visits ? planOf(g).work : 9);
export function setPass(s, kind) {
  if (!Object.hasOwn(PASSES, kind) || kind === (s.rate ?? 'day')) return false;
  s.rate = kind;
  return true;
}
export function invoice(s, g, comfort) {
  const plan = g.pass ?? 'day';
  const service = !!(g.meal || g.coffee || g.social);
  const happy = !comfort.problem;
  const first = !s.visits;
  const charge = first ? 50 : Math.max(25, 40 + 10 * comfort.score);
  const premium = plan === 'club' && !first;
  const change = first ? 0 : plan === 'quick' ? -10 : premium ? (happy && service ? 45 : -15) : 0;
  const addOns = (g.coffee || 0) + (g.meal || 0);
  const surcharge = [0, 10, 15][s.level ?? 0];
  return {
    revenue: charge + change + addOns + surcharge,
    plan: first ? 'day' : plan,
    change,
    happy,
    service,
    problem: comfort.problem,
  };
}
const voices = {
  Linh: [
    'I sketched the whole bay from that window.',
    'I need a desk by the back window for my next sketch.',
  ],
  Mai: [
    'The upload finished before my coffee break.',
    'My build stalled. Can you move the router closer?',
  ],
  Max: [
    'Even my quietest client came through clearly.',
    'I could hear the next call better than my own. A booth would help.',
  ],
  Bao: ['One take. Absolutely no echo.', 'Too much room noise. Could I get a screen or a booth?'],
  Vy: [
    'I could reach every fader from here.',
    'I lost my cue getting to the mixer. A closer seat next time?',
  ],
  Kai: [
    'The entire cut is already with the editor.',
    'My film is still uploading. How about Wi-Fi nearer my desk?',
  ],
  Nina: ['The view made my sunrise shoot.', 'I need the back row to see the fishing boats.'],
  Minh: [
    'These plants are giving me ideas for the courtyard.',
    'Can I work next to a palm or near the fruit trees?',
  ],
  Sol: ['Found my last chapter in that bookcase.', 'A bookcase nearby would get me through this draft.'],
};
export function quote(review) {
  if (review.lost) return 'I waited for a desk. They were all taken.';
  if (review.problem === 'Leaking') return 'Water on my keyboard! Please patch the roof.';
  if (!review.happy) return voices[review.name][1];
  if (review.change < 0 && review.plan === 'club')
    return 'I paid for Club, but missed the coffee, food and conversation.';
  if (review.change > 0) return 'My favorite seat and great service. Club was worth it.';
  return voices[review.name][0];
}
export const newBook = (day, cash) => ({
  day,
  open: cash,
  spent: 0,
  received: 0,
  passes: 0,
  happy: 0,
  lost: 0,
  rooms: [],
});
export function advanceBook(account, day) {
  if (!account.books) account.books = [];
  if (account.books[0]?.day === day) return;
  account.books.unshift(newBook(day, account.cash));
  account.books.length = Math.min(8, account.books.length);
}
export function logTransaction(s, amount) {
  const book = s.account?.books?.[0];
  if (!book) return;
  if (amount > 0) book.received += amount;
  else book.spent -= amount;
}
export function reviewVisit(s, g, bill, day) {
  const book = s.account?.books?.[0];
  if (!book) return;
  const room = (book.rooms[s.level] ??= { passes: 0, happy: 0, lost: 0, income: 0 });
  if (bill.lost) {
    book.lost++;
    room.lost++;
  } else {
    book.happy += +bill.happy;
    room.happy += +bill.happy;
    book.passes++;
    room.passes++;
    room.income += bill.revenue;
  }
  const review = { name: g.name, level: s.level, day, ...bill };
  const recent = (s.account.reviews ??= []);
  recent.unshift(review);
  if (recent.length > 12) recent.pop();
}
