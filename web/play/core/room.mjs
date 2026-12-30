// Days 3–7. Array positions are assigned to Linh, Mai, then Max (if present).
// The booth buffers noise but takes a full seat's worth of floor space.
export const anchors = Object.freeze(['A1', 'B1', 'C1', 'D1', 'E1', 'A2', 'C2', 'E2']);

const starts = {
  desk: [
    ['A1', 'C1', 'B1'],
    ['D1', 'C2', 'E1'],
    ['A2', 'B1', 'C2'],
    ['E1', 'A2', 'D1'],
    ['C1', 'E2', 'A2'],
  ],
  booth: [
    ['A1', 'D1', 'E2'],
    ['C2', 'C1', 'D1'],
    ['B1', 'D1', 'E1'],
    ['E2', 'A1', 'C2'],
    ['C1', 'A1', 'B1'],
  ],
  save: [
    ['A1', 'E2'],
    ['B1', 'C1'],
    ['B1', 'E2'],
    ['E1', 'B1'],
    ['C2', 'A2'],
  ],
};

export function startingLayout(day, investment) {
  if (!Number.isInteger(day) || day < 3 || day > 7 || !Object.hasOwn(starts, investment)) {
    throw new RangeError('Choose a day from 3 to 7 and a valid investment.');
  }
  return [...starts[investment][day - 3]];
}

// On this 5 × 4 floor, the entry at C4 can always reach rows 3–4 and
// the B2/D2 aisles. With at most three occupied anchors the only desks
// that can be cut off on all sides are the two back corners.
export function reachable(layout) {
  if (!Array.isArray(layout) || ![2, 3].includes(layout.length)) return false;
  for (const p of layout) if (!anchors.includes(p)) return false;
  if (new Set(layout).size !== layout.length) return false;
  return (
    !(layout.includes('A1') && layout.includes('A2') && layout.includes('B1')) &&
    !(layout.includes('E1') && layout.includes('E2') && layout.includes('D1'))
  );
}

function distance(a, b) {
  return Math.abs(a.charCodeAt(0) - b.charCodeAt(0)) + Math.abs(a[1] - b[1]);
}

function valid(layout, investment) {
  return (
    Object.hasOwn(starts, investment) &&
    reachable(layout) &&
    layout.length === (investment === 'save' ? 2 : 3)
  );
}

function satisfied([linh, mai, max], investment) {
  const quiet = investment !== 'desk' || distance(linh, max) > 2;
  const happy = [];
  if (linh[0] === 'A' && quiet) happy.push('Linh');
  if (mai[0] === 'C') happy.push('Mai');
  if (max && quiet) happy.push('Max');
  return happy;
}

export function evaluate(layout, investment) {
  return valid(layout, investment) ? satisfied(layout, investment) : [];
}

// All assignments on an unordered board with three ordinary desks.
export function solutions(layout) {
  if (!valid(layout, 'desk')) return [];
  const result = [];
  for (const linh of layout) {
    for (const mai of layout) {
      if (linh === mai) continue;
      const max = layout.find((p) => p !== linh && p !== mai);
      if (satisfied([linh, mai, max], 'desk').length === 3) result.push({ linh, mai, max });
    }
  }
  return result;
}

// Breadth-first search over legal single-desk relocations. The first
// complete assignment found is a shortest path. Prefer E1 for Max on ties.
export function hint(layout, investment) {
  if (!valid(layout, investment) || satisfied(layout, investment).length === layout.length) {
    return null;
  }
  const queue = [{ board: layout, first: null }];
  const seen = new Set([layout.join()]);
  for (const { board, first } of queue) {
    for (let index = 0; index < board.length; index++) {
      for (const anchor of ['E1', 'A1', 'C1', 'E2', 'A2', 'C2', 'B1', 'D1']) {
        if (board.includes(anchor)) continue;
        const next = [...board];
        next[index] = anchor;
        const key = next.join();
        if (seen.has(key) || !reachable(next)) continue;
        const move = first ?? { index, anchor };
        if (satisfied(next, investment).length === next.length) return move;
        queue.push({ board: next, first: move });
        seen.add(key);
      }
    }
  }
  return null;
}
