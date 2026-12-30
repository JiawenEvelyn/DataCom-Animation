/* ============ 学习引擎（spec 001、spec 002） ============
   课程是纯数据（js/lessons/*.js 往 LESSONS 里登记），引擎负责：
   画拓扑 → 分步播放（默认手动）→ 算出每一步的报文和表项 → 渲染报文卡片、讲解与表项卡片、演示命令行。
   第 N 步的状态 = 课程初始状态 + 流程 init + 顺序执行第 1～N 步的 ops（ADR 0003）。
   跳步、上一步、动画结束都调用 showStatic(n)，保证画面和顺序播放一致。
   对外只暴露 Engine 和 LESSONS 两个全局名字（ADR 0004）。运行时依赖 app.js 的 L()、LANG、esc()、markSeen()、Cards（加载时不依赖）。 */
const LESSONS={};
const Engine=(()=>{
const NS='http://www.w3.org/2000/svg';
const $=id=>document.getElementById(id);
function mk(tag,attrs,parent,text){const e=document.createElementNS(NS,tag);for(const k in attrs)if(attrs[k]!=null)e.setAttribute(k,attrs[k]);if(text!=null)e.textContent=text;if(parent)parent.appendChild(e);return e}
const T=x=>Array.isArray(x)?L(x[0],x[1]):x==null?'':String(x);  // [中文, English] 或普通字符串
const clone=o=>JSON.parse(JSON.stringify(o));
const val=x=>x&&typeof x==='object'?x.v:x;
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;

let LS=null,fi=0,cur=0,anim=null,autoTimer=null,vert=false,EXT=false;
/* 外部场景（spec 002 第 2 批）：课程不画自己的拓扑，而是在 app.js 画好的机框图、单板图上播放。
   lesson.ext = {pts:{名字:[x,y,z] 或 [x,y]}, paths:{'a>b':[点名…]}}；坐标经 app.js 的等轴测投影 P() 投到屏幕，
   报文块、轨迹、标签按 upx() 保持屏幕上的大小不变。步骤的 dev、hl 用场景里的 data-id（如 'slot:1'）。 */
const U=()=>EXT&&typeof upx==='function'?upx():1;
const ept=n=>{const p=Array.isArray(n)?n:LS.ext.pts[n];return p.length===2?p:P(...p)};
function epath(a,b){const k=LS.ext.paths||{};const ns=k[a+'>'+b]||(k[b+'>'+a]?[...k[b+'>'+a]].reverse():[a,b]);return ns.map(ept)}
function plen(P){let t=0;for(let i=1;i<P.length;i++)t+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);return t}
function along(P,e){const tot=plen(P);let d=e*tot;for(let i=1;i<P.length;i++){const l=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);if(d<=l||i===P.length-1){const r=l?Math.min(1,d/l):1;return [P[i-1][0]+(P[i][0]-P[i-1][0])*r,P[i-1][1]+(P[i][1]-P[i-1][1])*r,i]}d-=l}return [...P[0],1]}
function cut(P,e){if(e>=1)return P;const [x,y,i]=along(P,e);return [...P.slice(0,i),[x,y]]}
const pts2=P=>P.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
const vpq=sel=>document.getElementById('vp').querySelector(sel);
const devEl=d=>$('scene').querySelector(`[data-id="${CSS.escape(d)}"]`);

/* ---------- 状态 ---------- */
function baseTables(){const t={};for(const d in LS.tables||{}){t[d]={};for(const k in LS.tables[d]){const b=LS.tables[d][k];t[d][k]={rows:b.rows.map(r=>({...clone(r)}))}}}return t}
function tbl(st,key){const [d,k]=key.split('.');return st.tables[d]&&st.tables[d][k]}
function applyOp(st,op,info,i){
  if(op.add){const [k,f]=op.add;const ly={k,f:clone(f)};st.pkt.unshift(ly);st.drop=null;
    if(info){info.add.add(k);const prev=st.lastDel[k];if(prev)for(const fk in ly.f)if(val(prev.f[fk])!==val(ly.f[fk]))info.chg[k+'.'+fk]=prev.f[fk]}}
  else if(op.ins){const [k,f,after]=op.ins;const ly={k,f:clone(f)};st.pkt.splice(st.pkt.findIndex(l=>l.k===after)+1,0,ly);st.drop=null;if(info)info.add.add(k)}  // 插在某层后面（例如 802.1Q 标签插在以太网头里）
  else if(op.del){const j=st.pkt.findIndex(l=>l.k===op.del);if(j>=0){const [ly]=st.pkt.splice(j,1);st.lastDel[ly.k]=ly;if(info)info.del.push(ly)}}
  else if(op.set){const [path,v]=op.set;const [k,fk]=path.split('.');const ly=st.pkt.find(l=>l.k===k);if(ly){if(info&&!(path in info.chg))info.chg[path]=ly.f[fk];ly.f[fk]=clone(v)}}
  else if(op.move){st.at=op.move[1];st.drop=null;st.trail.push({a:op.move[0],b:op.move[1],i})}
  else if(op.moves){op.moves.forEach(m=>st.trail.push({a:m[0],b:m[1],i}));st.at=op.moves[op.moves.length-1][1];st.drop=null}  // 同时走几条链路（泛洪、双向协商）
  else if(op.drop){st.pkt.forEach(l=>{st.lastDel[l.k]=l;if(info)info.del.push({...l,drop:true})});st.pkt=[];st.drop=st.at}  // 报文被丢弃：所有层清空，原地留一个 ✕
  else if(op.at){st.at=op.at;st.drop=null}
  else if(op.clear){st.pkt=[];st.lastDel={}}
  else if(op.row){const [key,act,arg]=op.row;const t=tbl(st,key);if(!t)return;
    if(act==='del'){const r=t.rows.find(r=>r.id===arg);if(r){r.delAt=i;if(info)info.rowDel.add(key+'#'+arg)}}
    else if(act==='add'){const id=typeof arg==='object'?arg.id:arg;const r=t.rows.find(r=>r.id===id);
      if(r){delete r.delAt}else if(typeof arg==='object')t.rows.push(clone(arg));if(info)info.rowAdd.add(key+'#'+id)}}
  else if(op.cell){const [key,id,col,v]=op.cell;const r=(tbl(st,key)||{rows:[]}).rows.find(r=>r.id===id);if(r){if(info)info.cell[key+'#'+id+'#'+col]=r.c[col];r.c[col]=v}}}
function stateAt(n){const F=LS.flows[fi];const st={pkt:[],at:F.start||null,drop:null,lastDel:{},trail:[],tables:baseTables()};
  (F.init||[]).forEach(op=>applyOp(st,op,null,-1));
  let info=null;for(let i=0;i<=n;i++){info={chg:{},add:new Set(),del:[],rowAdd:new Set(),rowDel:new Set(),cell:{}};F.steps[i].ops.forEach(op=>applyOp(st,op,info,i))}
  /* 概念页点了某个节点：在本步状态上再叠加 flow.pick[节点] 的操作（例如显示这一层的报文结构） */
  if(pickId&&F.page&&F.pick&&F.pick[pickId]){info={chg:{},add:new Set(),del:[],rowAdd:new Set(),rowDel:new Set(),cell:{}};st.pkt=[];F.pick[pickId].forEach(op=>applyOp(st,op,info,n))}
  info.del=info.del.filter(d=>!st.pkt.some(l=>l.k===d.k));return {st,info}}
let pickId=null;
/* 概念页上点节点：返回 true 表示引擎处理了（app.js 随后照常显示该节点的讲解） */
function pick(id){if(!isPage())return false;const F=LS.flows[fi];const nd=id&&SC().nodes.find(n=>n.id===id);if(nd&&nd.when)return true;/* 点的是展开出来的细节框：保持当前展开 */const nid=id&&F.pick&&F.pick[id]?id:null;if(nid===pickId)return true;pickId=nid;showStatic(cur);return true}

