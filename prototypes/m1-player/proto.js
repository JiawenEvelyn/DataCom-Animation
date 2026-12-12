/* M1 原型：手动分步播放器 + 报文透视 + 表项面板。
   只用于评审 spec 001，不接入主站代码。数据结构按 spec 001 第 4 节：
   协议字典 LAYERS + 步骤数组 STEPS（ops 依次作用在报文上），第 N 步的状态 = 从空报文顺序执行第 1～N 步的 ops。 */
'use strict';
const store={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
let LANG=store.get('dc-lang')==='en'?'en':'zh';
const L=(zh,en)=>LANG==='en'?en:zh;
const $=id=>document.getElementById(id);
const NS='http://www.w3.org/2000/svg';
function el(tag,attrs,parent,text){const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);if(text!=null)e.textContent=text;if(parent)parent.appendChild(e);return e}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ---------- 协议字典 ---------- */
const LAYERS={
  eth:{zh:'以太网头',en:'Ethernet header',short:'ETH',c:'--l-eth',src:'IEEE 802.3',
    f:{dmac:['目的 MAC','Destination MAC'],smac:['源 MAC','Source MAC'],type:['类型','EtherType']}},
  ipv4:{zh:'IPv4 头',en:'IPv4 header',short:'IPv4',c:'--l-ip',src:'RFC 791',
    f:{src:['源 IP','Source IP'],dst:['目的 IP','Destination IP'],ttl:['TTL 生存时间','TTL'],proto:['协议','Protocol'],chk:['首部校验和','Header checksum']}},
  tcp:{zh:'TCP 头',en:'TCP header',short:'TCP',c:'--l-tcp',src:'RFC 9293',
    f:{sport:['源端口','Source port'],dport:['目的端口','Destination port'],flags:['标志','Flags']}},
  data:{zh:'数据',en:'Payload',short:'DATA',c:'--l-data',src:'HTTP',
    f:{body:['内容','Content']}}};

/* 示意用的地址（MAC 用本地管理地址段，避免对应真实厂商） */
const MAC={pc:['0200-0000-0010','PC','PC'],r1a:['0200-0000-0101','R1 GE1/0/0','R1 GE1/0/0'],r1b:['0200-0000-0102','R1 GE1/0/1','R1 GE1/0/1'],
  r2a:['0200-0000-0201','R2 GE1/0/1','R2 GE1/0/1'],r2b:['0200-0000-0202','R2 GE1/0/0','R2 GE1/0/0'],srv:['0200-0000-0050','服务器','Server']};
const mac=k=>({v:MAC[k][0],o:[MAC[k][1],MAC[k][2]]});
const V=(v,zh,en)=>({v,o:zh?[zh,en]:null});
const val=x=>typeof x==='object'?x.v:x;
const ETH=(d,s)=>({dmac:mac(d),smac:mac(s),type:V('0x0800','IPv4','IPv4')});

/* ---------- 拓扑 ---------- */
const NODES={pc:{x:90,t:['PC','PC'],s:['10.1.1.10/24','GW 10.1.1.1']},
  r1:{x:380,t:['路由器 R1','Router R1'],s:['','']},
  r2:{x:680,t:['路由器 R2','Router R2'],s:['','']},
  srv:{x:970,t:['服务器','Server'],s:['172.16.1.5/24','Web :80']}};
const BW=150,BH=78,SH=32,ORDER=['pc','r1','r2','srv'];
/* 两种排布：宽屏横排，窄屏竖排（手机上节点不至于太小） */
let VERT=false;
const npos=id=>VERT?[120,70+140*ORDER.indexOf(id)]:[NODES[id].x,190];
const segW=()=>VERT?44:58;
const ppos=id=>{const [x,y]=npos(id);return VERT?[300,y-SH/2]:[x,86]};
const LINKS=[['pc','r1','eth0','GE1/0/0','10.1.1.0/24','.10','.1'],['r1','r2','GE1/0/1','GE1/0/1','10.2.2.0/30','.1','.2'],['r2','srv','GE1/0/0','eth0','172.16.1.0/24','.1','.5']];

/* ---------- 表项 ---------- */
const RT_COLS=['Destination/Mask','Proto','Pre','Cost','NextHop','Interface'];
const TABLES={
  pc:{rt:{t:['PC 路由表（简化）','PC routing table (simplified)'],cols:['Destination/Mask','NextHop','Interface'],rows:[['10.1.1.0/24','On-link','eth0'],['0.0.0.0/0','10.1.1.1','eth0']]},
      arp:{t:['PC ARP 缓存','PC ARP cache'],cols:['IP','MAC','Interface'],rows:[['10.1.1.1',MAC.r1a[0],'eth0']]}},
  r1:{rt:{t:['R1 路由表 display ip routing-table（节选）','R1: display ip routing-table (excerpt)'],cols:RT_COLS,rows:[
        ['10.1.1.0/24','Direct','0','0','10.1.1.1','GE1/0/0'],['10.2.2.0/30','Direct','0','0','10.2.2.1','GE1/0/1'],
        ['172.16.0.0/16','OSPF','10','2','10.2.2.2','GE1/0/1'],['172.16.1.0/24','OSPF','10','3','10.2.2.2','GE1/0/1'],
        ['0.0.0.0/0','Static','60','0','198.51.100.2','GE1/0/2']]},
      arp:{t:['R1 ARP 表 display arp（节选）','R1: display arp (excerpt)'],cols:['IP ADDRESS','MAC ADDRESS','INTERFACE'],rows:[['10.1.1.10',MAC.pc[0],'GE1/0/0'],['10.2.2.2',MAC.r2a[0],'GE1/0/1']]}},
  r2:{rt:{t:['R2 路由表 display ip routing-table（节选）','R2: display ip routing-table (excerpt)'],cols:RT_COLS,rows:[
        ['10.1.1.0/24','OSPF','10','2','10.2.2.1','GE1/0/1'],['10.2.2.0/30','Direct','0','0','10.2.2.2','GE1/0/1'],
        ['172.16.1.0/24','Direct','0','0','172.16.1.1','GE1/0/0']]},
      arp:{t:['R2 ARP 表 display arp（节选）','R2: display arp (excerpt)'],cols:['IP ADDRESS','MAC ADDRESS','INTERFACE'],rows:[['10.2.2.1',MAC.r1b[0],'GE1/0/1'],['172.16.1.5',MAC.srv[0],'GE1/0/0']]}}};

