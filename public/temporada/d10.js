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
  // One solid mesh from the first frame to the last. The angular offsets
  // decay to zero, leaving the selected face aimed directly at the camera.
  // No replacement icon, geometry crossfade or final-frame shape swap.
  function drawDamageDie(ctx,die,x,y,size,progress,index){
    const side=index%2?1:-1,mesh=meshFor(die.sides),chosen=(die.value-1)%mesh.length,target=mesh[chosen];
    const up=norm(sub(target.center,target.points[0])),right=cross(up,target.n);
    // A square face ends with horizontal/vertical edges rather than a diamond.
    // The triangular face of the d20 points down, as in a standard d20 icon.
    const roll=die.sides===6?Math.PI/4:die.sides===20?Math.PI:0;
    const axisX=add(mul(right,Math.cos(roll)),mul(up,Math.sin(roll)));
    const axisY=add(mul(up,Math.cos(roll)),mul(right,-Math.sin(roll)));
    const remaining=(1-progress)**3;
    const toView=p=>rotate3([dot(p,axisX),dot(p,axisY),dot(p,target.n)],remaining*10,side*remaining*13,side*remaining*5);
    // The settled face's center is the fixed local origin for the result.
    const center=toView(target.center),offset=progress*progress*(3-2*progress);
    ctx.save();
    ctx.translate(x+side*65*remaining*size/116,y-32*Math.abs(Math.sin(progress*3*Math.PI))*(1-progress)*size/116);
    ctx.scale(size,size);
    const hue=side<0?12:27,saturation=side<0?73:29;
    const project=p=>{const [a,b,z]=toView(p);return [a-center[0]*offset,b-center[1]*offset,z];};
    const visible=mesh.map((face,i)=>({i,points:face.points.map(project),center:project(face.center),n:toView(face.n)}))
      .filter(face=>face.n[2]>.00001).sort((a,b)=>a.center[2]-b.center[2]);
    const front=visible.reduce((a,b)=>!a||b.n[2]>a.n[2]?b:a,null);
    for(const face of visible){
      const light=face.n[2],glow=ctx.createLinearGradient?.(0,-1,0,1);
      const top='hsl('+hue+' '+saturation+'% '+(14+light*34)+'%)',bottom='hsl('+hue+' '+saturation+'% '+(4+light*15)+'%)';
      if(glow?.addColorStop){glow.addColorStop(0,top);glow.addColorStop(1,bottom);}
      ctx.beginPath();face.points.forEach(([a,b],j)=>j?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();
      ctx.fillStyle=glow?.addColorStop?glow:top;ctx.fill();ctx.lineJoin='round';ctx.lineWidth=.017;ctx.strokeStyle='#f5bc86';ctx.stroke();
    }
    // Side-face lettering gradually becomes inconspicuous as the die settles;
    // the central face stays attached to the very same rotating solid.
    const labels=visible.filter(f=>f!==front&&f.n[2]>.16);
    if(front)labels.push(front);
    for(const face of labels){
      const isResult=face.i===chosen,light=face.n[2];
      const sideInk=Math.max(0,Math.min(1,(.96-progress)/.26));
      const ink=isResult?Math.min(1,light+.45*progress):Math.min(.92,light)*sideInk;
      if(ink<=.005)continue;
      const value=1+(die.value-1+face.i-chosen+mesh.length*die.sides)%die.sides;
      const u=norm([face.n[2],0,-face.n[0]]),v=cross(face.n,u);
      const [px,py]=face.center;
      const radius=Math.min(...face.points.map(p=>Math.hypot(...sub(p,face.center))));
      const fontSize=Math.max(.18,Math.min(.66,radius*(value>=100?.66:value>=10?.86:1.10)));
      ctx.save();ctx.beginPath();face.points.forEach(([a,b],j)=>j?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();ctx.clip();
      ctx.transform(u[0],u[1],v[0],v[1],px,py);
      ctx.font='bold '+fontSize+'px Georgia,serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillStyle=ink>=1?'#fff4d8':'rgba(255,244,216,'+ink+')';
      ctx.fillText(String(value),0,0);ctx.restore();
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
    const rows=Math.ceil(dice.length/columns),cell=Math.min(322,840/columns),size=Math.min(116,cell*.37);
    canvas.width=840;canvas.height=Math.ceil(rows*cell+18);
    const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,start=performance.now(),duration=1300;
    function frame(now){
      const elapsed=reduced?duration:Math.max(0,now-start);ctx.clearRect(0,0,canvas.width,canvas.height);
      dice.forEach((die,index)=>{const row=Math.floor(index/columns),column=index%columns,count=Math.min(columns,dice.length-row*columns);drawDamageDie(ctx,die,420+(column-(count-1)/2)*cell,9+(row+.5)*cell,size,Math.min(1,elapsed/(1100+index%3*100)),index);});
      if(elapsed<duration)frames.set(canvas,requestAnimationFrame(frame));else{frames.delete(canvas);reveal(true);}
    }
    frame(start);
  }
  window.OLDice={play,stop,playDamage,validDamageDice};
})();
