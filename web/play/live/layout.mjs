import { levelOf } from './district.mjs';
import { desks, distance, comfort, center, placementError, label } from './sim.mjs';

// A regular's favorite seat follows the furniture. It is a preference,
// so the final empty desk can still serve the next walk-in.
export const preferred = (s, name) => desks(s).find((o) => o.favorite === name);
export function pinDesk(s, name, cell) {
  const seat = desks(s).find((o) => o.cell === cell);
  if (!levelOf(s).locals.includes(name) || !seat) return 'Choose a desk or booth.';
  if (seat.favorite && seat.favorite !== name)
    return 'Already pinned for ' + seat.favorite + '. Unpin it in Guests.';
  const old = preferred(s, name);
  if (old) delete old.favorite;
  if (old !== seat) seat.favorite = name;
  return '';
}
const ranges = { plant: 1, divider: 1, router: 2, books: 2, garden: 2, studio: 2 };
const covered = (s, ui) => desks(s).filter((o) => distance(o.cell, ui.hover) <= ranges[ui.kind]);

export function buildHint(s, ui) {
  if (ui.hover < 0) return 'Pick a green spot on the floor.';
  const error = placementError(s, ui.hover, ui.source);
  if (error) return error;
  const prefix = label(ui.hover) + ' · ';
  if (ranges[ui.kind]) {
    const n = covered(s, ui).length;
    return prefix + (n ? n + ' seat' + (n === 1 ? '' : 's') + ' in range.' : 'No seats in range yet.');
  }
  if (['desk', 'booth'].includes(ui.kind)) {
    const copy = {
      ...s,
      items: s.items.filter((o) => o.cell !== ui.source).concat({ cell: ui.hover, kind: ui.kind }),
    };
    const interested = levelOf(s).locals.filter((name) => !comfort(copy, { name }, ui.hover).problem);
    return (
      prefix + (interested.length ? 'Suits ' + interested.join(', ') + '.' : 'No guest preferences met.')
    );
  }
  return prefix + 'Place here.';
}
function flag(c, x, y, fill, text) {
  c.save();
  c.font = '16px Bay,monospace';
  c.textAlign = 'center';
  const w = Math.ceil(c.measureText(text).width / 2) + 7;
  c.fillStyle = '#231931';
  c.fillRect(x - w - 2, y - 2, w * 2 + 4, 28);
  c.fillStyle = fill;
  c.fillRect(x - w, y, w * 2, 24);
  c.fillStyle = '#231931';
  c.fillText(text, x, y + 17);
  c.restore();
}
export function planning(c, s, ui) {
  const person = ui.mode === 'pin' ? { name: ui.pin } : s.guests.find((g) => g.id === ui.guest);
  const choosing = ui.mode === 'pin' || ui.mode === 'assign';
  if (choosing && person) {
    for (const desk of desks(s)) {
      const { x, y } = center(desk.cell),
        met = !comfort(s, person, desk.cell).problem;
      const free =
        ui.mode === 'pin'
          ? !desk.favorite || desk.favorite === person.name
          : !s.guests.some((g) => g.seat === desk.cell);
      const txt =
        ui.mode === 'pin' && desk.favorite
          ? desk.favorite
          : !free
            ? 'In use'
            : met
              ? 'Match'
              : label(desk.cell);
      flag(c, x, y + 16, !free ? '#e6a182' : met ? '#84f0c4' : '#fff0c5', txt);
    }
  } else if (
    ['move', 'buy'].includes(ui.mode) &&
    ui.hover >= 0 &&
    ranges[ui.kind] &&
    !placementError(s, ui.hover, ui.source)
  ) {
    for (const desk of covered(s, ui)) {
      const { x, y } = center(desk.cell);
      flag(c, x, y + 16, '#8fefd8', 'In range');
    }
  }
}
