const toggle=document.getElementById('menuToggle');
const menu=document.getElementById('mobileMenu');
const close=document.getElementById('menuClose');
function setMenu(open){if(!menu||!toggle)return;menu.classList.toggle('open',open);menu.setAttribute('aria-hidden',String(!open));toggle.setAttribute('aria-expanded',String(open));document.body.style.overflow=open?'hidden':'';if(open&&close)close.focus();else toggle.focus();}
if(toggle)toggle.addEventListener('click',()=>setMenu(true));
if(close)close.addEventListener('click',()=>setMenu(false));
if(menu)menu.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>setMenu(false)));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu?.classList.contains('open'))setMenu(false)});