/* ---------- 舞台 ---------- */
const BW=150,BH=78,SH=32;
/* 流程可以有自己的场景（flow.scene），没有时用课程的 scene。例如 A1 的流程 0～2 只画一台设备的协议栈 */
const SC=()=>(LS.flows[fi]&&LS.flows[fi].scene)||LS.scene;
const node=id=>SC().nodes.find(n=>n.id===id);
const npos=id=>{const n=node(id);return vert?[n.vx??120,n.vy??n.y]:[n.x,n.y]};
const nsize=id=>{const n=node(id);return vert?[n.vw||n.w||BW,n.vh||n.h||BH]:[n.w||BW,n.h||BH]};  // 节点可写 h / vh 改高度（如 A1 协议栈的层）
const segW=()=>vert?44:58;
const below=id=>node(id)&&node(id).pk==='b';  // 节点的 pk:'b'：报文块画在节点下方（上方有链路时用）
const right=id=>node(id)&&node(id).pk==='r';  // pk:'r'：报文块画在节点右侧（上下都有节点时用，如协议栈）
const ppos=id=>{const [x,y]=npos(id);const [w,h]=nsize(id);return below(id)?[x,y+h/2+26]:right(id)?[x+w/2+40,y-SH/2]:vert?[x+w/2+105,y-SH/2]:[x,y-h/2-SH-26]};
function drawScene(scene){if(EXT){const fx=$('fx');fx.querySelectorAll('.e-ext').forEach(e=>e.remove());fx.insertBefore(mk('g',{class:'e-trails e-ext'}),fx.firstChild);mk('g',{class:'e-looks e-ext'},fx);return}
  scene.innerHTML='';vert=$('svg').clientWidth>0&&$('svg').clientWidth<600;
  /* scene.pad：宽屏时左右各留出多少空白，给较宽的分层报文块（例如 5 层带 FCS 的帧）留位置，fitView 按 getBBox 计入 */
  /* scene.vpad：手机竖排时右侧留出的空白（报文块画在节点右侧、较宽时用） */
  if(SC().vpad&&vert){let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;SC().nodes.forEach(n=>{const [x,y]=npos(n.id),[w,h]=nsize(n.id);x0=Math.min(x0,x-w/2);x1=Math.max(x1,x+w/2);y0=Math.min(y0,y-h/2);y1=Math.max(y1,y+h/2)});
    mk('rect',{x:x0,y:y0,width:x1-x0+SC().vpad,height:y1-y0,fill:'none',stroke:'none','pointer-events':'none'},scene)}
  if((SC().pad||SC().rpad)&&!vert){const P=SC().pad||0,PR=SC().rpad||0;/* rpad：只在右侧留空白 */let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;SC().nodes.forEach(n=>{const [x,y]=npos(n.id),[w,h]=nsize(n.id);x0=Math.min(x0,x-w/2);x1=Math.max(x1,x+w/2);y0=Math.min(y0,y-h/2);y1=Math.max(y1,y+h/2)});
    mk('rect',{x:x0-P,y:y0,width:x1-x0+2*P+PR,height:y1-y0,fill:'none',stroke:'none','pointer-events':'none'},scene)}
  /* 区域（安全区域、站点）：虚线框 + 名字，画在最底层。a.v = 手机竖排时的 [x,y,w,h] */
  const AR=(SC().areas||[]).map(a=>{const [x,y,w,h]=vert&&a.v?a.v:[a.x,a.y,a.w,a.h];const g=mk('g',{class:'e-area pick','data-kb':a.kb,'data-tip':T(a.t)},scene);
    mk('rect',{x,y,width:w,height:h,rx:14,class:'d-box zone'},g);mk('text',{x:x+12,y:y+22,class:'d-t'},g,T(a.t));return [x,y,x+w,y+h]});
  SC().links.forEach((l,i)=>{const lc='e-lnk'+(l.cls?' '+l.cls:'');if(vert&&l.vlab===false){const [ax,ay]=npos(l.a),[bx,by]=npos(l.b),[aw]=nsize(l.a),[bw]=nsize(l.b);mk('line',{x1:ax+aw/2,y1:ay,x2:bx-bw/2,y2:by,class:lc,'data-l':i},scene);return}
    const [ax,ay]=npos(l.a),[bx,by]=npos(l.b),[aw,ah]=nsize(l.a),[bw,bh]=nsize(l.b);
    /* oa / ob：链路在 a、b 端沿设备边偏移多少（竖线偏 x，横线偏 y），用于一台设备接多条链路；手机竖排用 voa / vob。偏移为 0 的那条（如 C）也要写 dir:'v' */
    const oa=(vert&&l.voa!=null?l.voa:l.oa)||0,ob=(vert&&l.vob!=null?l.vob:l.ob)||0;
    const horiz=l.dir?l.dir==='h':(oa||ob)?false:Math.abs(bx-ax)>=Math.abs(by-ay);  // dir:'h'|'v' 可指定走向；有偏移又没写 dir 时按竖线画
    if(horiz){const s=Math.sign(bx-ax)||1,x1=ax+s*aw/2,x2=bx-s*bw/2,y1=ay+oa,y2=by+ob;
      mk('line',{x1,y1,x2,y2,class:lc,'data-l':i},scene);
      const st=s>0?'start':'end',en=s>0?'end':'start';
      mk('text',{x:x1+s*5,y:y1-8,class:'d-s','text-anchor':st},scene,l.pa);mk('text',{x:x2-s*5,y:y2-8,class:'d-s','text-anchor':en},scene,l.pb);
      mk('text',{x:x1+s*5,y:y1+18,class:'d-m','text-anchor':st},scene,l.ha);mk('text',{x:x2-s*5,y:y2+18,class:'d-m','text-anchor':en},scene,l.hb);
      mk('text',{x:(x1+x2)/2,y:(y1+y2)/2+42,class:'d-m','text-anchor':'middle'},scene,T(l.net))}
    else{const s=Math.sign(by-ay)||1,y1=ay+s*ah/2,y2=by-s*bh/2,x1=ax+oa,x2=bx+ob;
      mk('line',{x1,y1,x2,y2,class:lc,'data-l':i},scene);
      mk('text',{x:x1-8,y:y1+s*16+(s<0?6:0),class:'d-s','text-anchor':'end'},scene,l.pa);mk('text',{x:x2-8,y:y2-s*6+(s<0?10:0),class:'d-s','text-anchor':'end'},scene,l.pb);
      mk('text',{x:x1+8,y:y1+s*16+(s<0?6:0),class:'d-m'},scene,l.ha);mk('text',{x:x2+8,y:y2-s*6+(s<0?10:0),class:'d-m'},scene,l.hb);
      mk('text',{x:(x1+x2)/2+8,y:(y1+y2)/2+5,class:'d-m'},scene,T(l.net))}});
  mk('g',{class:'e-trails'},scene);  // 报文轨迹（spec 002 5.1），画在链路之上、设备之下
  /* 透明的外框：让 fitView 把报文块的位置也算进去 */
  const xs=SC().nodes.map(n=>npos(n.id)[0]),ys=SC().nodes.map(n=>npos(n.id)[1]);
  const pb=SC().nodes.some(n=>n.pk==='b')?70:0;
  let x0=Math.min(...xs)-BW/2-8,x1=vert?Math.max(...SC().nodes.map(n=>npos(n.id)[0]+nsize(n.id)[0]/2+(n.vx==null?105+2*segW()+8:8))):Math.max(...xs)+BW/2+8,y0=Math.min(...ys)-BH/2-(vert?8:SH+34),y1=Math.max(...ys)+BH/2+Math.max(pb,vert?8:52);
  AR.forEach(a=>{x0=Math.min(x0,a[0]-8);y0=Math.min(y0,a[1]-8);x1=Math.max(x1,a[2]+8);y1=Math.max(y1,a[3]+8)});
  mk('rect',{x:x0,y:y0,width:x1-x0,height:y1-y0,class:'e-bb'},scene);
  SC().nodes.forEach(n=>{const [x,y]=npos(n.id),[w,h]=nsize(n.id);const s=(n.s||[]).map(T).filter(Boolean);
    const g=mk('g',{class:'e-nd pick','data-id':'n:'+n.id,'data-kb':n.kb,'data-tip':T(n.t)},scene);
    mk('rect',{x:x-w/2,y:y-h/2,width:w,height:h,rx:12,class:'d-box l1'+(n.cls?' '+n.cls:'')},g);
    mk('text',{x,y:s.length?y-12:y+6,class:'d-t','text-anchor':'middle'},g,T(n.t));
    if(s[0])mk('text',{x,y:y+10,class:'d-m','text-anchor':'middle'},g,s[0]);
    if(s[1])mk('text',{x,y:y+28,class:'d-s','text-anchor':'middle'},g,s[1])});
  mk('g',{class:'e-looks'},scene)}
