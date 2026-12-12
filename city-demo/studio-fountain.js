// Water follows the geometry of the two bronze spillways in square.png.
// Work in the image's native coordinates. One path per material keeps the DOM
// small even when the jets break up into many independent drops.
const round = n => Math.round(n * 10) / 10;
const point = (x, y) => round(x) + ' ' + round(y);
const materials = [
  ['#c8f0fa', 3.8, .22], ['#f6fcff', 1.35, .62], ['#fff7d7', 2, .94],
  ['#fffef6', 1.4, .83], ['#daeff3', 1.3, .65], ['#ffedc5', 1.1, .5],
];
const jets = [];
for (const side of [-1, 1]) {
  for (const upper of [true, false]) {
    const count = upper ? 5 : 9;
    for (let n = 0; n < count; n++) {
      const edge = n / (count - 1);
      const seed = (jets.length + 1) * 1.618;
      const x = 716 + side * ((upper ? 20 : 43) + edge * (upper ? 21 : 46));
      const y = (upper ? 648 : 707) - 5 * edge;
      const reach = side * (6 + edge * (upper ? 7 : 11) + 3 * Math.sin(seed));
      const bottom = (upper ? 696 : 814) - edge * (upper ? 2 : 8);
      jets.push({x,y,reach,bottom,seed,upper});
    }
  }
}

export function waterPaths(ms) {
  const t = ms / 1000;
  const lines = materials.map(() => '');
  for (const {x,y,reach,bottom,seed,upper} of jets) {
    const fall = bottom - y;
    const dx = reach + Math.sin(seed + 5 * t) * 1.4;
    const end = x + dx;
    const duration = upper ? .37 : .51;
    // Squared vertical displacement accelerates the flow. Break the stream
    // into longer beads near the bottom as it picks up speed.
    const pos = u => point(x + u * dx + u * Math.sin(21*u + seed - 11*t), y + u * u * fall);
    lines[0] += 'M' + pos(0) + 'Q' + point(x + dx/2, y) + ' ' + pos(1);
    for (let i = 0; i < 7; i++) {
      const u = (t / duration + seed + i / 7) % 1;
      const length = .065 + .043 * Math.sin(seed + i * 7 + t * 5);
      lines[i % 3 ? 1 : 2] += 'M' + pos(u) + 'L' + pos(Math.min(1,u+length));
    }
    for (let j = 0; j < 4; j++) {
      const p = (t / (.24 + .04 * j) + seed + j * .31) % 1;
      const high = (upper ? 5 : 10) + 4 * Math.sin(j * 3 + seed);
      const px = end + (j % 2 ? -1 : 1) * (5 + 3*j) * p;
      const py = bottom - high * 4 * p * (1-p);
      lines[3] += 'M' + point(px,py) + 'l.4 ' + round(.5 + 2 * Math.abs(.5-p));
    }
    if (!upper) {
      const phase = (t / 1.14 + seed) % 1;
      const r = 3 + 22 * phase, ry = .16 * r;
      // Interrupted, shallow elliptical wavelets reflect the low sun.
      lines[4] += 'M' + point(end-r,bottom) + 'q' + point(r*.24,ry*1.6) + ' ' + point(r*1.22,ry);
      lines[5] += 'M' + point(end+r,bottom) + 'q' + point(-r*.34,-ry*1.7) + ' ' + point(-r*1.5,-ry);
    }
  }
  return lines;
}

export function createFountain(group) {
  group.setAttribute('transform','scale(' + 1200/1448 + ' ' + 890/1086 + ')');
  group.innerHTML = '<g stroke-linecap="round" fill="none">' +
    materials.map(([color,width,opacity]) =>
      '<path stroke="'+color+'" stroke-width="'+width+'" opacity="'+opacity+'"/>').join('') + '</g>';
  const paths = group.querySelectorAll('path');
  let previous = -1;
  return ms => {
    const sample = Math.floor(ms * .03);
    if (previous === sample) return;
    previous = sample;
    const lines = waterPaths(sample * 1000 / 30);
    paths.forEach((path,i) => path.setAttribute('d',lines[i]));
  };
}
