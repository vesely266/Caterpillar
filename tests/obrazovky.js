// Galerie všech obrazovek a oken: uloží snímek každé a ověří, že má nový vzhled (zlatý rámeček / fialové pozadí).
// Spuštění: NODE_PATH=$(npm root -g) node tests/obrazovky.js [výstupní složka]
const {chromium}=require('playwright'), fs=require('fs'), path=require('path'), os=require('os');
const src=path.join(__dirname,'..','android/app/src/main/assets/index.html');
const out=path.resolve(process.argv[2]||path.join(os.tmpdir(),'obrazovky')); fs.mkdirSync(out,{recursive:true});
let h=fs.readFileSync(src,'utf8').replace('function die(why){',"window.__X=s=>eval(s);function die(why){");
const tmp=path.join(os.tmpdir(),'obrazovky-test.html'); fs.writeFileSync(tmp,h);
const NEW=/htm.mm|class="mm"/.test(h);
const GOLD='rgb(255, 207, 74)';
// u každé obrazovky: jak ji otevřít, a který prvek musí mít nový styl
const S=[
 ['00-titul','',['#tPlay','#tTop','#tSet']],
 ['01-uvod','hideTitle()',['#shell','.screen','#msgBox .main']],
 ['02-menu',"hideTitle();document.getElementById('menuBtn').click()",['#menu','#menu button']],
 ['03-nastaveni-hada',"hideTitle();togSetup(true)",['#setup','#pv','#setup .main']],
 ['04-legenda',"hideTitle();togLeg(true)",['#legend']],
 ['05-top10',"hideTitle();top=Array.from({length:4},(_,i)=>({n:'Hráč '+(i+1),s:90-i*9,m:3,r:4,o:0,k:'Drak',d:'20. 12.',t:i}));renderTop();togTop(true)",['.top10']],
 ['06-hra','hideTitle();turn("up");setTimeout(()=>{stop();draw()},400)',['.pad [data-d=up]','.pad #pause','.hud']],
 ['07-pauza','hideTitle();turn("up");setTimeout(()=>togglePause(),300)',['#msgBox','#msgBox .main']],
 ['08-mezi-koly','hideTitle();turn("up");setTimeout(()=>{prog=goal();levelUp()},300)','canvas'],
 ['09-oziveni','hideTitle();turn("up");setTimeout(()=>{silver=5;gold=2;updCoins();die("Narazil jsi do zdi")},300)',['#msg','#msgBox .main']],
 ['10-zapis-jmena',"hideTitle();top=[];score=40;over('Konec hry','Narazil jsi do zdi. Skóre: 40')",['#msgBox .main','#nameIn']],
 ['11-top10-po-zapisu',"hideTitle();top=[];score=40;over('Konec hry','x');setTimeout(()=>{document.getElementById('nameIn').value='Tom';document.querySelector('#nameForm button').click()},200)",['#msgBox .main','#msgBox .mtop th']],
 ['12-konec-hry',"hideTitle();top=Array.from({length:10},(_,i)=>({n:'H'+i,s:900,m:0,r:1,o:0,k:'x',d:'1. 1.',t:i}));score=3;over('Konec hry','Narazil jsi do zdi. Skóre: 3')",['#msgBox .main','#msgBox .newBtn']],
 ['13-ukonceni',"top=Array.from({length:10},(_,i)=>({n:'H'+i,s:900,m:0,r:1,o:0,k:'x',d:'1. 1.',t:i}));renderTop();hideTitle();turn('up');setTimeout(()=>{over('Konec hry','x');setTimeout(()=>document.querySelector('#msgBox .endBtn').click(),300)},300)",['#tPlay']],
];
(async()=>{const b=await chromium.launch(); const bad=[];
for(const [name,act,checks] of S){
  const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}); const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+tmp); await p.waitForTimeout(3900);
  if(act) await p.evaluate(a=>__X(a),act); await p.waitForTimeout(name==='08-mezi-koly'?3000:name==='13-ukonceni'?1500:900);
  await p.screenshot({path:path.join(out,name+'.png')});
  if(checks==='canvas'&&NEW){ const px=await p.evaluate(()=>{const c=document.getElementById('c'),g=c.getContext('2d'),d=g.getImageData(0,0,c.width,c.height).data;let y=0,cy=0;for(let i=0;i<d.length;i+=16){const r=d[i],gg=d[i+1],b=d[i+2];if(r>200&&gg>150&&b<120)y++;if(r<120&&gg>180&&b>200)cy++;}return {y,cy}}); if(!(px.y>px.cy)) bad.push(name+': přechod kola má starý (tyrkysový) vzhled '+JSON.stringify(px)); }
  if(Array.isArray(checks)&&NEW) for(const sel of checks){
    const r=await p.evaluate(sel=>{const e=document.querySelector(sel); if(!e||!e.getClientRects().length) return {miss:1}; const cs=getComputedStyle(e); return {b:cs.borderTopColor+' '+cs.borderBottomColor, bg:cs.backgroundImage+' '+cs.backgroundColor, sh:cs.boxShadow}},sel);
    const okk=!r.miss&&(/255, 207, 74|255, 213, 74|255, 238, 170/.test(r.b+r.sh)||/(106, 47, 208|90, 34, 184|138, 74, 232|74, 31, 168|61, 26, 154|122, 58, 224|42, 20, 120)/.test(r.bg));
    if(!okk) bad.push(`${name}: ${sel} ${r.miss?'chybí':'má starý vzhled'}`);
  }
  if(NEW&&(name==='00-titul'||name==='13-ukonceni')){ const t=await p.evaluate(()=>{const T=document.getElementById('title'),L=document.getElementById('tlogo'),cs=getComputedStyle(T);
      const r=L.getBoundingClientRect(),pb=document.getElementById('tPlay').getBoundingClientRect();
      return {vis:cs.display!=='none',bgimg:/data:image\/webp/.test(cs.backgroundImage),logo:L.tagName==='IMG'&&L.complete&&L.naturalWidth>100,lw:r.width,lx:r.left,lr:r.right,vw:innerWidth,fruit:[...T.querySelectorAll('img.tfruit')].filter(i=>i.complete&&i.naturalWidth>20).length,anim:getComputedStyle(L).animationName,pt:pb.top,lb:r.bottom,bye:!!document.querySelector('.bye:not([hidden])')&&getComputedStyle(document.querySelector('.bye')).display!=='none'}});
    if(!t.vis) bad.push(name+': úvodní obrazovka není vidět');
    if(name==='00-titul'){ if(!t.bgimg) bad.push(name+': chybí kreslené pozadí z Magnificu'); if(!t.logo) bad.push(name+': chybí kreslené logo'); if(t.lx<-2||t.lr>t.vw+2) bad.push(name+': logo přesahuje okraj '+JSON.stringify(t)); if(t.lw<t.vw*.8) bad.push(name+': logo je malé'); if(t.fruit<4) bad.push(name+': chybí ovoce ('+t.fruit+')'); if(!t.anim||t.anim==='none') bad.push(name+': logo se nehýbe'); if(t.lb>t.pt) bad.push(name+': logo překrývá tlačítko HRÁT'); }
    if(t.bye) bad.push(name+': ukázala se loučicí stránka'); }
  if(errs.length) bad.push(name+': chyba '+errs[0]);
  await c.close(); }
await b.close();
console.log(bad.length?'❌ Obrazovky se starým vzhledem:\n'+bad.join('\n'):`✅ Všech ${S.length} obrazovek má nový vzhled. Snímky: ${out}`);
process.exit(bad.length?1:0); })();
