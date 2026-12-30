// Cards are derived entirely from milestones that already survive a reload.
// Finishing a project counts for both friends, regardless of the active floor.
import { LEVELS } from './district.mjs';
import { profiles, GIFT_VISITS } from './sim.mjs';
import { projectsOf } from './community.mjs';
import { wishes } from './wishes.mjs';
import { face, faces } from './roster.mjs';
import { drawSouvenir } from './souvenir.mjs';

const notes = {
  Linh: 'I hid Miso on every street of our map. See if you can spot all twelve!',
  Mai: 'That first jobs board post? It was for someone to help me run the map.',
  Max: 'I came to hire a designer. I went home with three paintings by Linh.',
  Bao: 'I left the sound of the rain in our first episode. It felt like home.',
  Vy: 'We got our first fan letter. Someone listens on the night boat to work.',
  Kai: 'The whole room went quiet for the last shot. Then Tofu walked on screen.',
  Nina: 'Our postcards made it all the way to my grandma. She framed the set.',
  Minh: 'Those tomatoes on the lunch menu came from our first rooftop harvest.',
  Sol: 'I finished the book. Look for the three of you on the dedication page.',
};

export function memories(tower) {
  return LEVELS.flatMap((venue) => {
    const floor = tower.floors[venue.id];
    return venue.locals.map((name) => {
      const stamps = Math.min(GIFT_VISITS, floor?.stamps[name] ?? 0);
      const design = tower.account.designs?.[name];
      const goals = [
        {
          title: profiles[name].gift,
          detail: 'Happy visits',
          progress: stamps + '/' + GIFT_VISITS,
          done: stamps >= GIFT_VISITS,
        },
        {
          title: wishes[name].title,
          detail: 'Personal request',
          progress: design ? 'Day ' + design.day : floor?.wish === name ? 'Active' : 'Open',
          done: !!design,
        },
      ];
      projectsOf({ level: venue.id }).forEach(({ pair, title }, i) => {
        if (!pair.includes(name)) return;
        const completed = floor?.projects.find((p) => p.pair === i);
        goals.push({
          title,
          detail: 'Sofa chats with ' + pair.find((n) => n !== name),
          progress: completed ? 'Day ' + completed.day : (floor?.bonds[i] ?? 0) + '/3',
          done: !!completed,
        });
      });
      const earned = goals.every((g) => g.done);
      return { name, venue, goals, earned, open: !!floor, note: earned ? notes[name] : '' };
    });
  });
}
function overview(cards) {
  const count = cards.filter((c) => c.earned).length;
  const tip =
    count === cards.length
      ? 'You collected every photo! Pick a friend to read their note again.'
      : 'Pick a friend. Fill four hearts to receive their photo and a note about what happened next.';
  return `<div class="albumTitle"><h3>People of the bay</h3><b>${count} / ${cards.length}</b></div>
    <div class="portraitGrid">${cards
      .map(({ name, open, earned, goals }) => {
        const filled = goals.filter((g) => g.done).length;
        const label = !open ? 'Floor locked' : earned ? 'Photo ready' : filled + ' of 4 hearts';
        return `<button data-memory="${name}" class="${!open ? 'faded' : earned ? 'collected' : ''}" aria-label="${name} · ${label}">
      ${face(name)}<span>${name}</span><span class="hearts" aria-hidden="true">${goals.map((_, i) => '<i class="' + (i < filled ? 'on' : '') + '"></i>').join('')}</span>
      </button>`;
      })
      .join('')}</div><p>${tip}</p>`;
}

function detail(card, preview) {
  const { name, venue, goals, earned, open } = card;
  const title = `<div class="memoryHeader">${face(name)}<div><h3>${name} · ${profiles[name].job}</h3><small>${venue.name}</small></div></div>`;
  if (!open)
    return (
      title +
      `<p>Open ${venue.name} to meet ${name} and start this page.</p>
     <div class="row"><button class="gold" data-action="lift:${venue.id}">Floor goals</button></div>`
    );
  if (earned || preview)
    return (
      title +
      `<canvas class="souvenir" role="img" aria-label="${name} and friends in Nha Trang. ${notes[name]}"></canvas>
    ${preview ? '<p>Demo preview · Earn four hearts in your own room to keep this photo in your album.</p>' : ''}
    <div class="row"><a class="gold" download="nha-trang-${name.toLowerCase()}.png">Download PNG</a></div>`
    );
  const request = !goals[1].done;
  const needsProject = goals.slice(2).some((g) => !g.done);
  const target = request ? 'Requests' : needsProject ? 'Projects' : 'Guests';
  const hint = request
    ? wishes[name].seat +
      ' + ' +
      wishes[name].extra +
      '. Meet both during one visit after accepting the request.'
    : needsProject
      ? 'Place two seats and a sofa. Plan a meetup in Projects or let friends find each other.'
      : profiles[name].tip;
  return (
    title +
    `<ul class="unlock">${goals.map((g) => `<li class="${g.done ? 'met' : ''}"><span>${g.title}<small>${g.detail}</small></span><b>${g.progress}</b></li>`).join('')}</ul>
    <p>${hint}</p>
    <div class="row"><button class="gold" data-action="follow:${name}-${target}">${target === 'Guests' ? 'Meet ' + name : 'View ' + target.toLowerCase()}</button></div>`
  );
}

export function renderAlbum(root, tower, demo) {
  const cards = memories(tower);
  function show(card, preview = false) {
    root.innerHTML = `<section class="album">${
      card
        ? detail(card, preview) +
          '<div class="row"><button class="light" data-back>All photos</button>' +
          (demo && card.open && !card.earned && !preview
            ? '<button class="light" data-preview>Preview photo</button>'
            : '') +
          '</div>'
        : overview(cards)
    }</section>`;
    faces(root);
    const canvas = root.querySelector('.souvenir');
    if (canvas) {
      drawSouvenir(canvas, card.name, notes[card.name]);
      root.querySelector('a').href = canvas.toDataURL('image/png');
    }
    root.closest('dialog').scrollTop = 0;
  }
  let selected;
  root.onclick = (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-back')) {
      show();
      root.querySelector('[data-memory="' + selected.name + '"]').focus();
    } else if (button.hasAttribute('data-preview') || button.hasAttribute('data-memory')) {
      const preview = button.hasAttribute('data-preview');
      if (!preview) selected = cards.find((c) => c.name === button.dataset.memory);
      show(selected, preview);
      root.querySelector('[data-back]').focus({ preventScroll: true });
    }
  };
  show();
}
