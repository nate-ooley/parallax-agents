// All positions are in scene units. The playback clock owns the gestures and
// distance owns the walk cycle, so a paused or scrubbed scene has no CSS drift.
const NS = 'http://www.w3.org/2000/svg';
const TAU = Math.PI * 2;
const degrees = 180 / Math.PI;
const clamp = x => Math.max(0, Math.min(1, x));
const fmt = x => Math.round(x * 100) / 100;
const at = (x, y, angle = 0) => `translate(${fmt(x)} ${fmt(y)}) rotate(${fmt(angle)})`;
const set = (node, name, value) => node.setAttribute(name, String(value));
const move = (node, matrix) => set(node, 'transform', matrix);
const palettes = [
  // Jacket, jacket highlight, trousers, skin, hair.
  ['#455b58', '#688379', '#3d3738', '#cd936a', '#412720'],
  ['#8f5048', '#bd7870', '#322f39', '#975c40', '#251d1c'],
  ['#b2895c', '#e1be85', '#3d5264', '#efb389', '#633725'],
  ['#475c76', '#7f94ab', '#34383e', '#f2be91', '#927052'],
  ['#7b645b', '#ab9386', '#4a3a34', '#b97451', '#38291e'],
  ['#987952', '#c4a178', '#2f4354', '#895239', '#211b1d'],
  ['#584769', '#897493', '#302c36', '#dc996f', '#2c2024'],
  ['#92634e', '#bd906c', '#4c4542', '#edbd90', '#7c4827'],
];
const courier = ['#212e45', '#425670', '#b49673', '#d9a078', '#36251e'];
const streetCoats = [
  ['#226662', '#78a49a', '#393139', '#eeb084', '#5d3220'],
  ['#b87531', '#ffd696', '#26464f', '#974e35', '#231818'],
  ['#903f45', '#d68370', '#4e3935', '#f1bd96', '#8d4a2e'],
  ['#416343', '#93a575', '#584033', '#d99967', '#442d23'],
  ['#d1b28b', '#fff0c7', '#463738', '#9f6549', '#2b1d1c'],
  ['#735573', '#c39ba8', '#343341', '#e1a379', '#69402d'],
];

function seedFor(id) {
  let seed = 0;
  for (const char of String(id)) seed = (seed * 31 + char.charCodeAt(0)) >>> 0;
  return seed;
}

// Draw the limbs in local coordinates, with their joints at the origin.
// A tapered profile and a separate sole read clearly even at street scale.
function leg(side, fabric, ink, shade, accent) {
  return `<g opacity="${side ? 1 : .83}">
    <g data-part="thigh${side}">
      <path d="M-2.7-1.7Q0-3.2 2.7-1.2L2 9.2 2.25 12.6 1 14H-1.9L-2.3 8Z" fill="${fabric}" stroke="${ink}" stroke-width=".46"/>
      <path d="M1.1 1 1.45 10.3 .2 12.4" fill="none" stroke="${accent}" stroke-width=".58"/>
    </g>
    <g data-part="shin${side}">
      <path d="M-2-1.2Q.8-2.2 2.1-.3L1.5 10.1 2.3 12.4-2 12.6-1.65 10-2.2 4Z" fill="${fabric}" stroke="${ink}" stroke-width=".42"/>
      <path d="M-1.9.1 1.7 1.1 -1 2.3M-1.7 10.3 1.35 11" stroke="${shade}" fill="none" stroke-width=".67"/>
    </g>
    <g data-part="shoe${side}">
      <path d="M-2-.8H1.4L2 .3Q3.4.8 4.9.95 6 1.2 5.9 2.25L-2.2 2.3Z" fill="${shade}" stroke="${ink}" stroke-width=".45"/>
      <path d="M.5.65 2.9 1M-2.2 2.4H5.7" fill="none" stroke="${accent}" stroke-width=".45"/>
    </g>
  </g>`;
}

