(() => {
  'use strict';
  // Ten kite faces around a staggered equator. Face zero settles facing the viewer.
  const d10Step=Math.PI/5, pole=1.18, rise=pole*Math.tan(d10Step/2)**2;
  const belt=Array.from({length:10},(_,i)=>[Math.sin(i*d10Step),i%2?-rise:rise,Math.cos(i*d10Step)]);
  const faces=belt.map((point,i)=>[[0,i%2?pole:-pole,0],belt[(i+1)%10],point,belt[(i+9)%10]]);
  function drawD10(ctx,result,side,progress){
    const remaining=(1-progress)**3;
    const yaw=side*remaining*13, pitch=-Math.atan(1/(pole+rise))+remaining*10;
    const project=([x,y,z])=>{
      const depth=z*Math.cos(yaw)-x*Math.sin(yaw);
      return [x*Math.cos(yaw)+z*Math.sin(yaw),y*Math.cos(pitch)-depth*Math.sin(pitch),
        y*Math.sin(pitch)+depth*Math.cos(pitch)];
    };
    ctx.save();
    ctx.translate(420+side*(161+65*remaining),170-32*Math.abs(Math.sin(progress*3*Math.PI))*(1-progress));
    ctx.rotate(side*(remaining*5+.075));
    ctx.scale(116,116);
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
      ctx.fillStyle='rgba(255,244,216,'+light+')';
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
  function drawDamageDie(ctx,die,x,y,size,progress,index){
    const mesh=meshFor(die.sides),chosen=(die.value-1)%mesh.length,target=mesh[chosen];
    const axisX=norm(sub(target.points[0],target.center)),axisY=cross(target.n,axisX);
    const direction=index%2?-1:1,remaining=1-progress,spin=remaining**2.5;
    const tiltX=.17+spin*(11.5+index%3*1.3),tiltY=-.24+direction*spin*(15+index%4*.8),tiltZ=.12+direction*spin*(8.2+index%3);
    const toView=p=>rotate3([dot(p,axisX),dot(p,axisY),dot(p,target.n)],tiltX,tiltY,tiltZ);
    const projected=p=>{const [a,b,z]=toView(p),perspective=3.6/(3.6-z);return [a*perspective,b*perspective,z];};
    const bounce=progress<1?Math.abs(Math.sin(progress*4.4*Math.PI))*remaining**1.6:0;
    const drift=direction*remaining**2*size*.65;
    ctx.save();ctx.translate(x+drift,y);
    ctx.beginPath();ctx.ellipse(0,size*.75,size*(.48+bounce*.2),size*.12,0,0,Math.PI*2);ctx.fillStyle='rgba(0,0,0,'+(.30-bounce*.17)+')';ctx.fill();
    ctx.translate(0,-size*bounce*.65);ctx.scale(size*.78,size*.78);
    const light=norm([-.5,-.75,1]);
    const visible=mesh.map((face,i)=>({i,points:face.points.map(projected),center:projected(face.center),n:toView(face.n)}))
      .filter(face=>face.n[2]>.015).sort((a,b)=>a.center[2]-b.center[2]);
    for(const face of visible){
      const brightness=Math.max(0,dot(face.n,light)),hue=19+brightness*7;
      const gradient=ctx.createLinearGradient?.(-.6,-.8,.6,.9);
      const top='hsl('+hue+' 53% '+(17+brightness*32)+'%)',bottom='hsl('+hue+' 56% '+(9+brightness*19)+'%)';
      if(gradient?.addColorStop){gradient.addColorStop(0,top);gradient.addColorStop(1,bottom);}
      ctx.beginPath();face.points.forEach(([a,b],j)=>j?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();
      ctx.fillStyle=gradient?.addColorStop?gradient:top;ctx.fill();ctx.lineJoin='round';
      ctx.lineWidth=.015;ctx.strokeStyle='hsl(28 63% '+(37+brightness*31)+'%)';ctx.stroke();
    }
    // The visible leading face carries its real assigned value during rotation.
    const front=visible.reduce((a,b)=>!a||b.n[2]>a.n[2]?b:a,null);
    if(front){
      const value=progress>=1?die.value:1+(die.value-1+front.i-chosen+mesh.length*die.sides)%die.sides;
      const [px,py]=front.center,extent=Math.min(...front.points.map(([a,b])=>Math.hypot(a-px,b-py)));
      const fontSize=Math.max(.18,Math.min(.62,extent*(value>=100?.88:value>=10?1.13:1.43)));
      ctx.save();ctx.translate(px,py);ctx.shadowColor='#200e08';ctx.shadowBlur=.035;ctx.shadowOffsetY=.022;
      ctx.font='bold '+fontSize+'px Georgia,serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff1d6';ctx.fillText(String(value),0,0);ctx.restore();
    }
    ctx.restore();
  }
  function playDamage(canvas,dice,reveal){
    stop(canvas);
    const valid=validDamageDice(dice);
    const ctx=valid&&window.CanvasRenderingContext2D&&canvas.getContext('2d');
    canvas.style.display=ctx?'block':'none';
    if(!ctx){reveal(false);return;}
    const columns=Math.min(dice.length,Math.max(1,Math.ceil(Math.sqrt(dice.length*2)),Math.min(4,dice.length)));
    const rows=Math.ceil(dice.length/columns),cell=Math.min(300,840/columns);
    canvas.width=840;canvas.height=Math.ceil(rows*cell+40);
    const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,start=performance.now(),duration=1850;
    function frame(now){
      const elapsed=reduced?duration:Math.max(0,now-start);ctx.clearRect(0,0,canvas.width,canvas.height);
      dice.forEach((die,index)=>{const row=Math.floor(index/columns),column=index%columns,count=Math.min(columns,dice.length-row*columns);drawDamageDie(ctx,die,420+(column-(count-1)/2)*cell,20+(row+.5)*cell,cell*.43,Math.min(1,Math.max(0,elapsed-index%4*55)/(1390+index%5*65)),index);});
      if(elapsed<duration)frames.set(canvas,requestAnimationFrame(frame));else{frames.delete(canvas);reveal(true);}
    }
    frame(start);
  }
  window.OLDice={play,stop,playDamage,validDamageDice};
})();
