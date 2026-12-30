// 冒烟测试：遍历所有设备、视图、演示的每一步，检查控制台报错、横向滚动、英文模式漏翻；
// 并检查新引擎课程的顺序播放与跳步、上一步的一致性。
// 用法：node tests/smoke.js [--quick] [--file path/to/page.html]
//   --quick  只跑默认风格
//   --file   测试指定页面（默认仓库根目录的 index.html）
// 依赖 Playwright（开发环境预装）。说明见 docs/test-plan.md。
const path = require('path');
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const QUICK = args.includes('--quick');
const fi = args.indexOf('--file');
const FILE = path.resolve(fi >= 0 ? args[fi + 1] : path.join(__dirname, '..', 'index.html'));
const URL = 'file://' + FILE;
const VIEWPORTS = [{ width: 1400, height: 860 }, { width: 390, height: 844 }];
const CJK = /[一-龥]/;

// 英文模式下允许出现中文的位置：命令行输出、品牌、语言按钮、术语对照副标题、页面声明
const CJK_OK = '#out,.en,#langbtn,.brand,header,.note';

async function stepAll(p, wait) {
  // 所有演示都是课程数据，由新引擎播放：遍历每个流程的每一步
  await p.evaluate(() => { if (!Engine.on() && extLesson()) startFlow(0); });
  if (!(await p.evaluate(() => Engine.on()))) return;
  const nf = await p.evaluate(() => Engine.flows().length);
  for (let f = 0; f < nf; f++) {
    const n = await p.evaluate(f => { Engine.start(f); return Engine.flows()[f].steps.length; }, f);
    for (let s = 0; s < n; s++) { await p.evaluate(s => Engine.jump(s), s); await p.waitForTimeout(wait); }
  }
}

// 新引擎的一致性检查（spec 001 第 7 节、spec 002 第 7 节）：
// 顺序播放（点下一步、等动画播完）和随机跳步、上一步的画面必须一致；动画中点下一步只播完本步。
async function checkLesson(p) {
  const bad = [];
  const nf = await p.evaluate(() => Engine.flows().length);
  for (let f = 0; f < nf; f++) {
    await p.evaluate(f => Engine.start(f), f);
    const n = await p.evaluate(() => Engine.flows()[Engine.flow()].steps.length);
    const seq = [await p.evaluate(() => Engine.sig())];
    for (let i = 1; i < n; i++) {
      await p.evaluate(() => Engine.next());
      await p.waitForFunction(() => !Engine.busy(), null, { timeout: 15000 });
      seq.push(await p.evaluate(() => Engine.sig()));
    }
    for (let k = 0; k < 30; k++) {
      const j = Math.floor(Math.random() * n);
      if (await p.evaluate(j => { Engine.jump(j); return Engine.sig(); }, j) !== seq[j]) { bad.push(`flow ${f + 1} jump ${j + 1} differs`); break; }
    }
    if (n > 2) {
      if (await p.evaluate(() => { Engine.jump(2); Engine.prev(); return Engine.sig(); }) !== seq[1]) bad.push(`flow ${f + 1} prev differs`);
      const mid = await p.evaluate(async () => { Engine.jump(0); Engine.next(); await new Promise(r => setTimeout(r, 150)); const busy = Engine.busy(); Engine.next(); return [busy, Engine.cur(), Engine.busy()]; });
      if (mid[0] && !(mid[1] === 1 && !mid[2])) bad.push(`flow ${f + 1} next during animation: ${JSON.stringify(mid)}`);
      else if (await p.evaluate(() => Engine.sig()) !== seq[1]) bad.push(`flow ${f + 1} finished step differs`);
    }
  }
  return bad;
}

function cjkLeft(p) {
  return p.evaluate(ok => {
    const out = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const e = n.parentElement;
      if (/[一-龥]/.test(n.textContent) && !e.closest(ok) && !e.closest('script,style') && !e.closest('#info'))
        out.push(n.textContent.trim().slice(0, 40));
    }
    for (const e of document.querySelectorAll('#info *'))
      if (!e.closest('.en') && !e.children.length && /[一-龥]/.test(e.textContent)) out.push('info: ' + e.textContent.slice(0, 40));
    return out;
  }, CJK_OK);
}

