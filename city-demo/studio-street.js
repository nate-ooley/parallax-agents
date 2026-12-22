import { createCast } from './studio-actors.js';

// The near bank bends around the fountain. Leave a lane for the bicycle at
// the curb and keep the two meetings away from doorways and the zoom bar.
const strolls = [
  // Direction, speed, stopping X, arrival (s), pause (s), lane, pose.
  [ 1, 41, 873,  3.4, 6.3,  4, 'chat'],
  [-1, 46, 905,  3.8, 5.4, 12, 'chat'],
  [-1, 38, 348,  2.5, 1.6, 22, 'look'],
  [-1, 42, 304, 41.4, 4.7,  0, 'chat'],
  [ 1, 38, 272, 40.6, 5.8,  9, 'chat'],
  [ 1, 45, 515, 26.7, 1.8, 24, 'look'],
  [-1, 44, 660, 57.3, 0.8, 21, 'look'],
];

const ease = u => u*u*(3-2*u);
const slope = x => ease(Math.max(0, Math.min(1, (Math.min(x,1200-x)-198)/231)));
// Integrate a half-second acceleration into and out of each stop.
const ramp = t => t <= 0 ? 0 : t < .5 ? t*t : t-.25;
const round = n => Math.round(n*100)/100;

export function pedestriansAt(seconds) {
  const crowd = [];
  strolls.forEach(([direction, speed, at, arrival, pause, lane, pose],i) => {
    // Wrap each trip while the walker is offscreen, never in the square.
    const t = (seconds-arrival+105)%70-35;
    const distance = speed * (ramp(t-pause) - ramp(-t));
    const x = at + direction*distance;
    if (x < -38 || x > 1238) return;
    const y = 697 + 47*slope(x) + lane + 4*Math.sin((x+129*i)/137);
    const walking = t<0 || t>pause;
    const scale=1+(y-685)/820;
    crowd.push({
      id: 'stroller-'+i, kind:'person', stroller:true, x, y, facing:direction,
      walking, pose:walking ? 'walk' : pose, time:seconds*1000, scale,
      // The cast normalizes stride by scale. Keep cadence stable as the
      // lane curves toward the camera and the walker grows slightly.
      distance:(distance+1100)*scale/1.06,
    });
  });
  return crowd;
}

function wheel(x) {
  const spokes = Array.from({length:8},(_,i) =>
    `<path transform="rotate(${22.5*i})" d="M0-10.4V10.4"/>`).join('');
  return `<g transform="translate(${x} -11.6)">
    <circle r="11" stroke="#272526" stroke-width="1.6"/>
    <circle r="10.2" stroke="#d7c9ae" stroke-width=".7"/>
    <g data-wheel stroke="#554c45" stroke-width=".42">${spokes}
      <path d="M0-9h2" stroke="#f5bb65" stroke-width="1.3"/>
    </g>
    <circle r="1.35" fill="#a79378" stroke="#332f2b" stroke-width=".6"/>
    <path d="M-11.7-4A12.4 12.4 0 0 1 9-8" stroke="#254443" stroke-width="1.2"/>
    <path d="M-10-7A12.2 12.2 0 0 1 3-12" stroke="#ffdfb0" stroke-width=".55"/>
  </g>`;
}

