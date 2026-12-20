// Kontrola proti regresím. Spuštění: NODE_PATH=$(npm root -g) node tests/regrese.js [cesta/k/index.html]
const {chromium}=require('playwright'), fs=require('fs'), path=require('path'), os=require('os');
const src=path.resolve(process.argv[2]||path.join(__dirname,'..','android/app/src/main/assets/index.html'));
let h=fs.readFileSync(src,'utf8');
const hook="window.__T={st:()=>({state,NX,NY,CELL,level,len:snake.length,head:snake[0],dir,q:queue.slice()}),die:w=>die(w),over:()=>over('Konec hry','Test'),coins:v=>{silver=v;updCoins()},lvl:()=>{prog=goal();levelUp()},turn:d=>turn(d),pause:()=>togglePause&&togglePause()};function die(why){";
if(!h.includes('function die(why){')) throw 'hook';
h=h.replace('function die(why){',hook);
const tmp=path.join(os.tmpdir(),'cat-test.html'); fs.writeFileSync(tmp,h);
const SIZES=process.env.ONE?[[390,844,'iPhone'],[1280,720,'počítač']]:[[320,568,'iPhone SE'],[360,640,'malý Android'],[360,780,'Android'],[390,844,'iPhone'],[412,915,'velký Android'],[430,932,'iPhone Pro Max'],[1280,720,'počítač'],[1000,800,'počítač 2'],[768,1024,'iPad mini na výšku'],[1024,768,'iPad mini na šířku'],[820,1180,'iPad na výšku'],[1180,820,'iPad na šířku'],[800,1280,'Android tablet na výšku'],[1280,800,'Android tablet na šířku']];
const res=[];
const bi=(fs.readFileSync(src,'utf8').match(/function bigItem[^\n]*/)||[''])[0];
res.push({sz:'zdroj',name:'iPhone (iOS 16): kód hry není v holém bloku { } (Safari pak nenajde proměnné)',pass:!/<script>\s*\{\s*\n/.test(fs.readFileSync(src,'utf8')),info:''});
res.push({sz:'zdroj',name:'Délka kol 24,24,26,24,25,25,28,28,31,31',pass:/const GOALS=\[24,24,26,24,25,25,28,28,31,31\]/.test(fs.readFileSync(src,'utf8')),info:''});
res.push({sz:'zdroj',name:'Ubírání článků klesá kolo od kola',pass:/lossF=Math\.max\(\.1,\.5-\.05\*\(level-1\)\)/.test(fs.readFileSync(src,'utf8')),info:''});
res.push({sz:'zdroj',name:'Zvuky úvodu, kola a konce jsou ve hře',pass:/const SFX_SRC=\{intro:'[A-Za-z0-9+/]{1000}/.test(fs.readFileSync(src,'utf8'))&&/playSfx\('lvl'\)/.test(fs.readFileSync(src,'utf8'))&&/playSfx\('over'\)/.test(fs.readFileSync(src,'utf8')),info:''});
res.push({sz:'zdroj',name:'Texty bez barevného posunutého (glitch) stínu',pass:!/text-shadow:[^;}]*-?\dpx 0 0 #/.test(fs.readFileSync(src,'utf8')),info:''});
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
// červené X: na úvodu ukáže rozloučení s funkčním „Hrát znovu“, během hry ukončí hru
{ const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}); const p=await c.newPage(); await p.goto('file://'+tmp); await p.waitForTimeout(400);
  await p.evaluate(()=>document.getElementById('intro')?.remove()); await p.locator('#quitBtn').tap(); await p.waitForTimeout(300);
  const r1=await p.evaluate(()=>!!document.querySelector('.bye button'));
  await p.locator('.bye button').tap().catch(()=>{}); await p.waitForTimeout(300);
  const r2=await p.evaluate(()=>!document.querySelector('.bye')&&document.getElementById('setup').classList.contains('open'));
  await p.evaluate(()=>document.querySelector('#playBtn')?.click()); await p.locator('.pad [data-d=up]').tap(); await p.waitForTimeout(300);
  await p.locator('#quitBtn').tap(); await p.waitForTimeout(300); const r3=await p.evaluate(()=>__T.st().state==='over');
  ok('červené X','Červené X na úvodu zobrazí rozloučení', r1); ok('červené X','„Hrát znovu“ z rozloučení vrátí do hry', r2); ok('červené X','Červené X během hry hru ukončí', r3); await c.close(); }
// nástup hry zmizí a nepřekáží
{ const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}); const p=await c.newPage(); await p.goto('file://'+tmp); await p.waitForTimeout(4000);
  ok('nástup','Úvodní animace sama zmizí', await p.evaluate(()=>!document.getElementById('intro'))); await c.close(); }
// ikona z plochy musí otevřít hru, ne návod
for(const g of ['iphone.html','android.html']){ const c=await b.newContext({viewport:{width:390,height:844},isMobile:true}); const p=await c.newPage();
  await p.addInitScript(()=>{Object.defineProperty(navigator,'standalone',{get:()=>true})});
  await p.goto('file://'+path.join(__dirname,'..',g)).catch(()=>{}); await p.waitForTimeout(500);
  const u=p.url(); ok('ikona z plochy',`${g}: ikona na ploše spustí hru`, /\/(index\.html)?$/.test(u)&&!u.includes(g), u); await c.close(); }
await b.close();
const bad=res.filter(r=>!r.pass), names=[...new Set(res.map(r=>r.name))];
let md='# Kontrola Caterpillar\n\n'+(bad.length?`❌ ${bad.length} z ${res.length} kontrol neprošlo\n\n`:`✅ Všech ${res.length} kontrol prošlo na ${SIZES.length} velikostech\n\n`);
md+='| Kontrola | Výsledek |\n|---|---|\n'+names.map(n=>{const r=res.filter(x=>x.name===n),f=r.filter(x=>!x.pass);return `| ${n} | ${f.length?'❌ '+f.map(x=>x.sz+(x.info?' ('+x.info+')':'')).join('; '):'✅ '+r.length+'×'}|`}).join('\n')+'\n';
console.log(md); fs.writeFileSync(path.join(os.tmpdir(),'kontrola.md'),md); process.exit(bad.length?1:0);
})();
