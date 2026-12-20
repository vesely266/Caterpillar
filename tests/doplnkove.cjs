/*
 * Doplňkové testy od nezávislého recenzenta (posudek k v37). Spuštění: NODE_PATH=$(npm root -g) node tests/doplnkove.cjs .
 * pomocí node Caterpillar-v37-testy.cjs nebo přidat cestu k projektu.
 * Stačí Node.js, balíček playwright a jeho Chromium.
 * Testy používají vlastní profily prohlížeče a server na 127.0.0.1.
 * Neupravují zdrojové soubory. Červený výsledek u původní v37 je očekávaný.
 */
'use strict';
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { createRequire } = require('node:module');
const root = path.resolve(process.argv[2] || '.');
const req = createRequire(path.join(root, 'package.json'));
const { chromium, devices } = (() => {
  try { return req('playwright'); } catch { return require('playwright'); }
})();
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const mobile = read('android/app/src/main/assets/index.html');
const marker = 'function die(why){';
if (!mobile.includes(marker)) throw Error('Nová struktura hry. Upravte místo vložení testů podle tests/regrese.js.');

// Pro dva scénáře připravíme konkrétní situaci ve hře. Kolize, pohyb,
// oživení i přechod kola vždy vyhodnocují původní funkce hry.
function exposeFixtures() {
  const pos = ([x, y]) => ({x, y});
  function prepare(l, points, direction) {
    reset(); stop(); soundOn = false; state = 'play'; level = l;
    speed = lvlSpeed(l); snake = points.map(pos); dir = direction;
    score = l === 1 ? 23 : 81; prog = l === 1 ? goal() - 1 : 7;
    coins = silver = 1; wrap = 0; wrapNext = 1000; nextRock = 9999;
    food = []; rocks = []; tunnels = []; items = []; enemies = [];
    document.getElementById('msg').hidden = true;
    updCoins(); showProg();
  }
  window.qa = {
    sizes: () => ({ NX, NY, CELL }),
    status: () => ({ state, head: snake[0], queue: queue.slice(), level, silver, reviveDirs }),
    tunnel() {
      prepare(4, [[3,6],[4,6],[5,6],[6,6],[7,6],[8,6],[9,6],[9,5],[2,5],[1,5],[0,5]], 'left');
      tunnels = [[3,5],[9,5]].map(pos);
      rocks = [[2,6],[3,7]].map(pos);
      step();
    },
    edge() {
      const points = [];
      for (let x=11; x>=0; x--) points.push([x,7]);
      for (let x=0; x<=12; x++) points.push([x,8]);
      points.push([12,9], [11,9]);
      prepare(1, points, 'right');
      food = [{ x:12, y:7, k:0 }];
      step();
    }
  };
}
const testHtml = mobile.replace(marker, () => '(' + exposeFixtures.toString() + ')();\n' + marker).replace('</head>','<style>#title{display:none!important}</style></head>');
const errors = [];
let passed = 0, failed = 0;
function check(name, ok, detail) {
  if (ok) passed++; else failed++;
  console.log((ok ? 'OK   ' : 'CHYBA') + '  ' + name + (detail ? '  |  ' + detail : ''));
}
let offline = false;
const publicFiles = new Set(['index.html', 'sw.js', 'manifest.json', ...fs.readdirSync(root).filter(n => /^icon-[a-z0-9-]+\.png$/.test(n))]);
const server = http.createServer((request, response) => {
  if (offline) return request.socket.destroy();
  const url = new URL(request.url, 'http://127.0.0.1').pathname;
  const html = data => {response.setHeader('content-type','text/html; charset=utf-8'); response.end(data);};
  if (url === '/qa.html') return html(testHtml);
  if (url === '/empty.html') return html('<!doctype html><title>QA</title>');
  const file = url.startsWith('/Caterpillar/') ? (url.slice('/Caterpillar/'.length) || 'index.html') : null;
  if (!publicFiles.has(file)) {response.writeHead(404); return response.end();}
  const mime = { '.js':'text/javascript', '.html':'text/html; charset=utf-8', '.png':'image/png', '.json':'application/json' };
  response.setHeader('content-type', mime[path.extname(file)]);
  response.setHeader('cache-control','no-store');
  response.end(fs.readFileSync(path.join(root,file)));
});
let base, browser;
async function context(width, height, ua) {
  const ctx = await browser.newContext({
    viewport:{width,height}, screen:{width,height}, hasTouch:true, isMobile:true,
    deviceScaleFactor:1, userAgent:ua ? devices[ua].userAgent : undefined,
  });
  ctx.setDefaultTimeout(5500);
  ctx.on('page', p => p.on('pageerror', e => errors.push(e.message)));
  return ctx;
}
async function game(width,height,action) {
  const ctx = await context(width,height);
  try {
    const p = await ctx.newPage();
    await p.goto(base + '/qa.html');
    await p.waitForFunction(() => window.qa && window.qa.sizes().CELL > 0);
    await p.evaluate(() => document.getElementById('intro')?.remove());
    await action(p);
  } finally { await ctx.close(); }
}
async function hitTest(width,height,device) {
  const ctx = await context(width,height,device);
  try {
    const p = await ctx.newPage();
    await p.goto(base + '/Caterpillar/');
    await p.waitForFunction(() => !document.getElementById('intro'));
    // Na webu může být instalační nabídka záměrně zpožděná.
    await p.waitForFunction(() => performance.now() > 3850);
    // Nový vzhled: nejdřív úvodní obrazovka s tlačítkem HRÁT.
    if (await p.evaluate(() => { const t=document.getElementById('title'); return !!t && getComputedStyle(t).display!=='none'; })) await p.locator('#tPlay').tap({force:true});
    await p.locator('.pad [data-d=right]').tap();
    const missed = await p.evaluate(() => [...document.querySelectorAll('.pad button')].flatMap(el => {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
      return hit?.closest('button')===el ? [] : [(el.dataset.d || el.id)+' → '+(hit?.id || hit?.tagName || 'mimo displej')];
    }));
    check('Středy tlačítek ve hře '+width+'×'+height, missed.length === 0, missed.join(', '));
  } finally { await ctx.close(); }
}
async function testOffline() {
  const cases = [];
  try {
    for (const [label,loads,standalone] of [['první návštěva',1,false],['druhá návštěva',2,false],['ikona v čistém profilu',1,true]]) {
      const ctx = await context(390,844,'iPhone 13');
      cases.push({ctx,label});
      if (standalone) await ctx.addInitScript(() => Object.defineProperty(navigator,'standalone',{get:()=>true}));
      const p = await ctx.newPage();
      await p.goto(base+'/empty.html');
      await p.evaluate(async () => {await caches.open('other-app-for-qa');});
      await p.goto(base+'/Caterpillar/');
      await p.waitForLoadState('load');
      // Čekáme na dokončení aktivace. Režim z ikony může registraci úplně vynechat.
      await p.evaluate(async () => {
        await Promise.race([navigator.serviceWorker.ready, new Promise(r=>setTimeout(r,2000))]);
      });
      if (loads === 2) await p.reload();
      await p.waitForTimeout(600);
      const info = await p.evaluate(async () => ({
        other:await caches.has('other-app-for-qa'),
        registered:!!(await navigator.serviceWorker.getRegistration())
      }));
      if (loads === 1 && !standalone) check('Zachování cizí cache na stejném webu',info.other);
      if (standalone) check('Registrace service workeru při spuštění z ikony',info.registered);
      await p.close();
      await ctx.setOffline(true);
    }
    offline = true;
    for (const {ctx,label} of cases) {
      const p = await ctx.newPage();
      let loaded = false, details;
      try {
        const response = await p.goto(base+'/Caterpillar/', {timeout:4500});
        loaded = !!response?.ok() && await p.locator('#c').isVisible();
        details = 'HTTP '+response?.status();
      } catch(e) { details=e.message.split(' at http')[0].split('\n')[0]; }
      check('Nové otevření bez sítě po online startu • '+label, loaded, details);
    }
  } finally {
    offline = false;
    await Promise.all(cases.map(({ctx})=>ctx.close()));
  }
}
async function main() {
  browser = await chromium.launch();
  try {
    await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
    base = 'http://127.0.0.1:'+server.address().port;
    console.log('Caterpillar • Chromium '+browser.version()+' • dotyková emulace');
    const screens = [[320,568],[360,640],[360,780],[375,812],[390,844],[412,915],[430,932],[375,667],[412,760]];
    await Promise.all(screens.map(([w,h]) => hitTest(w,h,[360,412].includes(w)?'Pixel 7':'iPhone 13')));
    for (const [button,box,name] of [['#legBtn','#legend','Legenda'],['#topBtn','.top10','Top 10']]) {
      await game(360,640,async p=>{
        await p.locator('.pad [data-d=right]').tap();
        await p.locator('#menuBtn').tap();
        await p.locator(button).tap();
        const css = await p.locator(box).evaluate(el=>getComputedStyle(el).display);
        check(name+' je čitelná po otevření z rozehrané hry',await p.locator(box).isVisible(),'display='+css);
      });
    }
    await game(1024,768,async p=>{
      await p.evaluate(()=>document.querySelector('#playBtn').click());
      await p.locator('.pad [data-d=right]').tap();
      await p.waitForTimeout(500);
      const size = await p.evaluate(()=>qa.sizes());
      check('Tablet na šířku, políčko alespoň 20 px',size.CELL>=20,JSON.stringify(size));
    });
    await game(360,780,async p=>{
      await p.evaluate(()=>qa.tunnel());
      const a = await p.evaluate(()=>qa.status());
      // Jediná cesta ven vede do obsazeného výstupu. Žádná starší bezpečná pozice.
      if(a.state==='dead' && await p.locator('#paySilver').isVisible()) {
        await p.locator('#paySilver').tap();
        const dirs = await p.evaluate(()=>qa.status().reviveDirs);
        if(dirs?.includes('up')) {
          await p.locator('.pad [data-d=up]').tap();
          await p.waitForFunction(()=>qa.status().state!=='play'||qa.status().head.y!==6);
        }
      }
      const z = await p.evaluate(()=>qa.status());
      check('Bez východu se nenabídne placené oživení',a.state==='over' && z.silver===1,
        'po kolizi '+a.state+', po volbě '+z.state+', zbývá mincí '+z.silver);
    });
    await game(360,780,async p=>{
      await p.evaluate(()=>qa.edge());
      await p.waitForFunction(()=>qa.status().state==='shed');
      await p.locator('.pad [data-d=right]').tap();
      await p.waitForFunction(()=>qa.status().level===2 && qa.status().state==='pause');
      const queue = await p.evaluate(()=>qa.status().queue);
      await p.locator('.pad [data-d=up]').tap();
      await p.waitForFunction(()=>qa.status().state==='dead'||qa.status().state==='over'||qa.status().head.y<7);
      const s = await p.evaluate(()=>qa.status());
      check('Po svlékání rozhoduje nový směr nahoru',s.state==='play' && s.head.y<7,
        'fronta před rozjezdem '+JSON.stringify(queue)+', stav '+s.state);
    });
    await testOffline();
    check('Bez neošetřených chyb stránky',errors.length===0,errors.join(' | '));
    console.log('Prošlo '+passed+' z '+(passed+failed)+' kontrol. Selhalo '+failed+'.');
    process.exitCode = failed ? 1 : 0;
  } finally {
    server.close();
    await browser.close();
  }
}
main().catch(e=>{console.error('Chyba spuštění testů',e);process.exitCode=2;});