function arm(side, jacket, accent, skin, ink, shirt) {
  return `<g opacity="${side ? 1 : .86}">
    <g data-part="upper${side}">
      <path d="M-2.3 1C-2.7-2.5 2.1-3.2 2.3.3L1.8 7.7 1.3 9.6-1.9 9.5Z" fill="${jacket}" stroke="${ink}" stroke-width=".52"/>
      <path d="M1.15-.5Q2.1 2.8 1.1 6.5" fill="none" stroke="${accent}" stroke-width=".75"/>
    </g>
    <g data-part="lower${side}">
      <path d="M-1.05 7.4Q-1.6 9.3-.45 10.7L.4 11.1Q1.3 11.25 1.3 9.35L1.7 9.6Q1.95 9.15.9 7Z" fill="${skin}" stroke="${ink}" stroke-width=".32"/>
      <path d="M-1.45 6.8H1.55V8.25H-1.45Z" fill="${shirt}"/>
      <path d="M-1.85-1.5Q-.1-2 1.8-.4L1.45 7.55H-1.55Z" fill="${jacket}" stroke="${ink}" stroke-width=".5"/>
      <path d="M-1.6.5 1.2.95M-1.5 6.3 1.5 6.3" fill="none" stroke="${accent}" stroke-width=".55"/>
    </g>
  </g>`;
}

function personArt(seed, wire, carrying, featured, stroller) {
  const colors = stroller ? streetCoats : palettes;
  const [coat, light, pants, complexion, locks] = carrying ? courier : colors[seed % colors.length];
  const paper = '#0e2139';
  const gold = '#ffce69';
  const stroke = featured || carrying ? gold : '#c3d9e5';
  const ink = wire ? stroke : '#352d2a';
  const accent = wire ? stroke : light;
  const fabric = wire ? paper : pants;
  const jacket = wire ? paper : coat;
  const hair = wire ? paper : locks;
  const skin = wire ? paper : complexion;
  const shade = wire ? paper : '#312522';
  const shirt = wire ? stroke : '#fff2d7';
  const longHair = !carrying && seed % 3 === 1;
  return `<ellipse cy=".25" rx="9" ry="2.1" fill="${wire ? stroke : '#38261b'}" opacity="${wire ? .16 : .31}"/>
    ${wire ? '' : '<g data-part="shadow"><ellipse transform="translate(15 3.5) rotate(12)" rx="26" ry="3.8" fill="url(#contact)" opacity=".62"/><path d="M-5 0L11 1.4 26 4 32 4.8Q40 5 36 7.5L30 7.8 13 5 6 2Z" fill="#332630" opacity=".28"/></g>'}
    ${leg(0, fabric, ink, shade, wire ? stroke : '#ffffff40')}
    ${arm(0, jacket, accent, skin, ink, shirt)}
    ${leg(1, fabric, ink, shade, wire ? stroke : '#ffffff50')}
    <g data-part="body">
      <path d="M-1.9-22.6H1.1L1.9-17.6-2.1-17.7Z" fill="${skin}" stroke="${ink}" stroke-width=".44"/>
      <path d="M-4.5-17.8-2-19.6 1.9-19.1Q5.3-17.1 4.8-10.5L4.2-6.9 5.1 1.8 1.6 2.1-.4.8-1.3 2.1-5.9 1.4-4.45-7.4Z" fill="${jacket}" stroke="${ink}" stroke-width=".6"/>
      <path d="M-2.7-18.7 1.9-19.3 3.1-17.55 3.5-8.1Z" fill="${shirt}"/>
      <path d="M-3.7-17.5-1.7-19.7 2.9-10.2 3.2.75M-3.6-4H-.2M2-15.2 4.15-17.3" stroke="${accent}" stroke-width=".72" fill="none"/>
      <path d="M-2.6-18.2-2-13.4-.45-13.4-.85-12.1 3.2-8.5" stroke="${accent}" stroke-width=".65" fill="${jacket}"/>
      <circle cx="2" cy="-6.6" r=".52" fill="${wire ? stroke : '#d9b678'}"/>
      ${stroller ? `<path d="M-5-8-5.5 6Q-1 8 5 6L4-8" fill="${jacket}" stroke="${ink}" stroke-width=".52"/>
        <path d="M-3-19 4-20 2-17 4-10 1-11 0-17Z" fill="${seed%2 ? '#34504a' : '#ffcf82'}"/>` : ''}
      <g data-part="head" transform="translate(0 -21)">
        ${longHair ? `<path d="M-2.4-6.5Q-6.3-3.4-5.1 3.6L-2 5-.8-2Z" fill="${hair}" stroke="${ink}" stroke-width=".5"/>` : ''}
        <path d="M-3.2-4.7Q-3.2-8.55.1-8.6 3.1-8.65 3.65-5.6L3.62-4.2 4.65-3.1 3.8-2.73 3.75-1.3Q3.35.1 1.85.03L-.6-.25-2.66-2Z" stroke="${ink}" stroke-width=".42" fill="${skin}"/>
        <path d="M-3.1-1.1Q-5.4-5-3.05-7.6-2.75-9 .2-9.45 2.6-9.8 4-8L3.4-6.45Q2.2-7.6 1-6.8L-.3-5.75-.2-3.2-1.9-3.75-1.9-1.5Z" fill="${hair}" stroke="${ink}" stroke-width=".48"/>
        <path d="M-3-6.3Q-1.9-9.3 2.4-8.2" fill="none" stroke="${wire ? stroke : '#ffffff55'}" stroke-width=".55"/>
        <path d="M-.8-2.45Q-2.4-3.75-1.45-4.35-.68-4.7-.3-3.45" fill="${skin}" stroke="${ink}" stroke-width=".38"/>
        <circle cx="2.8" cy="-4.6" r=".42" fill="${ink}"/>
        <path d="M2.6-1.58 3.55-1.52" fill="none" stroke="${ink}" stroke-width=".36"/>
        ${stroller && seed%3!==2 ? (seed%2
          ? '<path d="M-4-6Q-7-10-2-11L1-11.6 5-10 4-7Z" fill="#842f35" stroke="#522326" stroke-width=".6"/>'
          : '<path d="M-4-6-3-11Q0-12 3-11L4-6 7-5.6-7-5Z" fill="#f4d39a" stroke="#694929" stroke-width=".65"/><path d="M-4-7H4" stroke="#644330" stroke-width="1.5"/>') : ''}
      </g>
      ${carrying ? `<g transform="translate(-3.2 -12.4) rotate(-10)">
        <path d="M0 0H8.55L10 1.45V12.8H0Z" fill="${wire ? paper : '#8e2829'}" stroke="${wire ? gold : '#4d1b21'}" stroke-width=".8"/>
        <path d="M.6.7H9.3V12.4H.6Z" fill="${shirt}"/>
        <path d="M.2 1.55H9.8V12.75H.2Z" stroke="${wire ? gold : '#6a2224'}" stroke-width=".5" fill="${wire ? paper : '#c13b36'}"/>
        <path d="M1.65 2V12M4 4H8" stroke="#ffd498" stroke-width=".75"/>
      </g>` : ''}
    </g>
    ${arm(1, jacket, accent, skin, ink, shirt)}`;
}

