// Orthographic diorama. Distances in plaza units, altitude measured from the quay.
const rad=Math.PI/180, baseYaw=45, pitch=.54, elevation=Math.sqrt(1-pitch*pitch);
const side=82, spacing=218;
const range=n=>Array.from({length:n},(_,i)=>i);
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const keyLight=['#d8ad76','#fae2b6','#d0a980','#ab7353'];
const slate=['#3b4350','#586374','#364252','#242e3f'];
const glass=['#345465','#628598','#263d54','#253b4b'];
const stone=['#b68357','#d0a47a','#a87450','#905c43'];
const corners=(x,z,w,d=w)=>[[x-w,z+d],[x-w,z-d],[x+w,z-d],[x+w,z+d]];
const ring=(x,z,r,n=20)=>range(n).map(i=>[x+r*Math.cos(i*2*Math.PI/n),z+r*Math.sin(i*2*Math.PI/n)]);
const lots=[[-29,-28],[22,-30],[-29,18],[22,18],[61,-34],[-31,59],[61,15],[20,59]];
const controls=[
  ['Rotate left','M4 4v7h7 M4 11a8 8 0 1 1 2 7'],
  ['Rotate right','M20 4v7h-7 M20 11a8 8 0 1 0 -2 7'],
  ['Fit all neighborhoods','Fit'],['Zoom out','M5 12h14'],['Zoom in','M5 12h14M12 5v14']
];

function layout(districts){
  const cols=Math.ceil(Math.sqrt(districts.length));
  return districts.map((item,i)=>{
    const x=(i%cols)*spacing,z=Math.floor(i/cols)*spacing;
    const buildings=item.buildings.slice().sort((a,b)=>Number(b.style==='tower')-Number(a.style==='tower'));
    return {...item,x,z,buildings};
  });
}

