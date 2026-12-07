async function fileExists(path){try{const r=await fetch(path,{method:'HEAD',cache:'no-store'});return r.ok}catch(_){return false}}
(async()=>{
  for(const button of document.querySelectorAll('.image-open[data-image-src]')){
    const path=button.dataset.imageSrc;const img=button.querySelector('img');
    if(await fileExists(path)){img.src=path;img.alt=button.dataset.imageTitle||'Portfolio project image';button.hidden=false;const ph=button.parentElement.querySelector('.media-placeholder');if(ph)ph.hidden=true;}
  }
  for(const el of document.querySelectorAll('[data-media-src]')){
    const path=el.dataset.mediaSrc;
    if(await fileExists(path)){el.src=path;el.hidden=false;const ph=el.parentElement.querySelector('.media-placeholder');if(ph)ph.hidden=true;}
  }
  const model=document.getElementById('portfolioModel');
  if(model){const path=model.dataset.modelSrc;if(await fileExists(path)){model.src=path;model.hidden=false;const ph=document.getElementById('modelPlaceholder');if(ph)ph.hidden=true;}}
})();
const dlg=document.getElementById('imageDialog');const dlgImg=document.getElementById('dialogImage');const dlgTitle=document.getElementById('dialogTitle');const dlgClose=document.getElementById('dialogClose');
document.querySelectorAll('.image-open').forEach(btn=>btn.addEventListener('click',()=>{dlgImg.src=btn.dataset.imageSrc;dlgImg.alt=btn.dataset.imageTitle||'Portfolio image';dlgTitle.textContent=btn.dataset.imageTitle||'Project image';dlg.showModal()}));
if(dlgClose)dlgClose.addEventListener('click',()=>dlg.close());
if(dlg)dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