// During the planted half of each stride, the foot moves backward relative
// to the hip at street speed. The free leg swings forward with a lifting heel.
function placeLeg(parts, side, phase, hip, stride, moving) {
  const t = (phase + side * .5) % 1;
  const swing = Math.max(0, 2 * t - 1);
  const reach = moving ? stride / 4 : 0;
  const offset = side ? 1.2 : -1.2;
  const x = moving ? reach * (swing ? -Math.cos(Math.PI * swing) : 1 - 4 * t) : offset * 1.8;
  const up = Math.sin(Math.PI * swing);
  const y = -2.55 - 4.6 * up * (1.45 - swing);
  const angle = moving ? 26 * up * (1 - swing) - 7 * Math.cos(TAU * t) : 0;
  const dx = x - offset, dy = y - hip;
  const length = Math.hypot(dx, dy);
  const bend = Math.sqrt(Math.max(0, 12.2 ** 2 - length ** 2 / 4)) / length;
  const kneeX = (x + offset) / 2 + dy * bend;
  const kneeY = (y + hip) / 2 - dx * bend;
  const thighAngle = -degrees * Math.atan2(kneeX - offset, kneeY - hip);
  const shinAngle = -degrees * Math.atan2(x - kneeX, y - kneeY);
  move(parts['thigh' + side], at(offset, hip, thighAngle));
  move(parts['shin' + side], at(kneeX, kneeY, shinAngle));
  move(parts['shoe' + side], at(x, y, angle));
}

