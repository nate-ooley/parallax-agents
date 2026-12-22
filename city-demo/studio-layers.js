// Decorative layers reuse the scene photograph, registered to its native
// 1448 × 1086 pixels. Only the painted scenery takes the sunset tint.
export const lighting = `
<defs>
  <image id="square-photo" href="./art/square.png" width="1448" height="1086"/>
  <linearGradient id="plaza-shade" x2=".9" y2=".35">
    <stop stop-color="#251d28" stop-opacity=".54"/>
    <stop offset=".69" stop-color="#302534" stop-opacity=".36"/>
    <stop offset="1" stop-color="#35283c" stop-opacity=".04"/>
  </linearGradient>
  <radialGradient id="contact">
    <stop stop-color="#241419" stop-opacity=".86"/>
    <stop offset=".68" stop-color="#281920" stop-opacity=".6"/>
    <stop offset="1" stop-color="#30202b" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="evening-sun" cx=".23" cy=".13" r=".66">
    <stop stop-color="#ffdda0" stop-opacity=".35"/>
    <stop offset=".42" stop-color="#ffb456" stop-opacity=".13"/>
    <stop offset="1" stop-color="#ff9946" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="street-tone" x1=".1" y1=".26" x2=".23" y2=".95">
    <stop stop-color="#302240" stop-opacity="0"/>
    <stop offset=".6" stop-color="#302440" stop-opacity=".23"/>
    <stop offset=".83" stop-color="#39242a" stop-opacity=".04"/>
    <stop offset="1" stop-color="#191834" stop-opacity=".18"/>
  </linearGradient>
  <radialGradient id="frame-shade" r=".71">
    <stop offset=".55" stop-color="#261a33" stop-opacity="0"/>
    <stop offset="1" stop-color="#241529" stop-opacity=".34"/>
  </radialGradient>
  <linearGradient id="enamel" x1=".3" y1="0" x2=".36" y2="1">
    <stop stop-color="#fff3cb" stop-opacity=".21"/>
    <stop offset=".48" stop-color="#ffdb92" stop-opacity="0"/>
    <stop offset="1" stop-color="#241221" stop-opacity=".28"/>
  </linearGradient>
  <linearGradient id="kerb" x2="0" y2="1">
    <stop stop-color="#b89577"/>
    <stop offset=".62" stop-color="#a7856c"/>
    <stop offset=".68" stop-color="#d5b698"/>
    <stop offset=".75" stop-color="#796054"/>
    <stop offset="1" stop-color="#473633"/>
  </linearGradient>
  <filter id="cast-shadow" x="-25%" y="-100%" width="155%" height="300%">
    <feGaussianBlur stdDeviation="16 10"/>
  </filter>
  <clipPath id="fountain-bronze">
    <path d="M716 601Q705 613 707 618L701 621 710 626 708 639 670 643 674 648 688 649Q694 662 709 663L706 681 697 693 633 700 624 704 647 709Q661 731 698 732L690 744 684 765 676 783 663 795 658 812Q715 831 774 813L768 796 756 782 751 750 739 736Q786 726 790 707L806 704 797 700 732 693 726 681 723 663Q741 659 745 649L760 646 755 642 726 640 723 626 731 622 725 617Q723 605 716 601Z"/>
    <path d="M506 810C509 771 920 769 931 809L930 850C925 888 516 887 510 850Z"/>
  </clipPath>
  <clipPath id="lamp-cap">
    <path d="M46 165L51 166 54 178 71 188 73 195 65 199 60 254 55 260 55 268 50 276 52 300H43L44 276 39 266 39 260 34 255 28 198 21 195 25 187 42 178Z"/>
  </clipPath>
  <clipPath id="lamp-foot">
    <path d="M42 435H53L55 475 60 483 56 492 60 511 66 521 62 527 63 581 73 605 74 622 23 622 24 605 33 583 34 528 29 520 35 513 40 492 35 485 41 475Z"/>
  </clipPath>
  <clipPath id="right-edge"><path d="M1405 427H1448V632H1405Z"/></clipPath>
</defs>`;

const photoScale = 'scale('+1200/1448+' '+890/1086+')';

export function plaza(sites) {
  // Project every shadow onto the ground before painting any wall.
  const shadows = sites.map(({x,y,k}) => `
    <g transform="translate(${x} ${y}) scale(${k})">
      <path d="M-145-4H145L334 52 313 59 268 57 209 68 53 57Z" fill="url(#plaza-shade)" filter="url(#cast-shadow)"/>
      <ellipse cx="24" cy="8" rx="205" ry="25" fill="url(#contact)" opacity=".45"/>
      <ellipse cy="8" rx="170" ry="11" fill="url(#contact)" opacity=".8"/>
      <path d="M-142-5H142L153 8V12H-153V8Z" fill="url(#kerb)"/>
      <path d="M-116 2l-4 9M-69 1l-3 10M-25 1l-1 10M25 1l1 10M69 1l3 10M116 2l4 9" stroke="#543b32" opacity=".42"/>
      <ellipse cy="1" rx="157" ry="7" fill="url(#contact)"/>
    </g>`).join('');
  return `<g aria-hidden="true" pointer-events="none">
    <use href="#square-photo" transform="${photoScale}"/>
    ${sites.length===4?`<g transform="${photoScale}"><g clip-path="url(#right-edge)">
      <use href="#square-photo" transform="translate(64 0)"/>
    </g></g>`:''}
    ${shadows}
  </g>`;
}

// The outer shops overlap the original lamp posts in the four-site layout.
// Extend their shafts to the front curb without stretching the cast iron bases.
function lamps() {
  const lamp = `
    <ellipse cx="48" cy="790" rx="135" ry="42" fill="url(#room-aura)" opacity=".24"/>
    <path d="M43 285H52L54 611H42Z" fill="#23191a"/>
    <path d="M44 288L43 611" stroke="#986037" stroke-width="2"/>
    <use href="#square-photo" clip-path="url(#lamp-foot)" transform="translate(0 162)"/>
    <use href="#square-photo" clip-path="url(#lamp-cap)"/>
    <ellipse cx="48" cy="228" rx="67" ry="85" fill="url(#room-aura)" opacity=".48"/>
    <path d="M33 210L46 214 45 251 39 248Z" fill="#fff1bd" opacity=".75"/>`;
  return `<ellipse cx="95" cy="787" rx="98" ry="10" fill="url(#contact)" opacity=".6"/>
    <ellipse cx="1430" cy="787" rx="57" ry="10" fill="url(#contact)" opacity=".6"/>
    <g>${lamp}</g><g transform="translate(1459 0) scale(-1 1)">${lamp}</g>`;
}

export function foreground(count) {
  return `<g aria-hidden="true" pointer-events="none">
    <g transform="${photoScale}">
      <use href="#square-photo" clip-path="url(#fountain-bronze)"/>
      ${count===4?lamps():''}
    </g>
    <g id="fountain-flow"></g>
  </g>`;
}

export const atmosphere = `<g aria-hidden="true" pointer-events="none">
  <rect width="1200" height="890" fill="url(#street-tone)" style="mix-blend-mode:multiply"/>
  <rect width="1200" height="890" fill="url(#frame-shade)" style="mix-blend-mode:multiply"/>
  <rect width="1200" height="890" fill="url(#evening-sun)" style="mix-blend-mode:screen"/>
</g>`;
