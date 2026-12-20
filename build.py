# Vytvoří index.html pro GitHub Pages z jediného zdroje hry: android/app/src/main/assets/index.html
# Spuštění odkudkoli: python3 build.py
import os
ROOT=os.path.dirname(os.path.abspath(__file__))
SRC=os.path.join(ROOT,'android','app','src','main','assets','index.html')
s=open(SRC,encoding='utf-8').read()
s=s.replace('<title>Hra Had</title>','<title>Caterpillar</title>',1)
head=('<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">'
 '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="Caterpillar">'
 '<meta name="theme-color" content="#14102e"><link rel="apple-touch-icon" href="icon-180.png"><link rel="icon" href="icon-192.png"><link rel="manifest" href="manifest.json">')
s=s.replace('<meta charset=utf8>','<meta charset=utf8>'+head,1)
inst='''<div id="instBar" hidden style="position:fixed;left:8px;right:8px;top:calc(8px + env(safe-area-inset-top,0px));z-index:9999;display:flex;gap:8px;align-items:center;justify-content:center;padding:10px 12px;border-radius:14px;background:#1b1640;border:2px solid #3de8ff;box-shadow:0 0 18px #3de8ff88;color:#fff;font:600 15px -apple-system,Arial,sans-serif;text-align:center"><span id="instTx"></span><button id="instGo" hidden style="padding:9px 14px;border-radius:10px;border:0;background:linear-gradient(#ff7ad9,#e0309f);color:#fff;font:700 15px inherit">📲 Nainstalovat hru</button><button id="instX" aria-label="Zavřít" style="border:0;background:none;color:#aaa;font-size:20px">✕</button></div>
<script>(function(){if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(function(){});
var standalone=matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches||navigator.standalone;if(standalone)return;
var bar=document.getElementById('instBar'),tx=document.getElementById('instTx'),go=document.getElementById('instGo'),ev=null,want=false,B=document.body;
function closed(){try{return !!sessionStorage.instX}catch(e){return false}}
function upd(){var on=want&&!closed()&&!B.classList.contains('ingame');bar.hidden=!on;bar.style.display=on?'flex':'none';}
document.getElementById('instX').onclick=function(){try{sessionStorage.instX=1}catch(e){}want=false;upd();};
function show(){want=true;upd();}
new MutationObserver(upd).observe(B,{attributes:true,attributeFilter:['class']});
addEventListener('beforeinstallprompt',function(e){e.preventDefault();ev=e;tx.textContent='';go.hidden=false;show();});
go.onclick=function(){if(!ev)return;ev.prompt();ev.userChoice.then(function(){want=false;upd();ev=null;});};
addEventListener('appinstalled',function(){want=false;upd();});
var android=/Android/.test(navigator.userAgent);
if(android)setTimeout(function(){if(ev)return;var u='intent://'+location.host+location.pathname+'#Intent;scheme=https;package=com.android.chrome;end';go.hidden=false;tx.textContent='';go.onclick=function(){location.href=u;};show();},2500);
var ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
if(ios){tx.innerHTML='Hru si dej na plochu: dole klepni na <b>Sdílet</b> <span style="font-size:18px">⬆️</span> a pak <b>Přidat na plochu</b>';show();}
})();</script>'''
s=s.replace('</body>',inst+'</body>',1) if '</body>' in s else s+inst
open(os.path.join(ROOT,'index.html'),'w',encoding='utf-8').write(s)