function posePerson(parts, actor, seed, reduced) {
  const moving = actor.walking && !reduced;
  const stride = 32.5 + seed % 4;
  const phase = moving ? ((Math.abs(actor.distance || 0) / (actor.scale || 1)) / stride + (seed % 11) / 11) % 1 : 0;
  const t = reduced ? 0 : (actor.time || 0) / 1000 + (seed % 19) / 3;
  const breath = reduced ? 0 : Math.sin(t * 2.4);
  const swing = moving ? Math.cos(TAU * phase) : 0;
  const hip = moving ? -25.6 + .72 * Math.cos(phase * 2 * TAU) : -26.3;
  const gesture = reduced ? 0 : .5 - .5 * Math.cos(t * 3.2);
  const chat = actor.pose === 'chat';
  const stretch = actor.pose === 'stretch';
  const carrying = actor.carrying || actor.pose === 'carry';
  for (const side of [0, 1]) {
    placeLeg(parts, side, phase, hip, stride, moving);
    const sign = side ? 1 : -1;
    let upper = swing * sign * -22 + 3;
    let lower = upper - 15 - Math.max(0, -upper) * .4;
    if (side && carrying) {
      upper = 11;
      lower = -75;
    } else if (!moving && chat && side) {
      upper = -5 - 15 * gesture;
      lower = -73 - 30 * gesture;
    } else if (!moving && stretch) {
      upper = sign * (118 + 16 * gesture);
      lower = sign * (152 + 12 * gesture);
    } else if (!moving) {
      upper = (side ? 6 : -10) + breath * 1.6;
      lower = upper - (side ? 14 : 8);
    }
    const x = (side ? -2.1 : 2.25) + (moving ? .85 : 0);
    const y = hip - 16.3 + breath * .2;
    move(parts['upper' + side], at(x, y, upper));
    move(parts['lower' + side], at(x - 8.4 * Math.sin(upper / degrees), y + 8.4 * Math.cos(upper / degrees), lower));
  }
  const tilt = actor.pose === 'look' ? -9 - gesture * 5 : chat ? 1 + gesture * 9 : 1.5 * breath;
  move(parts.body, at(0, hip + .21 * breath, moving ? 3.6 : .8 * breath));
  move(parts.head, at(.35, -20.5, tilt));
}

function pigeonArt(wire) {
  const shade = wire ? '#0e2139' : '#ecf2fa';
  const ink = wire ? '#aeecff' : '#bac6d8';
  const white = wire ? '#153650' : '#ffffff';
  const wing = `<path d="M-4 2Q-9-1-13.7-13.1L-11.4-12.5-11.25-13.8-9.45-13.1-9.4-14.1-7.6-13.1Q1.6-11.2 2.6-1.5L2.5 1.7Z" fill="${white}" stroke="${ink}" stroke-width=".56"/>
    <path d="M-11.4-12.4-6.4-5M-9.5-13.3-4.5-5.5M-7.4-13-2.4-6.1M-9-5.2Q-1.8-7.4 1-2" fill="none" stroke="${ink}" stroke-width=".5"/>`;
  return `<g data-part="bird" style="filter:drop-shadow(0 0 2.2px ${wire ? '#9fe8ff' : 'white'}) drop-shadow(0 0 4px #ffffffa8)">
    <g data-part="farWing">${wing}</g>
    <path d="M-5-1-14-2.3-13.8-.3-14 1-12.6 2.75-5 2" fill="${shade}" stroke="${ink}" stroke-width=".5"/>
    <path d="M-10-.5Q-6-3.7-.4-2.8 3-2.6 4.7-6.5 5.6-9.7 9.2-9 12.3-7.7 10.6-4.8L8.2-1.4Q6.8 4 .7 4.35-5.2 4.6-10-.5Z" fill="${white}" stroke="${ink}" stroke-width=".55"/>
    <path d="M10.4-7.4 14.2-5.8 10.1-5.65Z" fill="${white}" stroke="${ink}" stroke-width=".53"/>
    <circle cx="8.7" cy="-6.8" r=".64" fill="${wire ? ink : '#394a66'}"/>
    <path d="M-5.9 1Q-.4 4.5 4 1.8" stroke="${ink}" fill="none" stroke-width=".51"/>
    <g data-part="nearWing">${wing}</g>
    <path data-part="fold" d="M-10.7-.45Q-7.2-3.2-.8-3.1 5.1-2.7 4.7-.1 2.8 3.6-6.4 1.4Z" fill="${white}" stroke="${ink}" stroke-width=".62"/>
  </g>
  <path data-part="feet" d="M-1.5-4-1.4-.5 1.3-.5M2.2-4 2.45-.55 5-.55" fill="none" stroke="${wire ? ink : '#f7fbff'}" stroke-width=".86"/>`;
}

