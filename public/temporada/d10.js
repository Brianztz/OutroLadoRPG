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
  const shapes={
    3:[[-.9,.65],[0,-.95],[.9,.65]],
    4:[[-.97,.72],[0,-1],[.97,.72]],
    6:[[-.82,-.54],[0,-1],[.82,-.54],[.82,.49],[0,.96],[-.82,.49]],
    8:[[0,-1],[.83,-.15],[0,1],[-.83,-.15]],
    10:[[0,-1],[.78,-.35],[.94,.32],[0,.98],[-.94,.32],[-.78,-.35]],
    12:[[0,-1],[.94,-.31],[.58,.83],[-.58,.83],[-.94,-.31]],
    20:[[0,-1],[.86,-.5],[.86,.5],[0,1],[-.86,.5],[-.86,-.5]]
  };
  function drawDamageDie(ctx,die,x,y,size,progress,index){
    const remaining=(1-progress)**3;
    const angle=remaining*(index%2?-1:1)*(5.8+(index%3)*1.3);
    const outline=shapes[die.sides]||Array.from({length:8},(_,i)=>[Math.sin(i*Math.PI/4),-Math.cos(i*Math.PI/4)]);
    const wobble=1-.36*Math.abs(Math.sin(remaining*11));
    ctx.save();ctx.translate(x,y-remaining*size*.22*Math.abs(Math.sin(progress*6*Math.PI)));ctx.rotate(angle);ctx.scale(size*wobble,size);
    function polygon(points,fill){
      ctx.beginPath();points.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.lineJoin='round';ctx.lineWidth=.022;ctx.strokeStyle='#f5bc86';ctx.stroke();
    }
    const center=die.sides===4?[0,.32]:[0,0];
    if(die.sides===6){
      const [a,b,c,d,e,f]=outline;polygon([a,b,c,[0,-.08]],'#9f5035');polygon([a,[0,-.08],e,f],'#52251e');polygon([[0,-.08],c,d,e],'#773b2b');
    }else if(die.sides===4||die.sides===3){
      for(let i=0;i<outline.length;i++)polygon([outline[i],outline[(i+1)%outline.length],center],['#954d32','#53271e','#703724'][i%3]);
    }else if(die.sides===12){
      const inner=outline.map(([a,b])=>[a*.64,b*.64]);for(let i=0;i<outline.length;i++)polygon([outline[i],outline[(i+1)%outline.length],inner[(i+1)%outline.length],inner[i]],i%2?'#52251e':'#965036');polygon(inner,'#743725');
    }else{
      const inner=outline.map(([a,b])=>[a*.52,b*.52]);for(let i=0;i<outline.length;i++){polygon([outline[i],outline[(i+1)%outline.length],inner[i]],i%2?'#54251d':'#a15335');polygon([inner[i],outline[(i+1)%outline.length],inner[(i+1)%outline.length]],i%2?'#763b29':'#5e2c20');}polygon(inner,'#7f3d2a');
    }
    const value=progress>=1?die.value:1+(die.value-1+Math.floor(remaining*23))%die.sides;
    ctx.font='bold '+(value>=100?.43:.65)+'px Georgia,serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff4d8';ctx.fillText(String(value),die.sides===6?.34:0,die.sides===4?.4:die.sides===6?.24:0);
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
