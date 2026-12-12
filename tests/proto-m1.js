// M1 原型测试：prototypes/m1-player/index.html
// 检查：控制台报错、横向滚动、英文模式漏翻；顺序播放与随机跳步的画面一致（spec 001 验收第 2 条）。
// 用法：node tests/proto-m1.js [--quick] [--shots 目录]
const path = require('path');
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const QUICK = args.includes('--quick');
const si = args.indexOf('--shots');
const SHOTS = si >= 0 ? args[si + 1] : null;
const URL = 'file://' + path.join(__dirname, '..', 'prototypes', 'm1-player', 'index.html');
const SKINS = QUICK ? ['notebook'] : ['notebook', 'anatomy', 'whiteboard', 'chalk', 'blueprint', 'neon', 'blocks', 'eng'];
const VIEWPORTS = [{ width: 1400, height: 860 }, { width: 390, height: 844 }];
const CJK_OK = '.en,#langbtn';

(async () => {
  const browser = await chromium.launch();
  let fail = 0;
  for (const vp of VIEWPORTS) for (const lang of ['zh', 'en']) for (const skin of SKINS) {
    const ctx = await browser.newContext({ viewport: vp });
    await ctx.addInitScript(([l, s]) => { localStorage.setItem('dc-lang', l); localStorage.setItem('dc-skin', s); }, [lang, skin]);
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errs.push(m.text()); });
    await p.goto(URL);
    const n = await p.evaluate(() => P.steps);
    const issues = [];
    // 顺序播放：每一步点下一步，等动画结束，记录画面
    const seq = [await p.evaluate(() => P.sig())];
    for (let i = 1; i < n; i++) {
      await p.evaluate(() => P.next());
      await p.waitForFunction(() => !P.busy(), null, { timeout: 15000 });
      seq.push(await p.evaluate(() => P.sig()));
      const over = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      if (over) issues.push(`step ${i + 1}: horizontal scroll`);
      if (lang === 'en') {
        const left = await p.evaluate(ok => { const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let t;
          while ((t = w.nextNode())) { const e = t.parentElement; if (/[一-龥]/.test(t.textContent) && !e.closest(ok) && !e.closest('script,style,option')) out.push(t.textContent.trim().slice(0, 30)); } return out; }, CJK_OK);
        if (left.length) issues.push(`step ${i + 1}: CJK in EN: ${left.slice(0, 3).join(' | ')}`);
      }
      if (SHOTS && skin === SKINS[0] || SHOTS && skin === 'neon') {
        if ([1, 4, 6, 10].includes(i)) await p.screenshot({ path: path.join(SHOTS, `${skin}-${lang}-${vp.width}-s${i + 1}.png`) });
      }
    }
    // 随机跳步 50 次，和顺序播放比较
    if (skin === SKINS[0]) for (let k = 0; k < 50; k++) {
      const j = Math.floor(Math.random() * n);
      const s = await p.evaluate(j => { P.jump(j); return P.sig(); }, j);
      if (s !== seq[j]) { issues.push(`jump ${j + 1} differs from sequential`); break; }
    }
    // 动画进行中点下一步：只播完本步，不前进
    await p.evaluate(() => P.jump(2));
    const mid = await p.evaluate(async () => { P.next(); await new Promise(r => setTimeout(r, 200)); const busy = P.busy(); P.next(); return [busy, P.cur(), P.busy()]; });
    if (!(mid[0] && mid[1] === 3 && !mid[2])) issues.push('next during animation should only finish the step: ' + JSON.stringify(mid));
    else if (await p.evaluate(() => P.sig()) !== seq[3]) issues.push('finished step differs from sequential');
    // 上一步
    await p.evaluate(() => P.jump(5));
    const back = await p.evaluate(() => { P.prev(); return P.sig(); });
    if (back !== seq[4]) issues.push('prev differs from sequential');
    if (errs.length) issues.push('errors: ' + errs.slice(0, 3).join(' | '));
    const tag = `${vp.width} ${lang} ${skin}`;
    console.log((issues.length ? 'FAIL ' : 'ok   ') + tag + (issues.length ? ' — ' + issues.join('; ') : ''));
    if (issues.length) fail++;
    await ctx.close();
  }
  await browser.close();
  console.log(fail ? `FAIL (${fail})` : 'PASS');
  process.exit(fail ? 1 : 0);
})();
