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
  // The same engraved copper aesthetic for every polyhedron: a broad numbered
  // face, distinct surrounding facets, a lit upper edge and dark lower edges.
  const outlines={
    3:[[-.94,.72],[0,-1],[.94,.72]],
    4:[[-.98,.75],[0,-1],[.98,.75]],
    6:[[-.88,-.53],[0,-1],[.88,-.53],[.88,.53],[0,1],[-.88,.53]],
    8:[[0,-1],[.91,-.08],[0,1],[-.91,-.08]],
    10:[[0,-1],[.73,-.51],[.94,.22],[0,1],[-.94,.22],[-.73,-.51]],
    12:[[0,-1],[.95,-.31],[.59,.82],[-.59,.82],[-.95,-.31]],
    20:[[0,-1],[.88,-.5],[.88,.5],[0,1],[-.88,.5],[-.88,-.5]]
  };
  function drawDamageDie(ctx,die,x,y,size,progress,index){
    const remaining=(1-progress)**3;
    const angle=remaining*(index%2?-1:1)*(5.8+(index%3)*1.3);
    const outline=outlines[die.sides]||Array.from({length:8},(_,i)=>[Math.sin(i*Math.PI/4),-Math.cos(i*Math.PI/4)]);
    const wobble=1-.36*Math.abs(Math.sin(remaining*11));
    ctx.save();ctx.translate(x,y-remaining*size*.22*Math.abs(Math.sin(progress*6*Math.PI)));ctx.rotate(angle);ctx.scale(size*wobble,size);
    function polygon(points,tone,front=false){
      const top=['#cc8860','#a76340','#885036','#6a3827','#4b251d'][tone];
      const bottom=['#80432c','#673221','#51271e','#3c1c17','#281210'][tone];
      const glow=ctx.createLinearGradient?.(-.6,-.8,.6,.9);
      if(glow?.addColorStop){glow.addColorStop(0,top);glow.addColorStop(.55,top);glow.addColorStop(1,bottom);}
      ctx.beginPath();points.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();
      ctx.fillStyle=glow?.addColorStop?glow:top;ctx.fill();ctx.lineJoin='round';ctx.lineWidth=front?.024:.015;ctx.strokeStyle=front?'#e9b589':'#bb825d';ctx.stroke();
    }
    const [a,b,c,d,e,f]=outline;
    let face,numberY=0;
    if(die.sides===6){
      // A broad square front with a beveled top and two darker side facets.
      face=[[-.58,-.55],[.58,-.55],[.58,.61],[-.58,.61]];
      const [p,q,r,s]=face;
      polygon([a,b,c,q,p],0);polygon([c,d,e,r,q],3);polygon([e,f,a,p,s,r],4);polygon(face,1,true);numberY=.03;
    }else if(die.sides===8){
      face=[[0,-.71],[.65,.32],[-.65,.32]];
      const [p,q,r]=face;
      polygon([a,b,q,p],0);polygon([b,c,q],3);polygon([c,d,r,q],4);polygon([d,a,p,r],2);polygon(face,1,true);numberY=.01;
    }else if(die.sides===10){
      face=[[0,-.76],[.59,-.1],[0,.73],[-.59,-.1]];
      const [p,q,r,s]=face;
      polygon([a,b,c,q,p],0);polygon([c,d,r,q],3);polygon([d,e,s,r],4);polygon([e,f,a,p,s],2);polygon(face,1,true);
    }else if(die.sides===20){
      face=[[0,-.68],[.59,.35],[-.59,.35]];
      const [p,q,r]=face;
      polygon([a,b,p],0);polygon([b,c,q,p],1);polygon([c,d,q],3);polygon([d,e,r,q],4);polygon([e,f,r],3);polygon([f,a,p,r],2);polygon(face,1,true);numberY=.02;
    }else{
      const ratio=die.sides===12?.68:die.sides===3||die.sides===4?.72:.65;
      const offset=die.sides===3||die.sides===4?.14:0;
      face=outline.map(([u,v])=>[u*ratio,v*ratio+offset]);
      const tones=die.sides===12?[0,2,4,3,1]:[1,3,0,4,2,3,1,2];
      for(let i=0;i<outline.length;i++){const j=(i+1)%outline.length;polygon([outline[i],outline[j],face[j],face[i]],tones[i%tones.length]);}
      polygon(face,1,true);numberY=die.sides===3||die.sides===4?.24:0;
    }
    // Only the actual rolled value is printed, centered on the broad face.
    const value=progress>=1?die.value:1+(die.value-1+Math.floor(remaining*23))%die.sides;
    const fontSize=value>=100?.38:value>=10?.53:.65;
    ctx.font='bold '+fontSize+'px Georgia,serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.shadowColor='#24110d';ctx.shadowBlur=.025;ctx.shadowOffsetY=.025;
    ctx.fillStyle='#fff1d6';ctx.fillText(String(value),0,numberY);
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
    const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,start=performance.now();
    function frame(now){
      const elapsed=reduced?1300:Math.max(0,now-start);ctx.clearRect(0,0,canvas.width,canvas.height);
      dice.forEach((die,index)=>{const row=Math.floor(index/columns),column=index%columns,count=Math.min(columns,dice.length-row*columns);drawDamageDie(ctx,die,420+(column-(count-1)/2)*cell,20+(row+.5)*cell,cell*.43,Math.min(1,elapsed/(1050+index%5*60)),index);});
      if(elapsed<1300)frames.set(canvas,requestAnimationFrame(frame));else{frames.delete(canvas);reveal(true);}
    }
    frame(start);
  }
  window.OLDice={play,stop,playDamage,validDamageDice};
})();