/* ---------- 课程步骤 ---------- */
const STEPS=[
  {dev:'pc',hl:['pc'],ops:[{add:['data',{body:V('GET / HTTP/1.1','HTTP 请求','HTTP request')}]},
      {add:['tcp',{sport:'50000',dport:V('80','HTTP','HTTP'),flags:'PSH, ACK'}]},
      {add:['ipv4',{src:V('10.1.1.10','PC','PC'),dst:V('172.16.1.5','服务器','Server'),ttl:'64',proto:V('6','TCP','TCP'),chk:V('0x3c1e','示意','example')}]}],
    t:['PC 上的浏览器要访问服务器 172.16.1.5 的网页。HTTP 请求先交给 TCP，加上源端口 50000、目的端口 80；再交给 IP，加上源 IP、目的 IP 和 TTL。',
       'A browser on the PC requests a web page from server 172.16.1.5. The HTTP request goes to TCP, which adds source port 50000 and destination port 80, then to IP, which adds source IP, destination IP and TTL.'],
    pts:[['封装是从里往外加头：数据 → TCP → IP → 以太网。透视面板里外层在上。','Encapsulation adds headers from the inside out: data → TCP → IP → Ethernet. In the inspector the outer layer is on top.']]},
  {dev:'pc',hl:['pc'],tb:{rt:{match:[0,1],pick:1},arp:{pick:0}},ops:[{add:['eth',ETH('r1a','pc')]}],
    t:['PC 判断目的 172.16.1.5 不在自己的网段 10.1.1.0/24，要交给默认网关 10.1.1.1。它在 ARP 缓存里查到网关的 MAC，封装以太网头。',
       'The PC sees that 172.16.1.5 is not in its own subnet 10.1.1.0/24, so the packet goes to the default gateway 10.1.1.1. It finds the gateway\'s MAC in its ARP cache and adds an Ethernet header.'],
    pts:[['同网段直接发给对方，不同网段交给网关。这个判断靠自己的 IP 地址和掩码。','Same subnet: send directly. Different subnet: send to the gateway. The PC decides using its own IP address and mask.'],
         ['ARP 把 IP 地址解析成 MAC 地址（RFC 826）。这里假设 ARP 缓存里已经有表项，ARP 的交互过程放在后面的课程演示。','ARP resolves an IP address to a MAC address (RFC 826). Here the entry is assumed to be cached already; the ARP exchange itself comes in a later lesson.']]},
  {dev:'pc',hl:['r1'],ops:[{move:['pc','r1']}],
    t:['报文从 PC 的网卡发出，经过链路到达 R1 的 GE1/0/0 接口。','The frame leaves the PC\'s NIC and arrives at R1\'s GE1/0/0 over the link.']},
  {dev:'r1',hl:['r1'],ops:[{del:'eth'}],
    t:['R1 看到目的 MAC 是自己接口的 MAC，收下报文，剥掉以太网头，露出 IP 头。','R1 sees that the destination MAC is its own interface\'s MAC, accepts the frame, and strips the Ethernet header to reach the IP header.'],
    pts:[['以太网头只在一段链路（一跳）上有效，每过一台路由器都会被剥掉、再重新封装。','An Ethernet header is only valid on one link (one hop). Every router strips it and writes a new one.']]},
  {dev:'r1',hl:['r1'],tb:{rt:{match:[2,3,4],pick:3}},cli:'display ip routing-table 172.16.1.5',ops:[],
    t:['R1 拿目的 IP 172.16.1.5 查路由表。172.16.0.0/16、172.16.1.0/24 和默认路由 0.0.0.0/0 都能匹配，按最长匹配选掩码最长的 172.16.1.0/24：下一跳 10.2.2.2，出接口 GE1/0/1。',
       'R1 looks up destination IP 172.16.1.5. 172.16.0.0/16, 172.16.1.0/24 and the default route 0.0.0.0/0 all match; longest match picks 172.16.1.0/24: next hop 10.2.2.2, out GE1/0/1.'],
    pts:[['最长匹配：一个地址同时落在几个网段里时，掩码越长、越精确的路由越优先。','Longest match: when an address falls in several prefixes, the longest, most specific mask wins.'],
         ['下面的路由表里，标「匹配」的行都包含这个地址，标「★ 选中」的是最终用来转发的。','In the routing table below, rows marked "match" contain the address; the one marked "★ chosen" is used for forwarding.']]},
  {dev:'r1',hl:['r1'],ops:[{set:['ipv4.ttl','63']},{set:['ipv4.chk',V('0x3d1e','示意','example')]}],
    t:['转发前，R1 把 TTL 减 1（64 → 63）。IP 头变了，首部校验和要重新计算。源 IP 和目的 IP 不变。',
       'Before forwarding, R1 decrements TTL (64 → 63). Because the IP header changed, its checksum is recomputed. Source and destination IPs stay the same.'],
    pts:[['TTL 减到 0 的报文会被丢弃，这样路由环路里的报文不会永远转下去（RFC 791）。','A packet whose TTL reaches 0 is dropped, so packets caught in a routing loop don\'t circle forever (RFC 791).'],
         ['IPv4 首部校验和只覆盖 IP 头，不覆盖数据。图中的校验和数值是示意。','The IPv4 header checksum covers only the header, not the data. The checksum values shown are examples.']]},
  {dev:'r1',hl:['r1'],tb:{arp:{pick:1}},cli:'display arp',ops:[{add:['eth',ETH('r2a','r1b')]}],
    t:['R1 在 ARP 表里查到下一跳 10.2.2.2 的 MAC，封装新的以太网头：源 MAC 换成出接口 GE1/0/1 的 MAC，目的 MAC 换成 R2 的 MAC。',
       'R1 finds next hop 10.2.2.2\'s MAC in its ARP table and writes a new Ethernet header: source MAC = its outgoing GE1/0/1, destination MAC = R2.']},
  {dev:'r1',hl:['r2'],ops:[{move:['r1','r2']}],
    t:['报文从 R1 的 GE1/0/1 发出，到达 R2。','The frame leaves R1 on GE1/0/1 and arrives at R2.']},
  {dev:'r2',hl:['r2'],tb:{rt:{match:[2],pick:2},arp:{pick:1}},cli:'display ip routing-table 172.16.1.5',ops:[{del:'eth'},{set:['ipv4.ttl','62']},{set:['ipv4.chk',V('0x3e1e','示意','example')]},{add:['eth',ETH('srv','r2b')]}],
    t:['R2 重复同样的过程：剥掉以太网头，查表命中直连路由 172.16.1.0/24（服务器就在这个网段），TTL 63 → 62，再封装新的以太网头发给服务器。',
       'R2 does the same: strips the Ethernet header, hits the direct route 172.16.1.0/24 (the server is on that subnet), decrements TTL 63 → 62, and writes a new Ethernet header toward the server.'],
    pts:[['命中直连路由时，目的地址就在本网段，所以 R2 用 ARP 找的是服务器 172.16.1.5 自己的 MAC。','With a direct route the destination is on the local subnet, so R2 looks up the MAC of the server 172.16.1.5 itself.']]},
  {dev:'r2',hl:['srv'],ops:[{move:['r2','srv']}],
    t:['报文从 R2 的 GE1/0/0 发出，到达服务器。','The frame leaves R2 on GE1/0/0 and reaches the server.']},
  {dev:'srv',hl:['srv'],ops:[{del:'eth'},{del:'ipv4'},{del:'tcp'}],
    t:['服务器发现目的 MAC、目的 IP 都是自己，逐层剥开：以太网头 → IP 头 → TCP 头，按目的端口 80 把 HTTP 请求交给 Web 服务。',
       'The server sees its own MAC and IP, so it strips the layers one by one: Ethernet → IP → TCP, and hands the HTTP request to the web service on port 80.'],
    pts:[['回顾这一路：源 IP 和目的 IP 始终不变；源 MAC 和目的 MAC 每一跳都换；TTL 每经过一台路由器减 1。','Looking back: source and destination IPs never changed; source and destination MACs changed at every hop; TTL dropped by 1 at every router.']]}];