function markScene(n,moving){const s=LS.flows[fi].steps[n],scene=$('scene');
  if(EXT){scene.querySelectorAll('.flash').forEach(e=>e.classList.remove('flash'));(s.hl||[]).forEach(id=>devEl(id)?.classList.add('flash'));return}
  scene.querySelectorAll('.e-nd').forEach(g=>g.classList.toggle('hl',(s.hl||[]).includes(g.dataset.id.slice(2))));
  /* 按条件显示的节点和链路：when = 概念页点了这些节点之一时才显示；from = 从第 from 步起显示 */
  const off=o=>(o.when&&!o.when.includes(pickId))||(o.from!=null&&n<o.from);
  scene.querySelectorAll('.e-nd').forEach(g=>{const o=SC().nodes.find(x=>x.id===g.dataset.id.slice(2));g.classList.toggle('e-off',!!o&&off(o))});
  scene.querySelectorAll('.e-lnk').forEach(e=>{const l=SC().links[+e.dataset.l];if(l.when||l.from!=null)e.classList.toggle('e-off',off(l))});
  const mv=moving?(Array.isArray(moving[0])?moving:[moving]):[];
  scene.querySelectorAll('.e-lnk').forEach(e=>{const l=SC().links[+e.dataset.l];e.classList.toggle('on',mv.some(m=>(m[0]===l.a&&m[1]===l.b)||(m[0]===l.b&&m[1]===l.a)))})}
/* 报文轨迹：走过的链路留下彩色轨迹，本步的最深并带流动虚线，之前的变淡（spec 002 5.1）。
   trail 来自状态（第 1～N 步的 move），所以跳步和顺序播放一致；grow = {a,b,e} 是动画中正在走的一段 */
function linkSeg(a,b){const i=SC().links.findIndex(l=>(l.a===a&&l.b===b)||(l.a===b&&l.b===a));if(i<0)return null;
  const e=$('scene').querySelector(`.e-lnk[data-l="${i}"]`);if(!e)return null;const g=k=>+e.getAttribute(k);
  return SC().links[i].a===a?[g('x1'),g('y1'),g('x2'),g('y2')]:[g('x2'),g('y2'),g('x1'),g('y1')]}
function arrow(box,q,cls){const [x1,y1,x2,y2]=q,a=Math.atan2(y2-y1,x2-x1)*180/Math.PI,mx=(x1+x2)/2,my=(y1+y2)/2;
  mk('path',{d:'M-6 -6 L6 0 L-6 6 Z',class:'e-arw '+cls,transform:`translate(${mx} ${my}) rotate(${a})`},box)}
function drawTrails(trail,n,grow){const box=vpq('.e-trails');if(!box)return;box.innerHTML='';
  if(EXT){const u=U(),arw=(P,cls)=>{let bi=1,bl=0;for(let i=1;i<P.length;i++){const l=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);if(l>bl){bl=l;bi=i}}
      const a=P[bi-1],b=P[bi];mk('path',{d:'M-6 -6 L6 0 L-6 6 Z',class:'e-arw '+cls,transform:`translate(${(a[0]+b[0])/2} ${(a[1]+b[1])/2}) rotate(${Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI}) scale(${u})`},box)};
    const seen=new Set();LS.flows[fi].steps.forEach(s=>s.ops.forEach(o=>{if(!o.move)return;const k=o.move.join('>');if(seen.has(k))return;seen.add(k);const P=epath(...o.move);mk('polyline',{points:pts2(P),class:'e-route'},box);arw(P,'route')}));
    const seg=(t,e,cls)=>{const P0=epath(t.a,t.b),P=cut(P0,e);mk('polyline',{points:pts2(P),class:'e-trail '+cls},box);if(cls==='cur')mk('polyline',{points:pts2(P),class:'e-flow'},box);if(e>.55)arw(P0,cls)};
    trail.forEach(t=>seg(t,1,t.i===n?'cur':'old'));[].concat(grow||[]).forEach(g=>seg(g,g.e,'cur'));return}
  /* 全程预览：这个流程报文要走的整条路径，淡虚线 + 方向箭头 */
  const seen=new Set();LS.flows[fi].steps.forEach(s=>s.ops.forEach(o=>{if(!o.move)return;const k=o.move.join('>');if(seen.has(k))return;seen.add(k);
    const q=linkSeg(o.move[0],o.move[1]);if(!q)return;mk('line',{x1:q[0],y1:q[1],x2:q[2],y2:q[3],class:'e-route'},box);arrow(box,q,'route')}));
  const seg=(t,e,cls)=>{const q=linkSeg(t.a,t.b);if(!q)return;const [x1,y1,x2,y2]=q;const p={x1,y1,x2:x1+(x2-x1)*e,y2:y1+(y2-y1)*e};
    mk('line',{...p,class:'e-trail '+cls},box);if(cls==='cur')mk('line',{...p,class:'e-flow'},box);if(e>.55)arrow(box,q,cls)};
  trail.forEach(t=>seg(t,1,t.i===n?'cur':'old'));[].concat(grow||[]).forEach(g=>seg(g,g.e,'cur'))}
/* 移动中的报文：贴着链路走的小分层色块（旧版圆点的感觉），完整字段在报文卡片里 */
function drawTok(layers,pt){const fx=$('fx');fx.querySelectorAll('.e-pkt').forEach(e=>e.remove());const W=16,H=22,total=layers.reduce((a,l)=>a+W*l.s,0);if(total<1)return;
  (Array.isArray(pt[0])?pt:[pt]).forEach(([x,y])=>{const g=mk('g',{class:'e-pkt e-tok'},fx);mk('rect',{x:x-total/2-7,y:y-H/2-7,width:total+14,height:H+14,rx:12,class:'e-halo'},g);
    let cx=x-total/2;layers.forEach(l=>{const w=W*l.s;if(w<.5)return;mk('rect',{x:cx,y:y-H/2,width:w,height:H,rx:3,class:'e-seg',style:`fill:var(${LAYERS[l.k].c})`},g);cx+=w})})}
/* 控制面：路由条目沿链路飞进设备（spec 002 5.2）。fly = [表, 行 id, 来源]；来源 'r2' 从邻居出发，'mid:r2' 从链路中点出发，空 = 就地出现 */
function flyPath(f){const dev=f[0].split('.')[0],[x,y]=npos(dev),from=f[2];if(!from)return [[x,y-70],[x,y]];
  const mid=from.startsWith('mid:'),peer=mid?from.slice(4):from,q=linkSeg(peer,dev);if(!q)return [[x,y-70],[x,y]];
  return [mid?[(q[0]+q[2])/2,(q[1]+q[3])/2]:[q[0],q[1]],[q[2],q[3]],[x,y]]}
function drawFly(f,st,e){const fx=$('fx');fx.querySelectorAll('.e-fly').forEach(x=>x.remove());if(e>=1)return;
  if(EXT){const u=U(),txt=T(f.t);(f.paths||[f.path]).forEach(pp=>{const [x,y]=along(epath(...pp),e);
      const g=mk('g',{class:'e-fly',style:`opacity:${e>.85?(1-e)/.15:1}`,transform:`translate(${x} ${y}) scale(${u})`},fx);const tx=mk('text',{x:0,y:4,'text-anchor':'middle'},g,txt);
      const w=(tx.getComputedTextLength&&tx.getComputedTextLength())||txt.length*8;g.insertBefore(mk('rect',{x:-w/2-9,y:-11,width:w+18,height:22,rx:11}),tx)});return}
  const t=tbl(st,f[0]),r=t&&t.rows.find(r=>r.id===f[1]);const txt=r?T(r.c[0]):f[1];
  const P=flyPath(f);const L0=[];let tot=0;for(let i=1;i<P.length;i++){const l=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);L0.push(l);tot+=l}
  let d=e*tot,i=0;while(i<L0.length-1&&d>L0[i]){d-=L0[i];i++}const r0=L0[i]?d/L0[i]:1,a=P[i],b=P[i+1]||a,x=a[0]+(b[0]-a[0])*r0,y=a[1]+(b[1]-a[1])*r0;
  const g=mk('g',{class:'e-fly',style:`opacity:${e>.85?(1-e)/.15:1}`},fx);const tx=mk('text',{x,y:y+4,'text-anchor':'middle'},g,txt);
  const w=(tx.getComputedTextLength&&tx.getComputedTextLength())||txt.length*8;g.insertBefore(mk('rect',{x:x-w/2-9,y:y-11,width:w+18,height:22,rx:11}),tx)}
