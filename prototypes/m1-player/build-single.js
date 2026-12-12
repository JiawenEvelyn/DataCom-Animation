// 把原型打包成单文件（内联 CSS 和 JS），用于发布 claude.ai 在线预览。
// 用法：node prototypes/m1-player/build-single.js 输出路径
const fs = require('fs'), path = require('path');
const dir = __dirname, out = process.argv[2] || path.join(dir, 'dist.html');
let html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const css = f => `<style>\n${fs.readFileSync(f, 'utf8')}\n</style>`;
html = html.replace('<link rel="stylesheet" href="../../css/style.css">', () => css(path.join(dir, '..', '..', 'css', 'style.css')))
  .replace('<link rel="stylesheet" href="proto.css">', () => css(path.join(dir, 'proto.css')))
  .replace('<script src="proto.js"></script>', () => `<script>\n{\n${fs.readFileSync(path.join(dir, 'proto.js'), 'utf8')}\n}\n</script>`)
  .replace('<!doctype html>', '<!DOCTYPE html>')
  .replace(/(<title>[^<]*<\/title>)/, '$1\n<meta name="claude:search" content="数通网络学习网站 M1 学习引擎的评审原型。一个 PC 经两台路由器访问服务器的分步动画：手动下一步播放，舞台上的卡片分层显示以太网、IPv4、TCP 报文字段，改写的字段高亮旧值和新值，并显示路由表和 ARP 表查表过程，可展开模拟命令行。支持 8 种画风和中英文。">');
fs.writeFileSync(out, html);
console.log('wrote', out, html.length, 'bytes');