const SOURCES=[['RFC 791 · Internet Protocol','https://www.rfc-editor.org/rfc/rfc791'],['RFC 826 · ARP','https://www.rfc-editor.org/rfc/rfc826'],
  ['RFC 9293 · TCP','https://www.rfc-editor.org/rfc/rfc9293'],[['华为百科：什么是 IP 路由','Huawei Info-Finder: What is IP routing'],'https://info.support.huawei.com/info-finder/encyclopedia/en/IP+routing.html']];

/* ---------- 状态：从头顺序执行 ops ---------- */
const clone=o=>JSON.parse(JSON.stringify(o));
function applyOp(st,op,info){
  if(op.add){const [k,f]=op.add;const ly={k,f:clone(f)};st.pkt.unshift(ly);
    if(info){info.add.add(k);const prev=st.lastDel[k];if(prev)for(const fk in ly.f)if(val(prev.f[fk])!==val(ly.f[fk]))info.chg[k+'.'+fk]=prev.f[fk]}}
  else if(op.del){const i=st.pkt.findIndex(l=>l.k===op.del);if(i>=0){const [ly]=st.pkt.splice(i,1);st.lastDel[ly.k]=ly;if(info)info.del.push(ly)}}
  else if(op.set){const [path,v]=op.set;const [k,fk]=path.split('.');const ly=st.pkt.find(l=>l.k===k);if(ly){if(info&&!(path in info.chg))info.chg[path]=ly.f[fk];ly.f[fk]=clone(v)}}
  else if(op.move){st.at=op.move[1]}}