/* 查表标签：本步在设备上查表（★ 选中）或写表（新增）时，设备右下角出现小标签；宽屏上再连线到右侧卡片的表项行 */
function drawLooks(n,info){const box=vpq('.e-looks');if(!box)return;box.innerHTML='';const s=LS.flows[fi].steps[n],d=s.dev;
  if(!LS.tables||!LS.tables[d]||!node(d))return;let x,y,w,h,u=U();
  if(EXT){const el=devEl(d);if(!el)return;const bb=el.getBBox();x=bb.x+bb.width;y=bb.y+bb.height;w=bb.width;h=0}else{[x,y]=npos(d);[w,h]=nsize(d)}let i=0;
  Object.keys(LS.tables[d]).forEach(k=>{const key=d+'.'+k,m=(s.tb||{})[key],add=[...info.rowAdd].some(x=>x.startsWith(key+'#'));const act=m&&m.pick?'pick':add?'add':null;if(!act)return;
    const def=LS.tables[d][k];const txt=def.look?T(act==='pick'?def.look[0]:def.look[1]):act==='pick'?(k==='arp'?L('查 ARP 表','ARP lookup'):L('查路由表','Route lookup')):(k==='arp'?L('写入 ARP 表','ARP entry added'):L('写入路由表','Route added'));
    const g=mk('g',{class:'e-look '+act,'data-key':key},box);
    if(EXT){const tx=mk('text',{x:0,y:15-i*26,'text-anchor':'middle'},g,txt);const tw=((tx.getComputedTextLength&&tx.getComputedTextLength())||txt.length*12)+22;
      g.insertBefore(mk('rect',{x:-tw/2,y:-i*26,width:tw,height:22,rx:11}),tx);g.setAttribute('transform',`translate(${x} ${y}) scale(${u}) translate(${tw/2+4} 4)`);i++;return}const py=vert?y-SH/2-30-i*26:y-h/2-25-i*26;const tx=mk('text',{x:0,y:py+15,'text-anchor':'middle'},g,txt);
    const tw=((tx.getComputedTextLength&&tx.getComputedTextLength())||txt.length*12)+22,px=vert?x+w/2+18:x+w/2-tw/2+10;tx.setAttribute('x',px+tw/2);
    g.insertBefore(mk('rect',{x:px,y:py,width:tw,height:22,rx:11}),tx);i++})}
/* 连线层：固定在整页上的 SVG，从查表标签连到右侧卡片里的表项行（只在宽屏） */
let lkSig='',lkRaf=null;
function lkOvl(){let o=document.getElementById('lkovl');if(!o){o=document.createElementNS(NS,'svg');o.id='lkovl';o.setAttribute('aria-hidden','true');document.body.appendChild(o)}return o}
function drawLinks(){const o=lkOvl();const segs=[];
  if(LS&&innerWidth>860&&!$('card-info').classList.contains('folded')){const cb=$('card-info').querySelector('.card-b').getBoundingClientRect(),sb=$('stage').getBoundingClientRect();
    document.querySelectorAll('#vp .e-look').forEach(g=>{const tr=document.querySelector(`#pane-info tr[data-key="${g.dataset.key}"].${g.classList.contains('pick')?'pick':'add'}`);if(!tr)return;
      const a=g.getBoundingClientRect(),b=tr.getBoundingClientRect();if(!a.width||b.bottom<cb.top+4||b.top>cb.bottom-4||a.right>sb.right||a.left<sb.left)return;
      segs.push([a.right,a.top+a.height/2,b.left+2,b.top+b.height/2].map(Math.round))})}
  const sig=segs.join('|');if(sig===lkSig)return;lkSig=sig;o.innerHTML='';
  segs.forEach(([x1,y1,x2,y2])=>{const mx=(x1+x2)/2;mk('path',{d:`M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`,class:'lk'},o);mk('circle',{cx:x1,cy:y1,r:3.5,class:'lk-d'},o);mk('circle',{cx:x2,cy:y2,r:3.5,class:'lk-d'},o)})}
function lkLoop(){cancelAnimationFrame(lkRaf);const t=()=>{drawLinks();placeBubble();if(LS)lkRaf=requestAnimationFrame(t)};t()}
/* 步骤说明气泡（spec 002 5.3）：宽屏上放进图里，跟着报文（没有报文时跟着本步设备）走；在上下左右四个位置里选遮挡最少的 */
function bubble(){let b=$('bubble');if(!b){b=document.createElement('div');b.id='bubble';b.className='bubble';b.setAttribute('aria-hidden','true');b.hidden=true;$('stage').appendChild(b)}return b}
let bubPos=null;
function placeBubble(){const b=$('bubble');if(!b)return;if(!LS||innerWidth<=860||isPage()){b.hidden=true;return}b.hidden=false;
  const st=$('stage').getBoundingClientRect(),ov=document.querySelector('.ovl').getBoundingClientRect();
  const sp=LS.flows[fi]&&LS.flows[fi].steps[cur];if(!sp)return;const pk=$('fx').querySelector('.e-pkt'),nd=EXT?devEl(sp.dev):$('scene').querySelector(`.e-nd[data-id="n:${sp.dev}"]`);const an=(pk||nd);if(!an)return;
  const a=an.getBoundingClientRect(),W=b.offsetWidth,H=b.offsetHeight,G=16;
  const box={l:st.left+10,t:Math.max(st.top+10,ov.bottom+8),r:st.right-64,b:st.bottom-10};
  /* 2026-12-30 用户要求气泡不遮挡核心内容：候选位置 = 锚点四周 + 舞台内的网格位置；
     代价 = 与节点、报文块、查表标签、链路的重叠面积（加权）+ 离锚点的距离，取代价最小的位置 */
  const R=e=>e.getBoundingClientRect();
  const obs=[...[...$('scene').querySelectorAll('.e-nd:not(.e-off)'),...document.querySelectorAll('#vp .e-look'),...$('fx').querySelectorAll('.e-pkt')].map(e=>[R(e),3]),
    ...[...$('scene').querySelectorAll('.e-area text,.e-lnk:not(.e-off)')].map(e=>[R(e),1])];
  const cands=[[a.left+a.width/2-W/2,a.bottom+G],[a.left+a.width/2-W/2,a.top-G-H],[a.right+G,a.top+a.height/2-H/2],[a.left-G-W,a.top+a.height/2-H/2]];
  for(let gx=0;gx<=6;gx++)for(let gy=0;gy<=6;gy++)cands.push([box.l+(box.r-box.l-W)*gx/6,box.t+(box.b-box.t-H)*gy/6]);
  const ax=a.left+a.width/2,ay=a.top+a.height/2;
  let best=null;cands.forEach(([x,y],i)=>{x=Math.max(box.l,Math.min(box.r-W,x));y=Math.max(box.t,Math.min(box.b-H,y));
    let c=0;obs.forEach(([o,w8])=>{const w=Math.min(x+W,o.right)-Math.max(x,o.left),h=Math.min(y+H,o.bottom)-Math.max(y,o.top);if(w>0&&h>0)c+=w8*Math.max(w,4)*Math.max(h,4)});
    const ia=Math.min(x+W,a.right)-Math.max(x,a.left),ib=Math.min(y+H,a.bottom)-Math.max(y,a.top);if(ia>0&&ib>0)c+=ia*ib*6;
    const cx=Math.max(x,Math.min(x+W,ax)),cy=Math.max(y,Math.min(y+H,ay));c+=Math.hypot(cx-ax,cy-ay)*6;  /* 离锚点越近越好 */
    if(bubPos&&Math.abs(bubPos[0]-x)<30&&Math.abs(bubPos[1]-y)<30)c-=600;  // 稍微偏向上一次的位置，避免来回跳
    if(!best||c<best.c)best={x,y,c,i:i<4?i:(y+H/2<ay?1:3)}});
  bubPos=[best.x,best.y];b.style.transform=`translate(${Math.round(best.x-st.left)}px,${Math.round(best.y-st.top)}px)`;b.dataset.side=['b','t','r','l'][best.i]}
