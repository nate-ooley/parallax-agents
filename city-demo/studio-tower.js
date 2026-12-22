// The same stepped profile and sill coordinates serve both display modes.
let serial = 0;
const repeat = (n, draw) => Array.from({length:n}, (_,i)=>draw(i)).join('');

export function tower(wire=false) {
  const id='tour'+(++serial)+'-';
  const paint=name=>'url(#'+id+name+')';
  const gradient=(name,colors,horizontal=false)=>`<linearGradient id="${id+name}" x2="${horizontal?1:0}" y2="${horizontal?0:1}">${colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  const defs=wire?'':`<defs>
    ${gradient('glass',['#587b90','#90a4b1','#dac1a7','#f7d599','#c48e70','#72848f','#415769','#283849','#222f42'])}
    ${gradient('bronze',['#443531','#f4cd91','#ad825d','#685849','#362b2c'],true)}
    ${gradient('lintel',['#f3cea3','#978275','#66595a','#2b2831','#151c28'])}
    ${gradient('soffit',['#29303c','#5b534c','#f6bd77','#34272a'])}
    ${gradient('lobby',['#1f2127','#745131','#ecb362','#975c33','#302523'])}
    ${gradient('door',['#1b2630','#51525a','#27272b','#59483a','#201e25'],true)}
    ${gradient('leaves',['#858043','#454c28','#293420','#172019'],true)}
    ${gradient('shade',['#282630','#162633','#34485a','#18212d'],true)}
  </defs>`;
  const ink=wire?'#0a182c':'#22202a', blue=wire?'#142942':paint('shade');
  const bronze=wire?'#213c54':paint('bronze'), sill=wire?'#182e44':paint('lintel');
  const edge=wire?'#f5e4c4':'#f2cd99', trim=wire?'#92b4d2':'#443c3b';
  const path=(d,fill='none',stroke=trim,width=1,opacity=1)=>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" opacity="${opacity}"/>`;
  const rect=(x,y,w,h,fill,stroke=wire?trim:'none',opacity=1)=>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width=".9" opacity="${opacity}"/>`;
  const ledge=(x,y,w)=>path(`M${x} ${y}h${w}l5 3v4H${x-5}v-4Z`,sill,trim,.85)
    +path(`M${x-4} ${y+3}h${w+8}`,'none',edge,1.2,.9);
  const planter=(x,y,scale)=>`<g transform="translate(${x} ${y}) scale(${scale})">
    ${path('M-2 -18v-20h4v20Z',ink)}
    ${path('M-6 -27Q-16 -30 -11 -37Q-15 -44 -8 -47Q-8 -55 -4 -54Q0 -63 5 -54Q11 -51 9 -45Q16 -40 11 -34Q12 -24 3 -26Z',wire?blue:paint('leaves'),wire?edge:'#45432a')}
    ${path('M-8 -32q-5 -5 0 -8m1 -4q-2 -4 2 -6m3 3l4 -5M-5 -33l5 -5','none',wire?trim:'#e0c564',1.3,.65)}
    ${path('M-14 -20H14L11 0H-11Z',bronze)}${rect(-15,-22,30,4,sill)}
  </g>`;

  // The continuous sky reflection reads across several floors. The reflected
  // mansards break up its lower edge behind the metal fins.
  function section(x,top,columns,rows) {
    const w=columns*40,h=rows*60;
    const reflections=wire?'':path(`M0 0H${w*.47}L0 ${h*.75}Z M${w*.65} 0h8L0 ${h}v-12Z`,'#fff5da','none',0,.17)
      +repeat(columns,i=>rect(i*40,0,40,h,i%2?'#293d4f':'#fff2e3','none',[.07,.22,.14,.12,.03][i]))
      +(rows<3?'':repeat(columns,i=>{
        const y=h-[77,60,42,65,84][i];
        return path(`M${i*40} ${h}V${y}l7 -19h6v-11h3v11h10v-6h4v6h4l6 19V${h}Z`,'#192736','none',0,.3);
      }));
    const floors=repeat(rows,i=>{
      const y=i*60;
      return rect(0,y,w,10,ink,'none',.68)+rect(0,y+49,w,11,blue,'none',.9)
        +rect(0,y+10,w,3,ink,'none',.6)
        +repeat(columns,j=>{
          const left=j*40;
          const occupied=!wire&&(i*7+j*3+rows)%9===2;
          return (occupied?rect(left+5,y+12,30,33,paint('lobby'),'none',.78)
            +path(`M${left+8} ${y+15}h23`,'none','#fff1bc',2):'')
            +rect(left+5,y+11,30,35,'none',wire?trim:'#1c2936')
            +path(`M${left+20} ${y+11}v35M${left+5} ${y+23}h30`,'none',wire?trim:'#192430',1.35)
            +path(`M${left+6} ${y+45}l10 -12M${left+24} ${y+20}l6 -6`,'none',wire?trim:'#fff0da',.85,wire?.75:.34);
        })+ledge(0,y+48,w);
    });
    const cheeks=[0,1].map(side=>`<g transform="${side?'translate('+w+' 0) scale(-1 1)':'translate(0 0)'}">
      ${path(`M0 0L-16 9V${h-1}L0 ${h}Z`,blue)}
      ${repeat(rows,i=>path(`M-16 ${i*60+16}l16 -6v37l-16 4Z`,wire?ink:side?'#273a4b':'#bd9172',trim,.75,.85))}
      ${path(`M-10 7V${h}`,'none',wire?edge:side?'#766459':'#ffe3ad',1.6)}
      ${rect(-6,0,7,h,bronze)}
    </g>`).join('');
    return `<g transform="translate(${x} ${top})">
      ${cheeks}${rect(0,0,w,h,wire?blue:paint('glass'))}${reflections}${floors}
      ${repeat(columns+1,j=>rect(j*40-3,0,7,h,bronze)+path(`M${j*40-2} 0v${h}`,'none',edge,.8))}
      ${ledge(-6,-3,w+12)}
    </g>`;
  }
  const terrace=(x,y,w)=>`<g transform="translate(${x} ${y})">
    ${[8,26,w-26,w-8].map((p,i)=>planter(p,0,i%3?.4:.56)).join('')}
    ${rect(0,-13,w,13,wire?blue:'#23465a',trim,.64)}
    ${path(`M0 -14h${w}`+repeat(w/20+1,i=>`M${20*i} -14V0`),'none',edge,.95)}
    ${ledge(-2,-2,w+4)}
  </g>`;
  const crown=`<g transform="translate(0 -145) scale(1 .852) translate(0 145)">${rect(101,-145,98,14,blue,trim)
    +repeat(3,i=>path(`M104 ${-142+4*i}h92`,'none',wire?trim:'#b99c77',1.1))
    +section(90,-130,3,1)+ledge(80,-135,140)
    +section(50,-70,5,1)+terrace(50,-70,200)}</g>`;
  const offices=section(50,-30,5,5)+terrace(30,-30,240)
    +rect(33,270,234,20,blue)
    +repeat(6,i=>rect(47+40*i,270,7,18,bronze))
    +path('M35 274H265M35 282H265','none',wire?trim:'#8d7258',1.3);
  const base=rect(12,290,276,137,blue,trim)+ledge(12,286,276)
    +rect(24,299,252,43,ink)+rect(30,350,240,73,wire?ink:paint('lobby'))
    +[30,190].map(x=>`<g transform="translate(${x} 352)">
      ${rect(0,0,80,68,wire?blue:'#2b3643','none',.48)}
      ${path('M0 23H80M0 61H80M20 0V68M40 0V68M60 0V68','none',wire?trim:ink,2)}
      ${path('M10 7H32M48 7H70','none',edge,2)}
      ${path('M9 58L30 31M25 59L38 43M51 58L72 31','none',edge,1,.45)}
      ${rect(0,67,80,7,sill)}
    </g>`).join('')
    +[19,113,187,281].map(x=>rect(x-6,295,12,130,bronze)+rect(x-8,417,16,9,sill)).join('')
    +rect(120,352,60,74,ink,edge)+rect(131,367,38,59,wire?blue:paint('door'),edge)
    +path('M150 367V426M123 363H177M146 394v14M154 394v14','none',edge,1.6)
    +rect(65,343,170,10,wire?blue:paint('soffit'))+ledge(16,340,268)
    +path('M10 426H290L297 430H3Z',sill,trim)
    +path('M118 424H182L192 430H108ZM113 427H187',sill,edge,.9)
    +[42,258].map(x=>planter(x,429,1.1)).join('');
  return `${defs}<g stroke-linejoin="round">${crown}${offices}${base}</g>`;
}