function stateAt(n){const st={pkt:[],at:'pc',lastDel:{}};let info=null;
  for(let i=0;i<=n;i++){info={chg:{},add:new Set(),del:[]};STEPS[i].ops.forEach(op=>applyOp(st,op,info))}
  info.del=info.del.filter(d=>!st.pkt.some(l=>l.k===d.k));return {st,info}}

/* ---------- 舞台 ---------- */
const scene=$('scene'),fx=$('fx');
function drawScene(){scene.innerHTML='';const svg=$('svg');svg.setAttribute('viewBox',VERT?'0 0 400 575':'0 0 1060 300');
  LINKS.forEach(([a,b,pa,pb,net,ha,hb],i)=>{const [ax,ay]=npos(a),[bx,by]=npos(b);
    if(!VERT){const x1=ax+BW/2,x2=bx-BW/2,y=ay;
      el('line',{x1,y1:y,x2,y2:y,class:'lnk',id:'lnk'+i},scene);
      el('text',{x:x1+5,y:y-8,class:'d-s'},scene,pa);el('text',{x:x2-5,y:y-8,class:'d-s','text-anchor':'end'},scene,pb);
      el('text',{x:x1+5,y:y+18,class:'d-m'},scene,ha);el('text',{x:x2-5,y:y+18,class:'d-m','text-anchor':'end'},scene,hb);
      el('text',{x:(x1+x2)/2,y:y+42,class:'d-m','text-anchor':'middle'},scene,net)}
    else{const y1=ay+BH/2,y2=by-BH/2,x=ax;
      el('line',{x1:x,y1,x2:x,y2,class:'lnk',id:'lnk'+i},scene);
      el('text',{x:x-8,y:y1+16,class:'d-s','text-anchor':'end'},scene,pa);el('text',{x:x-8,y:y2-6,class:'d-s','text-anchor':'end'},scene,pb);
      el('text',{x:x+8,y:y1+16,class:'d-m'},scene,ha);el('text',{x:x+8,y:y2-6,class:'d-m'},scene,hb);
      el('text',{x:x+8,y:(y1+y2)/2+5,class:'d-m'},scene,net)}});
  for(const id in NODES){const n=NODES[id],[x,y]=npos(id);const g=el('g',{class:'nd',id:'nd-'+id},scene);
    el('rect',{x:x-BW/2,y:y-BH/2,width:BW,height:BH,rx:12,class:'d-box l1'},g);
    el('text',{x,y:n.s[0]?y-12:y+6,class:'d-t','text-anchor':'middle'},g,L(...n.t));
    if(n.s[0])el('text',{x,y:y+10,class:'d-m','text-anchor':'middle'},g,n.s[0]);
    if(n.s[1])el('text',{x,y:y+28,class:'d-s','text-anchor':'middle'},g,n.s[1])}
  if(!VERT)el('text',{x:16,y:286,class:'d-s'},scene,L('地址、MAC、校验和为示意 · 个人学习项目，非华为官方内容','Addresses, MACs and checksums are examples · Personal study project, not official Huawei content'));
  else{el('text',{x:16,y:552,class:'d-s'},scene,L('地址、MAC、校验和为示意','Addresses, MACs and checksums are examples'));el('text',{x:16,y:570,class:'d-s'},scene,L('个人学习项目，非华为官方内容','Personal study project, not official Huawei content'))}}
function markScene(n,moving){const s=STEPS[n];
  for(const id in NODES)$('nd-'+id).classList.toggle('hl',s.hl.includes(id));
  LINKS.forEach((l,i)=>$('lnk'+i).classList.toggle('on',!!moving&&moving[0]===l[0]&&moving[1]===l[1]))}
/* layers: [{k,s:0..1}]，外层在左；x 为报文块中心 */
/* layers: [{k,s:0..1}]，外层在左；pt = [报文块中心 x, 顶边 y] */
function drawPkt(layers,pt,flash){fx.innerHTML='';const SEG=segW(),total=layers.reduce((a,l)=>a+SEG*l.s,0);if(total<1)return;const [x,y]=pt;
  const g=el('g',{class:'pkt-box',role:'button','aria-label':L('报文','Packet')},fx);g.addEventListener('click',()=>{const c=$('card-pkt');c.scrollIntoView({block:'nearest',behavior:reduce?'auto':'smooth'});c.classList.remove('ping');void c.offsetWidth;c.classList.add('ping')});
  let cx=x-total/2;layers.forEach(l=>{const w=SEG*l.s;if(w<.5)return;
    el('rect',{x:cx,y,width:w,height:SH,rx:3,class:'pkt-seg',style:`fill:var(${LAYERS[l.k].c})`},g);
    if(l.s>.85)el('text',{x:cx+w/2,y:y+SH/2+5,class:'pkt-lab','text-anchor':'middle'},g,LAYERS[l.k].short);
    if(flash===l.k)el('rect',{x:cx-3,y:y-3,width:w+6,height:SH+6,rx:5,class:'pkt-flash'},g);
    cx+=w});
  const cs={class:'lnk',style:'stroke-dasharray:3 4;stroke-width:1.5'};
  if(VERT)el('line',{...cs,x1:x-total/2-4,y1:y+SH/2,x2:120+BW/2+4,y2:y+SH/2},g);else el('line',{...cs,x1:x,y1:y+SH+4,x2:x,y2:190-BH/2-4},g)}
const full=pkt=>pkt.map(l=>({k:l.k,s:1}));

