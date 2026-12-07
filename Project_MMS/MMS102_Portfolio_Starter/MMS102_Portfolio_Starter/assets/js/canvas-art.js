(()=>{
 const canvas=document.getElementById('portfolioCanvas');if(!canvas)return;
 const ctx=canvas.getContext('2d');if(!ctx)return;
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const palette=['#f5f3ce','#640011','#5b5e28','#e5b9a6'];
 let w=0,h=0,dpr=1,t=0,paused=reduced,seed=0,pointer={x:.5,y:.5},ripples=[];
 function resize(){const r=canvas.getBoundingClientRect();dpr=Math.min(window.devicePixelRatio||1,2);w=r.width;h=r.height;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
 function flower(x,y,scale,rotation){ctx.save();ctx.translate(x,y);ctx.rotate(rotation);for(let i=0;i<4;i++){ctx.save();ctx.rotate(i*Math.PI/2);ctx.beginPath();ctx.ellipse(0,-scale*.42,scale*.23,scale*.43,0,0,Math.PI*2);ctx.fillStyle=palette[(i+seed)%palette.length];ctx.fill();ctx.restore()}ctx.beginPath();ctx.arc(0,0,scale*.12,0,Math.PI*2);ctx.fillStyle=palette[(seed+1)%palette.length];ctx.fill();ctx.restore()}
 function draw(){ctx.clearRect(0,0,w,h);ctx.fillStyle='#460007';ctx.fillRect(0,0,w,h);const base=Math.min(w,h)*.22;const px=pointer.x*w,py=pointer.y*h;flower(w*.5+(px-w*.5)*.08,h*.5+(py-h*.5)*.08,base*(1+.05*Math.sin(t*.7)),t*.16);for(let i=0;i<7;i++){const a=t*.12+i*Math.PI*2/7;const rr=base*1.55;flower(w*.5+Math.cos(a)*rr,h*.5+Math.sin(a)*rr,base*.22,a*.3)}ripples=ripples.filter(r=>r.life<1);for(const r of ripples){ctx.beginPath();ctx.arc(r.x,r.y,8+r.life*80,0,Math.PI*2);ctx.strokeStyle=`rgba(245,243,206,${1-r.life})`;ctx.lineWidth=2;ctx.stroke();r.life+=.018}if(!paused)t+=.018;requestAnimationFrame(draw)}
 canvas.addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect();pointer={x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height}});
 canvas.addEventListener('pointerdown',e=>{const r=canvas.getBoundingClientRect();ripples.push({x:e.clientX-r.left,y:e.clientY-r.top,life:0})});
 const regen=document.getElementById('regenerateCanvas');if(regen)regen.addEventListener('click',()=>{seed=(seed+1)%palette.length;ripples=[];t+=.8});
 const toggle=document.getElementById('toggleCanvas');if(toggle){toggle.addEventListener('click',()=>{paused=!paused;toggle.textContent=paused?'Play motion':'Pause motion';toggle.setAttribute('aria-pressed',String(paused))});if(reduced){toggle.textContent='Play motion';toggle.setAttribute('aria-pressed','true')}}
 new ResizeObserver(resize).observe(canvas);resize();draw();
})();