// Geometry from all four elevations so the courtyards remain complete on orbit.
function painter(ctx,yaw,scale,ox,oy){
  const c=Math.cos(yaw*rad),s=Math.sin(yaw*rad);
  const targetFaces=[];
  const project=(x,z,h=0)=>[ox+scale*(x*c-z*s),oy+scale*((x*s+z*c)*pitch-h*elevation)];
  const depth=(a,b)=>(a.x-b.x)*s+(a.z-b.z)*c;
  function draw(points,fill,stroke,width=1,closed=true){
    ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(x,y);
    if(closed)ctx.closePath();
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
  }
  const line=(a,b,color,w)=>draw([a,b],null,color,w,false);
  const floor=(v,h,fill,stroke,w)=>draw(v.map(([x,z])=>project(x,z,h)),fill,stroke,w);
  function oval([x,y],w,h,col){
    ctx.beginPath();ctx.ellipse(x,y,w*scale,h*scale,0,0,2*Math.PI);
    ctx.fillStyle=col;ctx.fill();
  }
  function glow(pos,r,color){
    const [x,y]=pos,grad=ctx.createRadialGradient(x,y,0,x,y,scale*r);
    grad.addColorStop(0,color);grad.addColorStop(1,'#ffe99a00');
    oval(pos,r,r,grad);
  }
  function block(x,z,a,b,bottom,top,palette,roof,cap=1,detail){
    const points=corners(x,z,a,b);
    const low=points.map(([u,v])=>project(u,v,bottom));
    const upper=points.map(([u,v])=>project(x+cap*(u-x),z+cap*(v-z),top));
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      if(low[j][0]>=low[i][0])continue;
      const sideFace=[low[i],low[j],upper[j],upper[i]];
      draw(sideFace,palette[i],palette[i],.4);
      targetFaces.push(sideFace);
      if(detail){
        const [px,pz]=points[i], [qx,qz]=points[j];
        detail((t,h)=>project(px+t*(qx-px),pz+t*(qz-pz),h),i);
      }
    }
    draw(upper,roof);
    targetFaces.push(upper);
  }
  function house({x,z,b,idx}){
    const tower=b.style==='tower', clock=b.style==='clock';
    const stories=tower?7:clock?4:b.style==='cafe'?2:3;
    const height=stories*11+5,r=idx>=4?13.5:17;
    const window=(p,t,span,lo,hi,fill)=>draw([p(t-span,lo),p(t+span,lo),p(t+span,hi),p(t-span,hi)],fill);
    function bays(p,i){
      const beams=tower?4:3;
      for(let row=0;row<stories;row++){
        const y=3+row*11;
        line(p(0,y+9),p(1,y+9),tower?'#d2ae74':'#b88f6a',scale*.95);
        for(let k=0;k<beams;k++){
          const t=(k+.5)/beams;
          const lit=(idx*13+i*3+row*4+k*5)%11<4;
          const w=tower?.105:.08;
          if(!tower)window(p,t,w+.045,y-1,y+7.8,'#ffeacaaa');
          window(p,t,w,y,y+7,lit?'#ffe0a1':tower?'#20364e':'#4a4650');
          line(p(t,y),p(t,y+7),'#ad8667',Math.max(.5,.55*scale));
          line(p(t-w,y+5),p(t+w,y+5),'#715044',.47*scale);
        }
        if(row===stories-1&&!tower){
          for(const y1 of [y-1,y+1.4])line(p(0,y1),p(1,y1),'#443e3d',scale*.86);
          for(const k of range(12))line(p(k/12,y-1),p(k/12,y+1.4),'#594b41',scale*.53);
        }
      }
      // Shopfront and striped canvas awning.
      window(p,.5,.095,0,9,'#4b3630');
      window(p,.5,.06,1,7,'#98623a');
      if(!tower){
        const awning=['#8a3331','#26534c','#893a27'][idx%3];
        for(let k=0;k<9;k++)window(p,(k+.5)/9,1/18,9,12,k%2?'#fff0c4':awning);
      }
      if(clock){
        const center=p(.5,height-4);
        oval(center,4.7,4.7,'#46322f');oval(center,3.9,3.9,'#ffe4b0');
        line(center,p(.5,height-1),'#3c292b',1);
        line(center,p(.44,height-5),'#3c292b',1);
      }
    }
    block(x,z,r,r,0,height,tower?glass:keyLight,'#e1b984',1,bays);
    block(x,z,r+1,r+1,height,height+1.5,stone,'#f5dab6');
    if(tower){
      block(x,z,r-4,r-4,height+1.5,height+10,glass,'#b4b8b0');
      block(x,z,r-7,r-7,height+10,height+14,slate,'#dacbab');
      line(project(x,z,height+14),project(x,z,height+25),'#edd8af',1);
      oval(project(x,z,height+25),1.15,1.15,'#ffae7f');
    }else{
      block(x,z,r+1,r+1,height+1.5,height+13,slate,'#76808a',.62);
      block(x,z,r*.62,r*.62,height+13,height+15,slate,'#485567',.55);
      block(x+5,z-4,2,2,height+15,height+21,stone,'#e1bf9c');
      block(x+5,z-4,2.7,2.7,height+21,height+22,slate,'#f3c49b');
      for(const offset of [-7,7]){
        const u=x+(Math.abs(s)>.72?Math.sign(s)*(r-2):offset);
        const v=z+(Math.abs(s)>.72?offset:Math.sign(c)*(r-2));
        block(u,v,2.6,2.6,height+2,height+8,keyLight,'#334252');
        block(u,v,3.3,3.3,height+8,height+11,slate,'#4a5868',.1);
      }
    }
  }
  function tree({x,z,idx}){
    const h=12+(idx%4)*2,pos=project(x,z,h);
    line(project(x,z),pos,'#623f28',1.9*scale);
    const grad=ctx.createRadialGradient(pos[0]-2*scale,pos[1]-5*scale,0,...pos,10*scale);
    grad.addColorStop(0,idx%3?'#b4ae5b':'#e2a654');grad.addColorStop(.54,idx%3?'#6c803d':'#a5652c');grad.addColorStop(1,'#2e4633');
    oval(pos,7,9.4,grad);
  }
  function lamp({x,z}){
    const top=project(x,z,15);
    line(project(x,z),top,'#412e28',1.25*scale);
    glow(top,10,'#ffcb6eb8');oval(top,2.1,3.4,'#ffefb3');
    oval(project(x,z,18),2.4,.9,'#362326');
  }
  function fountain({x,z}){
    for(const [r,h,color] of [[14,.1,'#ab815a'],[14,2,'#ffdfab'],[12,2.5,'#5bada7'],[4,3,'#edcf9b'],[2,8,'#b7946e'],[6,9,'#fff3cd'],[1.5,12,'#e9ba75']]){
      floor(ring(x,z,r),h,color);
    }
    for(const sign of [-1,1]){
      ctx.beginPath();ctx.moveTo(...project(x,z,10));
      ctx.quadraticCurveTo(...project(x+sign*10,z,14),...project(x+sign*11,z,3));
      ctx.strokeStyle='#e8fff6';ctx.lineWidth=scale*.8;ctx.stroke();
    }
  }
  function island(d,selected){
    targetFaces.length=0;
    const {x,z}=d;
    const v=corners(x,z,side);
    const halo=v.map(([u,w])=>project(u,w,-11));
    ctx.save();ctx.shadowColor=selected?'#ffc876b0':'#041924';ctx.shadowBlur=selected?20:11;
    draw(halo,'#1c343a');ctx.restore();
    block(x,z,side,side,-10,-2,stone,'#dfb784');
    block(x,z,side+1,side+1,-2,0,keyLight,'#eed2a4');
    floor(corners(x,z,side),0,null,selected?'#ffcf76':'#ffeabe',selected?2:1);
    floor(corners(x,z,side-4),0,'#c7aa87','#9e7552',.8);
    floor(corners(x,z,side-9),0,'#e0c6a3','#ffedca',.8);
    const objects=[];
    const add=(fn,u,w,r,b,idx=objects.length)=>objects.push({fn,x:x+u,z:z+w,r,b,idx});
    d.buildings.slice(0,8).forEach((b,i)=>{
      let [u,w]=lots[i];
      if(d.buildings.length<=4){u+=5;w+=5}
      add(house,u,w,i>=4?15:19,b,i);
    });
    const sparse=objects.length<=4;
    const garden=sparse?[24,56]:[57,56];
    add(fountain,...garden,14);
    for(const [u,w] of [[-68,-58],[-68,-25],[-68,15],[-68,55],[-31,-66],[13,-66],[49,-66],[67,65],...(sparse?[[61,-24],[61,15],[-25,60]]:[])]){
      add(tree,u,w,7);
    }
    for(const [u,w] of [[-53,-68],[65,-51],[-58,65],[60,38]])add(lamp,u,w,2);
    for(const obj of objects){
      const r=obj.r;
      if(obj.fn===house)floor(corners(obj.x+6,obj.z-6,r),0,'#47292c38');
      oval(project(obj.x+2,obj.z),1.14*r,.46*r,'#56312339');
    }
    objects.sort(depth).forEach(obj=>obj.fn(obj));
    return {corners:v.map(([u,w])=>project(u,w)),faces:[...targetFaces]};
  }
  function bridge(a,b){
    const span=spacing-2*side+5;
    const x=(a.x+b.x)/2,z=(a.z+b.z)/2,across=a.x!==b.x;
    const hw=across?span/2:9,hd=across?9:span/2;
    block(x,z,hw,hd,-5,-1,stone,'#daba8a');
    for(const k of [-1,1]){
      const edge=t=>across?[x+t,z+9*k]:[x+9*k,z+t];
      line(project(...edge(-span/2),3),project(...edge(span/2),3),'#eac794',1.2*scale);
      for(let t=-span/2;t<=span/2;t+=6)line(project(...edge(t),-1),project(...edge(t),3),'#ba9269',.8*scale);
    }
  }
  return {project,depth,island,bridge};
}