function cyclistArt(){
  return `<ellipse rx="33" ry="2.4" fill="#372317" opacity=".25"/>
    <ellipse data-shadow rx="47" ry="5" fill="url(#contact)" opacity=".67"/>
    <g stroke-linecap="round" stroke-linejoin="round" fill="none">
      ${wheel(-17)}${wheel(17)}
      <path data-leg stroke="#393236" stroke-width="4.6"/>
      <path d="M-17-11.6-6-27H12L0-10 -17-11.6M0-10-7-30M17-11.6Q14-13 11-30" stroke="#222c29" stroke-width="2.3"/>
      <path d="M-17-12-6-27H12L0-10 -17-12M0-10-7-30M17-12Q14-13 11-30" stroke="#549185" stroke-width="1.2"/>
      <path d="M-23-24H-12M-17-12-23-24M11-29 12-33 16-34" stroke="#49413e" stroke-width="1.3"/>
      <path d="M-11-30H-4M12-34H17" stroke="#583323" stroke-width="2.2"/>
      <path d="M16-32H29L27-24H18Z" fill="#bc8750" stroke="#795032"/>
      <path d="M17-30H28M18-27H27M21-31V-24M24-31V-24" stroke="#eac794" stroke-width=".7"/>
      <circle cx="16" cy="-23.5" r="1.75" fill="#ffe5a1" stroke="#3a3832" stroke-width=".6"/>
      <circle cy="-10" r="4.5" stroke="#352e29" stroke-width="1.25"/>
      <path data-crank stroke="#48413e" stroke-width="1.55"/>
      <path data-leg stroke="#36353b" stroke-width="5"/>
      <path data-seam stroke="#706a62" stroke-width=".8"/>
      <path data-shoe d="M-3-1Q-3-3 0-2L4 0 4 1H-3Z" fill="#4a2720" stroke="#281918" stroke-width=".5"/>
      <g data-rider stroke="#543421" stroke-width=".6">
        <path d="M-8-33-11-28Q-7-25-2-28L-1-32Z" fill="#37363c"/>
        <path d="M-12-30Q-10-42 0-48L5-46 1-38-2-30Z" fill="#ae6238"/>
        <path d="M-11-34Q-9-39-5-43M-10-31-3-31" stroke="#e8a362" stroke-width="1.5"/>
        <path d="M0-46 3-52 8-54 8-51 9-49 8-49 7-47 4-47 3-45Z" fill="#f3b285"/>
        <path d="M1-48Q-2-53 2-55L6-55 4-50Z" fill="#50301e"/>
        <path d="M-1-52Q-1-58 6-56L11-53 7-53Z" fill="#344039"/>
        <path d="M-1-46Q0-49 5-46L4-44 0-45-8-43Z" fill="#f2d9a9"/>
        <path d="M2-43 6-37 14-34" stroke="#613920" stroke-width="4.5"/>
        <path d="M2-43 6-37 14-34" stroke="#c87a41" stroke-width="3.4"/>
        <path d="M1-44 6-38 12-35" stroke="#f0bc7c" stroke-width=".7"/>
        <circle cx="15" cy="-34" r="1.6" fill="#e6a476"/>
      </g>
    </g>`;
}

// Both pedals revolve around the bottom bracket. Find each knee as the
// forward intersection of two equal-length links from hip and pedal.
function leg(angle) {
  const x=5.3*Math.cos(angle), y=-10+5.3*Math.sin(angle);
  const dx=x+7, dy=y+29;
  const bend=Math.sqrt(13.5**2/(dx*dx+dy*dy)-.25);
  const kneeX=-7+dx/2+dy*bend, kneeY=-29+dy/2-dx*bend;
  return {x,y,d:`M-7-29L${round(kneeX)} ${round(kneeY)} ${round(x)} ${round(y)}`};
}

function bindBicycle(bike) {
  bike.innerHTML=cyclistArt();
  const wheels=bike.querySelectorAll('[data-wheel]');
  const [far,near]=bike.querySelectorAll('[data-leg]');
  const crank=bike.querySelector('[data-crank]'), shoe=bike.querySelector('[data-shoe]');
  const rider=bike.querySelector('[data-rider]'), seam=bike.querySelector('[data-seam]');
  const shadow=bike.querySelector('[data-shadow]');
  return seconds => {
    const time = seconds%70;
    const reverse = time>=35;
    const progress = reverse ? (time-48)/8.8 : (time-.8)/7.7;
    const visible = progress>=0 && progress<=1;
    bike.setAttribute('visibility', visible ? 'visible':'hidden');
    if(!visible)return;
    const distance=progress*1300;
    const x=reverse?1250-distance:distance-50;
    const y=746+36*slope(x)+4*Math.sin(x/380);
    const scale=1.15, roll=distance/(11.6*scale), angle=roll/2.15;
    bike.setAttribute('transform',`translate(${round(x)} ${round(y)}) scale(${reverse?-scale:scale} ${scale})`);
    shadow.setAttribute('transform',`scale(${reverse?-1:1} 1) translate(22 4) rotate(9)`);
    for (const wheel of wheels) wheel.setAttribute('transform',`rotate(${round(roll*180/Math.PI)})`);
    const a=leg(angle), b=leg(angle+Math.PI);
    crank.setAttribute('d',`M${round(a.x)} ${round(a.y)}L${round(b.x)} ${round(b.y)}`);
    far.setAttribute('d',b.d);
    near.setAttribute('d',a.d);
    seam.setAttribute('d',a.d);
    shoe.setAttribute('transform',`translate(${round(a.x)} ${round(a.y)})`);
    rider.setAttribute('transform',`rotate(${round(1.4*Math.sin(2*angle))} 15 -34)`);
  };
}

// No independent timers, random state, or workflow events.
export function createStreet(group) {
  group.setAttribute('aria-hidden','true');
  group.setAttribute('pointer-events','none');
  group.innerHTML='<g data-passersby></g><g data-cyclist></g>';
  const walk=createCast(group.firstElementChild);
  const ride=bindBicycle(group.lastElementChild);
  return elapsedMs=>{
    const seconds=elapsedMs/1000;
    walk(pedestriansAt(seconds));
    ride(seconds);
  };
}