/* ---------- 报文透视 ---------- */
function fieldVal(v){if(typeof v!=='object')return esc(v);return esc(v.v)+(v.o?`<small>${esc(L(...v.o))}</small>`:'')}
function inspHTML(n){const {st,info}=stateAt(n);
  let h=`<div class="card-h"><b>${L(`第 ${n+1} 步的报文`,`Packet at step ${n+1}`)}</b><small>${L(`${st.pkt.length} 层 · 外层在上`,`${st.pkt.length} layer${st.pkt.length>1?'s':''} · outer on top`)}</small></div>`;
  info.del.forEach(ly=>{const d=LAYERS[ly.k];h+=`<div class="ly ghost" style="--c:var(${d.c})"><div class="ly-h"><b>${L(d.zh,d.en)}</b><em class="badge">${L('本步剥掉','stripped')}</em></div></div>`});
  st.pkt.forEach(ly=>{const d=LAYERS[ly.k];const added=info.add.has(ly.k);
    h+=`<div class="ly${added?' add':''}" style="--c:var(${d.c})"><div class="ly-h"><b>${L(d.zh,d.en)}</b><span>${esc(d.src)}</span>${added?`<em class="badge">${L('本步封装','added')}</em>`:''}</div><dl>`;
    for(const fk in d.f){const path=ly.k+'.'+fk;const chg=path in info.chg;
      h+=`<div class="fd${chg?' chg':''}" data-f="${path}"><dt>${esc(L(...d.f[fk]))}</dt><dd>${chg?`<s>${esc(val(info.chg[path]))}</s> → <b>${fieldVal(ly.f[fk])}</b>`:fieldVal(ly.f[fk])}</dd></div>`}
    h+='</dl></div>'});
  h+=`<p class="legend"><i></i>${L('高亮的字段在这一步被改写，显示「旧值 → 新值」。点拓扑上的报文块会定位到这张卡片。','Highlighted fields changed in this step, shown as old → new. Click the packet on the stage to find this card.')}</p>`;
  return h}

