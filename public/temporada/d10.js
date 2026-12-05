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
  window.OLDice={play,stop};
})();
