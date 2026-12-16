// 这份脚本是什么：把主站打包成一个 HTML 文件（内联本地 CSS 和 JS），用于发布 claude.ai 在线预览。
// 什么时候用：发布在线预览前。仓库里的多文件版本才是源码，打包结果不提交。
// 用法：node tools/build-single.js [输出路径]（默认 dist/index.html）
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const out = process.argv[2] || path.join(root, 'dist', 'index.html');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let html = read('index.html');
// 本地样式表 → <style>；外部（Google Fonts）保持链接
html = html.replace(/<link rel="stylesheet" href="(?!https?:)([^"]+)">/g, (_, f) => `<style>\n${read(f)}\n</style>`);
// 本地脚本 → 各自一个内联 <script>，保持顺序和全局作用域（ADR 0004）
html = html.replace(/<script src="(?!https?:)([^"]+)"><\/script>/g, (_, f) => `<script>\n${read(f).replace(/<\/script/gi, '<\\/script')}\n</script>`);
html = html.replace(/^<!doctype html>/i, '<!DOCTYPE html>');
if (/<(script|link)[^>]+(src|href)="(?!https?:)/.test(html)) throw new Error('还有未内联的本地文件');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log('wrote', out, html.length, 'bytes');