export function mountMap(container,{districts,selected,onSelect=()=>{},onOpen=()=>{}}){
  const districts3D=layout(districts);
  const map=document.createElement('div');
  map.className='paris-map';
  map.innerHTML='<canvas tabindex="0" aria-label="Neighborhood map. Drag or use left and right arrows to orbit. Plus and minus zoom. Home fits all."></canvas>';
  const canvas=map.firstChild,ctx=canvas.getContext('2d');
  const labels=districts3D.map(d=>{
    const label=document.createElement('button');
    label.type='button';label.className='pm-label';
    label.textContent=d.name;
    label.title=d.name+' · '+d.customerName;
    label.setAttribute('aria-label','Select '+d.name+' for '+d.customerName);
    label.onclick=()=>choose(d);
    label.ondblclick=()=>onOpen(d.id);
    map.append(label);return label;
  });
  const tools=document.createElement('div');
  tools.className='pm-tools';tools.setAttribute('role','group');tools.setAttribute('aria-label','Map controls');
  const buttons=controls.map(([title,glyph],i)=>{
    const el=document.createElement('button');
    el.type='button';el.title=title;el.setAttribute('aria-label',title);
    if(glyph==='Fit')el.textContent='Fit';
    else el.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyph+'"/></svg>';
    el.onclick=()=>adjust(i);
    tools.append(el);return el;
  });
  if(!districts.length){
    const empty=document.createElement('p');empty.className='pm-empty';empty.textContent='No neighborhoods to display.';
    map.append(empty);
  }else map.append(tools);
  container.replaceChildren(map);
  const startingYaw=districts.length===2?15:baseYaw;
  let yaw=startingYaw,zoom=1,drag=null,width=0,hits=[],frame=0;
  let active=selected??districts3D[0]?.id;
  function render(){
    frame=0;
    const w=map.clientWidth,h=map.clientHeight;
    if(!w||!h||!districts.length)return;
    const dpr=Math.min(2,window.devicePixelRatio||1);
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
      map.classList.toggle('pm-compact',w<540);
    }
    width=w;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,w,h);
    ctx.lineJoin='round';
    // Scattered, still highlights keep the water quiet under reduced motion.
    for(let i=1;i<w*h/1800;i++){
      const x=(i*431.7)%w,y=(i*177.4+Math.sin(i*.85)*23)%h;
      ctx.beginPath();ctx.moveTo(x,y);
      ctx.bezierCurveTo(x+3,y-2,x+9,y+2,x+15+i%7,y-2);
      ctx.lineWidth=i%3?.7:1.2;
      ctx.strokeStyle=i%4?'#90c6be40':'#fadde53b';ctx.stroke();
    }
    const bounds=painter(ctx,yaw,1,0,0);
    const extents=districts3D.flatMap(d=>corners(d.x,d.z,side).map(p=>bounds.project(...p)));
    const xx=extents.map(pt=>pt[0]), yy=extents.map(pt=>pt[1]);
    const left=Math.min(...xx),right=Math.max(...xx),top=Math.min(...yy)-60,bottom=Math.max(...yy)+11;
    const room=h-96;
    const factor=clamp(Math.min((w-24)/(right-left),room/(bottom-top)),.02,4);
    const scale=factor*zoom;
    const center=[(left+right)/2,(top+bottom)/2];
    const chosen=districts3D.find(d=>d.id===active);
    if(chosen&&zoom>1){
      const target=bounds.project(chosen.x,chosen.z,21);
      const k=Math.min(1,(zoom-1)*1.45);
      for(const n of [0,1])center[n]=center[n]*(1-k)+target[n]*k;
    }
    const brush=painter(ctx,yaw,scale,w*.5-center[0]*scale,room*.5+11-center[1]*scale);
    const places=new Map(districts3D.map(d=>[d.x+','+d.z,d]));
    for(const d of districts3D)for(const key of [(d.x+spacing)+','+d.z,d.x+','+(d.z+spacing)]){
      const other=places.get(key);
      if(other)brush.bridge(d,other);
    }
    const maxLabelWidth=clamp(spacing*scale*.80,56,210);
    for(const label of labels)label.style.maxWidth=Math.min(w*.42,maxLabelWidth)+'px';
    const edges=labels.map(label=>label.offsetWidth*.5+4);
    hits=districts3D.slice().sort(brush.depth).map(d=>{
      const p=brush.project(d.x,d.z);
      const {corners,faces}=brush.island(d,d.id===active);
      const foot=Math.max(...corners.map(point=>point[1]));
      const i=districts3D.indexOf(d), label=labels[i],edge=edges[i];
      label.setAttribute('aria-pressed',String(d.id===active));
      label.style.left=clamp(p[0],edge,w-edge)+'px';
      label.style.top=clamp(foot+14,18,h-69)+'px';
      label.style.visibility=p[0]<0||p[0]>w||p[1]<0||p[1]>h-50?'hidden':'visible';
      return {d,faces};
    }).reverse();
    buttons[3].disabled=zoom<=.72;buttons[4].disabled=zoom>=3;
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(render)}
  function select(id){active=id;render()}
  function choose(d){select(d.id);onSelect(d.id)}
  function adjust(action){
    if(action===2){yaw=startingYaw;zoom=1}
    else if(action<2)yaw+=(action?1:-1)*22.5;
    else zoom=clamp(zoom*(action===3?.8:1.25),.72,3);
    render();
  }
  function pick(event){
    const rect=canvas.getBoundingClientRect(),x=event.clientX-rect.left,y=event.clientY-rect.top;
    // Painted faces, including roofs above the plaza, all wind clockwise.
    return hits.find(({faces})=>faces.some(v=>v.every(([u,w],i)=>{
      const next=v[(i+1)%4];
      return (next[0]-u)*(y-w)-(next[1]-w)*(x-u)>=0;
    })))?.d;
  }
  canvas.onkeydown=e=>{
    const action={ArrowLeft:0,ArrowRight:1,Home:2,'-':3,'+':4,'=':4}[e.key];
    if(Number.isInteger(action)&&!e.ctrlKey&&!e.metaKey){e.preventDefault();adjust(action)}
  };
  canvas.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary)return;
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:yaw,moved:false};
  };
  canvas.onpointermove=e=>{
    if(!drag){canvas.style.cursor=pick(e)?'pointer':'grab';return}
    if(drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x;
    if(!drag.moved&&Math.hypot(dx,e.clientY-drag.y)<5)return;
    drag.moved=true;canvas.style.cursor='grabbing';
    yaw=drag.start+180*dx/Math.max(width,260);schedule();
  };
  canvas.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    const target=!drag.moved&&pick(e);
    drag=null;canvas.style.cursor='grab';
    if(target)choose(target);
  };
  canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=null};
  canvas.ondblclick=e=>{const d=pick(e);if(d)onOpen(d.id)};
  const observer=new ResizeObserver(schedule);
  observer.observe(map);
  render();
  return {select,destroy(){observer.disconnect();cancelAnimationFrame(frame);map.remove()}};
}