(async () => {
  const b = await chromium.launch();
  let fail = false;
  for (const lang of ['zh', 'en']) for (const vp of VIEWPORTS) {
    const p = await b.newPage({ viewport: vp });
    const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(URL);
    await p.waitForTimeout(500);
    await p.evaluate(l => setLang(l), lang);
    const allSkins = await p.evaluate(() => SKINS.map(s => s[0]));
    const skins = QUICK ? allSkins.slice(0, 1) : allSkins;
    const devs = await p.evaluate(() => Object.keys(DEVS));
    const cjk = new Set();
    let hscroll = false;
    const engineBad = [];
    for (const d of devs) {
      await p.evaluate(d => setDev(d), d);
      await p.waitForTimeout(200);
      const dms = await p.evaluate(() => demos().map(x => x.id));
      const slots = await p.evaluate(() => dv().slots.filter(s => s.type).map(s => s.n));
      for (const s of skins) {
        await p.evaluate(s => setSkin(s), s);
        for (const v of [{ k: 'chassis' }, ...slots.map(n => ({ k: 'board', n }))]) {
          await p.evaluate(v => go(v), v);
          await p.waitForTimeout(20);
        }
        for (const v of [{ k: 'chassis' }, { k: 'board', n: 1 }]) {
          await p.evaluate(v => go(v), v);
          await p.waitForTimeout(300);  // 切视图有 200ms 淡出，等画完再播
          await stepAll(p, 20);
          if (s === allSkins[0] && await p.evaluate(() => Engine.on())) (await checkLesson(p)).forEach(x => engineBad.push(`${lang} ${vp.width} ${d}/${v.k}: ${x}`));
        }
        for (const id of dms) {
          await p.evaluate(id => go({ k: 'topo', d: id }), id);
          await p.waitForTimeout(200);
          await stepAll(p, 20);
          if (lang === 'en' && s === allSkins[0]) (await cjkLeft(p)).forEach(x => cjk.add(`${d}/${id}: ${x}`));
          if (s === allSkins[0] && await p.evaluate(() => Engine.on())) (await checkLesson(p)).forEach(x => engineBad.push(`${lang} ${vp.width} ${d}/${id}: ${x}`));
        }
      }
      hscroll = hscroll || await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    }
    /* M2 网络基础模块：课程目录页 + 每课的全部流程（spec 003） */
    await p.evaluate(() => setMod('m2'));
    await p.waitForTimeout(300);
    const m2 = await p.evaluate(() => demos().map(x => x.id));
    for (const s of skins) {
      await p.evaluate(s => setSkin(s), s);
      await p.evaluate(() => go({ k: 'mod' }));
      await p.waitForTimeout(250);
      if (lang === 'en' && s === allSkins[0]) (await cjkLeft(p)).forEach(x => cjk.add(`m2/mod: ${x}`));
      for (const id of m2) {
        await p.evaluate(id => go({ k: 'topo', d: id }), id);
        await p.waitForTimeout(200);
        await stepAll(p, 20);
        if (lang === 'en' && s === allSkins[0]) (await cjkLeft(p)).forEach(x => cjk.add(`m2/${id}: ${x}`));
        if (s === allSkins[0] && await p.evaluate(() => Engine.on())) (await checkLesson(p)).forEach(x => engineBad.push(`${lang} ${vp.width} m2/${id}: ${x}`));
      }
      hscroll = hscroll || await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    }
    await p.evaluate(() => setMod('dev'));
    const ok = !errs.length && !hscroll && !cjk.size && !engineBad.length;
    fail = fail || !ok;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${lang} ${vp.width}px  skins=${skins.length} errors=${errs.length} hscroll=${hscroll} untranslated=${cjk.size} engine=${engineBad.length}`);
    errs.slice(0, 5).forEach(e => console.log('     error: ' + e));
    [...cjk].slice(0, 10).forEach(x => console.log('     zh: ' + x));
    engineBad.slice(0, 10).forEach(x => console.log('     engine: ' + x));
    await p.close();
  }
  await b.close();
  console.log(fail ? 'FAIL' : 'PASS');
  process.exit(fail ? 1 : 0);
})();
