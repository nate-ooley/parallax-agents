// A drafting layer for the same street, doors and windows as the daylight view.
// Each SVG may coexist with other mounted cities or building thumbnails.
let serial = 0;
const cream = '#f5e4c4';
const ice = '#adc8df';
const sky = '#6896bd';
const ink = '#0a182c';
const paper = '#142942';
const shadow = '#0e2038';
const gold = '#ffdc91';
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
const round = x => Math.round(x * 10) / 10;
const at = (x, y, items, scale = 1) => `<g transform="translate(${round(x)} ${round(y)}) scale(${scale})">${items}</g>`;
const path = (d, color = cream, width = .85, fill = 'none', opacity = 1) =>
  `<path d="${d}" stroke="${color}" stroke-width="${width}" fill="${fill}" opacity="${opacity}"/>`;
const rect = (x, y, w, h, fill = 'none', color = cream, width = .8, rx = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${color}" stroke-width="${width}"/>`;
const oval = (x, y, rx, ry, fill = 'none', color = cream, width = .9) =>
  `<ellipse cx="${round(x)}" cy="${round(y)}" rx="${round(rx)}" ry="${round(ry)}" fill="${fill}" stroke="${color}" stroke-width="${width}"/>`;
const gradient = (name, a, b, radial = false) => {
  const tag = radial ? 'radialGradient' : 'linearGradient';
  return `<${tag} id="${name}"${radial ? '' : ' x2="0" y2="1"'}><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"${radial ? ' stop-opacity="0"' : ''}/></${tag}>`;
};
const paint = name => `url(#${name})`;
function seeded(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

function eiffel() {
  return path('M-38 105Q-8 76 -3 9H3Q8 76 38 105H23C16 81 -16 81 -23 105Z', sky, 1.4, ink)
    + path('M0 -8V9M-4 6H4M-3 11L3 20L-5 29L6 37L-7 45L9 53L-11 61M3 11L-3 20L5 29L-6 37L7 45L-9 53L11 61M-10 60L10 77M-16 77L10 60M-18 80Q0 72 18 80M-19 81L-31 98H-21L-26 91M19 81L31 98H21L26 91', sky, .72)
    + rect(-13,58,26,4,ink,sky) + rect(-21,76,42,5,ink,sky)
    + path('M-37 106H37M-21 78H21M-12 60H12M0 10V58',sky,.7);
}

function basilica() {
  const dome = (x, y, s) => at(x,y,
    path('M-12 31V15C-12 8 -6 1 -3 0L-2 -6H2L3 0Q12 6 12 15V31ZM-12 14H12M-12 18H12M-10 25H10M-5 15Q-5 4 0 0Q5 4 5 15M0 0V-11M-2 -9H2',sky,.95,ink)
    + repeat(5,i=>path(`M${i*4-9} 24v-3q1-3 2 0v3`, sky,.7)),s);
  return dome(-27,-23,.64)+dome(27,-25,.7)+dome(0,-49,1.5)+dome(-16,-20,.66)+dome(16,-20,.66)
    + path('M-40 6V0H-22L-11 -3L0 -12L11 -3L22 0H40V6',sky,.85,ink);
}

function skyline() {
  const rand = seeded(71);
  let output = at(304,120,basilica(),.91)+at(966,29,eiffel(),1.05);
  for (let layer = 0; layer < 3; layer++) {
    const w = [21,35,61][layer], col = ['#466d92','#537ca4','#6c96bc'][layer];
    let x = -30;
    while (x < 1210) {
      const span = Math.round(w * (.55 + rand() * .84));
      const y = round(118 + layer*30 + rand()*18 + Math.sin(x/96)*7);
      const h = Math.round(span*.21 + rand()*5);
      const panes = Math.max(2,Math.floor(span/10));
      output += at(x,y,path(`M0 85V0L${h*.46} -${h}H${span-h*.46}L${span} 0V85Z`,col,.75,ink)
        +path(`M-1 0h${span+2}M0 3h${span}M4 -${h}v-5h3v5M${span-10} -${h}v-7h4v7`,col,.68)
        + repeat(panes,i=>at((i+.5)*span/panes,0,
          path('M-2 13V7Q0 4 2 7V13ZM-2 28v-8h4v8',col,.55)
          + (layer===2 ? path('M-3 -3V-8L0 -10L3 -8V-3ZM-4 -3H4M-3 14H3',col,.65) : ''))));
      x+=span;
    }
  }
  return `<g opacity=".82">${output}</g>`;
}

// Etched foliage is deliberately repeatable, so switching views never redraws
// the square with a different tree silhouette.
function planeTree(seed) {
  const rand = seeded(seed);
  let leaves = '', branches = '';
  for (let i=0;i<15;i++) {
    const a = i*2.4, r = 13 + Math.sqrt(i/15)*23;
    const x=round(r*Math.cos(a)), y=round(-84+r*Math.sin(a));
    const point = (angle, radius) => `${round(x+Math.cos(angle)*radius)} ${round(y+Math.sin(angle)*radius)}`;
    let d='M'+point(0,12);
    for (let j=1;j<=27;j++) {
      const t=j*Math.PI*2/27;
      d+=`Q${point(t-.14,13+rand()*8)} ${point(t,8+rand()*5)}`;
    }
    leaves+=path(d+'Z',i%3?ice:cream,.75,paper,.9)
      +repeat(6,()=>path(`M${point(rand()*6.2,rand()*10)}q-2 -4 2 -3q-1 -4 3 -2`,ice,.68));
    branches+=path(`M0 -${round(19+rand()*48)}Q${round(.45*x)} -${round(-y-12)} ${x} ${y}m${round(-.3*x)} 10l${i%2?6:-6} -12`,i%2?ice:cream,.7);
  }
  return path('M-24 -1l24 -7 24 7-24 7Z M-18 -1l18 -5 18 5-18 5Z',ice,.8,ink)
    + leaves + branches
    + path('M-5 0Q0 -16 -3 -39L-9 -57L0 -43L4 -70L4 -43L19 -55L3 -35Q1 -21 4 0Z',cream,.95,paper)
    +path('M0 -1L0 -31 M2 -7L1 -25',ice,.6);
}

function lamp(halo) {
  return oval(0,-71,26,31,paint(halo),'none')
    +path('M-8 0v-3l3-2v-4h2l1-14v-29l-3-3h3v-6l-5-3-2-14h18l-2 14-5 3v6h3l-3 3v29l1 14h2v4l3 2v3Z',cream,1,ink)
    +path('M-7-76H7L5-65H-5Z',gold,.85,'#ddbd80')
    +path('M-12-78Q-4-81-3-84H3Q4-81 12-78ZM0-84v-5M-3-77v13M3-77v13M-6-63H6M-4-52H4M-4-48H4M-4-13H4M-7-4H7M0-9v-13',cream,.95,ink)
    +oval(0,-88,1.6,1.6,gold);
}

function bench() {
  return path('M-31 -7L-35 -27H34L30 -7L37 -3H-37ZM-36-1H36M-29 0L-31 8M-24 0L-22 7M26 0L22 7M31 0L33 7M-35 -8Q-39 -20 -31 -14L-26 -6M35 -8Q39 -20 31 -14L26 -6',cream,1,paper)
    +repeat(5,i=>path(`M-31 ${-10-3.5*i}h62`,ice,.75));
}

function fountain(halo) {
  const rand=seeded(782);
  let rings='';
  for(let i=0;i<5;i++) {
    const rx=105-i*2,ry=31-i*.9;
    rings+=oval(0,3-i*3,rx,ry,ink,i===0 || i===4?cream:ice,i===0?1.2:.75);
  }
  return at(593,692,
    oval(0,9,123,37,'none',ice,.8)+oval(0,9,116,34,'none',ice,.7)
    +rings
    +path(repeat(22,i=>{
      const angle=(i+.5)*Math.PI/22;
      return `M${round(103*Math.cos(angle))} ${round(30*Math.sin(angle)+2)}l${round(-6*Math.cos(angle))} ${round(-11-3*Math.sin(angle))}`;
    }),ice,.7)
    +oval(0,-9,91,24,'#153655',cream,1)
    +oval(0,-8,86,22,'none',ice,.75)
    +repeat(55,()=>{
      const a=rand()*6.28,b=rand();
      return path(`M${round(Math.cos(a)*77*b-4)} ${round(Math.sin(a)*17*b-9)}q4 1 8 0`,ice,.66,'none',.65);
    })
    +path('M-21-11V-17L-15-21V-31Q-7-36 -8-48Q-9-53 -23-56L-32-61H32L23-56Q9-53 8-48Q7-36 15-31V-21L21-17V-11Z',cream,1.3,paper)
    +repeat(7,i=>path(`M${(i-3)*2} -51Q${(i-3)*1.5} -35 ${(i-3)*3.8} -31V-22`,ice,.78))
    +[[-11,22,5],[-17,21,5],[-21,15,4],[-31,15,3],[-48,10,2],[-61,33,8],[-61,28,6]].map(([y,rx,ry])=>oval(0,y,rx,ry,'none',cream,.95)).join('')
    +path('M-8-62L-4-68V-76L-10-80H10L4-76V-68L8-62ZM0 -80V-94M-6 -70H6',cream,1,paper)
    +oval(0,-80,10,2,ink)+oval(0,-89,3,4,ink)
    +repeat(10,i=>{
      const a=(i+.5)*Math.PI/5,x=round(28*Math.cos(a)),y=round(-61+6*Math.sin(a));
      return path(`M${x} ${y}q${round(x*.84)} -3 ${round(x*1.14)} ${round(52+12*Math.sin(a))}`,i%2?ice:'#a4dffe',1.1)
        +path(`M${x+2} ${y}q${round(x*.89)} 2 ${round(x*1.18)} ${round(50+12*Math.sin(a))}`,ice,.55)
        +oval(x*2.14,y+52+12*Math.sin(a),9,2,'none','#b1ddfc',.68);
    })
    +repeat(6,i=>path(`M0 -92q${i<3?-8:8} -10 ${(i-2.5)*7} 30`,ice,.82))
    +oval(0,-64,40,13,paint(halo),'none',0));
}

export function wireScenery() {
  const uid='ws'+(++serial), night=uid+'n',grid=uid+'g',paving=uid+'p',light=uid+'l',land=uid+'s';
  const edge='M-20 548L216 460L964 460L1220 548V792L940 862L293 862L-20 779Z';
  const stoneCourse = repeat(18,i=>{
    const rx=128+i*26,ry=rx*.33;
    const tiles=Math.floor(rx*.26);
    return oval(573,721,rx,ry,'none','#58758f',.6)+path(repeat(tiles,j=>{
      const a=(j+(i%2)/2)*Math.PI*2/tiles;
      return `M${round(573+rx*Math.cos(a))} ${round(721+ry*Math.sin(a))}l${round(26*Math.cos(a))} ${round(8.58*Math.sin(a))}`;
    }),'#58758f',.65);
  });
  return `<defs>
    ${gradient(night,'#081428','#112b47')}${gradient(light,'#c2a268','#dbaf64',true)}
    <pattern id="${grid}" width="120" height="54" patternUnits="userSpaceOnUse"><path d="M0 0L120 54M0 54L120 0" fill="none" stroke="#4b79a2" stroke-width=".68"/></pattern>
    <pattern id="${paving}" width="30" height="14" patternUnits="userSpaceOnUse"><path d="M0 0H30M0 7H30M0 0V7M15 7V14" fill="none" stroke="#48627d" stroke-width=".55"/></pattern>
    <clipPath id="${land}"><path d="${edge}"/></clipPath>
  </defs><g stroke-linejoin="round" stroke-linecap="round">
    ${rect(0,0,1200,890,paint(night),'none')}${skyline()}
    ${rect(0,229,1200,661,ink,'none')}${rect(0,229,1200,661,paint(grid),'none')}
    ${path('M0 228H1200 M0 224H1200 M0 230H1200',sky,.65)}
    ${path('M-20 578L1220 578V822L940 892L293 892L-20 809Z',ice,.9,shadow)}
    ${repeat(4,i=>path(`M-20 ${782+i*7}L293 ${865+i*7}H940L1220 ${795+i*7}`,sky,.65))}
    ${path(edge,ice,1.3,shadow)}
    <g clip-path="url(#${land})" opacity=".57">${rect(0,440,1200,440,paint(paving),'none')}${oval(573,721,572,189,shadow,'none')}${stoneCourse}</g>
    ${path('M0 770L293 849H940L1200 782M0 776L293 855H940L1200 788',ice,.85)}
    ${at(32,565,planeTree(17),1.25)}${at(1160,565,planeTree(811),1.15)}
    ${at(307,615,planeTree(21),.93)}${at(890,618,planeTree(31),.95)}
    ${at(76,767,planeTree(39),1)}${at(1136,768,planeTree(41),1.07)}
    ${at(327,671,lamp(light),.93)}${at(858,711,lamp(light),.95)}
    ${at(301,804,lamp(light),1.2)}${at(878,807,lamp(light),1.19)}
    <g transform="translate(340 812) skewY(6)">${bench()}</g>
    <g transform="translate(800 815) skewY(-6)">${bench()}</g>
    ${fountain(light)}
    </g>`;
}

function balustrade(span, count) {
  const step=span/count;
  return path(`M0 16V0H${span}V16Z M-2 -2H${span+2} M-2 18H${span+2}`,cream,1.1,ink)
    + repeat(count,i=>at((i+.5)*step,0,
      path(`M0 0V16M${-step/2} 0V16M-1 6C-7 7 -5 0 -2 3Q1 7 -4 10C-8 15 -2 17 -2 12M1 6C7 7 5 0 2 3Q-1 7 4 10C8 15 2 17 2 12`,i%2?ice:cream,.72),
      1));
}

function windowBay({ arched, shutter, balcony, planter }) {
  const head = arched?'M-18-17C-13-29 13-29 18-17':'M-18-21H18';
  const top = arched?-17:-21;
  const hood = arched?'M-24-18Q0-41 24-18M-24-21Q0-44 24-21':'M-24-24H24V-27H-24Z';
  return (shutter ? [-1,1].map(side=>at(side*24,0,
    rect(-4,top,8,24-top,shadow,cream,.7)
    + repeat(13,i=>path(`M-3 ${top+2+3*i}h6`,ice,.65)))).join(''):'')
    +path(`${head}V24H-18Z`,cream,1.15,ink)
    +path(`${head}M-15 ${top+1}V22H15V${top+1}M0 -21V22M-15 -7H15M-15 9H15M-16 ${top}H16`,cream,.9)
    +path(`M-21 22V${top}M21 22V${top}${hood}M-22 24H22V27H-22Z`,cream,.9,shadow)
    +path(`M-12 ${top+4}v36M3 ${top+4}v36M-14 -5h28M-14 11h28`,ice,.45)
    +(arched?path('M-3-27L-5-34H5L3-27ZM0-33V-28',cream,.85,shadow):'')
    +(balcony? at(-24,8,balustrade(48,4))+path('M-27 26H27V29H-27ZM-22 29l4 5 3-5M22 29l-4 5-3-5',cream,.85,paper):'')
    +(planter?path('M-14 18l2 6H12L14 18Z M-11 17q-8-6-1-6q-4-8 4-1q0-10 5-1q3-8 6 1q3-9 6-3q10-4 6 5q6 5-2 6Z',ice,.65,shadow):'');
}

function chimney(x,y,w) {
  const bodyH=60;
  return at(x,y,
    path(`M0 0V-${bodyH}H${w}V0Z`,cream,1,shadow)
    +path(`M${w} -${bodyH}l8 -3v60l-8 3ZM-2 -${bodyH}h${w+4}v3H-2Z`,cream,.95,paper)
    +repeat(6,i=>path(`M0 -${8*i+5}h${w}l8 -3`,ice,.52))
    +repeat(3,i=>at(3+(w-6)*i/2,-bodyH,
      rect(-2,-10-(i%2)*5,4,10+(i%2)*5,shadow,cream,.85)+oval(0,-10-(i%2)*5,2.2,1,ink))));
}

function dormer(classic) {
  return path('M-19 1L-16-41L-21-43Q0-67 21-43L16-41L19 1Z',cream,1,shadow)
    +path(classic?'M-20-44L0-57L20-44Z M-15-44L0-53L15-44Z':'M-21-44Q0-65 21-44Z M-15-44Q0-59 15-44Z',cream,1,paper)
    +path('M-17 -40H17M-14 -39V-3H14V-39M-11-4V-35Q0-42 11-35V-4ZM0-38V-4M-11-22H11M-11-12H11M-20-3H20V1H-20Z',cream,1,ink)
    +path('M-16-35V-6M16-35V-6M-20-39H20M-15-28H-13M13-28H15',ice,.7)
    +oval(0,-47,2,2,ink);
}

function civicClock() {
  const numerals=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
  return path('M-59 0L-43-9V-68H-49V-73L-36 -75Q0-120 36-75L49 -73V-68H43V-9L59 0Z',cream,1.35,paper)
    +path('M-35-75Q0-112 35-75ZM-48-67H48M-50-72H50M-49-70H49M-41-66V-7H41V-66M-54-2H54M-30-77Q0-102 30-77Z',cream,.9)
    +path('M-10-82Q-22-86 -11-87Q-5-87 0-80Q4-87 11-87Q21-86 10-82Q6-85 13-85M0-78V-91',cream,.93)
    +[-1,1].map(side=>`<g transform="scale(${side} 1)">${path('M42-28Q45-18 51-16C66-10 54-1 50-7Q47-12 54-11M41-64H31V-60H34V-13H31V-9H40ZM36-60V-14M38-60V-14M32-57H40M32-17H40',cream,.9,paper)}</g>`).join('')
    +oval(0,-38,33,33,ink,cream,1.6)+oval(0,-38,30.7,30.7,'none',cream,.85)
    +repeat(60,i=>`<path d="M0-68v${i%5===0?3:1.4}" transform="rotate(${i*6} 0 -38)" fill="none" stroke="${cream}" stroke-width=".7"/>`)
    +repeat(12,i=>`<text x="0" y="-59" text-anchor="middle" font-family="Georgia,serif" font-size="7.8" fill="${cream}" stroke="none" transform="rotate(${i*30} 0 -38)">${numerals[i]}</text>`)
    +path('M-15-49L0-38L17-54M-14-50L0-37L17-53',cream,1.35)
    +oval(0,-38,2.4,2.4,gold)
    +path('M-12-91V-106H-15L-10-110Q-10-116 0-120Q10-116 10-110L15-106H12V-91ZM-13-105H13M-11-109H11M-7-104V-94M7-104V-94M0-120V-132',cream,.95,shadow)
    +oval(0,-124,2,2,gold);
}

function portal(clock) {
  const door=path('M-31 0V-47A31 29 0 0 1 31-47V0Z',cream,1.6,ink)
    +path('M-27 0V-47A27 25 0 0 1 27-47V0M-24 -48A24 21 0 0 1 24-48ZM-25-47H25M0 -48V-68M0-48L-19-60M0-48L19-60M0-48L-10-67M0-48L10-67',gold,.95)
    + path('M-24 0V-44H24V0ZM0-44V0M-20-40H-4V-18H-20ZM4-40H20V-18H4ZM4-14H20V-4H4ZM-20-14H-4V-4H-20Z',cream,1.05,shadow)
    +path('M-18-38H-6V-20H-18ZM6-38H18V-20H6ZM-2-16V-12M2-16V-12',gold,.85)
    +path('M-36-1V-47A36 34 0 0 1 36-47V-1M-40 -46H-30M30-46H40M-39-49H-31M31-49H39M-5 -83H5L3 -74H-3Z',cream,.95);
  return (clock ? path('M-45 0V-70H-39V0M39 0V-70H45V0M-43 -70v70M43 -70v70M-48 -6H-37V0H-48ZM37 -6H48V0H37Z',cream,1,shadow):'')
    +door +path('M-36 0H36L40 4H-40ZM-40 4H40L45 8H-45ZM-45 8H45L46 10H-46Z',cream,.85,paper);
}

function shop(awning, cafe, halo) {
  return rect(-31,-66,62,66,ink,cream,1)
    +path('M-28-64H28V-13H-28ZM-9-64V-13M9-64V-13M-28 -40H28M-26 -5H26M-33 -10H33M-33 -72H33V-67H-33Z',cream,.95)
    +path('M-25-59V-17M-6-59V-17M12-59V-17M-24-16L-13-27M-5-16L5-26M13-16L24-27',ice,.55)
    +(awning?repeat(8,i=>path(`M${-30+i*7.5} -70h7.5L${-25.5+i*8.5} -50v4q-4.25 6 -8.5 0v-4Z`,cream,.86,i%2?shadow:'#38506a'))
      +path('M-34-50H34M-31-71H31',cream,1.1):'')
    +(cafe ? oval(0,-27,26,16,paint(halo),'none',0)
      +path('M-18 -24H18M0 -24V-2M-6-2H6M-20-4V-16H-32V-4M-32-16V-29M20-4V-16H32V-4M32-16V-29',cream,1.2):'');
}

function topiary(x, y) {
  return at(x,y,path('M-10 0L-11-15H11L10 0ZM-13 -15V-18H13V-15ZM-8-18L-13-23L-9-27L-10-30L-5-34L-7-36L-1-47L3-43L3-40L8-35L7-32L11-27L10-25L13-22L8-18Z',cream,.86,paper)
    +path('M-8 -14V-3H8V-14M-7-28q2 -8 6-4Q0 -39 5 -34M-7-22L-3 -25L1-24L4-28L9-24M-2-37l3 -4',ice,.68));
}

export function wireBuilding({ style='hotel' } = {}) {
  const uid='wb'+(++serial),stone=uid+'a',slate=uid+'b',glass=uid+'c',halo=uid+'d';
  const clock=style==='clock',hotel=style==='hotel',atelier=style==='atelier',cafe=style==='cafe';
  const peak=clock?40:hotel?54:atelier?68:75;
  const bank=clock?137:hotel?142:atelier?134:145;
  const roofTiles = repeat(16,i=>{
    const t=i/16, bottom=(i+1)/16;
    const x=round(42-29*t), y=round(peak+(bank-peak)*t);
    const dx=round(42-29*bottom), by=round(peak+(bank-peak)*bottom);
    return `M${x} ${y}H${300-x}`+repeat(20,j=>{
      const v=(j+(i%2)*.5)/20;
      return `M${round(x+(300-2*x)*v)} ${y}L${round(dx+(300-2*dx)*v)} ${by}`;
    });
  });
  return `<defs>
    ${gradient(glass,'#172d46','#0b1c32')}${gradient(halo,'#dcad63','#f2cd91',true)}
    <pattern id="${stone}" width="44" height="24" patternUnits="userSpaceOnUse"><rect width="44" height="24" fill="${paper}"/><path d="M0 0H44M0 12H44M0 0V12M22 12V24" fill="none" stroke="#7593ab" stroke-width=".54"/></pattern>
    <pattern id="${slate}" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 4L4 0" stroke="#6283a1" opacity=".62" fill="none" stroke-width=".65"/></pattern>
  </defs>
  <g stroke-linecap="round" stroke-linejoin="round">
    ${path(`M18 ${bank}L1 ${bank-19}V410L18 430ZM282 ${bank}L299 ${bank-19}V410L282 430Z`,ice,1.05,shadow)}
    ${repeat(23,i=>path(`M1 ${133+i*12}l18 17M299 ${133+i*12}l-18 17`,ice,.48))}
    ${rect(18,bank,264,430-bank,paint(stone),cream,1.3)}
    ${path(`M13 ${bank}L1 ${bank-19}L36 ${peak-8}H255L299 ${bank-19}L287 ${bank}Z`,cream,1.15,shadow)}
    ${chimney(38,peak+52,19)}${chimney(228,peak+46,23)}
    ${atelier?chimney(175,peak+48,17):''}
    ${path(`M13 ${bank}L42 ${peak}H258L287 ${bank}Z`,cream,1.45,paint(glass))}
    ${path(roofTiles,'#7b9ab4',.49,'none',.88)}
    ${path(`M41 ${peak-4}H259L262 ${peak+1}H38ZM16 ${bank-3}H284M38 ${peak}L10 ${bank-3}M262 ${peak}L290 ${bank-3}`,cream,1)}
    ${repeat(9,i=>path(`M${42+27*i} ${peak}L${13+34.25*i} ${bank}`,ice,.8))}
    ${clock||hotel?at(61,peak-15,balustrade(178,14),1):''}
    ${[74,150,226].map(x=>x===150&&clock?at(150,bank,civicClock()):at(x,bank-5,dormer(atelier||clock))).join('')}
    ${[bank,bank+5,bank+9,156,234,305,347,418,425].map((y,i)=>path(`M12 ${y}H288L285 ${y+3}H15ZM12 ${y}l-10 -10M288 ${y}l10 -10`,i===3?ice:cream,i===0?1.5:.91,paper)).join('')}
    ${repeat(21,i=>path(`M${22+i*12.7} 151v5h5v-5`,cream,.86))}
    ${[24,276].map(x=>repeat(21,i=>rect(x-7,158+i*12.6,i%2?14:17,11.7,shadow,ice,.78))).join('')}
    ${[36,112,188,264].map(x=>at(x,158,
      rect(-4,0,8,147,shadow,cream,1.05)
      +rect(-3,1,6,145,paint(slate),ice,.48)
      +path('M-2 6V141M2 6V141M-7 0H7V5H-7ZM-7 140H7V147H-7ZM-6 75H6V80H-6ZM-5 9L0 12L5 9',cream,.93,paper))).join('')}
    ${[196,269].map((y,row)=>[74,150,226].map((x,index)=>at(x,y,windowBay({
      arched:clock || (row===0&&hotel) || (row===1&&atelier),
      shutter:!clock && (atelier||cafe),
      balcony:!row || (!hotel && index%2===0),
      planter:!row&&index!==1&&!clock,
    }))).join('')).join('')}
    ${hotel?at(33,277,balustrade(234,22))+rect(28,296,244,4,shadow,cream,1):''}
    ${[74,226].map(x=>at(x,425,shop(cafe||atelier,cafe,halo))).join('')}
    ${at(150,430,portal(clock))}
    ${clock||hotel?topiary(80,428)+topiary(220,428):''}
    ${[98,202].map(x=>at(x,379,lamp(halo),.31)).join('')}
    ${rect(71,310,158,37,ink,cream,1.2)}${rect(74,313,152,31,'none',ice,.65)}
  </g>`;
}
