(() => {
  const menu = document.querySelector('.site-menu');
  const openBtn = document.querySelector('.menu-toggle');
  const closeBtn = document.querySelector('.menu-close');
  const setMenu = (open) => {
    menu.classList.toggle('open', open);
    menu.setAttribute('aria-hidden', String(!open));
    openBtn.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
  };
  openBtn.addEventListener('click', () => setMenu(true));
  closeBtn.addEventListener('click', () => setMenu(false));
  menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

  document.querySelectorAll('a[href$=".html"]').forEach(link => {
    link.addEventListener('click', e => {
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin) return;
      e.preventDefault();
      const overlay = document.querySelector('.page-transition');
      overlay.classList.add('active');
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      setTimeout(() => location.href = url.href, reduced ? 0 : 330);
    });
  });

  const canvas = document.getElementById('flower-canvas');
  const ctx = canvas.getContext('2d');
  const garden = canvas.parentElement;
  const count = document.getElementById('flower-number');
  const caption = document.getElementById('flower-caption');
  const reset = document.getElementById('reset-garden');
  const prefersReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const names = ['Daisy','Bloom','Star Flower','Layered Bloom','Sunflower','Wildflower'];
  const flowers = [];
  let width = 0, height = 0, dpr = 1, frame = 0, pointer = {x:-1000,y:-1000};

  function resize() {
    const rect = garden.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2);
    width = rect.width; height = rect.height;
    canvas.width = Math.round(width*dpr); canvas.height = Math.round(height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    draw();
  }
  function petalPath(type, r) {
    ctx.beginPath();
    if (type === 2) {
      for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2, rr=i%2? r*.48:r; const x=Math.cos(a)*rr,y=Math.sin(a)*rr; i?ctx.lineTo(x,y):ctx.moveTo(x,y);}
      ctx.closePath();
    } else if (type === 3) {
      ctx.ellipse(0,-r*.52,r*.42,r*.62,0,0,Math.PI*2);
    } else {
      ctx.ellipse(0,-r*.58,r*(type===1?.31:.36),r*(type===1?.54:.65),0,0,Math.PI*2);
    }
  }
  function drawFlower(f, now) {
    const age = prefersReduced ? 1 : Math.min(1,(now-f.born)/500);
    const scale = .15 + .85*age;
    const sway = prefersReduced ? 0 : Math.sin(now/900+f.seed)*.045;
    ctx.save(); ctx.translate(f.x,f.y); ctx.rotate(f.rotation+sway); ctx.scale(scale,scale);
    const petalCount = f.type===2?10:(f.type===3?12:(f.type===4?16:8));
    const palette = f.type===0?['#f4ead7','#e9d7b8']:f.type===1?['#c77a75','#dca18c']:f.type===2?['#f3c85b','#e8a94b']:f.type===3?['#e9d8b9','#c5a879']:f.type===4?['#e7b54d','#e9d18a']:['#b8a879','#d9b9a0'];
    ctx.strokeStyle='#85835b';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,8);ctx.quadraticCurveTo(-5,30,Math.sin(f.seed)*12,65);ctx.stroke();
    ctx.fillStyle='#85835b';ctx.beginPath();ctx.ellipse(-9,39,11,5,-.5,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(9,51,10,5,.5,0,Math.PI*2);ctx.fill();
    for(let i=0;i<petalCount;i++){
      ctx.save();ctx.rotate(i*Math.PI*2/petalCount);
      ctx.fillStyle=palette[i%palette.length];petalPath(f.type,f.size);ctx.fill();ctx.strokeStyle='rgba(91,31,43,.12)';ctx.lineWidth=1;ctx.stroke();ctx.restore();
    }
    ctx.fillStyle=f.type===2?'#8b5937':'#d6a94e';ctx.beginPath();ctx.arc(0,0,f.size*.22,0,Math.PI*2);ctx.fill();
    if(f.type===3){ctx.strokeStyle='#9d7955';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,f.size*.3,0,Math.PI*2);ctx.stroke();}
    ctx.restore();
  }
  function draw(now=performance.now()) {
    ctx.clearRect(0,0,width,height);
    flowers.forEach(f=>drawFlower(f,now));
    if(!prefersReduced && flowers.length) frame=requestAnimationFrame(draw);
  }
  function addFlower(x,y) {
    const i=flowers.length, type=i%names.length;
    flowers.push({x,y,type,size:23+(i%3)*4,rotation:(Math.random()-.5)*.35,seed:Math.random()*10,born:performance.now()});
    count.textContent=String(flowers.length).padStart(2,'0');
    caption.textContent=names[type]+' — bloom '+String(flowers.length).padStart(2,'0');
    if(frame)cancelAnimationFrame(frame);
    draw();
  }
  canvas.addEventListener('pointerdown',e=>{
    const r=canvas.getBoundingClientRect(); addFlower(e.clientX-r.left,e.clientY-r.top);
  });
  canvas.addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect();pointer={x:e.clientX-r.left,y:e.clientY-r.top};});
  reset.addEventListener('click',()=>{flowers.length=0;count.textContent='00';caption.textContent='Waiting for the first bloom…';draw();});
  new ResizeObserver(resize).observe(garden);
  resize();
})();
