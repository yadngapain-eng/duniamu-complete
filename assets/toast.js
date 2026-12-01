(function(){
  var css='.toast-wrap{position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:99999;display:flex;flex-direction:column;gap:8px;pointer-events:none}'
  +'.toast{background:#111;color:#fff;padding:12px 18px;border-radius:10px;font-size:.9rem;font-weight:600;box-shadow:0 6px 20px rgba(0,0,0,.25);opacity:0;transform:translateY(-10px);transition:.25s;pointer-events:auto;max-width:90vw}'
  +'.toast.show{opacity:1;transform:translateY(0)}.toast.ok{background:#10b981}.toast.err{background:#ef4444}.toast.info{background:#3b82f6}.toast.warn{background:#f59e0b}';
  var s=document.createElement('style');s.textContent=css;document.head.appendChild(s);
  var w=document.createElement('div');w.className='toast-wrap';
  document.addEventListener('DOMContentLoaded',function(){document.body.appendChild(w);});
  function show(m,t,ms){t=t||'info';ms=ms||3000;var e=document.createElement('div');e.className='toast '+t;e.textContent=m;w.appendChild(e);requestAnimationFrame(function(){e.classList.add('show');});setTimeout(function(){e.classList.remove('show');setTimeout(function(){e.remove();},300);},ms);}
  window.Toast={ok:function(m,ms){show(m,'ok',ms);},err:function(m,ms){show(m,'err',ms);},info:function(m,ms){show(m,'info',ms);},warn:function(m,ms){show(m,'warn',ms);},confirm:function(m){return Promise.resolve(confirm(m));}};
})();