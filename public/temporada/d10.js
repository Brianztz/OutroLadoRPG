(() => {
  'use strict';
  // Ten kite faces around a staggered equator. Face zero settles facing the viewer.
  const d10Step=Math.PI/5, pole=1.18, rise=pole*Math.tan(d10Step/2)**2;
  const belt=Array.from({length:10},(_,i)=>[Math.sin(i*d10Step),i%2?-rise:rise,Math.cos(i*d10Step)]);
  const faces=belt.map((point,i)=>[[0,i%2?pole:-pole,0],belt[(i+1)%10],point,belt[(i+9)%10]]);
  function drawD10(ctx,result,side,progress,placement){
    const remaining=(1-progress)**3;
    const yaw=side*remaining*13, pitch=-Math.atan(1/(pole+rise))+remaining*10;
    const project=([x,y,z])=>{
      const depth=z*Math.cos(yaw)-x*Math.sin(yaw);
      return [x*Math.cos(yaw)+z*Math.sin(yaw),y*Math.cos(pitch)-depth*Math.sin(pitch),
        y*Math.sin(pitch)+depth*Math.cos(pitch)];
    };
    ctx.save();
    const size=placement?.size??116;
    ctx.translate((placement?.x??420+side*161)+side*65*remaining*size/116,(placement?.y??170)-32*Math.abs(Math.sin(progress*3*Math.PI))*(1-progress)*size/116);
    ctx.rotate(side*(remaining*5+.075));
    ctx.scale(size,size);
    const visible=faces.map((face,i)=>{
      const points=face.map(project);
      const [a,b,c,d]=points;
      const area=(b[0]-d[0])*(c[1]-a[1])-(b[1]-d[1])*(c[0]-a[0]);
      return {points,i,light:area/(2*Math.sin(d10Step)*Math.hypot(pole+rise,1))};
    }).filter(f=>f.light>0).sort((a,b)=>a.light-b.light);
    for(const {points,i,light} of visible){
      const [a,b,c,d]=points;
      const glow=ctx.createLinearGradient(0,-1,0,1);
      const hue=side<0?12:27, saturation=side<0?73:29;
      glow.addColorStop(0,'hsl('+hue+' '+saturation+'% '+(14+light*34)+'%)');
      glow.addColorStop(1,'hsl('+hue+' '+saturation+'% '+(4+light*15)+'%)');
      ctx.beginPath();
      for(const [x,y] of points)ctx.lineTo(x,y);
      ctx.closePath();
      ctx.fillStyle=glow;ctx.fill();
      ctx.lineJoin='round';ctx.lineWidth=.017;ctx.strokeStyle='#f5bc86';ctx.stroke();
      if(light<.16)continue;
      ctx.save();ctx.clip();
      const sign=i%2?-1:1;
      ctx.transform(sign*(b[0]-d[0]),sign*(b[1]-d[1]),sign*(c[0]-a[0])*.72,sign*(c[1]-a[1])*.72,
        a[0]*.37+c[0]*.63,a[1]*.37+c[1]*.63);
      ctx.scale(.01,.01);
      ctx.font='bold 44px Georgia,serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillStyle=placement&&progress>=1&&i===0?'#fff4d8':'rgba(255,244,216,'+light+')';
      ctx.fillText(String((result-1+i*3)%10+1),0,0);
      ctx.restore();
    }
    ctx.restore();
  }

  const frames=new WeakMap();
  function stop(canvas){
    if(frames.has(canvas))cancelAnimationFrame(frames.get(canvas));
    frames.delete(canvas);
  }
  function play(canvas,dice,reveal){
    stop(canvas);
    canvas.width=840;canvas.height=340;
    const pair=Array.isArray(dice)&&dice.length===2&&dice.every(n=>Number.isInteger(n)&&n>=1&&n<=10);
    const ctx=pair && window.CanvasRenderingContext2D && canvas.getContext('2d');
    canvas.style.display=ctx?'block':'none';
    if(!ctx){reveal();return;}
    const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const start=performance.now();
    function frame(now){
      const elapsed=reduced?1300:Math.max(0,now-start);
      ctx.clearRect(0,0,canvas.width,canvas.height);
      drawD10(ctx,dice[0],-1,Math.min(1,elapsed/1100));
      drawD10(ctx,dice[1],1,Math.min(1,elapsed/1300));
      if(elapsed<1300)frames.set(canvas,requestAnimationFrame(frame));
      else {frames.delete(canvas);reveal();}
    }
    frame(start);
  }
  // Damage carries real face values and sides, never a second random roll.
  const validDamageDice=dice=>Array.isArray(dice)&&dice.length>0&&dice.length<=4000&&dice.every(d=>d&&Number.isInteger(d.sides)&&d.sides>=1&&d.sides<=1000&&Number.isInteger(d.value)&&d.value>=1&&d.value<=d.sides);
  // Actual convex polyhedra, projected in three dimensions; the chosen face
  // is aligned to the camera at rest. No additional random roll is performed.
  const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,k)=>a.map(v=>v*k);
  const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const norm=a=>mul(a,1/(Math.hypot(...a)||1));
  const centroid=points=>mul(points.reduce(add,[0,0,0]),1/points.length);
  const phi=(1+Math.sqrt(5))/2;
  const signs=[-1,1];
  const cube=signs.flatMap(x=>signs.flatMap(y=>signs.map(z=>[x,y,z])));
  const ico=signs.flatMap(a=>signs.flatMap(b=>[[0,a,b*phi],[a,b*phi,0],[b*phi,0,a]]));
  const dodeca=[...cube,...signs.flatMap(a=>signs.flatMap(b=>[[0,a/phi,b*phi],[a/phi,b*phi,0],[b*phi,0,a/phi]]))];
  function convexFaces(vertices){
    const vs=vertices.map(norm),found=new Map(),epsilon=1e-6;
    for(let i=0;i<vs.length-2;i++)for(let j=i+1;j<vs.length-1;j++)for(let k=j+1;k<vs.length;k++){
      const raw=cross(sub(vs[j],vs[i]),sub(vs[k],vs[i]));if(Math.hypot(...raw)<epsilon)continue;
      let n=norm(raw),h=dot(n,vs[i]);
      const distances=vs.map(v=>dot(n,v)-h);
      if(distances.some(v=>v>epsilon)&&distances.some(v=>v< -epsilon))continue;
      if(h<0){n=mul(n,-1);h=-h;}
      const ids=vs.map((v,id)=>Math.abs(dot(n,v)-h)<epsilon?id:-1).filter(id=>id>=0);
      if(ids.length<3)continue;
      const key=ids.join(',');if(found.has(key))continue;
      const points=ids.map(id=>vs[id]),center=centroid(points),u=norm(sub(points[0],center)),v=cross(n,u);
      points.sort((a,b)=>Math.atan2(dot(sub(a,center),v),dot(sub(a,center),u))-Math.atan2(dot(sub(b,center),v),dot(sub(b,center),u)));
      found.set(key,points);
    }
    return [...found.values()];
  }
  const meshes={
    4:convexFaces(cube.filter(v=>v[0]*v[1]*v[2]>0)),
    6:convexFaces(cube),
    8:convexFaces([[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]),
    10:faces.map(face=>face.map(p=>mul(p,1/1.18))),
    12:convexFaces(dodeca),20:convexFaces(ico)
  };
  const meshCache=new Map();
  function meshFor(sides){
    if(meshCache.has(sides))return meshCache.get(sides);
    // Nonstandard dice use a faceted prism; ordinary dice use their real geometry.
    const count=Math.max(3,Math.min(12,sides)),radius=.86;
    const fallback=()=>convexFaces([-1,1].flatMap(z=>Array.from({length:count},(_,i)=>[radius*Math.cos(i*2*Math.PI/count),radius*Math.sin(i*2*Math.PI/count),z*.5])));
    const raw=meshes[sides]||fallback();
    const mesh=raw.map(points=>{
      const center=centroid(points);let n=norm(cross(sub(points[1],points[0]),sub(points[2],points[0])));
      if(dot(n,center)<0)n=mul(n,-1);
      return {points,center,n};
    });
    meshCache.set(sides,mesh);return mesh;
  }
  function rotate3([x,y,z],ax,ay,az){
    const a=y*Math.cos(ax)-z*Math.sin(ax),b=y*Math.sin(ax)+z*Math.cos(ax);
    const c=x*Math.cos(ay)+b*Math.sin(ay),d=b*Math.cos(ay)-x*Math.sin(ay);
    return [c*Math.cos(az)-a*Math.sin(az),c*Math.sin(az)+a*Math.cos(az),d];
  }
  // Damage shares the original action dice's copper/bronze gradients, thin
  // gold edges, orthographic projection, and numbers engraved on visible faces.
  function drawDamageDie(ctx,die,x,y,size,progress,index){
    const side=index%2?1:-1;
    if(die.sides===10){drawD10(ctx,die.value,side,progress,{x,y,size});return;}
    const mesh=meshFor(die.sides),chosen=(die.value-1)%mesh.length,target=mesh[chosen];
    const axisY=norm(sub(target.center,target.points[0])),axisX=cross(axisY,target.n);
    const remaining=(1-progress)**3;
    const tiltX=.34+remaining*10,tiltY=side*(.40+remaining*13),tiltZ=side*.075;
    const toView=p=>rotate3([dot(p,axisX),dot(p,axisY),dot(p,target.n)],tiltX,tiltY,tiltZ);
    ctx.save();
    ctx.translate(x+side*65*remaining*size/116,y-32*Math.abs(Math.sin(progress*3*Math.PI))*(1-progress)*size/116);
    ctx.rotate(side*remaining*5);ctx.scale(size,size);
    const hue=side<0?12:27,saturation=side<0?73:29;
    const visible=mesh.map((face,i)=>({i,points:face.points.map(toView),center:toView(face.center),n:toView(face.n)}))
      .filter(face=>face.n[2]>.015).sort((a,b)=>a.center[2]-b.center[2]);
    const front=visible.reduce((a,b)=>!a||b.n[2]>a.n[2]?b:a,null);
    for(const face of visible){
      const light=face.n[2],glow=ctx.createLinearGradient?.(0,-1,0,1);
      const top='hsl('+hue+' '+saturation+'% '+(14+light*34)+'%)',bottom='hsl('+hue+' '+saturation+'% '+(4+light*15)+'%)';
      if(glow?.addColorStop){glow.addColorStop(0,top);glow.addColorStop(1,bottom);}
      ctx.beginPath();face.points.forEach(([a,b],j)=>j?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();
      ctx.fillStyle=glow?.addColorStop?glow:top;ctx.fill();ctx.lineJoin='round';ctx.lineWidth=.017;ctx.strokeStyle='#f5bc86';ctx.stroke();
    }
    // Draw neighboring numbers on their own faces, and the leading number last.
    // This keeps the actual result legible without inventing a separate roll.
    const labels=visible.filter(f=>f!==front&&f.n[2]>.16);
    if(front)labels.push(front);
    for(const face of labels){
      const light=face.n[2],value=progress>=1&&face===front?die.value:1+(die.value-1+face.i-chosen+mesh.length*die.sides)%die.sides;
      const u=norm([face.n[2],0,-face.n[0]]),v=cross(face.n,u);
      const [px,py]=face.center;
      const radius=Math.min(...face.points.map(p=>Math.hypot(...sub(p,face.center))));
      const fontSize=Math.max(.18,Math.min(.61,radius*(value>=100?.66:value>=10?.86:1.06)));
      ctx.save();ctx.beginPath();face.points.forEach(([a,b],j)=>j?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();ctx.clip();
      ctx.transform(u[0],u[1],v[0],v[1],px,py);
      ctx.font='bold '+fontSize+'px Georgia,serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillStyle=progress>=1&&face===front?'#fff4d8':'rgba(255,244,216,'+Math.min(.92,light)+')';
      ctx.fillText(String(value),0,0);ctx.restore();
    }
    ctx.restore();
  }
  // Frontal result icons: the final value is centered in the silhouette, not
  // skewed along a face. Preserve the action animation until the last fraction.
  function drawSettledDamageDie(ctx,die,x,y,size,index){
    const side=index%2?1:-1,hue=side<0?12:27,saturation=side<0?73:29;
    const ring=(n,r=1,offset=0)=>Array.from({length:n},(_,i)=>[Math.sin(offset+i*2*Math.PI/n)*r,-Math.cos(offset+i*2*Math.PI/n)*r]);
    const hex=ring(6),dec=ring(10,1,Math.PI/10);
    ctx.save();ctx.translate(x,y);ctx.scale(size,size);
    function facet(points,light){
      const glow=ctx.createLinearGradient?.(0,-1,0,1),top='hsl('+hue+' '+saturation+'% '+(18+light*35)+'%)',bottom='hsl('+hue+' '+saturation+'% '+(8+light*20)+'%)';
      if(glow?.addColorStop){glow.addColorStop(0,top);glow.addColorStop(1,bottom);}
      ctx.beginPath();points.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();
      ctx.fillStyle=glow?.addColorStop?glow:top;ctx.fill();ctx.lineWidth=.016;ctx.lineJoin='round';ctx.strokeStyle='#f5bc86';ctx.stroke();
    }
    if(die.sides===6){
      facet([[-.78,-.78],[.78,-.78],[.78,.78],[-.78,.78]],.8);
    }else if(die.sides===4||die.sides===3){
      facet([[0,-.98],[.98,.75],[-.98,.75]],.83);
    }else if(die.sides===8){
      const [a,b,c,d,e,f]=hex,p=[.72,.36],q=[-.72,.36];
      facet([a,b,c,p],.48);facet([c,d,e,q,p],.25);facet([e,f,a,q],.58);facet([a,p,q],.91);
    }else if(die.sides===10){
      const [a,b,c,d,e,f]=hex,p=[0,-1],q=[0,.47],l=[-.92,.28],r=[.92,.28];
      facet([a,b,r,q],.50);facet([r,d,q],.25);facet([d,l,q],.32);facet([l,f,a,q],.58);
      facet([p,q,l],.81);facet([p,r,q],.94);
    }else if(die.sides===12){
      const inner=ring(5,.65),outer=dec;
      for(let i=0;i<5;i++){
        const j=(i+1)%5,k=i*2;
        facet([inner[i],outer[(k+9)%10],outer[k],outer[(k+1)%10],inner[j]], [.62,.42,.23,.38,.65][i]);
      }
      facet(inner,.86);
    }else if(die.sides===20){
      const [a,b,c,d,e,f]=hex,l=[-.58,-.22],r=[.58,-.22],p=[0,.68];
      facet([a,b,r,l],.52);facet([a,l,f],.69);facet([b,c,r],.38);facet([c,d,p,r],.26);facet([d,e,l,p],.32);facet([e,f,l],.51);facet([l,r,p],.94);
    }else{
      const outer=ring(8),inner=ring(8,.67);
      for(let i=0;i<8;i++){const j=(i+1)%8;facet([outer[i],outer[j],inner[j],inner[i]],.25+.08*(7-i));}
      facet(inner,.87);
    }
    ctx.font='bold '+(die.value>=100?.45:die.value>=10?.57:.68)+'px Georgia,serif';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff4d8';
    ctx.fillText(String(die.value),0,die.sides===4||die.sides===3?.16:0);
    ctx.restore();
  }
  function drawDamageTransition(ctx,die,x,y,size,progress,index){
    const blend=Math.max(0,Math.min(1,(progress-.76)/.24)),ease=blend*blend*(3-2*blend);
    if(ease<1){ctx.save();ctx.globalAlpha=1-ease;drawDamageDie(ctx,die,x,y,size,progress,index);ctx.restore();}
    if(ease>0){ctx.save();ctx.globalAlpha=ease;drawSettledDamageDie(ctx,die,x,y,size,index);ctx.restore();}
  }
  function playDamage(canvas,dice,reveal){
    stop(canvas);
    const valid=validDamageDice(dice);
    const ctx=valid&&window.CanvasRenderingContext2D&&canvas.getContext('2d');
    canvas.style.display=ctx?'block':'none';
    if(!ctx){reveal(false);return;}
    const columns=Math.min(dice.length,Math.max(1,Math.ceil(Math.sqrt(dice.length*2)),Math.min(4,dice.length)));
    const rows=Math.ceil(dice.length/columns),cell=Math.min(322,840/columns),size=Math.min(116,cell*.37);
    canvas.width=840;canvas.height=Math.ceil(rows*cell+18);
    const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,start=performance.now(),duration=1300;
    function frame(now){
      const elapsed=reduced?duration:Math.max(0,now-start);ctx.clearRect(0,0,canvas.width,canvas.height);
      dice.forEach((die,index)=>{const row=Math.floor(index/columns),column=index%columns,count=Math.min(columns,dice.length-row*columns);drawDamageTransition(ctx,die,420+(column-(count-1)/2)*cell,9+(row+.5)*cell,size,Math.min(1,elapsed/(1100+index%3*100)),index);});
      if(elapsed<duration)frames.set(canvas,requestAnimationFrame(frame));else{frames.delete(canvas);reveal(true);}
    }
    frame(start);
  }
  window.OLDice={play,stop,playDamage,validDamageDice};
})();
