// 快速检查英文漏翻（backlog B-108）：不开浏览器，几秒钟跑完，提交前先跑，再跑 smoke.js。
// 检查三件事：
//   1. 课程数据（js/layers.js、js/lessons/*.js）：凡含中文的字符串，必须是 [中文, English] 对的第一项，且英文项不含中文、不为空。
//   2. js/*.js 里的 L('中文','English') 调用：英文参数不能为空或含中文。
//   3. 讲解条目：KB 与 KB_EN 的键一一对应；课程和场景节点引用的 kb 键都存在。
// 用法：node tests/i18n.js        说明见 docs/test-plan.md。
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');
const CJK = /[一-龥]/;
const bad = [];

/* ---------- 1. 课程数据 ---------- */
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const lessonFiles = [...html.matchAll(/<script src="(js\/lessons\/[^"]+)"/g)].map(m => m[1]);
const ctx = { LESSONS: {}, console };
vm.createContext(ctx);
for (const f of ['js/layers.js', ...lessonFiles]) {
  // const 声明不会挂到上下文上，改成 var 方便读取 LAYERS
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/^const LAYERS=/m, 'var LAYERS='), ctx, { filename: f });
}
function walk(x, where, seen = new Set()) {
  if (x == null || typeof x === 'function') return;
  if (typeof x === 'string') { if (CJK.test(x)) bad.push(`${where}: 没有英文对照「${x.slice(0, 30)}」`); return; }
  if (typeof x !== 'object' || seen.has(x)) return;
  seen.add(x);
  if (Array.isArray(x) && x.length === 2 && typeof x[0] === 'string' && typeof x[1] === 'string' && CJK.test(x[0])) {
    if (!x[1].trim() || CJK.test(x[1])) bad.push(`${where}: 英文项为空或含中文「${x[0].slice(0, 30)}」→「${x[1].slice(0, 30)}」`);
    return;
  }
  if (Array.isArray(x)) x.forEach((v, i) => walk(v, `${where}[${i}]`, seen));
  else for (const k in x) walk(x[k], `${where}.${k}`, seen);
}
// LAYERS：zh / en 是成对的两个键
for (const [k, d] of Object.entries(ctx.LAYERS)) {
  if (!d.en || CJK.test(d.en)) bad.push(`LAYERS.${k}: en 为空或含中文`);
  walk(d.f, `LAYERS.${k}.f`);
}
for (const [id, D0] of Object.entries(ctx.LESSONS)) {
  const D = typeof D0 === 'function' ? null : D0;  // 生成式课程（如机框内部）在浏览器测试里检查
  if (D) walk(D, `LESSONS.${id}`);
}

/* ---------- 2. L('中文','English') ---------- */
for (const f of fs.readdirSync(path.join(ROOT, 'js')).filter(f => f.endsWith('.js'))) {
  const src = fs.readFileSync(path.join(ROOT, 'js', f), 'utf8');
  for (const m of src.matchAll(/\bL\(\s*(['`])((?:\\.|(?!\1).)*)\1\s*(?:,\s*(['`])((?:\\.|(?!\3).)*)\3)?\s*\)/g)) {
    const [, , zh, , en] = m;
    if (zh.includes('${')) continue;  // 模板字符串里嵌套引号，正则拆不准，交给 smoke.js
    if (CJK.test(zh) && (en == null || !en.trim() || CJK.test(en))) bad.push(`js/${f}: L() 缺英文或英文含中文「${zh.slice(0, 30)}」`);
  }
}

/* ---------- 3. KB 与 KB_EN ---------- */
const app = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');
const keys = re => new Set([...app.matchAll(re)].map(m => m[1].replace(/'/g, '')));
const kb = new Set([...keys(/^\s*('?[\w-]+'?):\{tag:/gm), ...keys(/\bKB\.([\w]+)=/g)]);
const kbEn = new Set([...keys(/^\s*('?[\w-]+'?):\{title:/gm), ...keys(/\bKB_EN\.([\w]+)=/g)]);
for (const k of kb) if (!kbEn.has(k)) bad.push(`KB.${k}: 缺 KB_EN.${k}`);
for (const k of kbEn) if (!kb.has(k)) bad.push(`KB_EN.${k}: 没有对应的 KB.${k}`);
for (const [id, D] of Object.entries(ctx.LESSONS)) {
  if (typeof D === 'function') continue;
  const refs = [D.kb, ...(D.scene && D.scene.nodes || []).map(n => n.kb), ...D.flows.flatMap(f => f.kb || [])].filter(Boolean);
  for (const k of new Set(refs)) if (!kb.has(k)) bad.push(`LESSONS.${id}: 引用的讲解条目 ${k} 不存在`);
}

const nL = Object.keys(ctx.LESSONS).length;
bad.forEach(x => console.log('  ' + x));
console.log(`${bad.length ? 'FAIL' : 'PASS'}  课程 ${nL} 个，KB ${kb.size} 条，问题 ${bad.length} 个`);
process.exit(bad.length ? 1 : 0);