function posePigeon(parts, actor, reduced) {
  const landing = reduced ? 1 : clamp(actor.landing ?? (actor.pose === 'land' ? 1 : 0));
  const folded = landing * landing * (3 - 2 * landing);
  const beat = Math.sin((actor.time || 0) * .037);
  const flap = (1 - folded) * (.23 + .88 * beat);
  // The body stays on a direct line. Only the wings and landing posture change.
  move(parts.bird, at(0, -6.45, 11 - folded * 23));
  move(parts.farWing, `translate(1 -1) rotate(31) scale(.92 ${fmt(flap * .92)})`);
  move(parts.nearWing, `rotate(${fmt(-8 - folded * 36)}) scale(1 ${fmt(flap)})`);
  set(parts.nearWing, 'opacity', 1 - folded);
  set(parts.farWing, 'opacity', (1 - folded) * .87);
  set(parts.fold, 'opacity', folded);
  set(parts.feet, 'opacity', folded);
}

/** Bind once to a dedicated SVG group. The caller supplies the entire cast
 * for each frame, including absolute foot or ledge positions and elapsed ms. */
export function createCast(group) {
  const cast = new Map();
  group.setAttribute('aria-hidden', 'true');
  group.setAttribute('pointer-events', 'none');
  return (actors, { wire = false, reduced = false } = {}) => {
    const visible = actors.filter(actor => (actor.opacity ?? 1) > 0);
    visible.sort((a, b) => a.y - b.y);
    const present = new Set();
    let previous = null;
    for (const actor of visible) {
      const { id, x, y, facing = 1, scale = 1, opacity = 1 } = actor;
      present.add(id);
      let model = cast.get(id);
      if (!model) {
        const root = document.createElementNS(NS, 'g');
        set(root, 'data-actor', id);
        set(root, 'stroke-linejoin', 'round');
        set(root, 'stroke-linecap', 'round');
        model = { root, seed: seedFor(id) };
        cast.set(id, model);
      }
      const { root, seed } = model;
      const bird = actor.kind === 'pigeon';
      const carrying = actor.carrying || actor.pose === 'carry';
      const style = `${bird}:${wire}:${!!carrying}:${!!actor.featured}:${!!actor.stroller}`;
      if (model.style !== style) {
        root.innerHTML = bird ? pigeonArt(wire) : personArt(seed, wire, carrying, actor.featured, actor.stroller);
        model.parts = Object.fromEntries(Array.from(root.querySelectorAll('[data-part]'), node => [node.dataset.part, node]));
        model.style = style;
      }
      const next = previous ? previous.nextElementSibling : group.firstElementChild;
      if (root !== next) group.insertBefore(root, next);
      previous = root;
      move(root, `translate(${fmt(x)} ${fmt(y)}) scale(${fmt(facing * scale)} ${fmt(scale)})`);
      // Counter the figure's mirror so sunlight stays on the left.
      if (model.parts.shadow && model.facing !== facing) {
        move(model.parts.shadow, `scale(${facing} 1)`);
        model.facing = facing;
      }
      set(root, 'opacity', clamp(opacity));
      if (bird) posePigeon(model.parts, actor, reduced);
      else posePerson(model.parts, actor, seed, reduced);
    }
    for (const [id, model] of cast) {
      if (!present.has(id)) {
        model.root.remove();
        cast.delete(id);
      }
    }
  };
}
