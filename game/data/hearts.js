// The hearts a child can send, by the name that travels. The picture is drawn where it is seen: in the game and on the private page.
export const HEARTS = [['red', 'Red heart', '#ef3e4a', '#b3202f'], ['orange', 'Orange heart', '#ff8c2e', '#d0620f'], ['yellow', 'Yellow heart', '#ffcb2e', '#dc9d0c'], ['green', 'Green heart', '#35c081', '#1f9560'], ['blue', 'Blue heart', '#38a9f5', '#1c7fc9'], ['purple', 'Purple heart', '#8f6bf2', '#6b47cc'], ['pink', 'Pink heart', '#ff7eb0', '#d94a85'], ['rainbow', 'Rainbow heart', 'rainbow', '']];
const P = 'M32 56C15 44 6 34 6 22.500C6 14 12.500 8.500 19.500 8.500C25 8.500 29.500 11.500 32 16C34.500 11.500 39 8.500 44.500 8.500C51.500 8.500 58 14 58 22.500C58 34 49 44 32 56Z', EDGE = 'stroke="#22345a" stroke-width="3.2" stroke-linejoin="round"', BANDS = ['#ef3e4a', '#ff8c2e', '#ffcb2e', '#35c081', '#38a9f5', '#8f6bf2'];
let n = 0;
export function heartSVG(id, cls = 'i') {
  const h = HEARTS.find(q => q[0] === id) || HEARTS[0], c = 'heart-cut-' + ++n; // two of the same on one page need cuts of their own
  const fill = h[2] === 'rainbow' ? `<clipPath id="${c}"><path d="${P}"/></clipPath><g clip-path="url(#${c})">${BANDS.map((b, i) => `<path d="M0 ${8 + i * 8.2}H64V64H0Z" fill="${b}"/>`).join('')}</g>` : `<path d="${P}" fill="${h[2]}"/><path d="M8 30C12 39 20 47.500 32 56C49 44 58 34 58 22.500C57 34 46 43 32 43C22 43 13 38 8 30Z" fill="${h[3]}"/>`;
  return `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true">${fill}<path d="${P}" fill="none" ${EDGE}/><ellipse cx="18" cy="19" rx="6" ry="4" fill="#fff" transform="rotate(-40 18 19)" opacity=".7"/></svg>`;
}
