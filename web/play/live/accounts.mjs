import { PASSES, quote } from './finance.mjs';
import { LEVELS, levelOf } from './district.mjs';
import { total } from './tower.mjs';
import { face, faces } from './roster.mjs';

const money = (n) => n.toLocaleString('en-US') + 'k';
const signed = (n) => (n > 0 ? '+' : '') + money(n);
const row = (title, amount) =>
  '<div class="item"><span>' + title + '</span><strong>' + amount + '</strong></div>';
function ledger(t) {
  const a = t.account;
  return (
    row('Visits', total(t, 'visits')) +
    row('Today’s pass income', money(total(t, 'today'))) +
    row('Yesterday', money(total(t, 'yesterday'))) +
    '<h3>Recent activity</h3>' +
    (a.ledger
      .map((e) =>
        row(
          '<small>Day ' +
            e.day +
            ' · ' +
            e.time +
            ' · ' +
            LEVELS[e.floor ?? 0].label +
            '</small>' +
            e.title,
          signed(e.amount),
        ),
      )
      .join('') || '<p>No payments yet. Reuse the old door to start for free.</p>')
  );
}
function rates(s) {
  return (
    '<h3>' +
    levelOf(s).name +
    '</h3><p>Select the offer new arrivals will see on this floor. Everyone already here keeps their price.</p>' +
    Object.entries(PASSES)
      .map(
        ([key, p]) =>
          '<button class="rateChoice" data-action="rate:' +
          key +
          '" aria-pressed="' +
          (key === (s.rate ?? 'day')) +
          '"><span><b>' +
          p.name +
          '</b><strong>' +
          p.caption +
          '</strong></span>' +
          p.pitch +
          '</button>',
      )
      .join('') +
    '<p>Desk fees start at 40k before comfort and extras. The first pass on each floor always uses standard pricing.</p>'
  );
}
function reviews(t) {
  const a = t.account;
  return (
    '<h3>Latest guest notes</h3>' +
    (a.reviews
      ?.map(
        (r) =>
          '<article class="review"><div class="person">' +
          face(r.name) +
          '<div><h3>' +
          r.name +
          ' <small>Day ' +
          r.day +
          ' · ' +
          LEVELS[r.level].label +
          '</small></h3>' +
          '<span>' +
          (r.lost ? 'Couldn’t find a seat' : PASSES[r.plan].name + ' · ' + money(r.revenue)) +
          '</span></div></div>' +
          '<p>“' +
          quote(r) +
          '”</p></article>',
      )
      .join('') ||
      '<p>Guests leave notes here when they finish work or leave the queue. Read them for hints about what to change.</p>')
  );
}
function report(t) {
  const books = t.account.books,
    now = books[0];
  const ceiling = Math.max(...books.map((b) => Math.max(b.spent, b.received)), 1);
  const graph = books
    .slice()
    .reverse()
    .map((b) => {
      const plus = (b.received / ceiling) * 100,
        minus = (b.spent / ceiling) * 100;
      return (
        '<li><div><i style="height:' +
        plus +
        '%"></i><i style="height:' +
        minus +
        '%"></i></div><small>' +
        b.day +
        '</small></li>'
      );
    })
    .join('');
  return (
    '<section class="totals dark"><div>Today <b>' +
    signed(now.received - now.spent) +
    '</b></div><ol aria-label="Cash flow by day">' +
    graph +
    '</ol>' +
    '<div><span>In ' +
    money(now.received) +
    '</span><span>Out ' +
    money(now.spent) +
    '</span></div></section>' +
    '<h3>Floor performance</h3>' +
    t.floors
      .map((s) => {
        const b = now.rooms[s.level];
        return row(
          levelOf(s).name +
            '<small>' +
            (b?.happy || 0) +
            ' happy · ' +
            (b?.passes || 0) +
            ' passes · ' +
            (b?.lost || 0) +
            ' left waiting</small>',
          money(b?.income || 0),
        );
      })
      .join('') +
    '<h3>Cash change</h3>' +
    books
      .map((b) =>
        row(
          'Day ' + b.day + '<small>In ' + money(b.received) + ' · Out ' + money(b.spent) + '</small>',
          signed(b.received - b.spent),
        ),
      )
      .join('') +
    '<p>Includes purchases, wages, refunds and game prizes. Up to seven previous days are kept. Older saves begin tracking cash changes when opened here.</p>'
  );
}
const tabs = { ledger: 'Ledger', rates: 'Passes', reviews: 'Notes', report: 'Report' };
export function accounts(root, t, tab) {
  root.innerHTML =
    '<nav class="crewNav" aria-label="Business">' +
    Object.entries(tabs)
      .map(
        ([key, label]) =>
          '<button data-action="finance:' +
          key +
          '" aria-pressed="' +
          (key === tab) +
          '" class="light">' +
          label +
          '</button>',
      )
      .join('') +
    '</nav>' +
    (tab === 'rates'
      ? rates(t.floors[t.active])
      : tab === 'reviews'
        ? reviews(t)
        : tab === 'report'
          ? report(t)
          : ledger(t));
  if (tab === 'reviews') faces(root);
}