/* layers: [{k,s:0..1}]，外层在左；pt = [报文块中心 x, 顶边 y] */
function drawPkt(layers,pt,flash,anchor){const fx=$('fx');fx.querySelectorAll('.e-pkt').forEach(e=>e.remove());if(!pt)return;
  const SEG=segW(),total=layers.reduce((a,l)=>a+SEG*l.s,0);if(total<1)return;let [x,y]=pt;if(anchor&&right(anchor))x+=total/2;  // 右侧放置时 pt 是块的左边
  const g=mk('g',{class:'e-pkt pick','data-tip':L('报文：点我看报文卡片','Packet: click to see the packet card')},fx);
  mk('rect',{x:x-total/2-5,y:y-5,width:total+10,height:SH+10,rx:8,class:'e-halo'},g);
  let cx=x-total/2;layers.forEach(l=>{const w=SEG*l.s;if(w<.5)return;const d=LAYERS[l.k];
    mk('rect',{x:cx,y,width:w,height:SH,rx:3,class:'e-seg',style:`fill:var(${d.c})`},g);
    if(l.s>.85)mk('text',{x:cx+w/2,y:y+SH/2+5,class:'e-lab','text-anchor':'middle'},g,d.short);
    if(flash===l.k)mk('rect',{x:cx-3,y:y-3,width:w+6,height:SH+6,rx:5,class:'e-flash'},g);
    cx+=w});
  if(anchor){const [nx,ny]=npos(anchor),[nw,nh]=nsize(anchor);const cs={class:'e-lnk',style:'stroke-dasharray:3 4;stroke-width:1.5'};
    if(below(anchor))mk('line',{...cs,x1:x,y1:y-4,x2:x,y2:ny+nh/2+4},g);else if(vert||right(anchor))mk('line',{...cs,x1:x-total/2-4,y1:y+SH/2,x2:nx+nw/2+4,y2:y+SH/2},g);else mk('line',{...cs,x1:x,y1:y+SH+4,x2:x,y2:ny-nh/2-4},g)}}
const full=pkt=>pkt.map(l=>({k:l.k,s:1}));
function dropMark(st){if(!st.drop||EXT||!node(st.drop))return;const [x,y]=ppos(st.drop);mk('text',{x,y:y+SH-2,class:'e-pkt e-drop t-drop','text-anchor':'middle','data-tip':L('报文被丢弃','Packet dropped')},$('fx'),'✕')}
/* 放报文：停在某处（at）画完整分层块；移动中（pt）画贴着路径走的小色块。外部场景里按 upx() 缩放 */
function placePkt(layers,at,pt,flash){
  if(!EXT){if(pt)return drawTok(layers,pt);return drawPkt(layers,at&&ppos(at),flash,at)}
  const u=U();if(pt){drawTok(layers,[0,0]);const g=$('fx').querySelector('.e-pkt');if(g)g.setAttribute('transform',`translate(${pt[0]} ${pt[1]}) scale(${u})`);return}
  if(!at){drawPkt(layers,null);return}const q=ept(at);drawPkt(layers,[0,-SH-30],flash,null);const g=$('fx').querySelector('.e-pkt');if(!g)return;
  mk('line',{x1:0,y1:-28,x2:0,y2:-4,class:'e-lnk',style:'stroke-dasharray:3 4;stroke-width:1.5'},g);mk('circle',{cx:0,cy:0,r:4,class:'e-dot'},g);
  g.setAttribute('transform',`translate(${q[0]} ${q[1]}) scale(${u})`)}

/* ---------- 卡片：报文 ---------- */
function fieldVal(v){if(!v||typeof v!=='object')return esc(v);return esc(v.v)+(v.o?`<small>${esc(T(v.o))}</small>`:'')}
function pktHTML(n){const {st,info}=stateAt(n);
  if(!st.pkt.length&&!info.del.length)return `<p class="empty">${st.drop?L('报文已经被丢弃。','The packet has been dropped.'):L('这一步没有报文在传。','No packet is moving in this step.')}</p>`;
  let h=`<div class="card-sub"><b>${L(`第 ${n+1} 步`,`Step ${n+1}`)}</b><small>${L(`${st.pkt.length} 层 · 外层在上`,`${st.pkt.length} layer${st.pkt.length===1?'':'s'} · outer on top`)}</small></div>`;
  info.del.forEach(ly=>{const d=LAYERS[ly.k];h+=`<div class="ly ghost" style="--c:var(${d.c})"><div class="ly-h"><b>${L(d.zh,d.en)}</b><em class="badge">${ly.drop?L('丢弃','dropped'):L('本步剥掉','stripped')}</em></div></div>`});
  st.pkt.forEach(ly=>{const d=LAYERS[ly.k];const added=info.add.has(ly.k);
    h+=`<div class="ly${added?' add':''}" style="--c:var(${d.c})"><div class="ly-h"><b>${L(d.zh,d.en)}</b>${d.src?`<span>${esc(d.src)}</span>`:''}${added?`<em class="badge">${L('本步封装','added')}</em>`:''}</div><dl>`;
    for(const fk in d.f){if(!(fk in ly.f))continue;const path=ly.k+'.'+fk;const chg=path in info.chg;
      h+=`<div class="fd${chg?' chg':''}"><dt>${esc(T(d.f[fk]))}</dt><dd>${chg?`<s>${esc(val(info.chg[path]))}</s> → <b>${fieldVal(ly.f[fk])}</b>`:fieldVal(ly.f[fk])}</dd></div>`}
    h+='</dl></div>'});
  if(Object.keys(info.chg).length)h+=`<p class="legend"><i></i>${L('高亮的字段在这一步被改写，显示「旧值 → 新值」。','Highlighted fields changed in this step, shown as old → new.')}</p>`;
  return h}

/* ---------- 卡片：讲解与表项 ---------- */
function tblHTML(n,st,info){const s=LS.flows[fi].steps[n],dev=s.dev,T0=LS.tables&&LS.tables[dev];
  if(!T0)return '';const want=(s.tbls||LS.flows[fi].tbls||Object.keys(T0)).filter(k=>T0[k]);/* 流程级 tbls 可列多台设备的表名，只显示当前设备有的 */let h='';
  want.forEach(k=>{const def=T0[k],key=dev+'.'+k,rows=st.tables[dev][k].rows.filter(r=>r.delAt==null||r.delAt>=n),m=(s.tb||{})[key]||{};const used=new Set();
    h+=`<div class="tb"><h3>${esc(T(def.t))}</h3><div class="tbw"><table><thead><tr><th></th>${def.cols.map(c=>`<th>${esc(T(c))}</th>`).join('')}</tr></thead><tbody>`;
    if(!rows.length)h+=`<tr><td></td><td colspan="${def.cols.length}" class="empty">${L('（空）','(empty)')}</td></tr>`;
    rows.forEach(r=>{const id=key+'#'+r.id,pick=m.pick===r.id,match=(m.match||[]).includes(r.id),add=info.rowAdd.has(id),del=r.delAt===n;
      const mark=pick?['pick',L('★ 选中','★ chosen')]:match?['match',L('匹配','match')]:del?['del',L('删除','removed')]:add?['add',L('新增','new')]:r.off?['off',T(r.off)]:null;
      if(mark)used.add(mark[0]);
      h+=`<tr data-key="${key}" class="${[pick&&'pick',match&&'match',add&&'add',del&&'del',r.off&&'off'].filter(Boolean).join(' ')}"><td class="mk">${mark?esc(mark[1]):''}</td>${r.c.map((c,ci)=>{const o=info.cell[id+'#'+ci];return `<td>${o!=null?`<s>${esc(T(o))}</s> → <b>${esc(T(c))}</b>`:esc(T(c))}</td>`}).join('')}</tr>`});
    h+='</tbody></table></div>';
    const lg=[];
    if(used.has('add'))lg.push(L('「新增」：这一步才出现的表项。','"new": the entry appears in this step.'));
    if(used.has('del'))lg.push(L('「删除」：这一步被删掉的表项，下一步就不见了。','"removed": the entry is deleted in this step and is gone from the next step.'));
    if(used.has('match')||used.has('pick'))lg.push(m.legend?T(m.legend):def.legend?T(def.legend):L('「匹配」：网段包含目的地址，能用来转发。「★ 选中」：匹配的路由里掩码最长的一条，实际按它转发（最长匹配）。','"match": the prefix contains the destination, so it could be used. "★ chosen": the matching route with the longest mask, which is actually used (longest match).'));
    if(used.has('off'))lg.push(L('灰色行：在表里但没有生效。','Grey rows: present but not in use.'));
    if(lg.length)h+=`<p class="legend">${lg.map(esc).join(' ')}</p>`;
    h+='</div>'});
  return h?`<p class="dev">${L('当前设备：','Device: ')}${esc(T(node(dev)?.dn||node(dev)?.t||dev))}</p>`+h:''}
