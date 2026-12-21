// Kontrola proti regresím. Spuštění: NODE_PATH=$(npm root -g) node tests/regrese.js [cesta/k/index.html]
const {chromium}=require('playwright'), fs=require('fs'), path=require('path'), os=require('os');
const src=path.resolve(process.argv[2]||path.join(__dirname,'..','android/app/src/main/assets/index.html'));
let h=fs.readFileSync(src,'utf8');
const hook="window.__T={st:()=>({state,NX,NY,CELL,level,len:snake.length,head:snake[0],dir,q:queue.slice()}),die:w=>die(w),over:()=>over('Konec hry','Test'),coins:v=>{silver=v;updCoins()},lvl:()=>{prog=goal();levelUp()},turn:d=>turn(d),pause:()=>togglePause&&togglePause(),x:s=>eval(s)};function die(why){";
if(!h.includes('function die(why){')) throw 'hook';
h=h.replace('function die(why){',hook);
const tmpT=path.join(os.tmpdir(),'cat-test-titul.html'); fs.writeFileSync(tmpT,h);
// ostatní kontroly běží bez úvodní obrazovky (ta má vlastní kontroly níže)
h=h.replace('</head>','<style>#title{display:none!important}</style></head>');
const tmp=path.join(os.tmpdir(),'cat-test.html'); fs.writeFileSync(tmp,h);
const SIZES=process.env.ONE?[[390,844,'iPhone'],[1280,720,'počítač']]:[[320,568,'iPhone SE'],[360,640,'malý Android'],[360,780,'Android'],[390,844,'iPhone'],[412,915,'velký Android'],[430,932,'iPhone Pro Max'],[1280,720,'počítač'],[1000,800,'počítač 2'],[768,1024,'iPad mini na výšku'],[1024,768,'iPad mini na šířku'],[820,1180,'iPad na výšku'],[1180,820,'iPad na šířku'],[800,1280,'Android tablet na výšku'],[1280,800,'Android tablet na šířku']];
const res=[];
const bi=(fs.readFileSync(src,'utf8').match(/function bigItem[^\n]*/)||[''])[0];
res.push({sz:'zdroj',name:'iPhone (iOS 16): kód hry není v holém bloku { } (Safari pak nenajde proměnné)',pass:!/<script>\s*\{\s*\n/.test(fs.readFileSync(src,'utf8')),info:''});
res.push({sz:'zdroj',name:'Délka kol 24,24,26,24,25,25,28,28,31,31',pass:/const GOALS=\[24,24,26,24,25,25,28,28,31,31\]/.test(fs.readFileSync(src,'utf8')),info:''});
res.push({sz:'zdroj',name:'Ubírání článků klesá kolo od kola',pass:/lossF=Math\.max\(\.1,\.5-\.05\*\(level-1\)\)/.test(fs.readFileSync(src,'utf8')),info:''});
res.push({sz:'zdroj',name:'Zvuky úvodu, kola a konce jsou ve hře',pass:/const SFX_SRC=\{intro:'[A-Za-z0-9+/]{1000}/.test(fs.readFileSync(src,'utf8'))&&/playSfx\('lvl'\)/.test(fs.readFileSync(src,'utf8'))&&/playSfx\('over'\)/.test(fs.readFileSync(src,'utf8')),info:''});
res.push({sz:'zdroj',name:'Texty bez barevného posunutého (glitch) stínu',pass:!/text-shadow:[^;}]*-?\dpx 0 0 #/.test(fs.readFileSync(src,'utf8')),info:''});
res.push({sz:'zdroj',name:'Ikony z Magnificu (šnek, jablko, zlaté, malina, ostružiny, borůvky, brusinky) se používají, s náhradou',pass:(()=>{const t=fs.readFileSync(src,'utf8');return ['snek','jablko','zlate','malina','ostruziny','boruvky','brusinky'].every(k=>new RegExp(k+":'data:image/webp;base64,").test(t))&&/function nbDraw\(k,x,y,r,fb\)/.test(t)&&/function drawApple\(x,y,r\)\{ nbDraw\('jablko'/.test(t)})(),info:''});
res.push({sz:'zdroj',name:'Ozdoby na článcích hadů zapnuté',pass:/let EXTRAS_ON=true/.test(fs.readFileSync(src,'utf8')),info:''});
res.push({sz:'zdroj',name:'Ikony bez koleček (bílých/černých podkladů)',pass:bi&&!/ctx\.arc\(/.test(bi),info:''}); const ok=(sz,name,pass,info='')=>res.push({sz,name,pass:!!pass,info});
(async()=>{const b=await chromium.launch();
for(const [w,hh,lab] of SIZES){ const ph=w<=600, mob=ph||/iPad|tablet/.test(lab), sz=`${lab} ${w}×${hh}`;
  const c=await b.newContext({viewport:{width:w,height:hh},isMobile:mob,hasTouch:mob}); const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+tmp); await p.waitForTimeout(500);
  const fits=async(tag)=>{ const r=await p.evaluate(()=>{const cv=document.getElementById('c').getBoundingClientRect(), d=document.documentElement; return {sh:d.scrollHeight,sw:d.scrollWidth,ih:innerHeight,iw:innerWidth,cvB:cv.bottom,cvR:cv.right}}); ok(sz,'Hra se vejde na displej ('+tag+')', (mob?r.sh<=r.ih+1:true)&&r.sw<=r.iw+1&&r.cvB<=r.ih+1, JSON.stringify(r)); };
  await fits('úvod');
  await p.evaluate(()=>document.querySelector('#playBtn')?.click()); await p.waitForTimeout(200);
  if(mob) await p.locator('.pad [data-d=right]').tap(); else await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(500); let s=await p.evaluate(()=>__T.st());
  ok(sz,'Hra se rozjede šipkou', s.state==='play', s.state);
  await fits('hraní');
  if(mob){
    ok(sz,'Políčka dost velká', (ph?s.NX===13:true)&&s.CELL>=20, `NX=${s.NX} CELL=${s.CELL} NY=${s.NY}`);
    const pad=await p.evaluate(()=>{const g=q=>document.querySelector('.pad '+q).getBoundingClientRect();return {u:g('[data-d=up]'),d:g('[data-d=down]'),l:g('[data-d=left]'),r:g('[data-d=right]'),p:g('#pause'),ih:innerHeight,cv:document.getElementById('c').getBoundingClientRect()}});
    const A=[pad.u,pad.d,pad.l,pad.r], eq=A.every(x=>Math.abs(x.width-pad.u.width)<2&&Math.abs(x.height-pad.u.height)<2);
    ok(sz,'Všechna 4 tlačítka šipek stejně velká', eq, A.map(x=>Math.round(x.width)+'×'+Math.round(x.height)).join(' '));
    const cU=pad.u.x+pad.u.width/2, cCv=pad.cv.x+pad.cv.width/2;
    ok(sz,'Ovládání vycentrované', Math.abs((cU-(pad.l.x+pad.l.width/2))-((pad.r.x+pad.r.width/2)-cU))<2&&Math.abs(cU-cCv)<6, `střed ${Math.round(cU)} vs pole ${Math.round(cCv)}`);
    ok(sz,'Doleva/doprava mezi nahoru a dolů', pad.l.top>pad.u.top&&pad.l.bottom<pad.d.bottom&&Math.abs(pad.l.top-pad.r.top)<1);
    ok(sz,'Pauza vpravo mimo střed', pad.p.left>=pad.r.left);
    ok(sz,'Ovládání celé na displeji', Math.max(...A.map(x=>x.bottom),pad.p.bottom)<=pad.ih+1);
    const st=await p.evaluate(()=>{const b=document.querySelector('.pad [data-d=up]'), cs=getComputedStyle(b); return {th:cs.webkitTapHighlightColor, br:parseFloat(cs.borderTopLeftRadius)}});
    ok(sz,'Bez hranatého modrého zvýraznění při stisku', /rgba\(0, 0, 0, 0\)|transparent/.test(st.th)&&st.br>0, JSON.stringify(st));
    ok(sz,'Pauza jen ikonou (bez slova)', (await p.evaluate(()=>document.querySelector('#pause').innerText.trim()))==='');
  }
  const hud=await p.evaluate(()=>{const xs=[...document.querySelectorAll('.hud > span:not([hidden]):not(#status)')].filter(e=>e.offsetParent).map(e=>Math.round(e.getBoundingClientRect().top)); return {tops:[...new Set(xs)], st:getComputedStyle(document.getElementById('status')).display}});
  ok(sz,'Horní lišta na jednom řádku', Math.max(...hud.tops)-Math.min(...hud.tops)<12, hud.tops.join(','));
  ok(sz,'Našeptávač vypnutý', hud.st==='none');
  // pauza
  if(mob) await p.locator('#pause').tap(); else await p.keyboard.press('Space'); await p.waitForTimeout(200);
  let m=await p.evaluate(()=>({st:__T.st().state,full:document.getElementById('msg').classList.contains('full'),hid:document.getElementById('msg').hidden}));
  ok(sz,'Pauza = malé okénko', m.st==='pause'&&!m.full&&!m.hid, JSON.stringify(m));
  if(mob) await p.locator('.pad [data-d=up]').tap(); else await p.keyboard.press('ArrowUp'); await p.waitForTimeout(250);
  ok(sz,'Po pauze hra pokračuje šipkou', (await p.evaluate(()=>__T.st().state))==='play');
  // konec kola
  await p.evaluate(()=>__T.lvl()); await p.waitForTimeout(4500);
  s=await p.evaluate(()=>__T.st()); ok(sz,'Kolo 2 po splnění cíle', s.level===2, 'kolo '+s.level+' '+s.state);
  await fits('po kole');
  const before=s.head, nd=(s.dir==='left'||s.dir==='right')?'up':'left', ND={up:'ArrowUp',left:'ArrowLeft'};
  if(mob) await p.locator('.pad [data-d='+nd+']').tap(); else await p.keyboard.press(ND[nd]); await p.waitForTimeout(600);
  s=await p.evaluate(()=>__T.st()); ok(sz,'Po kole šipky fungují a had jede', s.state==='play'&&(s.head.x!==before.x||s.head.y!==before.y), s.state);
  // oživení
  await p.evaluate(()=>{__T.coins(20);__T.die('Narazil jsi')}); await p.waitForTimeout(200);
  m=await p.evaluate(()=>{const r=document.getElementById('msg').getBoundingClientRect(), c=document.getElementById('c').getBoundingClientRect(), bx=document.getElementById('msgBox'); return {full:document.getElementById('msg').classList.contains('full'),cov:r.width>=c.width-1&&r.height>=c.height-1,over:bx.scrollHeight<=bx.clientHeight+1}});
  ok(sz,'Oživení přes celé pole', m.full&&m.cov, JSON.stringify(m));
  ok(sz,'Obsah oživení se vejde', m.over);
  await fits('oživení');
  await p.evaluate(()=>document.getElementById('paySilver')?.click()); await p.waitForTimeout(150);
  if(mob) await p.locator('.pad [data-d=up]').tap({force:true}).catch(()=>{}); await p.evaluate(()=>{for(const d of ['up','down','left','right'])__T.turn(d)}); await p.waitForTimeout(300);
  ok(sz,'Po oživení hra pokračuje', (await p.evaluate(()=>__T.st().state))==='play');
  // konec hry
  await p.evaluate(()=>{__T.coins(0);__T.die('Narazil jsi')}); await p.waitForTimeout(200);
  m=await p.evaluate(()=>({full:document.getElementById('msg').classList.contains('full'),st:__T.st().state}));
  ok(sz,'Konec hry přes celé pole', m.full&&m.st==='over', JSON.stringify(m));
  await fits('konec');
  if(ph){ // zobrazení/skrytí systémových lišt během hry
    await p.evaluate(()=>document.querySelector('.replayBtn')?.click()); await p.waitForTimeout(150);
    await p.locator('.pad [data-d=right]').tap(); await p.waitForTimeout(200);
    await p.setViewportSize({width:w,height:hh-60}); await p.waitForTimeout(400); await fits('lišty telefonu se objeví');
    await p.setViewportSize({width:w,height:hh}); await p.waitForTimeout(400); await fits('lišty zmizí');
  }
  ok(sz,'Žádné chyby ve hře', errs.length===0, errs.join(' | '));
  await c.close(); }
// starý iPhone X (iOS 15, bez roundRect) spuštěný z plochy, výška se změří pozdě
{ const c=await b.newContext({viewport:{width:375,height:812},isMobile:true,hasTouch:true}); const p=await c.newPage(); const e=[]; p.on('pageerror',x=>e.push(x.message));
  await p.addInitScript(()=>{delete CanvasRenderingContext2D.prototype.roundRect;Object.defineProperty(navigator,'standalone',{get:()=>true});const t0=Date.now();Object.defineProperty(window,'innerHeight',{get:()=>Date.now()-t0<300?400:812});Object.defineProperty(visualViewport,'height',{get:()=>Date.now()-t0<300?400:812});});
  await p.goto('file://'+tmp); await p.waitForTimeout(2500); await p.evaluate(()=>document.querySelector('#playBtn')?.click()); await p.waitForTimeout(200);
  await p.locator('.pad [data-d=up]').tap(); await p.waitForTimeout(500);
  const r=await p.evaluate(()=>({st:__T.st().state,h:document.getElementById('c').getBoundingClientRect().height,pb:document.querySelector('.pad').getBoundingClientRect().bottom}));
  ok('iPhone X z plochy','Starý iPhone (iOS 15) z plochy: hra jde spustit', e.length===0&&r.st==='play', e.join('|')+' '+r.st);
  ok('iPhone X z plochy','Starý iPhone z plochy: hra vyplní celou výšku', r.h>400&&r.pb>812-120&&r.pb<=812, JSON.stringify(r)); await c.close(); }
// neškodná hláška "Script error." (iOS) se hráči neukazuje
{ const c=await b.newContext(); const p=await c.newPage(); await p.goto('file://'+tmp); await p.waitForTimeout(300);
  const r=await p.evaluate(()=>{window.onerror('Script error.','',0,0);return !document.getElementById('errBox')});
  ok('chybové hlášky','Neškodná hláška „Script error.“ se nezobrazí', r); await c.close(); }
// červené X: na úvodu vrátí na začátek bez rozlučkové stránky (web zavřít nejde), během hry ukončí hru
{ const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}); const p=await c.newPage(); await p.goto('file://'+tmp); await p.waitForTimeout(400);
  await p.evaluate(()=>document.getElementById('intro')?.remove()); await p.locator('#quitBtn').tap(); await p.waitForTimeout(400);
  const r1=await p.evaluate(()=>!document.querySelector('.bye')&&__T.st().state==='ready');
  await p.evaluate(()=>document.querySelector('#playBtn')?.click()); await p.locator('.pad [data-d=up]').tap(); await p.waitForTimeout(300);
  await p.locator('#quitBtn').tap(); await p.waitForTimeout(300); const r3=await p.evaluate(()=>__T.st().state==='over');
  ok('červené X','Červené X na úvodu: žádná rozlučková stránka, hra připravená na začátku', r1); ok('červené X','Červené X během hry hru ukončí', r3); await c.close(); }
// nástup hry zmizí a nepřekáží
{ const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}); const p=await c.newPage(); await p.goto('file://'+tmp); await p.waitForTimeout(4000);
  ok('nástup','Úvodní animace sama zmizí', await p.evaluate(()=>!document.getElementById('intro'))); await c.close(); }
// ikona z plochy musí otevřít hru, ne návod
for(const g of ['iphone.html','android.html']){ const c=await b.newContext({viewport:{width:390,height:844},isMobile:true}); const p=await c.newPage();
  await p.addInitScript(()=>{Object.defineProperty(navigator,'standalone',{get:()=>true})});
  await p.goto('file://'+path.join(__dirname,'..',g)).catch(()=>{}); await p.waitForTimeout(500);
  const u=p.url(); ok('ikona z plochy',`${g}: ikona na ploše spustí hru`, /\/(index\.html)?$/.test(u)&&!u.includes(g), u); await c.close(); }

// --- kontroly z posudku v37 ---
{ const SRCT=fs.readFileSync(src,'utf8'), ROOT=path.join(__dirname,'..');
  ok('zdroj','Sestavení: build.py bez absolutních cest do složek autora', !/\/home\//.test(fs.readFileSync(path.join(ROOT,'build.py'),'utf8')));
  const sw=fs.readFileSync(path.join(ROOT,'sw.js'),'utf8');
  ok('zdroj','Offline: service worker uloží úvodní stránku už při instalaci', /addEventListener\('install'[^\n]*addAll/.test(sw)&&/'\.\/'/.test(sw));
  ok('zdroj','Offline: maže jen vlastní staré cache (prefix caterpillar-)', /startsWith\(P\)/.test(sw));
  const web=fs.readFileSync(path.join(ROOT,'index.html'),'utf8'), iR=web.indexOf("serviceWorker.register"), iS=web.indexOf("if(standalone)return");
  ok('zdroj','Offline: service worker se registruje i při spuštění z ikony', iR>0&&iS>0&&iR<iS);
  ok('zdroj','Návod Android bez výzvy k obejití Play Protect', !/Přesto nainstalovat/.test(fs.readFileSync(path.join(ROOT,'android.html'),'utf8')));
  const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}); const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+tmp); await p.waitForTimeout(500);
  // oživení: tunel s výstupem do těla není bezpečný směr
  const r=await p.evaluate(()=>__T.x(`rocks=[];enemies=[];wrap=0;tunnels=[{x:6,y:5},{x:4,y:6}];const sn=[{x:5,y:5},{x:4,y:5},{x:3,y:5},{x:3,y:6},{x:4,y:6},{x:5,y:6},{x:6,y:6}];const d=safeDirs(sn,'right');tunnels=[];d`));
  ok('oživení','Oživení: nenabídne směr do tunelu, jehož výstup blokuje tělo', !r.includes('right'), r.join(','));
  const r2=await p.evaluate(()=>__T.x(`rocks=[];enemies=[];wrap=0;tunnels=[{x:6,y:5},{x:8,y:2}];const sn=[{x:5,y:5},{x:4,y:5},{x:3,y:5}];const d=safeDirs(sn,'right');tunnels=[];d`));
  ok('oživení','Oživení: volný tunel zůstává bezpečný směr', r2.includes('right'), r2.join(','));
  // nové kolo: pokyny během svlékání se zahodí
  await p.evaluate(()=>document.querySelector('#playBtn')?.click()); await p.waitForTimeout(200);
  await p.locator('.pad [data-d=right]').tap(); await p.waitForTimeout(400);
  await p.evaluate(()=>{__T.x('snake=snake.concat(Array.from({length:10},()=>({x:snake[snake.length-1].x,y:snake[snake.length-1].y})))');__T.lvl();}); await p.waitForTimeout(250);
  const sh=await p.evaluate(()=>{__T.turn('down');__T.turn('left');return __T.st()});
  ok('nové kolo','Nové kolo: během svlékání se směry nepřijímají', sh.state==='shed'&&sh.q.length===0, sh.state+' q='+sh.q.join(','));
  await p.waitForTimeout(4500); let s=await p.evaluate(()=>__T.st());
  ok('nové kolo','Nové kolo: fronta pokynů je před startem prázdná', s.level===2&&s.state==='pause'&&s.q.length===0, s.state+' q='+s.q.join(','));
  const d0=s.dir, nd=(d0==='left'||d0==='right')?'up':'left';
  await p.locator('.pad [data-d='+nd+']').tap(); await p.waitForTimeout(700); s=await p.evaluate(()=>__T.st());
  ok('nové kolo','Nové kolo: rozjezd určí první nová volba hráče', s.dir===nd, 'směr '+s.dir);
  // legenda a top 10 během hry na mobilu
  for(const [btn,sel,name] of [['#legBtn','#legend','Legenda'],['#topBtn','.top10','Top 10']]){
    const vis=await p.evaluate(([btn,sel])=>{document.querySelector(btn).click(); const e=document.querySelector(sel), r=e.getBoundingClientRect(); return {d:getComputedStyle(e).display,h:r.height,st:__T.st().state}},[btn,sel]);
    ok('menu',name+': během mobilní hry se zobrazí a hra stojí', vis.d!=='none'&&vis.h>50&&vis.st!=='play', JSON.stringify(vis));
    await p.evaluate(([btn,sel])=>{document.querySelector(btn).click();},[btn,sel]); await p.waitForTimeout(100);
    const cl=await p.evaluate(sel=>getComputedStyle(document.querySelector(sel)).display,sel);
    ok('menu',name+': jde zavřít', cl==='none', cl);
  }
  ok('menu','Bez chyb na stránce (kontroly z posudku)', !errs.length, errs.join(' | '));
  await c.close();

  // po zapsání jména do Top 10 se hned ukáže tabulka a pod ní tlačítka
  for(const [w,hh,m] of [[320,568,1],[390,844,1],[768,1024,1],[1280,720,0]]){
    const c=await b.newContext({viewport:{width:w,height:hh},isMobile:!!m,hasTouch:!!m}); const p=await c.newPage();
    await p.goto('file://'+tmp); await p.waitForTimeout(500);
    await p.evaluate(()=>__T.x("top=Array.from({length:9},(_,i)=>({n:'Hráč '+(i+1),s:90-i*9,m:3,r:4,o:0,k:'x',d:'1. 1.',t:i}));score=50;over('Konec hry','Test')")); await p.waitForTimeout(400);
    await p.fill('#nameIn','Test'); await p.click('#nameForm button'); await p.waitForTimeout(500);
    const r=await p.evaluate(()=>{const M=document.getElementById('msgBox'),bx=M.getBoundingClientRect(),nw=M.querySelector('tr.new'),mt=M.querySelector('.mtop');const nr=nw&&nw.getBoundingClientRect(),mr=mt&&mt.getBoundingClientRect();
      return {empty:M.querySelectorAll('tbody tr.empty').length,rows:M.querySelectorAll('tbody tr').length,newVis:!!nr&&nr.top>=mr.top-1&&nr.bottom<=mr.bottom+1,btns:[...M.querySelectorAll('.btns button')].every(x=>{const q=x.getBoundingClientRect();return q.bottom<=Math.min(innerHeight,bx.bottom)+1&&q.top>=bx.top}),order:mt&&M.querySelector('.btns')&&mr.bottom<=M.querySelector('.btns').getBoundingClientRect().top+1}});
    ok(`${w}×${hh}`,'Po zapsání do Top 10 hned tabulka, nový zápis vidět, tlačítka pod ní', r.rows===10&&r.empty===0&&r.newVis&&r.btns&&r.order, JSON.stringify(r));
    await c.close(); }
  { const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}); const p=await c.newPage();
    await p.goto('file://'+tmp); await p.waitForTimeout(500);
    await p.evaluate(()=>__T.x("top=Array.from({length:2},(_,i)=>({n:'Hráč '+(i+1),s:90-i*9,m:3,r:4,o:0,k:'x',d:'1. 1.',t:i}));score=50;over('Konec hry','Test')")); await p.waitForTimeout(400);
    await p.fill('#nameIn','Test'); await p.click('#nameForm button'); await p.waitForTimeout(500);
    const r=await p.evaluate(()=>({m:[...document.querySelectorAll('#msgBox tbody tr')].map(t=>t.className).join(','),t:document.querySelectorAll('#tbody tr.empty').length,tr:document.querySelectorAll('#tbody tr').length}));
    ok('Top 10','Top 10 má vždy 10 řádků, volná místa s pomlčkou', r.m.split(',').length===10&&r.m.split(',').filter(x=>x==='empty').length===7&&r.t===7&&r.tr===10, JSON.stringify(r)); await c.close(); }
  for(const [w,hh,m] of [[390,844,1],[1280,720,0]]){ const c=await b.newContext({viewport:{width:w,height:hh},isMobile:!!m,hasTouch:!!m}); const p=await c.newPage();
    await p.goto('file://'+tmp); await p.waitForTimeout(500);
    await p.evaluate(()=>__T.x("top=[];score=0;over('Konec hry','Test')")); await p.waitForTimeout(400);
    await p.click('#msgBox .endBtn'); await p.waitForTimeout(500);
    const r=await p.evaluate(()=>({bye:!!document.querySelector('.bye'),st:__T.st().state,top:document.querySelector('.top10').classList.contains('open')}));
    ok(`${w}×${hh}`,'Ukončit hru po konci: bez rozlučkové stránky a bez tabulky, zpět na začátek', !r.bye&&!r.top&&r.st==='ready', JSON.stringify(r)); await c.close(); }
  if(/class="mm"/.test(h)) for(const [w,hh,m] of [[390,844,1],[360,640,1],[1280,720,0]]){ const c=await b.newContext({viewport:{width:w,height:hh},isMobile:!!m,hasTouch:!!m}); const p=await c.newPage();
    await p.goto('file://'+tmpT); await p.waitForTimeout(4300);
    const v=await p.evaluate(()=>{const T=document.getElementById('title'),L=document.getElementById('tlogo').getBoundingClientRect(),P=document.getElementById('tPlay').getBoundingClientRect();return {vis:getComputedStyle(T).display!=='none',inX:L.left>=-2&&L.right<=innerWidth+2,noOv:L.bottom<=P.top,play:P.bottom<=innerHeight}});
    ok(`${w}×${hh}`,'Úvodní obrazovka: logo i HRÁT celé vidět, nepřekrývají se', v.vis&&v.inX&&v.noOv&&v.play, JSON.stringify(v));
    await p.click('#tPlay',{force:true}); await p.waitForTimeout(500);
    const r=await p.evaluate(()=>({hid:getComputedStyle(document.getElementById('title')).display==='none',st:__T.st().state}));
    ok(`${w}×${hh}`,'Úvodní obrazovka: HRÁT ji schová a připraví hru', r.hid&&(r.st==='ready'||r.st==='play'), JSON.stringify(r));
    await p.evaluate(()=>__T.x("top=[];score=0;over('Konec hry','Test')")); await p.waitForTimeout(400);
    await p.click('#msgBox .endBtn'); await p.waitForTimeout(500);
    const q=await p.evaluate(()=>({vis:getComputedStyle(document.getElementById('title')).display!=='none',bye:!!document.querySelector('.bye')}));
    ok(`${w}×${hh}`,'Ukončit hru: na webu zpět na úvodní obrazovku, bez loučicí stránky', q.vis&&!q.bye, JSON.stringify(q)); await c.close(); }
  // instalační lišta na webu nesmí překrýt ovládání během hry
  for(const [w,hh] of [[320,568],[360,640],[375,667],[390,844],[412,915]]){
    const c=await b.newContext({viewport:{width:w,height:hh},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'}); const p=await c.newPage();
    await p.goto('file://'+path.join(ROOT,'index.html')); await p.waitForTimeout(400);
    await p.waitForTimeout(2800);
    if(await p.evaluate(()=>{const t=document.getElementById('title');return !!t&&getComputedStyle(t).display!=='none'})){
      const ib=await p.evaluate(()=>{const b=document.getElementById('instBar');if(!b||b.hidden)return 'skryta';const r=b.getBoundingClientRect(),t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return b.contains(t)?'navrchu':'zakryta'});
      ok(`web ${w}×${hh}`,'Web: instalační lišta není schovaná pod úvodní obrazovkou', ib!=='zakryta', ib);
      await p.click('#tPlay',{force:true}); await p.waitForTimeout(400); }
    const hit0=await p.evaluate(()=>{const e=document.querySelector('.pad [data-d=right]'),r=e.getBoundingClientRect(),t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return e===t||e.contains(t)});
    ok(`web ${w}×${hh}`,'Web: instalační lišta na startu nezakrývá šipky', hit0);
    await p.locator('.pad [data-d=right]').tap(); await p.waitForTimeout(3000);
    const st=await p.evaluate(()=>__T?1:0).catch(()=>0);
    const hit=await p.evaluate(()=>{const ids=['#pause','.pad [data-d=down]','.pad [data-d=up]','.pad [data-d=left]','.pad [data-d=right]'];return ids.map(q=>{const e=document.querySelector(q),r=e.getBoundingClientRect(),t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return e===t||e.contains(t)?'':q}).filter(Boolean)});
    ok(`web ${w}×${hh}`,'Web: instalační lišta během hry nepřekrývá pauzu ani šipky', !hit.length, hit.join(','));
    await c.close(); }
}
await b.close();
const bad=res.filter(r=>!r.pass), names=[...new Set(res.map(r=>r.name))];
let md='# Kontrola Caterpillar\n\n'+(bad.length?`❌ ${bad.length} z ${res.length} kontrol neprošlo\n\n`:`✅ Všech ${res.length} kontrol prošlo na ${SIZES.length} velikostech\n\n`);
md+='| Kontrola | Výsledek |\n|---|---|\n'+names.map(n=>{const r=res.filter(x=>x.name===n),f=r.filter(x=>!x.pass);return `| ${n} | ${f.length?'❌ '+f.map(x=>x.sz+(x.info?' ('+x.info+')':'')).join('; '):'✅ '+r.length+'×'}|`}).join('\n')+'\n';
const ver=(fs.readFileSync(src,'utf8').match(/verze \d+\.\d+\. \d+:\d+/)||['?'])[0]; md=md.replace('# Kontrola Caterpillar\n','# Kontrola Caterpillar ('+ver+')\n'); console.log(md); fs.writeFileSync(path.join(__dirname,'kontrola.md'),md); process.exit(bad.length?1:0);
})();