/* ---------- 表项 ---------- */
function tblHTML(n){const s=STEPS[n],T=TABLES[s.dev];
  if(!T)return `<p class="empty">${L('这一步不查表。','No table lookup in this step.')}</p>`;
  let h=`<p class="dev">${L(`当前设备：${L(...NODES[s.dev].t)}`,`Device: ${L(...NODES[s.dev].t)}`)}</p>`;
  ['rt','arp'].forEach(k=>{const t=T[k],m=(s.tb||{})[k]||{};
    h+=`<div class="tb"><h3>${esc(L(...t.t))}</h3><div class="tbw"><table><thead><tr><th></th>${t.cols.map(c=>`<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>`;
    t.rows.forEach((r,i)=>{const pick=m.pick===i,match=(m.match||[]).includes(i);
      h+=`<tr class="${pick?'pick':match?'match':''}"><td class="mk">${pick?L('★ 选中','★ chosen'):match?L('匹配','match'):''}</td>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`});
    h+='</tbody></table></div>';
    if(k==='rt'&&m.pick!=null)h+=`<p class="legend">${L('「匹配」：这条路由的网段包含目的地址 172.16.1.5，能用来转发。「★ 选中」：所有匹配的路由里掩码最长的一条，实际按它转发（最长匹配）。','"match": the route\'s prefix contains destination 172.16.1.5, so it could forward the packet. "★ chosen": the matching route with the longest mask, which is actually used (longest match).')}</p>`;
    if(k==='arp'&&m.pick!=null)h+=`<p class="legend">${L('「★ 选中」：用下一跳 IP 查到的表项，得到要写进以太网头的目的 MAC。','"★ chosen": the entry found with the next-hop IP, giving the destination MAC for the new Ethernet header.')}</p>`;
    h+='</div>'});
  return h}

/* ---------- 讲解 ---------- */
function infoHTML(n){const s=STEPS[n];
  let h=`<div class="card-h"><b>${L('讲解与表项','Notes & tables')}</b><small>${L('IP 寻址与逐跳转发','IP addressing and hop-by-hop forwarding')}</small></div>`;
  if(s.pts)h+=`<ul class="pts">${s.pts.map(p=>`<li>${esc(L(...p))}</li>`).join('')}</ul>`;
  h+=tblHTML(n);
  h+=`<details class="srcs"><summary>${L('来源与声明','Sources and notice')}</summary><ul>${SOURCES.map(([t,u])=>`<li><a href="${u}" target="_blank" rel="noopener">${esc(Array.isArray(t)?L(...t):t)}</a></li>`).join('')}</ul>
    <p class="note">${L('这是 M1 学习引擎的评审原型，只有这一个场景。地址、MAC、校验和为示意。个人学习项目，非华为官方内容。','This is a review prototype of the M1 learning engine with a single scenario. Addresses, MACs and checksums are examples. Personal study project, not official Huawei content.')}</p></details>`;
  return h}

/* ---------- 播放器 ---------- */
let cur=0,anim=null,autoTimer=null;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
function renderPanels(n){$('card-pkt').innerHTML=inspHTML(n);const open=$('card-info').querySelector('details[open]');$('card-info').innerHTML=infoHTML(n);if(open)$('card-info').querySelector('details').open=true;
  focusIn($('card-info'),'tr.pick');focusIn($('card-pkt'),'.fd.chg,.ly.add,.ly.ghost')}
/* 卡片内容超出时，把本步的重点（选中的表项、改写的字段）滚到卡片中间，不滚动整页 */
function focusIn(card,sel){if(card.scrollHeight<=card.clientHeight+1)return;const t=card.querySelector(sel);if(!t){card.scrollTop=0;return}
  const y=t.getBoundingClientRect().top-card.getBoundingClientRect().top+card.scrollTop;card.scrollTop=Math.max(0,y-card.clientHeight/3)}
function renderBar(n){$('stepn').textContent=`${n+1} / ${STEPS.length}`;$('steptext').textContent=L(...STEPS[n].t);
  $('prev').disabled=n===0;const last=n===STEPS.length-1;
  $('next').textContent=last?L('从头再来 ⟲','Start over ⟲'):L('下一步 ›','Next ›');
  [...$('steplist').children].forEach((li,i)=>li.classList.toggle('cur',i===n))}
/* 静态画出第 n 步的结束状态：上一步、跳步、动画结束都走这里，保证一致 */
function showStatic(n){stopAnim();cur=n;cliStep(n);const {st}=stateAt(n);drawScene();markScene(n);drawPkt(full(st.pkt),ppos(st.at));renderPanels(n);renderBar(n)}
function stopAnim(){if(anim){cancelAnimationFrame(anim.raf);anim=null}clearTimeout(autoTimer)}
function play(n){stopAnim();cur=n;cliStep(n);renderBar(n);renderPanels(n);drawScene();markScene(n);
  if(reduce){showStatic(n);return afterStep()}
  const st=n>0?stateAt(n-1).st:{pkt:[],at:'pc',lastDel:{}};
  const phases=STEPS[n].ops.map(op=>({op,dur:op.move?1400:op.set?700:650}));
  if(!phases.length)phases.push({op:{},dur:600});
  let pi=0,t0=null;const tok={};anim=tok;
  const frame=ts=>{if(anim!==tok)return;if(t0==null)t0=ts;const ph=phases[pi],p=Math.min(1,(ts-t0)/ph.dur),e=p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;
    const op=ph.op;let layers=full(st.pkt),pt=ppos(st.at),flash=null;
    if(op.add)layers=[{k:op.add[0],s:e},...layers];
    else if(op.del)layers=layers.map(l=>l.k===op.del?{k:l.k,s:1-e}:l);
    else if(op.set)flash=Math.floor(p*6)%2===0?op.set[0].split('.')[0]:null;
    else if(op.move){const a=ppos(op.move[0]),b=ppos(op.move[1]);pt=[a[0]+(b[0]-a[0])*e,a[1]+(b[1]-a[1])*e];markScene(n,op.move)}
    drawPkt(layers,pt,flash);
    if(p>=1){applyOp(st,op,null);pi++;t0=null;if(pi>=phases.length){anim=null;showStatic(n);return afterStep()}}
    tok.raf=requestAnimationFrame(frame)};
  tok.raf=requestAnimationFrame(frame)}
function afterStep(){if($('auto').checked&&cur<STEPS.length-1){const txt=L(...STEPS[cur].t);autoTimer=setTimeout(next,Math.max(3000,txt.length*(LANG==='en'?60:250)))}}
/* 动画进行中点下一步：只把这一步播完（直接显示终态），再点才进入下一步（2026-12-12 评审决定） */
function next(){if(anim){showStatic(cur);return afterStep()}if(cur>=STEPS.length-1){play(0);return}play(cur+1)}
function prev(){if(cur>0)showStatic(cur-1)}
function jump(n){showStatic(Math.max(0,Math.min(STEPS.length-1,n)))}

/* ---------- 界面绑定 ---------- */
$('next').onclick=next;$('prev').onclick=prev;$('replay').onclick=()=>play(cur);
$('listbtn').onclick=e=>{e.stopPropagation();const l=$('steplist');l.hidden=!l.hidden;$('listbtn').setAttribute('aria-expanded',String(!l.hidden))};
document.addEventListener('click',e=>{if(!$('steplist').contains(e.target)){$('steplist').hidden=true;$('listbtn').setAttribute('aria-expanded','false')}});
$('auto').checked=store.get('dc-proto-auto')==='1';
$('auto').onchange=()=>{store.set('dc-proto-auto',$('auto').checked?'1':'0');if($('auto').checked&&!anim)afterStep();else clearTimeout(autoTimer)};
document.addEventListener('keydown',e=>{if(e.target.closest('input,select,textarea'))return;
  if(e.key==='ArrowRight'||e.key===' '){e.preventDefault();next()}else if(e.key==='ArrowLeft'){e.preventDefault();prev()}});

const SKINS=[['notebook','手账笔记','Notebook'],['anatomy','解剖图谱','Anatomy Atlas'],['whiteboard','白板手绘','Whiteboard'],['chalk','黑板粉笔','Chalkboard'],
  ['blueprint','晒图蓝图','Blueprint'],['neon','霓虹机房','Neon Server Room'],['blocks','积木乐园','Toy Blocks'],['eng','工程素描','Engineering Sketch']];
function setSkin(id){const k=SKINS.find(s=>s[0]===id)||SKINS[0];document.documentElement.dataset.skin=k[0];store.set('dc-skin',k[0]);$('skinsel').value=k[0]}
$('skinsel').onchange=()=>setSkin($('skinsel').value);
function applyLang(){document.documentElement.lang=L('zh-CN','en');document.title=L('M1 原型 · 分步播放器与报文透视','M1 prototype · Step player & packet inspector');
  $('ttl').textContent=L('M1 原型','M1 prototype');$('sub').textContent=L('分步播放器 · 报文透视','Step player · Packet inspector');
  $('skinsel').innerHTML=SKINS.map(s=>`<option value="${s[0]}">${L('风格：','Style: ')}${L(s[1],s[2])}</option>`).join('');$('skinsel').value=document.documentElement.dataset.skin||'notebook';
  $('skinsel').setAttribute('aria-label',L('风格','Style'));$('svg').setAttribute('aria-label',L('拓扑','Topology'));
  $('langbtn').textContent=L('EN','中文');$('langbtn').title=L('Switch to English','切换到中文');
  $('prev').textContent=L('‹ 上一步','‹ Back');$('replay').title=L('重播这一步','Replay this step');$('replay').setAttribute('aria-label',$('replay').title);
  $('listbtn').title=L('步骤列表','All steps');$('listbtn').setAttribute('aria-label',$('listbtn').title);$('autolab').textContent=L('自动播放','Autoplay');
  cliLang();
  $('steplist').innerHTML='';STEPS.forEach((s,i)=>{const li=document.createElement('li');li.textContent=L(...s.t).split(/[。.]/)[0];li.onclick=e=>{e.stopPropagation();$('steplist').hidden=true;jump(i)};$('steplist').appendChild(li)})}
$('langbtn').onclick=()=>{LANG=LANG==='en'?'zh':'en';store.set('dc-lang',LANG);applyLang();showStatic(cur)};

/* ---------- 命令行卡片（教学模拟，只读命令） ---------- */
const IFS={r1:[['GigabitEthernet1/0/0','10.1.1.1/24'],['GigabitEthernet1/0/1','10.2.2.1/30'],['GigabitEthernet1/0/2','198.51.100.1/30']],
  r2:[['GigabitEthernet1/0/0','172.16.1.1/24'],['GigabitEthernet1/0/1','10.2.2.2/30']]};
const GE=s=>s.replace(/^GE/,'GigabitEthernet');
const pad=(s,n)=>String(s).padEnd(n);
const kw=(tok,word,min=1)=>!!tok&&tok.length>=min&&word.startsWith(tok.toLowerCase());
const ip2n=ip=>ip.split('.').reduce((a,b)=>a*256+(+b),0);
const isIP=s=>/^(\d{1,3})(\.\d{1,3}){3}$/.test(s||'')&&s.split('.').every(x=>+x<=255);
let cliDev='r1',autoRan={};const outBuf={r1:'',r2:''};
function cliPrint(t,cls){const o=$('out');const sp=document.createElement('span');if(cls)sp.className=cls;sp.textContent=t+'\n';o.appendChild(sp);o.scrollTop=o.scrollHeight;outBuf[cliDev]=o.innerHTML}
function rtRows(rows){return rows.map(r=>`${pad(r[0],20)}${pad(r[1],8)}${pad(r[2],5)}${pad(r[3],6)}${pad(r[4],16)}${GE(r[5])}`)}
const RT_HEAD='Destination/Mask    Proto   Pre  Cost  NextHop         Interface';
function exec(line){const raw=line.trim();cliPrint(`<${cliDev.toUpperCase()}>${raw}`,'p');if(!raw)return;
  const t=raw.split(/\s+/),T=TABLES[cliDev];
  if(raw==='?'||kw(t[0],'help',4)){cliHelp();return}
  if(kw(t[0],'display',2)){
    if(kw(t[1],'ip',2)&&kw(t[2],'routing-table',2)){
      if(t[3]&&!isIP(t[3]))return cliErr();
      if(t[3]){const a=ip2n(t[3]);let best=null;T.rt.rows.forEach(r=>{const [net,len]=r[0].split('/');const m=len==='0'?0:(0xffffffff<<(32-len))>>>0;if(((a&m)>>>0)===((ip2n(net)&m)>>>0)&&(!best||+len>+best[0].split('/')[1]))best=r});
        if(!best){cliPrint(L('（没有匹配的路由，报文会被丢弃）','(no matching route; the packet would be dropped)'),'h');return}
        cliPrint(`Routing Table : Public\nSummary Count : 1\n\n${RT_HEAD}\n\n${rtRows([best])[0]}`);
        cliPrint(L(`↑ 最长匹配：${t[3]} 命中 ${best[0]}`,`↑ Longest match: ${t[3]} hits ${best[0]}`),'h');return}
      cliPrint(`Routing Tables: Public\n         Destinations : ${T.rt.rows.length}        Routes : ${T.rt.rows.length}\n\n${RT_HEAD}\n\n${rtRows(T.rt.rows).join('\n')}`);
      cliPrint(L('（节选）','(excerpt)'),'h');return}
    if(kw(t[1],'arp',2)&&!t[2]){cliPrint(`IP ADDRESS      MAC ADDRESS     INTERFACE\n------------------------------------------------\n${T.arp.rows.map(r=>`${pad(r[0],16)}${pad(r[1],16)}${GE(r[2])}`).join('\n')}`);cliPrint(L('（节选）','(excerpt)'),'h');return}
    if(kw(t[1],'ip',2)&&kw(t[2],'interface',3)&&kw(t[3],'brief',2)){cliPrint(`Interface                         IP Address/Mask      Physical   Protocol\n${IFS[cliDev].map(([n,ip])=>`${pad(n,34)}${pad(ip,21)}${pad('up',11)}up`).join('\n')}`);return}}
  if(kw(t[0],'system-view',3)){cliPrint(L('这个原型只演示查看命令。配置命令（两阶段 commit）在正式版里接入。','This prototype only shows display commands. Configuration (two-stage commit) comes in the real build.'),'h');return}
  cliErr()}
function cliErr(){cliPrint("Error: Unrecognized command found at '^' position.",'e')}
function cliHelp(){[['display ip routing-table','查看路由表','routing table'],['display ip routing-table <IP>','查这个地址会命中哪条路由','which route an address hits'],
  ['display arp','查看 ARP 表','ARP table'],['display ip interface brief','查看三层接口','layer-3 interfaces']].forEach(([c,zh,en])=>cliPrint(`${pad(c,32)}${L(zh,en)}`,'h'));
  cliPrint(L('关键字可以缩写，例如 dis ip rou。','Keywords can be shortened, e.g. dis ip rou.'),'h')}
function setDev(d){cliDev=d;$('out').innerHTML=outBuf[d];$('out').scrollTop=1e9;$('prm').textContent=`<${d.toUpperCase()}>`;
  [...$('clidev').children].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.d===d)))}
function cliChips(){const s=STEPS[cur];const list=[...(s.cli?[s.cli]:[]),'display ip routing-table','display arp','display ip interface brief','?'];
  $('chips').innerHTML='';[...new Set(list)].forEach((c,i)=>{const b=document.createElement('button');b.type='button';b.textContent=c;if(s.cli&&i===0){b.className='sug';b.title=L('这一步推荐的命令','Suggested for this step')}b.onclick=()=>{exec(c)};$('chips').appendChild(b)})}
/* 步骤切换时：命令行跟着当前路由器走，推荐本步的命令 */
function cliStep(n){const d=STEPS[n].dev;if(IFS[d]&&d!==cliDev)setDev(d);cliChips();cliAuto()}
/* 命令行打开时，自动执行本步推荐的命令（同一步只执行一次） */
function cliAuto(){const s=STEPS[cur];if($('card-cli').hidden||!s.cli||autoRan[cur]===cliDev)return;autoRan[cur]=cliDev;exec(s.cli)}
function cliWelcome(){const cd=cliDev;['r1','r2'].forEach(d=>{cliDev=d;$('out').innerHTML='';outBuf[d]='';
  cliPrint(L(`模拟 ${d.toUpperCase()} 的命令行（教学模拟，只支持查看命令）。\n点下面的命令按钮，或者输入命令后回车；输入 ? 查看全部命令。\n黄色按钮是这一步推荐的命令，打开命令行时会自动执行一次。`,`Simulated CLI of ${d.toUpperCase()} (teaching simulation, display commands only).\nClick a command button below, or type one and press Enter; type ? for all commands.\nThe highlighted button is this step's suggested command; it runs once when the CLI is open.`),'h')});
  cliDev=cd;$('out').innerHTML=outBuf[cd]}
function setCli(on){$('card-cli').hidden=!on;$('stage').classList.toggle('with-cli',on);$('clibtn').setAttribute('aria-pressed',String(on));store.set('dc-proto-cli',on?'1':'0')}
function cliLang(){$('cli-t').textContent=L('命令行','CLI');$('cli-s').textContent=L('教学模拟','Teaching simulation');
  $('clibtn').textContent=L('⌨ 命令行','⌨ CLI');$('clibtn').title=L('展开或收起命令行卡片','Show or hide the CLI card');
  $('cmd').placeholder=L('输入命令，? 查看帮助','Type a command, ? for help');$('cmd').setAttribute('aria-label',L('命令输入','Command input'));
  cliWelcome();autoRan={};
  $('clidev').setAttribute('aria-label',L('设备','Device'));$('clidev').innerHTML=['r1','r2'].map(d=>`<button type="button" data-d="${d}" aria-pressed="${d===cliDev}">${d.toUpperCase()}</button>`).join('');
  [...$('clidev').children].forEach(b=>b.onclick=()=>setDev(b.dataset.d));
  $('cli-n').textContent=L('命令风格参考华为配置指南，输出为节选、教学模拟。步骤切到哪台路由器，命令行就跟到哪台；黄色按钮是这一步推荐的命令。','Commands follow the Huawei configuration guide style; output is an excerpt and a teaching simulation. The CLI follows the router of the current step; the highlighted button is the command suggested for this step.');
  if(cur!=null&&$('chips').children.length)cliChips()}
$('clibtn').onclick=()=>{setCli($('card-cli').hidden);if(!$('card-cli').hidden){cliAuto();$('card-cli').scrollIntoView({block:'nearest'});$('cmd').focus()}};
$('cmd').addEventListener('keydown',e=>{if(e.key==='Enter'){exec($('cmd').value);$('cmd').value=''}});

/* ---------- 启动 ---------- */
const mq=matchMedia('(max-width:600px)');VERT=mq.matches;
mq.addEventListener('change',()=>{VERT=mq.matches;showStatic(cur)});
setCli(store.get('dc-proto-cli')==='1');
applyLang();setSkin(store.get('dc-skin')||'notebook');showStatic(0);
/* 测试接口 */
window.P={steps:STEPS.length,cur:()=>cur,jump,next,prev,play,busy:()=>!!anim,setSkin,setCli,cli:c=>{exec(c);return $('out').textContent},
  sig:()=>$('card-pkt').innerHTML+'|'+$('card-info').innerHTML+'|'+$('fx').innerHTML+'|'+[...document.querySelectorAll('.nd.hl')].map(e=>e.id).join(',')};