function notesHTML(n){const F=LS.flows[fi],s=F.steps[n],{st,info}=stateAt(n);
  let h=`<div class="eyebrow">${esc(T(LS.t))}${F.page?'':` · ${L('步骤','Step')} ${n+1} / ${F.steps.length}`}</div><h2>${esc(T(F.t))}</h2><div class="en">${esc(LANG==='en'?F.t[0]:F.t[1])}</div>`;
  if(F.page)h+=`<p class="lead">${esc(T(s.t))}</p>`;
  if(s.pts)h+=`<ul class="pts">${s.pts.map(p=>`<li>${esc(T(p))}</li>`).join('')}</ul>`;
  if(s.tip)h+=`<p class="ltip">👆 ${esc(T(s.tip))}</p>`;  /* tip：操作提示，例如「点击某一层查看介绍」 */
  /* sec：分节讲解（每节一个小标题 + 几句话），用于不分步的概念页，例如 A1 流程 0 的各层原理 */
  if(s.sec)h+=s.sec.map(x=>`<div class="lsec"><h4>${esc(T(x.h))}</h4>${x.p.map(p=>`<p>${esc(T(p))}</p>`).join('')}</div>`).join('');
  if(n===F.steps.length-1&&F.foot)h+=`<p class="foot"><b>${L('小结','Summary')}</b> ${esc(T(F.foot))}</p>`;
  h+=tblHTML(n,st,info);
  h+=`<details class="srcs"><summary>${L('来源与声明','Sources and notice')}</summary><ul class="src">${(LS.src||[]).map(([t,u])=>`<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(T(t))}</a></li>`).join('')}</ul>
    <p class="note">${L('地址、MAC、校验和等为示意。个人学习项目，非华为官方内容。','Addresses, MACs, checksums and similar values are examples. Personal learning project, not official Huawei content.')}</p></details>`;
  return h}
/* 卡片内容超出时，把本步的重点滚到可见处，不滚动整页 */
function focusIn(box,sel){if(!box||box.scrollHeight<=box.clientHeight+1)return;const t=box.querySelector(sel);if(!t){box.scrollTop=0;return}
  const y=t.getBoundingClientRect().top-box.getBoundingClientRect().top+box.scrollTop;box.scrollTop=Math.max(0,y-box.clientHeight/3)}
function renderNotes(){const pi=$('pane-info');const open=pi.querySelector('details.srcs[open]');pi.innerHTML=notesHTML(cur);if(open)pi.querySelector('details.srcs').open=true;focusIn($('card-info').querySelector('.card-b'),'tr.pick,tr.add,tr.del')}
function renderPanels(n){$('pane-pkt').innerHTML=pktHTML(n);renderNotes();focusIn($('card-pkt').querySelector('.card-b'),'.fd.chg,.ly.add,.ly.ghost')}
/* 概念页（flow.page）：只有一页，不显示步骤条和气泡，步骤说明写在右侧讲解里（2026-12-29 用户评审 A1） */
const isPage=()=>!!(LS&&!EXT&&LS.flows[fi]&&LS.flows[fi].page);
function renderBar(n){const F=LS.flows[fi];$('stepbar').hidden=isPage();$('stepn').textContent=`${n+1} / ${F.steps.length}`;$('steptext').textContent=T(F.steps[n].t);
  const bb=bubble();bb.innerHTML=`<b>${n+1} / ${F.steps.length}</b>${esc(T(F.steps[n].t))}`;bb.hidden=isPage();bb.classList.remove('in');void bb.offsetWidth;bb.classList.add('in');
  $('sprev').disabled=n===0;$('snext').textContent=n===F.steps.length-1?L('从头再来 ⟲','Start over ⟲'):L('下一步 ›','Next ›');
  const sl=$('steplist');if(sl.dataset.k!==LS.id+fi+LANG){sl.dataset.k=LS.id+fi+LANG;sl.innerHTML='';F.steps.forEach((s,i)=>{const li=document.createElement('li');li.textContent=T(s.t).split(/[。.：:]/)[0];li.onclick=e=>{e.stopPropagation();sl.hidden=true;jump(i)};sl.appendChild(li)})}
  [...sl.children].forEach((li,i)=>li.classList.toggle('cur',i===n))}

/* ---------- 播放器 ---------- */
function showStatic(n){stopAnim();cur=n;const {st}=stateAt(n);const sc=$('scene');if(EXT?!vpq('.e-trails'):!sc.querySelector('.e-nd'))drawScene(sc);markScene(n);
  drawTrails(st.trail,n);placePkt(full(st.pkt),st.at,null,null);dropMark(st);$('fx').querySelectorAll('.e-fly').forEach(x=>x.remove());renderPanels(n);drawLooks(n,stateAt(n).info);renderBar(n);cliStep();
  if(n===LS.flows[fi].steps.length-1){markSeen(LS.kb);(LS.flows[fi].kb||[]).forEach(markSeen)}}
function stopAnim(){if(anim){cancelAnimationFrame(anim.raf);anim=null}clearAuto()}
/* 让本步的重点闪一下：高亮设备、改动的报文字段、表项标记行。重播和每一步开始时都用，减少动态效果时也保留（只变颜色不移动） */
function flashStep(){const els=[...document.querySelectorAll('#scene .e-nd.hl .d-box,#pane-pkt .fd.chg,#pane-pkt .ly.add,#pane-info tr.pick,#pane-info tr.add,#pane-info tr.del')];
  els.forEach(e=>e.animate&&e.animate([{outline:'3px solid var(--hl)',outlineOffset:'2px'},{outline:'3px solid transparent',outlineOffset:'2px'}],{duration:1100,easing:'ease-out'}))}
