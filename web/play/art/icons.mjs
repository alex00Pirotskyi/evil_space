// A tiny fixed palette keeps the controls legible against both paintings.
const shapes = {
  paint:
    '<path fill="#ffcf4c" d="M1 1h11v5H1zM2 7h2v2H2z"/><path d="M2 2h9v1H2zM13 3h2v6H9v2H7V8h6z"/><path fill="#63e0ba" d="M6 10h4v5H6z"/>',
  sun: '<path fill="#ffad25" d="M7 0h2v3H7zM7 13h2v3H7zM0 7h3v2H0zM13 7h3v2h-3zM2 2h2v2H2zM12 2h2v2h-2zM12 12h2v2h-2zM2 12h2v2H2z"/><path fill="#ffb12d" d="M6 4h4v1h1v1h1v4h-1v1h-1v1H6v-1H5v-1H4V6h1V5h1z"/><path fill="#ffe66c" d="M6 4h4v1h1v4h-1v1H5V9H4V6h1V5h1z"/>',
  coin: '<path fill="#c26b30" d="M5 1h6v1h2v2h2v8h-2v2h-2v1H5v-1H3v-2H1V4h2V2h2z"/><path fill="#ffcd28" d="M5 1h6v1h2v2h1v7h-2v2H4v-2H2V4h1V2h2z"/><path fill="#ffff98" d="M5 1h6v1H6v1H4v2H3v5H2V4h1V2h2z"/><path fill="#dd8820" d="M7 4h3v7H7z"/><path fill="#fff075" d="M9 4h1v6H9zM6 4h1v7H6z"/>',
  sound:
    '<path d="M1 6h3V5h1V4h1V3h2v10H6v-1H5v-1H4v-1H1zM10 5h1v1h1v4h-1v1h-1zM12 2h1v1h1v2h1v6h-1v2h-1v1h-1v-2h1V4h-1z"/>',
  muted:
    '<path d="M1 6h3V5h1V4h1V3h2v10H6v-1H5v-1H4v-1H1zM10 5h1v1h1v1h1V6h1V5h1v2h-1v2h1v2h-1v-1h-1V9h-1v1h-1v1h-1V9h1V7h-1z"/>',
  settings:
    '<path fill-rule="evenodd" d="M6 1h4v2h2V2h1v1h1v2h-1v1h2v4h-2v1h1v2h-1v1h-2v-1h-1v2H6v-2H5v1H3v-1H2v-2h1v-1H1V6h2V5H2V3h1V2h2v1h1zM6 5h4v1h1v4h-1v1H6v-1H5V6h1z"/>',
  plus: '<path d="M7 2h2v5h5v2H9v5H7V9H2V7h5z"/>',
  minus: '<path d="M2 7h12v2H2z"/>',
  arrow:
    '<path d="M4 2h3v1h1v1h1v1h1v1h1v1h1v2h-1v1h-1v1H9v1H8v1H7v1H4v-2h1v-1h1v-1h1V9h1V7H7V6H6V5H5V4H4z"/>',
  close:
    '<path d="M3 2h1v1h1v1h1v1h1v1h2V5h1V4h1V3h1V2h1v1h1v2h-1v1h-1v1h-1v2h1v1h1v1h1v2h-1v1h-1v-1h-1v-1h-1v-1H9v-1H7v1H6v1H5v1H4v1H3v-1H2v-2h1v-1h1V9h1V7H4V6H3V5H2V3h1z"/>',
  pin: '<path fill="#30182e" d="M0 3h16v5h-2v2h-2v2h-2v2H6v-2H4v-2H2V8H0z"/><path fill="#ffaf1d" d="M1 4h14v3h-2v2h-2v2H9v2H7v-2H5V9H3V7H1z"/><path fill="#ffe94b" d="M1 4h14v2h-3v2h-2v2H6V8H4V6H1z"/><path fill="#fff9ae" d="M1 4h14v1H1z"/>',
  hammer:
    '<path fill="#341c2a" d="M5 1h6v1h1v1h1v1h1v1h1v1h1v3h-1v1h-1v1h-2v-1h-1V9h-1V8H9v2H8v1H7v1H6v1H5v1H4v1H1v-1H0v-3h1v-1h1V9h1V8h1V7h1V6h1V5H5V4H3V3h1V2h1z"/><path fill="#bd6641" d="M1 11h1v-1h1V9h1V8h1V7h1V6h2v3H7v1H6v1H5v1H4v1H3v1H1z"/><path fill="#ffbb56" d="M1 11h1v-1h1V9h1V8h1V7h1V6h1v2H6v1H5v1H4v1H3v1H2v1H1z"/><path fill="#73809c" d="M5 2h6v1h1v1h1v1h1v1h1v3h-2V8h-1V7h-2V6H8V5H7V4H6V3H5z"/><path fill="#e2eaf0" d="M5 2h5v1h1v1h1v1h-2V4H8V3H5zM14 6h1v2h-2V7h1z"/>',
};
export const icon = (name) =>
  '<svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor" shape-rendering="crispEdges">' +
  shapes[name] +
  '</svg>';