function play(n){stopAnim();cur=n;renderBar(n);renderPanels(n);markScene(n);cliStep();
  if(reduce()){showStatic(n);flashStep();return afterStep()}
  const st=n>0?stateAt(n-1).st:(()=>{const F=LS.flows[fi];const s={pkt:[],at:F.start||null,drop:null,lastDel:{},trail:[],tables:baseTables()};(F.init||[]).forEach(op=>applyOp(s,op,null,-1));return s})();
  const anim1=op=>op.add||op.ins||op.del||op.set||op.move||op.moves||op.drop||op.fly;
  LS.flows[fi].steps[n].ops.filter(op=>!anim1(op)).forEach(op=>applyOp(st,op,null,n));  // 定位、表项等不做动画，先生效
  drawLooks(n,stateAt(n).info);
  const phases=LS.flows[fi].steps[n].ops.filter(anim1).map(op=>({op,dur:op.move||op.moves?1500:op.fly?1100:op.drop?900:op.set?700:650}));
  if(!phases.length)phases.push({op:{},dur:1100});
  let pi=0,t0=null;const tok={};anim=tok;
  const frame=ts=>{if(anim!==tok)return;if(t0==null)t0=ts;const ph=phases[pi],p=Math.min(1,(ts-t0)/ph.dur),e=p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;
    const op=ph.op;let layers=full(st.pkt),flash=null,mv=null;
    if(op.add)layers=[{k:op.add[0],s:e},...layers];
    else if(op.ins){const j=layers.findIndex(l=>l.k===op.ins[2])+1;layers=[...layers.slice(0,j),{k:op.ins[0],s:e},...layers.slice(j)]}
    else if(op.del)layers=layers.map(l=>l.k===op.del?{k:l.k,s:1-e}:l);
    else if(op.set)flash=Math.floor(p*6)%2===0?op.set[0].split('.')[0]:null;
    else if(op.move||op.moves){const ms=op.moves||[op.move];markScene(n,ms);drawTrails(st.trail,n,ms.map(m=>({a:m[0],b:m[1],e})));
      const at=m=>{if(EXT)return along(epath(...m),e);const q=linkSeg(m[0],m[1]);if(q)return [q[0]+(q[2]-q[0])*e,q[1]+(q[3]-q[1])*e];const a=ppos(m[0]),b=ppos(m[1]);return [a[0]+(b[0]-a[0])*e,a[1]+(b[1]-a[1])*e+SH/2]};
      mv=op.moves?ms.map(at):at(op.move)}
    else if(op.drop)layers=layers.map(l=>({k:l.k,s:1-e}));
    else if(op.fly)drawFly(op.fly,st,p);
    if(!op.move&&!op.moves)drawTrails(st.trail,n);
    placePkt(layers,st.at,mv,flash);
    if(p>=1){applyOp(st,op,null,n);pi++;t0=null;if(pi>=phases.length){anim=null;showStatic(n);flashStep();return afterStep()}}
    tok.raf=requestAnimationFrame(frame)};
  tok.raf=requestAnimationFrame(frame);flashStep()}
let auto=false;
function setAuto(v){auto=v;ls.set('dc-auto',v?'1':'0');const b=$('sauto');b.setAttribute('aria-pressed',String(v));b.classList.toggle('on',v);b.textContent=v?L('❚❚ 暂停自动','❚❚ Pause'):L('▶ 自动播放','▶ Autoplay');
  b.title=v?L('停止自动播放','Stop autoplay'):L('每一步播完自动进入下一步','Go to the next step automatically')}
/* 自动播放的停顿：按这一步要读的文字量（气泡 + 要点）留阅读时间，约每秒 4 个汉字 / 15 个英文字母，4～25 秒；
   报文移动的步骤也一样（2026-12-28 ARP 原型评审：原来移动步骤只停 1.2 秒，来不及读）。停留时自动播放按钮上显示倒计时。 */
let autoTick=null;
function autoLabel(sec){const b=$('sauto');if(!auto)return;b.textContent=sec!=null?L(`❚❚ 暂停 · ${sec} 秒`,`❚❚ Pause · ${sec}s`):L('❚❚ 暂停自动','❚❚ Pause')}
function clearAuto(){clearTimeout(autoTimer);clearInterval(autoTick);autoTick=null;autoLabel(null)}
function readMs(s){const txt=[T(s.t),...(s.pts||[]).map(T)].join('');const n=txt.length;return Math.min(25000,Math.max(4000,n*(LANG==='en'?67:250)))}
function afterStep(){clearAuto();if(!auto||cur>=LS.flows[fi].steps.length-1)return;const wait=readMs(LS.flows[fi].steps[cur]),end=Date.now()+wait;
  autoLabel(Math.ceil(wait/1000));autoTick=setInterval(()=>autoLabel(Math.max(0,Math.ceil((end-Date.now())/1000))),500);
  autoTimer=setTimeout(()=>{clearAuto();next()},wait)}
/* 动画进行中点下一步：只把这一步播完，再点才进入下一步（2026-12-12 评审决定） */
function next(){if(!LS)return;if(anim){showStatic(cur);return afterStep()}if(cur>=LS.flows[fi].steps.length-1){play(0);return}play(cur+1)}
function prev(){if(LS&&cur>0)showStatic(cur-1)}
function jump(n){if(LS)showStatic(Math.max(0,Math.min(LS.flows[fi].steps.length-1,n)))}

/* ---------- 演示命令行（只读，跟随当前步骤的路由器） ---------- */
const pad=(s,n)=>String(s).padEnd(n);
const kw=(tok,word,min=1)=>!!tok&&tok.length>=min&&word.startsWith(tok.toLowerCase());
const ip2n=ip=>ip.split('.').reduce((a,b)=>a*256+(+b),0);
const isIP=s=>/^(\d{1,3})(\.\d{1,3}){3}$/.test(s||'')&&s.split('.').every(x=>+x<=255);
const GE=s=>String(s).replace(/^GE/,'GigabitEthernet');
let cliDev=null,outBuf={},autoRan={};
const cliDevs=()=>Object.keys(LS.cli||{});
function cliPrint(t,cls){const o=$('lout');const sp=document.createElement('span');if(cls)sp.className=cls;sp.textContent=t+'\n';o.appendChild(sp);o.scrollTop=o.scrollHeight;outBuf[cliDev]=o.innerHTML}
const RT_HEAD='Destination/Mask    Proto   Pre  Cost  NextHop         Interface';
const rtLine=r=>`${pad(r[0],20)}${pad(r[1],8)}${pad(r[2],5)}${pad(r[3],6)}${pad(r[4],16)}${GE(r[5])}`;
function liveRows(key){const {st}=stateAt(cur);const [d,k]=key.split('.');const t=st.tables[d]&&st.tables[d][k];return t?t.rows.filter(r=>r.delAt==null||r.delAt>cur).filter(r=>!r.off).map(r=>r.c):[]}
function exec(line){const raw=line.trim();const nm=T(node(cliDev)?.cli||cliDev.toUpperCase());cliPrint(`<${nm}>${raw}`,'p');if(!raw)return;
  const t=raw.split(/\s+/);
  if(raw==='?'||kw(t[0],'help',4))return cliHelp();
  if(kw(t[0],'display',2)){
    if(kw(t[1],'ip',2)&&kw(t[2],'routing-table',2)){const rows=liveRows(cliDev+'.rt');
      if(t[3]&&!isIP(t[3]))return cliErr();
      if(t[3]){const a=ip2n(t[3]);let best=null;rows.forEach(r=>{const [net,len]=r[0].split('/');const m=+len===0?0:(0xffffffff<<(32-len))>>>0;if(((a&m)>>>0)===((ip2n(net)&m)>>>0)&&(!best||+len>+best[0].split('/')[1]))best=r});
        if(!best)return cliPrint(L('（没有匹配的路由，报文会被丢弃）','(no matching route; the packet would be dropped)'),'h');
        cliPrint(`Routing Table : Public\nSummary Count : 1\n\n${RT_HEAD}\n\n${rtLine(best)}`);
        return cliPrint(L(`↑ 最长匹配：${t[3]} 命中 ${best[0]}`,`↑ Longest match: ${t[3]} hits ${best[0]}`),'h')}
      cliPrint(`Routing Tables: Public\n         Destinations : ${rows.length}        Routes : ${rows.length}\n\n${RT_HEAD}\n\n${rows.map(rtLine).join('\n')}`);
      return cliPrint(L('（节选，只列出本课用到的路由）','(excerpt: only routes used in this lesson)'),'h')}
    if(kw(t[1],'arp',2)&&!t[2]){const rows=liveRows(cliDev+'.arp');cliPrint(`IP ADDRESS      MAC ADDRESS     INTERFACE\n------------------------------------------------\n${rows.map(r=>`${pad(r[0],16)}${pad(r[1],16)}${GE(r[2])}`).join('\n')}`);return cliPrint(L('（节选）','(excerpt)'),'h')}
    if(kw(t[1],'ip',2)&&kw(t[2],'interface',3)&&kw(t[3],'brief',2)){const ifs=(LS.cli[cliDev].ifs||[]);return cliPrint(`Interface                         IP Address/Mask      Physical   Protocol\n${ifs.map(([n,ip])=>`${pad(GE(n),34)}${pad(ip,21)}${pad('up',11)}up`).join('\n')}`)}}
  if(kw(t[0],'system-view',3))return cliPrint(L('演示里的设备只能查看。想练配置命令，切到「设备结构」里的路由器，用那里的命令行。','Devices in a lesson are view-only. To practise configuration, use the CLI on the router in the device views.'),'h');
  cliErr()}
function cliErr(){cliPrint("Error: Unrecognized command found at '^' position.",'e')}
function cliHelp(){[['display ip routing-table','查看路由表','routing table'],['display ip routing-table <IP>','查这个地址会命中哪条路由','which route an address hits'],
  ['display arp','查看 ARP 表','ARP table'],['display ip interface brief','查看三层接口','layer-3 interfaces']].forEach(([c,zh,en])=>cliPrint(`${pad(c,32)}${L(zh,en)}`,'h'));
  cliPrint(L('关键字可以缩写，例如 dis ip rou。','Keywords can be shortened, e.g. dis ip rou.'),'h')}
function setCliDev(d){if(!d)return;cliDev=d;$('lout').innerHTML=outBuf[d]||'';$('lout').scrollTop=1e9;$('lprm').textContent=`<${T(node(d)?.cli||d.toUpperCase())}>`;
  [...$('lclidev').children].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.d===d)))}
function cliChips(){const s=LS.flows[fi].steps[cur];const list=[...(s.cli?[s.cli]:[]),'display ip routing-table','display arp','display ip interface brief','?'];
  const c=$('lchips');c.innerHTML='';[...new Set(list)].forEach((x,i)=>{const b=document.createElement('button');b.type='button';b.textContent=x;if(s.cli&&i===0){b.className='sug';b.title=L('这一步推荐的命令','Suggested for this step')}b.onclick=()=>exec(x);c.appendChild(b)})}
function cliAuto(){const s=LS.flows[fi].steps[cur];if(!LS.cli||$('card-cli').hidden||!s.cli||autoRan[fi+':'+cur]===cliDev)return;autoRan[fi+':'+cur]=cliDev;exec(s.cli)}
function cliStep(){const d=LS.flows[fi].steps[cur].dev;if(LS.cli&&LS.cli[d]&&d!==cliDev)setCliDev(d);cliChips();cliAuto()}
function cliInit(){outBuf={};autoRan={};const devs=cliDevs();cliDev=devs[0]||null;
  $('lclidev').innerHTML=devs.map(d=>`<button type="button" data-d="${d}">${esc(T(node(d)?.cli||d.toUpperCase()))}</button>`).join('');
  [...$('lclidev').children].forEach(b=>b.onclick=()=>setCliDev(b.dataset.d));
  devs.forEach(d=>{cliDev=d;$('lout').innerHTML='';outBuf[d]='';cliPrint(L(`模拟 ${T(node(d)?.cli||d)} 的命令行（教学模拟，只支持查看命令）。\n点下面的命令按钮，或者输入命令后回车；输入 ? 查看全部命令。\n黄色按钮是这一步推荐的命令，打开命令行时会自动执行一次。`,`Simulated CLI of ${T(node(d)?.cli||d)} (teaching simulation, display commands only).\nClick a command button below, or type one and press Enter; type ? for all commands.\nThe highlighted button is this step's suggested command; it runs once while the CLI is open.`),'h')});
  setCliDev(devs[0])}

/* ---------- 挂载 / 卸载 ---------- */
/* id：LESSONS 里的课程；课程也可以是函数（例如单板课按槽位号生成），arg 传给它 */
function mount(id,flow=0,arg){const D0=LESSONS[id];LS=typeof D0==='function'?D0(arg):D0;if(!LS)return false;EXT=!!LS.ext;setAuto(ls.get('dc-auto')==='1');document.getElementById('app').classList.add('lesson');$('stepbar').hidden=false;$('card-pkt').hidden=false;
  $('sclose').hidden=!EXT;$('cli-main').hidden=!!LS.cli;$('cli-lesson').hidden=!LS.cli;cliInit();fi=Math.min(flow,LS.flows.length-1);drawScene($('scene'));Cards.title();lkLoop();return true}
function start(f){if(!LS)return;const was=SC();fi=f;pickId=null;stopAnim();if(!EXT&&SC()!==was){drawScene($('scene'));if(api.onScene)api.onScene()}autoRan={};$('steplist').dataset.k='';showStatic(0);syncFlowButtons()}
function syncFlowButtons(){[...document.querySelectorAll('#flows button')].forEach((b,i)=>b.classList.toggle('playing',i===fi))}
function unmount(){stopAnim();if(!LS)return;if(EXT){$('fx').querySelectorAll('.e-ext').forEach(e=>e.remove());$('scene').querySelectorAll('.flash').forEach(e=>e.classList.remove('flash'))}LS=null;EXT=false;$('sclose').hidden=true;document.getElementById('app').classList.remove('lesson');$('stepbar').hidden=true;$('card-pkt').hidden=true;$('cli-main').hidden=false;$('cli-lesson').hidden=true;$('fx').querySelectorAll('.e-pkt,.e-fly').forEach(e=>e.remove());cancelAnimationFrame(lkRaf);lkSig='x';drawLinks();if($('bubble'))$('bubble').hidden=true;Cards.title()}
/* 外部场景缩放、平移后：只重新摆报文、轨迹和标签，让它们在屏幕上大小不变 */
function rescale(){if(!LS||!EXT||anim)return;const {st,info}=stateAt(cur);drawTrails(st.trail,cur);placePkt(full(st.pkt),st.at,null,null);drawLooks(cur,info)}
function redraw(){if(!LS)return;if(!EXT)drawScene($('scene'));showStatic(cur)}
function lang(){setAuto(auto);if(!LS)return;const keepCur=cur;cliInit();cur=keepCur;$('steplist').dataset.k=''}

/* ---------- 步骤条与命令行的事件 ---------- */
$('sclose').onclick=()=>{if(api.onClose)api.onClose();else unmount()};
$('snext').onclick=next;$('sprev').onclick=prev;$('sreplay').onclick=()=>LS&&play(cur);
$('slist').onclick=e=>{e.stopPropagation();const l=$('steplist');l.hidden=!l.hidden;$('slist').setAttribute('aria-expanded',String(!l.hidden))};
document.addEventListener('click',e=>{const l=$('steplist');if(!l.hidden&&!l.contains(e.target)){l.hidden=true;$('slist').setAttribute('aria-expanded','false')}});
const ls={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
/* 打开自动播放：立刻进入下一步（在最后一步时从头开始）；关闭：停在当前画面 */
$('sauto').onclick=()=>{setAuto(!auto);if(!LS)return;if(auto){if(!anim){clearAuto();next()}}else clearAuto()};
document.addEventListener('keydown',e=>{if(!LS||e.target.closest('input,select,textarea,button'))return;
  if(e.key==='ArrowRight'||e.key===' '){e.preventDefault();next()}else if(e.key==='ArrowLeft'){e.preventDefault();prev()}});
$('lcmd').addEventListener('keydown',e=>{if(e.key==='Enter'){exec($('lcmd').value);$('lcmd').value=''}});

const api={mount,unmount,rescale,ext:()=>EXT,start,redraw,lang,next,prev,jump,play,cliAuto,
  on:()=>!!LS,flows:()=>LS?LS.flows:[],flow:()=>fi,cur:()=>cur,busy:()=>!!anim,notes:()=>LS&&renderNotes(),pick,
  cli:c=>{exec(c);return $('lout').textContent},
  sig:()=>$('pane-pkt').innerHTML+'|'+$('pane-info').innerHTML+'|'+[...$('fx').querySelectorAll('.e-pkt')].map(e=>e.outerHTML).join('')+'|'+(vpq('.e-trails')||{}).innerHTML+'|'+[...$('scene').querySelectorAll('.flash')].map(e=>e.dataset.id).join(',')+'|'+[...document.querySelectorAll('#scene .e-nd.hl')].map(e=>e.dataset.id).join(',')};
return api;
})();
