/* ============ 语言：中文 / English ============ */
let LANG=(()=>{try{return localStorage.getItem('dc-lang')}catch(e){return null}})()==='en'?'en':'zh';
const L=(zh,en)=>LANG==='en'?en:zh;
/* ============ 基础：等轴测投影 ============ */
const C30=Math.cos(Math.PI/6),S30=0.5,NS='http://www.w3.org/2000/svg';
const P=(x,y,z)=>[(x-y)*C30,(x+y)*S30-z];
const pts=a=>a.map(p=>{const q=P(p[0],p[1],p[2]);return q[0].toFixed(1)+','+q[1].toFixed(1)}).join(' ');
function el(tag,attrs,parent){const e=document.createElementNS(NS,tag);if(attrs)for(const k in attrs){if(attrs[k]!=null)e.setAttribute(k,attrs[k])}if(parent)parent.appendChild(e);return e}
function grp(par,o={}){const g=el('g',{class:o.cls||''},par);if(o.id)g.dataset.id=o.id;if(o.kb){g.dataset.kb=o.kb;g.classList.add('pick')}if(o.go)g.dataset.go=o.go;if(o.tip)g.dataset.tip=o.tip;if(o.ctx)g.dataset.ctx=o.ctx;return g}
function box(par,{x,y,z,w,d,h,mat='metal',cls=''}){
  const g=el('g',{class:`bx m-${mat} ${cls}`},par);
  el('polygon',{class:'t',points:pts([[x,y,z+h],[x+w,y,z+h],[x+w,y+d,z+h],[x,y+d,z+h]])},g);
  el('polygon',{class:'f',points:pts([[x,y+d,z],[x+w,y+d,z],[x+w,y+d,z+h],[x,y+d,z+h]])},g);
  el('polygon',{class:'s',points:pts([[x+w,y,z],[x+w,y+d,z],[x+w,y+d,z+h],[x+w,y,z+h]])},g);
  return g}
const fRect=(par,Y,x1,z1,x2,z2,cls)=>el('polygon',{class:cls,points:pts([[x1,Y,z1],[x2,Y,z1],[x2,Y,z2],[x1,Y,z2]])},par);
const tRect=(par,Z,x1,y1,x2,y2,cls)=>el('polygon',{class:cls,points:pts([[x1,y1,Z],[x2,y1,Z],[x2,y2,Z],[x1,y2,Z]])},par);
function fText(par,Y,x,z,s,cls,size=12,anchor='start'){const q=P(x,Y,z);const t=el('text',{class:cls,transform:`matrix(${C30},${S30},0,1,${q[0]},${q[1]})`,'font-size':size,'text-anchor':anchor},par);t.textContent=s;return t}
function tText(par,Z,x,y,s,cls,size=12,anchor='start'){const q=P(x,y,Z);const t=el('text',{class:cls,transform:`matrix(${C30},${S30},${-C30},${S30},${q[0]},${q[1]})`,'font-size':size,'text-anchor':anchor},par);t.textContent=s;return t}
function fDot(par,Y,x,z,r,cls){const q=P(x,Y,z);return el('ellipse',{class:cls,cx:q[0],cy:q[1],rx:r*C30+.4,ry:r},par)}
const line3=(par,arr,cls)=>el('polyline',{class:cls,points:pts(arr)},par);

/* ============ 设备模型 ============ */
const SLOTS=[
  {n:1,type:'LPU'},{n:2,type:'LPU'},{n:3,type:'LPU'},{n:4,type:'LPU'},
  {n:5,type:'MPU',role:'主用'},{n:6,type:'MPU',role:'备用'},
  {n:7,type:'SFU'},{n:8,type:'SFU'},{n:9,type:'LPU'},{n:10,type:null}];
const LPUS=SLOTS.filter(s=>s.type==='LPU').map(s=>s.n);
const PICS=[{p:0,kind:'ge',name:'8×GE 光口子卡',en:'8×GE optical',count:8,prefix:'GigabitEthernet',kb:'pic-ge'},{p:1,kind:'100ge',name:'2×100GE 光口子卡',en:'2×100GE optical',count:2,prefix:'100GE',kb:'pic-100ge'}];
const IF={};let sysname='HUAWEI';
function addIf(name,o,T=IF){T[name]=Object.assign({name,admin:true,ip:null,len:null,desc:'',kind:'phy',cable:false,parent:null,vid:null},o)}
LPUS.forEach(n=>PICS.forEach(pc=>{for(let k=0;k<pc.count;k++)addIf(`${pc.prefix}${n}/${pc.p}/${k}`,{slot:n,pic:pc.p,port:k,speed:pc.kind==='ge'?'1Gbps':'100Gbps',optic:pc.kind==='ge'?'SFP':'QSFP28'})}));
['GigabitEthernet1/0/0','GigabitEthernet1/0/1','100GE1/1/0','GigabitEthernet2/0/0','100GE3/1/0','100GE9/1/0','GigabitEthernet4/0/3'].forEach(n=>IF[n].cable=true);
Object.assign(IF['GigabitEthernet1/0/0'],{ip:'10.1.1.1',len:30,desc:'To_CE1'});
Object.assign(IF['100GE1/1/0'],{ip:'10.0.12.1',len:30,desc:'To_P2'});
Object.assign(IF['100GE3/1/0'],{ip:'10.0.13.1',len:30,desc:'To_P3'});
IF['GigabitEthernet1/0/1'].admin=false;
addIf('GigabitEthernet1/0/0.100',{kind:'sub',parent:'GigabitEthernet1/0/0',vid:100,ip:'192.168.100.1',len:24,desc:'Customer_A'});
addIf('LoopBack0',{kind:'loop',ip:'1.1.1.1',len:32});
addIf('NULL0',{kind:'null'});
const phyUp=i=>i.kind==='phy'?(i.admin&&i.cable):i.kind==='sub'?(i.admin&&phyUp(IF[i.parent])):i.admin;
/* 两阶段生效：命令行改的是候选配置 CIF，commit 后才写入运行配置 IF（设备图只画 IF） */
const clone=o=>JSON.parse(JSON.stringify(o));let CIF=clone(IF),csys=sysname,pending=false;
const protoUp=i=>phyUp(i)&&(i.kind==='null'||!!i.ip)&&(i.kind!=='sub'||!!i.vid);
const portIf=(n,p,k)=>`${PICS[p].prefix}${n}/${p}/${k}`;
function macOf(name){let h=0;for(const c of name)h=(h*31+c.charCodeAt(0))>>>0;const b=[0x00,0xe0,0xfc,(h>>16)&255,(h>>8)&255,h&255].map(v=>v.toString(16).padStart(2,'0'));return `${b[0]}${b[1]}-${b[2]}${b[3]}-${b[4]}${b[5]}`}

/* ---------- 多种设备：路由器 / 交换机 / 防火墙（槽位布局都是简化示意） ---------- */
let DEV=(()=>{try{return localStorage.getItem('dc-dev')}catch(e){return null}})();
const mkSlots=a=>a.map(([n,type,kb,role])=>({n,type,kb,role}));
const DEVS={
  router:{zh:'路由器',en:'Router',kb:'chassis',slots:SLOTS},
  switch:{zh:'交换机',en:'Switch',model:'S12700E',kb:'swChassis',slots:mkSlots([[1,'LPU','swLPU'],[2,'LPU','swLPU'],[3,'LPU','swLPU'],[4,'LPU','swLPU'],[5,'MPU','MPU','主用'],[6,'MPU','MPU','备用'],[7,'SFU','SFU'],[8,'SFU','SFU'],[9,'LPU','swLPU'],[10,'CMU','cmu']])},
  fw:{zh:'防火墙',en:'Firewall',model:'USG12000',kb:'fwChassis',slots:mkSlots([[1,'LPU','xLPU'],[2,'LPU','xLPU'],[3,'SPU','fwSPU'],[4,'SPU','fwSPU'],[5,'MPU','MPU','主用'],[6,'MPU','MPU','备用'],[7,'SFU','SFU'],[8,'SFU','SFU'],[9,'SPU','fwSPU'],[10,null]])}};
if(!DEVS[DEV])DEV='router';
const dv=()=>DEVS[DEV],skb=s=>s.kb||s.type;

/* ============ 知识库 ============ */
const KB={
chassis:{tag:'整机',title:'框式路由器',en:'Chassis-based Router',
  sum:'骨干网和城域核心常用的大容量设备。整机由机框、背板、各类单板、电源和风扇组成。单板插在槽位里，通过机框里的背板互相连通。',
  pts:['控制平面和转发平面分离：主控板 MPU 负责"想"，运行路由协议、算出路由；接口板 LPU 负责"做"，按转发表把报文送出去。','分布式转发：每块接口板都有自己的转发芯片和转发表，普通报文不经过主控板。','关键部件都有冗余：主控 1:1 主备，交换网板 N+1，电源和风扇也有备份。','和它相对的是盒式设备：端口固定、没有可插拔单板，结构简单但扩展性差。','参考机型 NetEngine 8000 X8：高 15.8U，共 18 个槽位，其中 8 个业务槽；主控 1:1，交换网 7+1，电源模块最多 10 个（N+1），3 个风扇组件。本演示的机框是简化画法，槽位布局不对应真机。'],
  src:[['NetEngine 8000E X 系列 Datasheet（华为公开资料）','https://e-file.huawei.com/marketingcloud/pep/asset/20000001/Material/1d4cffa4149c4a9ab9ef95a563156690/M3T1A590N1110310507990728778/NetEngine%208000E%20X%20Series%20Router%20Datasheet%20V8R024C10.pdf']],
  cfg:['display device','display version'],note:'display device 是认识一台新设备的第一条命令，能看到每个槽位插了什么板、是否在位、是否正常。'},
slot:{tag:'结构',title:'槽位',en:'Slot',sum:'机框上插单板的位置。槽位号就是接口名称里的第一个数字，例如 GigabitEthernet1/0/0 在 1 号槽。',
  pts:['槽位有用途约束：主控槽只能插主控板，接口板槽只能插接口板。','没有插板的槽位要装假面板，保证风道正常、防止灰尘进入。','本演示为了好看把所有板都画在前面，很多真实设备的交换网板在机框背面。']},
LPU:{tag:'单板',title:'接口板 LPU',en:'Line Processing Unit',
  sum:'也叫线卡。它承载子卡和物理端口，负责报文的接收、查表、转发。路由器的转发性能主要由接口板决定。',
  pts:['核心是网络处理器 NP：解析报文头、查 FIB、修改报文、决定从哪里出去。','流量管理芯片 TM 负责排队和调度，QoS 的各种动作最终在这里执行。','主控板算好的转发表会下发到每块接口板，接口板自己查表，这就是"分布式转发"。','子卡插在接口板上，决定端口的类型和速率。'],
  cfg:['display device','display interface brief'],drill:'点击单板查看内部'},
MPU:{tag:'单板',title:'主控板 MPU',en:'Main Processing Unit',
  sum:'设备的大脑，属于控制平面。运行 OSPF、IS-IS、BGP 等协议，生成路由表，并把转发表下发给接口板；同时负责设备管理、配置保存、日志告警。',
  pts:['一般两块，1:1 主备。主用板工作，备用板实时同步状态。','主用板故障时自动倒换到备用板。配合 NSR（不间断路由）等技术，邻居感知不到，业务不中断。','面板上有 Console 口和管理网口，开局时就是通过它们登录设备。','主控板不参与普通报文转发，只处理"发给自己"的协议报文和管理报文。'],
  cfg:['display device'],drill:'点击单板查看内部'},
SFU:{tag:'单板',title:'交换网板 SFU',en:'Switch Fabric Unit',
  sum:'负责接口板之间的报文交换。报文从一块接口板进来、要从另一块接口板出去时，就要经过交换网板。',
  pts:['入口接口板把报文切成固定长度的"信元"，交换网板按信元做无阻塞交换，出口接口板再重组成报文。','多块交换网板负荷分担，常见 N+1 冗余，坏一块不影响业务，只是总交换容量下降。','交换网板的总交换能力决定了整机能转发多少流量，是设备选型的重要指标。','参考：NetEngine 8000 X8 的交换网板是 7+1 备份。'],src:[['NetEngine 8000E X 系列 Datasheet','https://e-file.huawei.com/marketingcloud/pep/asset/20000001/Material/1d4cffa4149c4a9ab9ef95a563156690/M3T1A590N1110310507990728778/NetEngine%208000E%20X%20Series%20Router%20Datasheet%20V8R024C10.pdf']],drill:'点击单板查看内部'},
filler:{tag:'结构',title:'假面板',en:'Filler Panel',sum:'空槽位上的挡板。它不是可有可无的装饰：没有它，风会从空槽位"短路"流走，其他单板散热就会变差。',pts:['10 号槽当前为空，display device 中会显示 Absent。']},
power:{tag:'部件',title:'电源模块',en:'Power Supply Unit',sum:'为整机供电，支持交流或直流（机房常用 -48V 直流）。',pts:['冗余方式常见 N+1（多一个备用模块）或 N+N（两路独立供电各带一半模块）。','电源模块一般支持热插拔，可以在线更换。','参考：NetEngine 8000 X8 最多 10 个电源模块，N+1 备份；支持 DC -48/-60V、AC 200~240V、HVDC 240/380V 输入。'],src:[['NetEngine 8000E X 系列 Datasheet','https://e-file.huawei.com/marketingcloud/pep/asset/20000001/Material/1d4cffa4149c4a9ab9ef95a563156690/M3T1A590N1110310507990728778/NetEngine%208000E%20X%20Series%20Router%20Datasheet%20V8R024C10.pdf']]},
fan:{tag:'部件',title:'风扇框',en:'Fan Tray',sum:'负责整机散热。风道一般是前进后出或左进右出，机房摆放时要保证风道方向一致。',pts:['风扇转速随温度自动调节。','风扇故障会产生告警，长时间高温可能导致单板复位。','参考：NetEngine 8000 X8 有 3 个风扇组件，风道前进后出。'],src:[['NetEngine 8000E X 系列 Datasheet','https://e-file.huawei.com/marketingcloud/pep/asset/20000001/Material/1d4cffa4149c4a9ab9ef95a563156690/M3T1A590N1110310507990728778/NetEngine%208000E%20X%20Series%20Router%20Datasheet%20V8R024C10.pdf']]},
backplane:{tag:'结构',title:'背板',en:'Backplane',sum:'机框内部的一块大电路板，所有单板插上去后通过它互联。背板上走两类通道：业务数据通道（接口板 ↔ 交换网板）和管理控制通道（主控板 ↔ 各单板）。',pts:['打开右上角的透视按钮可以看到它。','背板一般是无源的，几乎不会坏，所以整机可靠性很高。']},
np:{tag:'芯片 · 通用原理示意',title:'网络处理器 NP',en:'Network Processor',sum:'接口板上最核心的转发芯片，属于转发平面。每个报文都要经过它。',
  pts:['解析：读出报文的二层头、IP 头、MPLS 标签、SRv6 SID 等。','查表：用目的地址查 FIB，得到出接口和下一跳；还会查 ACL、QoS 策略。','修改：TTL 减 1，重写二层头，压入或弹出标签。','NP 是可编程的，新特性往往靠升级微码支持；ASIC 速度更快但不灵活。']},
tm:{tag:'芯片 · 通用原理示意',title:'流量管理芯片 TM',en:'Traffic Manager',sum:'负责报文的排队、调度和整形。端口带宽不够用时，它决定谁先走、谁等待、谁被丢弃。',pts:['每个端口有多个优先级队列（常见 8 个），对应不同业务等级。','调度方式有 SP（严格优先）、WFQ（加权公平）等。','后面的 QoS 课程讲的拥塞管理、拥塞避免、流量整形，都是在这里执行的。']},
lcpu:{tag:'芯片 · 通用原理示意',title:'接口板 CPU',en:'Line Card CPU',sum:'接口板自己的管理处理器。它接收主控板下发的路由表项、ACL 等，并写进 NP 和表项存储；同时上报本板状态。',pts:['它不参与逐包转发，转发由 NP 完成。']},
tcam:{tag:'芯片 · 通用原理示意',title:'表项存储 TCAM',en:'Ternary CAM / SRAM',sum:'存放 FIB、ACL、MAC 表等转发表项。TCAM 能在一个时钟周期内完成最长前缀匹配。',pts:['它的容量决定了设备能支持多少条路由，叫做"FIB 规格"。','互联网全路由的规模在百万条量级，对表项容量要求很高。']},
conn:{tag:'结构',title:'背板连接器',en:'Backplane Connector',sum:'单板和背板对接的高速连接器。单板插到位后，业务数据和管理信号都从这里进出。',pts:['单板热插拔时，连接器的长短针设计保证先接地、再通电，避免冲击。']},
mem:{tag:'芯片 · 通用原理示意',title:'内存',en:'DDR Memory',sum:'主控 CPU 的内存，存放路由协议的数据库（如 OSPF 的 LSDB、BGP 的路由表）。路由规模越大，占用越多。',pts:[]},
flash:{tag:'芯片 · 通用原理示意',title:'存储器',en:'Flash / SSD',sum:'保存系统软件和配置文件。执行 save 后，配置写入这里，重启后不丢失。',pts:['当前运行的配置叫 current-configuration，保存下来的叫 saved-configuration。'],cfg:['display current-configuration'],note:'演示版没有实现 save 命令。'},
clock:{tag:'芯片 · 通用原理示意',title:'时钟模块',en:'Clock Module',sum:'为整机提供时钟和时间同步，支持 1588v2、同步以太网等。5G 承载网对时间同步要求很高。',pts:[]},
mgmt:{tag:'接口',title:'管理接口',en:'Console / MGMT ETH / USB',sum:'Console 口用串口线直连，开局或网络不通时救命用；管理网口用于带外管理（网管系统通过它管理设备）；USB 口可以用来开局或升级。',pts:['带外管理：管理流量和业务流量分开，业务网络故障时仍能登录设备。','网管平台可以走管理口做带外管理，也可以通过业务网络里的 LoopBack 地址做带内管理。']},
swchip:{tag:'芯片 · 通用原理示意',title:'交换芯片',en:'Switch Fabric Chip',sum:'交换网板上的核心芯片，把来自各接口板的信元交换到目标接口板。',pts:['常见的是 Crossbar 或多级 CLOS 架构。']},
dcdc:{tag:'部件',title:'板载电源',en:'DC/DC Converter',sum:'把背板送来的电压转换成芯片需要的各种低电压。',pts:[]},
'pic-ge':{tag:'子卡',title:'8×GE 光口子卡',en:'Physical Interface Card',sum:'插在接口板上的子卡，提供 8 个千兆以太网 SFP 光口。子卡号是接口名称的第二个数字：GigabitEthernet1/0/3 就在 1 号槽 0 号子卡的第 3 个口。',
  pts:['同一块接口板可以插不同的子卡，灵活组合端口类型。','子卡上的 PHY/MAC 芯片负责物理层和二层的收发。','子卡一般支持热插拔。'],cfg:['display interface brief'],drill:'点击子卡查看端口'},
'pic-100ge':{tag:'子卡',title:'2×100GE 光口子卡',en:'Physical Interface Card',sum:'提供 2 个 100G 以太网 QSFP28 光口，一般用于设备之间的骨干互联。',pts:['100GE 端口可以用拆分线缆拆成 4×25GE 使用（依设备支持情况）。','接口名称以 100GE 开头，如 100GE1/1/0。'],cfg:['display interface brief'],drill:'点击子卡查看端口'},
phy:{tag:'芯片 · 通用原理示意',title:'PHY / MAC 芯片',en:'PHY & MAC',sum:'PHY 负责物理层：把电信号和比特流互相转换、做编码。MAC 负责二层：把比特流组装成以太网帧，检查 FCS 校验和。',pts:['端口的 PHY 状态（up/down）就是这里检测到的链路信号。','CRC 错包计数也在这里统计，是排查链路质量的重要依据。']},
port:{tag:'接口',title:'物理端口',en:'Port',sum:'子卡面板上的插槽，插入光模块后接上光纤就成为一条物理链路的一端。',pts:['端口是硬件，接口是软件里对它的抽象。配置都是针对接口做的。','指示灯亮表示物理层 up。'],drill:'点击端口查看接口'},
optic:{tag:'部件',title:'光模块',en:'Optical Transceiver',sum:'把电信号转成光信号发出去，再把收到的光转回电信号。',
  pts:['封装：SFP（1G）、SFP+（10G）、SFP28（25G）、QSFP28（100G）、QSFP-DD（400G/800G）。','类型：多模（短距离，几百米）和单模（长距离，10km 到 80km）。','两端光模块的速率和波长要匹配。','收发光功率是判断链路好坏的关键指标。'],cfg:['display transceiver interface GigabitEthernet1/0/0']},
fiber:{tag:'链路',title:'光纤',en:'Fiber',sum:'承载光信号的物理介质。黄色外皮通常是单模光纤，橙色或水绿色通常是多模光纤。',pts:['常见接头：LC（小方头，最常用）、SC（大方头）、MPO（多芯，用于 100G/400G 并行光）。','一条链路两端的设备端口通过光纤相连，在拓扑里就是一条"物理链路"。']},
ifname:{tag:'概念',title:'接口命名规则',en:'Interface Naming',sum:'接口名 = 接口类型 + 槽位号/子卡号/端口号。读懂它，就能从一个名字直接定位到机框上的物理位置。',
  pts:['物理接口类型名如 GigabitEthernet、10GE、25GE、50GE、100GE、400GE，还有 50|100GE（默认 50G，可切到 100G）。','逻辑接口如 Eth-Trunk（链路聚合）、LoopBack（环回）、NULL0、Tunnel。','槽位号：板插在机框的哪个槽。','子卡号：板上的哪块子卡，从 0 开始。','端口号：子卡上的第几个口，从 0 开始。','子接口在后面加点和编号：GigabitEthernet1/0/0.100。','华为配置指南里的例子是 GigabitEthernet0/2/0、100GE0/1/0。槽位号从 0 还是 1 开始因设备而异，本演示从 1 开始（示意）。'],src:[['NetEngine 8000 配置指南：接口管理','https://support.huawei.com/enterprise/en/doc/EDOC1100335691/40b0decd/interface-management-configuration']]},
physif:{tag:'接口',title:'物理接口与状态',en:'Physical Interface',sum:'接口有两个状态。PHY（物理状态）：光信号正常就 up。Protocol（协议状态）：链路层协商成功、配置了 IP 等条件满足后才 up。',
  pts:['PHY down：多半是没插光纤、光模块坏、对端没开、光功率不够。','*down：管理员执行了 shutdown，接口被手动关掉。','PHY up 但 Protocol down：物理通了，但上层没起来，例如没配 IP 或两端封装不一致。','本演示中 Protocol up 的简化条件是：PHY up 且配置了 IP 地址。'],
  cfg:['display interface brief','system-view','interface GigabitEthernet1/0/1','undo shutdown','commit','display this'],note:'GigabitEthernet1/0/1 插了光纤但被 shutdown，执行 undo shutdown 并 commit 后它会 up，左侧端口灯会亮。'},
mac:{tag:'概念',title:'数据链路层',en:'Ethernet / MAC',sum:'以太网接口有自己的 MAC 地址，同一链路上的设备用 MAC 地址互相找到对方。MTU 决定一个帧最多能装多少字节（默认 1500）。',pts:['三层转发时，路由器每转发一跳都会重写二层头：源 MAC 换成自己出接口的 MAC，目的 MAC 换成下一跳的 MAC。','两端 MTU 不一致会导致大包丢失，OSPF 邻居也可能起不来。']},
l2l3:{tag:'概念',title:'三层接口',en:'Layer-3 Interface',sum:'配置了 IP 地址的接口就是三层接口，路由器靠它们参与 IP 转发和路由协议。',pts:['接口 IP 和掩码决定了"直连路由"：配好 10.1.1.1/30，路由表里就自动出现 10.1.1.0/30。','/30 掩码只有 2 个可用地址，正好给点到点链路两端使用。','有的接口可以在二层（交换）和三层（路由）之间切换，路由器上默认一般是三层。'],
  cfg:['system-view','interface GigabitEthernet1/0/2','ip address 10.1.2.1 255.255.255.252','commit','display this','quit','display ip interface brief'],note:'GigabitEthernet1/0/2 没插光纤，所以即使配了 IP，Protocol 仍然是 down。'},
subif:{tag:'接口',title:'子接口',en:'Sub-interface',sum:'把一个物理接口按 VLAN 拆成多个逻辑接口，每个子接口有自己的 IP、可以属于不同的 VPN。这是 PE 设备接入多个客户的常见做法。',
  pts:['子接口编号写在点后面，通常和 VLAN 号保持一致，方便维护。','dot1q termination vid 100：表示这个子接口只接收、只发送 VLAN 100 的帧。','物理接口 down 了，它下面的所有子接口都会 down。','后续 L3VPN 课程会把子接口绑定到 VPN 实例。'],
  cfg:['system-view','interface GigabitEthernet1/0/0.200','dot1q termination vid 200','ip address 192.168.200.1 24','commit','display this'],note:'commit 后左侧接口视图会多出一个子接口。'},
loopback:{tag:'接口',title:'LoopBack 接口',en:'Loopback Interface',sum:'纯软件的逻辑接口，只要设备在运行它就一直 up，不受任何物理链路影响。',
  pts:['常用作 Router ID、BGP 邻居地址、设备管理地址，因为它最稳定。','掩码一般用 /32。'],src:[['NetEngine 8000 配置指南：接口管理','https://support.huawei.com/enterprise/en/doc/EDOC1100335691/40b0decd/interface-management-configuration']],cfg:['system-view','interface LoopBack1','ip address 2.2.2.2 32','commit','quit','display ip interface brief']},
trunk:{tag:'接口',title:'Eth-Trunk 链路聚合',en:'Link Aggregation',sum:'把多条物理链路捆绑成一条逻辑链路，带宽叠加，一条断了其他的继续工作。',pts:['成员口的速率、双工要一致。','LACP 模式会和对端协商，比手工模式更安全。','流量按 hash 分担到成员口上，单条流只会走一个成员口。'],cfg:['interface Eth-Trunk1','trunkport GigabitEthernet 2/0/0 to 2/0/1','mode lacp-static'],run:false,note:'演示版命令行暂不支持 Eth-Trunk，这里只做配置展示。'},
tunnel:{tag:'接口',title:'Tunnel 接口',en:'Tunnel Interface',sum:'隧道的逻辑接口，比如 MPLS TE 隧道、GRE 隧道。报文进入 Tunnel 接口后会被封装上新的头部，沿着隧道路径走。',pts:['后续的静态/动态隧道、SRv6 Policy 课程会详细展开。'],run:false},
null0:{tag:'接口',title:'NULL0 接口',en:'Null Interface',sum:'"黑洞"接口，发往它的报文全部丢弃。系统自动创建，常用于防止路由环路，或者过滤某些目的地址的流量。',pts:['NULL0 永远 up，不能配置 IP。'],src:[['NetEngine 8000 配置指南：接口管理','https://support.huawei.com/enterprise/en/doc/EDOC1100335691/40b0decd/interface-management-configuration']]},
vpnpre:{tag:'预告',title:'绑定 VPN 实例',en:'ip binding vpn-instance',sum:'接口（或子接口）绑定到 VPN 实例后，它的路由就进入这个 VPN 自己的路由表，和其他客户隔离。这是 L3VPN 的起点。',pts:['在 L3VPN 课程中会用动画演示两个客户使用同一网段也互不干扰。'],run:false,cfg:['ip vpn-instance vpna',' ipv4-family','  route-distinguisher 100:1','interface GigabitEthernet1/0/0.100',' ip binding vpn-instance vpna']},
};
/* ---------- 知识库英文版（结构同 KB，只放需要翻译的字段；英文模式下副标题显示中文名） ---------- */
const TAG_EN={'整机':'Whole device','结构':'Structure','单板':'Board','部件':'Component','芯片 · 通用原理示意':'Chip · generic principle','接口':'Interface','子卡':'Subcard','链路':'Link','概念':'Concept','预告':'Coming up'};
const DRILL_EN={'点击单板查看内部':'Click the board to look inside','点击子卡查看端口':'Click the subcard to see its ports','点击端口查看接口':'Click the port to see its interface'};
const SRC_EN={'NetEngine 8000E X 系列 Datasheet（华为公开资料）':'NetEngine 8000E X Series Datasheet (Huawei public document)','NetEngine 8000E X 系列 Datasheet':'NetEngine 8000E X Series Datasheet','NetEngine 8000 配置指南：接口管理':'NetEngine 8000 Configuration Guide: Interface Management'};
const KB_EN={
chassis:{title:'Chassis-based Router',sum:'A high-capacity device used in backbone and metro core networks. It is made of the chassis, backplane, boards, power supplies and fans. Boards sit in slots and connect to each other through the backplane inside the chassis.',
  pts:['The control plane and forwarding plane are separate: the MPU does the "thinking" (runs routing protocols, computes routes); the LPU does the "doing" (forwards packets by the forwarding table).','Distributed forwarding: every line card has its own forwarding chip and forwarding table, so ordinary packets never pass through the MPU.','Key parts are redundant: MPUs are 1:1 active/standby, switch fabric units are N+1, and power and fans have backups too.','The opposite is a fixed (box-type) device: fixed ports and no pluggable boards. It is simpler, but harder to expand.','Reference model NetEngine 8000 X8: 15.8 U high, 18 slots in total, 8 of them for service boards; MPU 1:1, switch fabric 7+1, up to 10 power modules (N+1), 3 fan assemblies. The chassis in this demo is simplified, and its slot layout does not match the real device.'],
  note:'display device is the first command to run on a new device. It shows which board sits in each slot, whether it is present and whether it is healthy.'},
slot:{title:'Slot',sum:'A position in the chassis where a board plugs in. The slot number is the first number in an interface name: GigabitEthernet1/0/0 is in slot 1.',
  pts:['Slots have roles: an MPU slot only takes an MPU, and a line card slot only takes a line card.','Empty slots need a filler panel to keep the airflow right and the dust out.','To keep the picture clear, this demo draws every board on the front. On many real devices the switch fabric units sit at the back.']},
LPU:{title:'Line Processing Unit (LPU)',sum:'Also called a line card. It carries subcards and physical ports, and receives, looks up and forwards packets. A router\'s forwarding performance is mostly decided by its line cards.',
  pts:['Its core is the network processor (NP): it parses headers, looks up the FIB, edits the packet and decides where it leaves.','The traffic manager (TM) handles queuing and scheduling; QoS actions are finally carried out here.','The forwarding table computed by the MPU is pushed to every line card, and each card does its own lookups. This is "distributed forwarding".','Subcards plug into the line card and decide the port types and speeds.']},
MPU:{title:'Main Processing Unit (MPU)',sum:'The brain of the device, in the control plane. It runs OSPF, IS-IS, BGP and other protocols, builds the routing table and pushes the forwarding table to the line cards. It also handles device management, saving configuration, logs and alarms.',
  pts:['Usually two boards, 1:1 active/standby. The active board works while the standby keeps its state in sync.','If the active board fails, the standby takes over automatically. With NSR (non-stop routing) and similar techniques, neighbors don\'t notice and services keep running.','The panel has a Console port and a management Ethernet port. That is how you log in when bringing up a new device.','The MPU does not forward ordinary packets. It only handles protocol and management packets addressed to the device itself.']},
SFU:{title:'Switch Fabric Unit (SFU)',sum:'Switches packets between line cards. A packet that enters on one line card and leaves on another passes through the switch fabric.',
  pts:['The ingress line card slices packets into fixed-length "cells", the fabric switches the cells without blocking, and the egress line card reassembles them into packets.','Several fabric boards share the load, often N+1. Losing one doesn\'t hurt services; it only lowers the total switching capacity.','Total fabric capacity sets how much traffic the whole device can forward, which makes it a key number when choosing a device.','Reference: NetEngine 8000 X8 uses 7+1 switch fabric backup.']},
filler:{title:'Filler Panel',sum:'A cover for an empty slot. It is not just decoration: without it, air "short-circuits" through the empty slot and the other boards are cooled less well.',pts:['Slot 10 is empty right now; display device shows it as Absent.']},
power:{title:'Power Supply Unit',sum:'Powers the whole device, with AC or DC input (equipment rooms often use -48 V DC).',pts:['Common redundancy schemes are N+1 (one spare module) and N+N (two independent feeds, each powering half of the modules).','Power modules are usually hot-swappable, so they can be replaced while the device is running.','Reference: NetEngine 8000 X8 takes up to 10 power modules with N+1 backup, and supports DC -48/-60 V, AC 200–240 V and HVDC 240/380 V input.']},
fan:{title:'Fan Tray',sum:'Cools the whole device. Airflow usually runs front-to-back or side-to-side, and devices in a room must be placed so the airflow directions match.',pts:['Fan speed adjusts automatically with temperature.','A fan failure raises an alarm; a long period of high temperature can make boards reset.','Reference: NetEngine 8000 X8 has 3 fan assemblies with front-to-back airflow.']},
backplane:{title:'Backplane',sum:'A large circuit board inside the chassis. Every board plugs into it and connects to the others through it. It carries two kinds of channels: data channels (line card ↔ switch fabric) and management/control channels (MPU ↔ every board).',pts:['Turn on the x-ray button at the top right to see it.','The backplane is usually passive and almost never fails, which helps make the whole device very reliable.']},
np:{title:'Network Processor (NP)',sum:'The core forwarding chip on a line card, in the forwarding plane. Every packet goes through it.',
  pts:['Parse: read the L2 header, IP header, MPLS labels, SRv6 SIDs and so on.','Look up: search the FIB with the destination address to get the outgoing interface and next hop; ACL and QoS policies are checked too.','Modify: decrement the TTL, rewrite the L2 header, push or pop labels.','An NP is programmable, so new features often arrive through a microcode upgrade. An ASIC is faster but less flexible.']},
tm:{title:'Traffic Manager (TM)',sum:'Queues, schedules and shapes packets. When port bandwidth runs short, it decides who goes first, who waits and who gets dropped.',pts:['Each port has several priority queues (often 8), mapped to different service classes.','Scheduling methods include SP (strict priority) and WFQ (weighted fair queuing).','Congestion management, congestion avoidance and traffic shaping from the later QoS lesson all happen here.']},
lcpu:{title:'Line Card CPU',sum:'The line card\'s own management processor. It receives route entries, ACLs and so on from the MPU and writes them into the NP and table memory. It also reports the board\'s status.',pts:['It does not forward packets one by one; the NP does that.']},
tcam:{title:'Table Memory (TCAM)',sum:'Stores forwarding entries such as the FIB, ACLs and the MAC table. A TCAM can finish a longest-prefix match in one clock cycle.',pts:['Its size decides how many routes the device can hold, known as the "FIB capacity".','The full Internet routing table is on the order of a million routes, which needs a lot of table capacity.']},
conn:{title:'Backplane Connector',sum:'The high-speed connector between a board and the backplane. Once the board is seated, data and management signals all pass through here.',pts:['For hot-swapping, longer and shorter pins make sure ground connects first and power second, avoiding surges.']},
mem:{title:'Memory (DDR)',sum:'Memory for the main CPU. It holds routing protocol databases, such as the OSPF LSDB and the BGP routing table. More routes means more memory.'},
flash:{title:'Storage (Flash / SSD)',sum:'Stores system software and configuration files. After save, the configuration is written here and survives a reboot.',pts:['The configuration in use is called current-configuration; the saved one is called saved-configuration.'],note:'The demo does not implement the save command.'},
clock:{title:'Clock Module',sum:'Provides the clock and time synchronization for the whole device, supporting 1588v2, Synchronous Ethernet and more. 5G transport networks have strict time-sync requirements.'},
mgmt:{title:'Management Ports',sum:'The Console port connects directly with a serial cable, a lifesaver when bringing up a new device or when the network is down. The management Ethernet port is for out-of-band management (a management system manages the device through it). The USB port can be used for deployment or upgrades.',pts:['Out-of-band management keeps management traffic separate from service traffic, so you can still log in when the service network fails.','A management platform can use the management port (out-of-band) or a LoopBack address reached through the service network (in-band).']},
swchip:{title:'Switch Fabric Chip',sum:'The core chip on the switch fabric board. It switches cells from each line card to the target line card.',pts:['Common designs are crossbar or multi-stage CLOS.']},
dcdc:{title:'On-board Power (DC/DC)',sum:'Converts the voltage from the backplane into the various low voltages the chips need.'},
'pic-ge':{title:'8×GE Optical Subcard',sum:'A subcard on the line card with 8 Gigabit Ethernet SFP optical ports. The subcard number is the second number in an interface name: GigabitEthernet1/0/3 is port 3 of subcard 0 in slot 1.',pts:['One line card can take different subcards to mix port types.','The PHY/MAC chip on the subcard handles physical-layer and layer-2 transmit and receive.','Subcards are usually hot-swappable.']},
'pic-100ge':{title:'2×100GE Optical Subcard',sum:'Provides 2 × 100G Ethernet QSFP28 optical ports, usually for backbone links between devices.',pts:['A 100GE port can be split into 4×25GE with a breakout cable (if the device supports it).','Interface names start with 100GE, for example 100GE1/1/0.']},
phy:{title:'PHY / MAC Chip',sum:'The PHY handles the physical layer: converting between electrical signals and bit streams, and encoding. The MAC handles layer 2: assembling bits into Ethernet frames and checking the FCS.',pts:['The port\'s PHY state (up/down) comes from the link signal detected here.','CRC error counters are kept here too, which is key evidence when checking link quality.']},
port:{title:'Physical Port',sum:'A socket on the subcard panel. With an optical module and fiber plugged in, it becomes one end of a physical link.',pts:['A port is hardware; an interface is the software view of it. Configuration is always done on interfaces.','A lit LED means the physical layer is up.']},
optic:{title:'Optical Transceiver',sum:'Turns electrical signals into light and sends them out, and turns received light back into electrical signals.',pts:['Form factors: SFP (1G), SFP+ (10G), SFP28 (25G), QSFP28 (100G), QSFP-DD (400G/800G).','Types: multimode (short reach, a few hundred meters) and single-mode (long reach, 10 km to 80 km).','The modules at both ends must match in speed and wavelength.','Transmit and receive optical power are the key indicators of link health.']},
fiber:{title:'Fiber',sum:'The physical medium that carries light. A yellow jacket usually means single-mode fiber; orange or aqua usually means multimode.',pts:['Common connectors: LC (small square, the most common), SC (larger square), MPO (multi-fiber, for parallel optics at 100G/400G).','The device ports at the two ends of a link are joined by fiber. In a topology, that is one "physical link".']},
ifname:{title:'Interface Naming',sum:'Interface name = interface type + slot/subcard/port. Once you can read it, a name takes you straight to a physical spot on the chassis.',
  pts:['Physical interface types include GigabitEthernet, 10GE, 25GE, 50GE, 100GE, 400GE, and 50|100GE (50G by default, switchable to 100G).','Logical interfaces include Eth-Trunk (link aggregation), LoopBack, NULL0 and Tunnel.','Slot number: which chassis slot the board sits in.','Subcard number: which subcard on the board, starting from 0.','Port number: which port on the subcard, starting from 0.','A sub-interface adds a dot and a number: GigabitEthernet1/0/0.100.','Examples in the Huawei configuration guide are GigabitEthernet0/2/0 and 100GE0/1/0. Whether slot numbers start at 0 or 1 depends on the device; this demo starts at 1 (illustrative).']},
physif:{title:'Physical Interface & Status',sum:'An interface has two states. PHY (physical): up when the optical signal is fine. Protocol: up only after the link layer negotiates successfully and conditions such as having an IP address are met.',
  pts:['PHY down: usually no fiber, a faulty optical module, the far end is off, or optical power is too low.','*down: an administrator ran shutdown and turned the interface off by hand.','PHY up but Protocol down: the physical link works but the upper layer is not up, for example no IP address or mismatched encapsulation at the two ends.','In this demo, Protocol is up (simplified) when PHY is up and an IP address is configured.'],
  note:'GigabitEthernet1/0/1 has fiber but is shut down. Run undo shutdown and commit, and it comes up: the port LED on the left lights.'},
mac:{title:'Data Link Layer',sum:'An Ethernet interface has its own MAC address, and devices on the same link find each other by MAC. The MTU sets how many bytes one frame can carry (1500 by default).',pts:['In layer-3 forwarding, the router rewrites the L2 header at every hop: the source MAC becomes its outgoing interface\'s MAC, and the destination MAC becomes the next hop\'s MAC.','An MTU mismatch between the two ends drops large packets and can stop OSPF neighbors from coming up.']},
l2l3:{title:'Layer-3 Interface',sum:'An interface with an IP address is a layer-3 interface. Routers use these to take part in IP forwarding and routing protocols.',pts:['The interface IP and mask create a "direct route": configure 10.1.1.1/30 and 10.1.1.0/30 appears in the routing table automatically.','A /30 mask has just 2 usable addresses, exactly enough for the two ends of a point-to-point link.','Some interfaces can switch between layer 2 (switching) and layer 3 (routing); on routers the default is usually layer 3.'],
  note:'GigabitEthernet1/0/2 has no fiber, so even with an IP address its Protocol stays down.'},
subif:{title:'Sub-interface',sum:'Splits one physical interface into several logical interfaces by VLAN. Each sub-interface has its own IP address and can belong to a different VPN. This is a common way for a PE to connect several customers.',
  pts:['The sub-interface number goes after the dot and usually matches the VLAN ID, which makes maintenance easier.','dot1q termination vid 100: this sub-interface only receives and sends frames in VLAN 100.','If the physical interface goes down, all of its sub-interfaces go down.','The later L3VPN lesson binds sub-interfaces to VPN instances.'],
  note:'After commit, a new sub-interface appears in the interface view on the left.'},
loopback:{title:'LoopBack Interface',sum:'A purely software logical interface. As long as the device is running it stays up, unaffected by any physical link.',pts:['Often used as the Router ID, the BGP peer address and the device management address, because it is the most stable.','The mask is usually /32.']},
trunk:{title:'Eth-Trunk (Link Aggregation)',sum:'Bundles several physical links into one logical link. Bandwidth adds up, and if one link breaks the others keep working.',pts:['Member ports must match in speed and duplex.','LACP mode negotiates with the peer and is safer than manual mode.','Traffic is spread across members by hash; a single flow only uses one member.'],note:'The demo CLI does not support Eth-Trunk yet; this is a configuration example only.'},
tunnel:{title:'Tunnel Interface',sum:'The logical interface of a tunnel, such as an MPLS TE tunnel or a GRE tunnel. A packet that enters it gets a new header and follows the tunnel path.',pts:['The later lessons on static/dynamic tunnels and SRv6 Policy cover this in detail.']},
null0:{title:'NULL0 Interface',sum:'A "black hole" interface: every packet sent to it is dropped. The system creates it automatically. It is often used to prevent routing loops or to filter traffic to certain destinations.',pts:['NULL0 is always up and cannot have an IP address.']},
vpnpre:{title:'Bind a VPN Instance',sum:'Once an interface (or sub-interface) is bound to a VPN instance, its routes go into that VPN\'s own routing table, isolated from other customers. This is where L3VPN starts.',pts:['The L3VPN lesson will animate two customers using the same subnet without interfering with each other.']},
};
/* 当前语言下的讲解条目：英文模式标题用英文，副标题显示中文名，方便对照术语 */
function kbOf(key){const k=KB[key];if(!k)return null;if(LANG!=='en')return k;const e=KB_EN[key]||{};
  return {...k,...e,tag:TAG_EN[k.tag]||k.tag,title:e.title||k.en,en:k.title,drill:e.drill||(k.drill&&(DRILL_EN[k.drill]||k.drill)),pts:e.pts||k.pts}}

/* ---------- 交换机 / 防火墙的讲解条目（参数来自华为公开资料，通用原理单独标注） ---------- */
const SRC={
  s12700e:['CloudEngine S12700E 产品页（华为官网）','https://e.huawei.com/en/products/switches/campus-switches/s12700e'],
  s12700eCards:['CloudEngine S12700E 硬件描述：单板类型','https://support.huawei.com/enterprise/en/doc/EDOC1100089142/fcf3a10c/card-types'],
  vlanEx:['华为 S 系列交换机配置举例：基于接口划分 VLAN','https://support.huawei.com/enterprise/en/doc/EDOC1000141870/e2b68f76/example-for-configuring-interface-based-vlan-assignment-access-device-used-as-the-gateway'],
  usg12000:['HiSecEngine USG12000 产品页（华为官网）','https://e.huawei.com/en/products/security/usg12000'],
  zones:['华为配置指南：理解安全区域','https://support.huawei.com/enterprise/en/doc/EDOC1100336503/1e162ed7/understanding-security-zones'],
  session:['华为防火墙故障处理：检查会话表','https://support.huawei.com/enterprise/en/doc/EDOC1000179232/53e2aee8/checking-the-session-table']};
Object.assign(SRC_EN,{'CloudEngine S12700E 产品页（华为官网）':'CloudEngine S12700E product page (Huawei)','CloudEngine S12700E 硬件描述：单板类型':'CloudEngine S12700E Hardware Description: card types','华为 S 系列交换机配置举例：基于接口划分 VLAN':'Huawei S series switch example: interface-based VLAN assignment','HiSecEngine USG12000 产品页（华为官网）':'HiSecEngine USG12000 product page (Huawei)','华为配置指南：理解安全区域':'Huawei configuration guide: Understanding security zones','华为防火墙故障处理：检查会话表':'Huawei firewall troubleshooting: Checking the session table'});
Object.assign(TAG_EN,{'单板 · 示意':'Board · illustrative','概念 · 通用原理':'Concept · generic principle'});
const CFG_NOTE=['命令为示意，具体语法以对应设备和版本的华为配置指南为准。','Illustrative commands; check the Huawei configuration guide for your device and version for the exact syntax.'];
Object.assign(KB,{
swChassis:{tag:'整机',title:'框式交换机',en:'Chassis Switch',sum:'园区网核心层常用的大容量交换机。它和框式路由器一样由主控、交换网、接口板、电源、风扇组成，但强项是二层交换：端口多，按 VLAN 隔离，靠 MAC 地址表转发，同时也能做三层路由。',
  pts:['交换机和路由器最核心的区别：交换机主要按二层 MAC 地址转发（同一网段内），路由器按三层 IP 地址转发（跨网段）。现在的核心交换机两样都会，常被叫做"三层交换机"。','端口密度高：一块接口板常见 48 个 GE 或 10GE 口，用来连接大量下层交换机或服务器。','参考机型 CloudEngine S12700E：华为园区网的旗舰核心交换机。S12700E-4/-8/-12 分别有 4/8/12 个业务槽，主控槽都是 2 个，交换网槽为 2/4/4 个，风扇槽为 2/4/5 个。','S12700E-8 的交换容量为 38.4 Tbit/s（硬件可支持到 57.6 Tbit/s），转发性能 28,800 Mpps；单台可管理 10,240 个 AP、5 万以上无线用户。','本演示的槽位布局是简化画法，不对应真机。'],
  src:[SRC.s12700e,SRC.s12700eCards],drill:'点击单板查看内部，或点左上角「原理演示」看 VLAN 和 MAC 表'},
swLPU:{tag:'单板',title:'接口板（交换机）',en:'Interface Card',sum:'交换机的接口板端口直接做在板上，没有子卡。报文进来后，板上的转发芯片查 MAC 地址表（二层）或 FIB（三层），决定从哪个口出去。',
  pts:['S12700E 的接口板种类很多，例如 48 口 GE 电口、48 口 10GE 光口、40 口 25GE、24 口 100GE。','同一块板内端口之间的流量可以在板内转发，跨板的流量要经过交换网板。（通用原理）','MAC 地址表、FIB、ACL 等表项都存在接口板上。（通用原理）'],src:[SRC.s12700eCards],drill:'点击单板查看内部'},
cmu:{tag:'单板',title:'集中监控板 CMU',en:'Centralized Monitoring Unit',sum:'S12700E 的硬件描述里把它列为"集中监控单元"，负责对整机做集中监控。它不参与报文转发。',pts:['不是每种设备都有单独的监控板，路由器演示里就没有画。'],src:[SRC.s12700eCards]},
swfwd:{tag:'芯片 · 通用原理示意',title:'转发芯片',en:'Forwarding Chip',sum:'交换机接口板上的核心芯片。收到以太网帧后先查 MAC 地址表做二层转发；如果目的 MAC 是交换机自己的三层接口（VLANIF），就继续查 FIB 做三层转发。',pts:['二层转发不改报文内容，只决定从哪个端口出去。','三层转发和路由器一样：TTL 减 1，重写二层头。']},
swport:{tag:'接口',title:'Access 口和 Trunk 口',en:'Access & Trunk Ports',sum:'交换机端口按"怎么处理 VLAN 标签"分类型。Access 口一般接电脑、服务器，只属于一个 VLAN；Trunk 口一般接其他交换机，能同时放行多个 VLAN 的帧。',
  pts:['Access 口：收到不带标签的帧，归入本口的 VLAN（port default vlan）；发出时去掉标签。','Trunk 口：帧带着 802.1Q VLAN 标签传，对端据此知道它属于哪个 VLAN。','华为交换机还有 Hybrid 类型，可以分别指定哪些 VLAN 带标签、哪些不带。'],
  cfg:['vlan batch 10 20','interface GigabitEthernet1/0/1',' port link-type access',' port default vlan 10','interface GigabitEthernet1/0/24',' port link-type trunk',' port trunk allow-pass vlan 10 20'],run:false,note:'Access 口的命令来自华为配置举例；Trunk 口命令和接口编号为示意。',src:[SRC.vlanEx]},
vlan:{tag:'概念 · 通用原理',title:'VLAN 虚拟局域网',en:'Virtual LAN',sum:'把交换机的端口按逻辑分组，每组是一个独立的广播域。不同 VLAN 之间二层不通，就像接在不同的交换机上。',
  pts:['VLAN ID 范围是 1-4094，写在以太网帧的 802.1Q 标签里。','好处：缩小广播范围，隔离不同部门或业务，更安全。','不同 VLAN 之间要通信，必须经过三层：路由器，或三层交换机上的 VLANIF 接口。'],cfg:['vlan batch 10 20'],run:false,src:[SRC.vlanEx]},
mactable:{tag:'概念 · 通用原理',title:'MAC 地址表',en:'MAC Address Table',sum:'交换机做二层转发用的"通讯录"：记录哪个 MAC 地址在哪个端口、属于哪个 VLAN。',
  pts:['学习：收到帧时，把源 MAC 和入端口记下来。','转发：按目的 MAC 查表，查到了就只从对应端口发出。','泛洪：查不到（或者是广播帧），就在同一个 VLAN 的其他端口各发一份。','表项有老化时间，长时间没有流量的条目会被删掉，这样终端换了位置也能重新学到。'],cfg:['display mac-address'],run:false,drill:'点左上角的动画按钮，看 MAC 表是怎么一条条学出来的'},
vlanif:{tag:'接口',title:'VLANIF 接口',en:'VLANIF Interface',sum:'交换机上的三层逻辑接口，一个 VLAN 对应一个。给它配上 IP 地址，它就是这个 VLAN 里电脑的网关，不同 VLAN 之间的流量由它做三层转发。',
  pts:['电脑的默认网关就填 VLANIF 的 IP 地址。','这就是"三层交换机"能做路由的原因。'],cfg:['interface vlanif 10',' ip address 192.168.10.1 24','interface vlanif 20',' ip address 192.168.20.1 24'],run:false,src:[SRC.vlanEx]},
fwChassis:{tag:'整机',title:'框式防火墙',en:'Chassis Firewall',sum:'部署在网络边界（数据中心、大型企业和园区的出口）的安全设备。路由器关心"怎么走"，防火墙还要决定"让不让走"：按安全区域和安全策略检查每条连接，只放行被允许的流量。',
  pts:['状态检测：防火墙为每条放行的连接建一条会话，后续报文查会话表快速转发，回程报文也能自动放行。','常见功能：安全策略、NAT 地址转换、VPN、入侵防御、病毒检测等内容安全。','参考机型 HiSecEngine USG12000：华为称它为业界首款 T 级 AI 防火墙。USG12004 高 9.8U，USG12008 高 15.8U；接口板单槽最高 18×100GE，也有 4×400GE 的接口板。','可靠性：双主控备份，支持双机热备 HSB、NSR、GR；电源冗余，风扇模块可插拔。','本演示中的业务处理板 SPU 和槽位布局是通用示意，USG12000 的公开产品页没有给出这些单板细节。'],
  src:[SRC.usg12000],drill:'点击单板查看内部，或点左上角「原理演示」看安全策略和会话表'},
fwSPU:{tag:'单板 · 示意',title:'业务处理板 SPU',en:'Service Processing Unit',sum:'安全设备里"干重活"的单板：会话管理、安全策略匹配、NAT、内容检测都在这里做。流量从接口板进来，送到业务板处理完，再从接口板出去。',
  pts:['安全检测比普通转发复杂得多，要看到应用层甚至文件内容，所以需要大量 CPU 核和内存。','多块业务板一起分担流量，性能随板卡数量扩展。','以上是通用原理示意；USG12000 的公开产品页没有列出具体的业务板型号。'],drill:'点击单板查看内部'},
spucpu:{tag:'芯片 · 通用原理示意',title:'多核处理器',en:'Multi-core CPU',sum:'业务处理板上的多核 CPU，负责会话管理、策略匹配、内容检测等复杂计算。安全业务越复杂（例如解密、病毒检测），越吃 CPU。',pts:[]},
spumem:{tag:'芯片 · 通用原理示意',title:'大容量内存',en:'Memory',sum:'存放会话表、特征库、缓存的报文等。会话表能装多少条，直接决定设备能同时处理多少连接。',pts:[]},
zone:{tag:'概念',title:'安全区域',en:'Security Zone',sum:'防火墙把相连的网络分成不同的"区域"，每个区域有一个安全级别。流量在区域之间流动时，要接受安全策略的检查。',
  pts:['预定义区域：Untrust（5，低，例如互联网）、DMZ（50，中，放对外提供服务的服务器）、Trust（85，高，内网终端）、Local（100，最高，设备自身）。','接口加入某个区域后，接口连接的网络就属于这个区域；一个接口只能属于一个区域。','也可以自定义区域，优先级范围 1-100，数字越大越可信。'],
  cfg:['firewall zone trust',' add interface GigabitEthernet1/0/1','firewall zone untrust',' add interface GigabitEthernet1/0/2'],run:false,note:CFG_NOTE[0],src:[SRC.zones],drill:'点左上角的动画按钮，看报文怎么穿过防火墙'},
secpolicy:{tag:'概念',title:'安全策略',en:'Security Policy',sum:'防火墙的"门禁规则"：从哪个区域、哪个地址，到哪个区域、哪个地址，什么服务，允许还是拒绝。报文按顺序匹配规则，都没匹配上就按默认规则拒绝。',
  pts:['只需要管连接的首包：首包被放行后建立会话，后续报文和回程报文直接查会话表。（通用原理）','规则从上往下匹配，命中第一条就停，所以更精确的规则要放在前面。（通用原理）','建议"最小授权"：只放行业务真正需要的流量。'],
  cfg:['security-policy',' rule name trust_to_internet','  source-zone trust','  destination-zone untrust','  source-address 10.1.1.0 24','  action permit'],run:false,note:CFG_NOTE[0]},
session:{tag:'概念',title:'会话表',en:'Session Table',sum:'防火墙为每条放行的连接记一条"会话"：协议、源和目的地址及端口、源和目的安全区域、命中的安全策略、NAT 转换后的地址、剩余老化时间等。',
  pts:['后续报文命中会话就直接转发，不用再逐条匹配安全策略，又快又能自动放行回程流量。','查看命令：display firewall session table [ verbose ]。加 verbose 会显示安全区域、TTL、出接口、命中的策略名、TCP 状态等；NAT 转换后的地址写在方括号里。','排障时如果连会话都没建起来，常见原因是安全策略拒绝了这类流量，或者源地址在黑名单里。'],cfg:['display firewall session table verbose'],run:false,src:[SRC.session]},
nat:{tag:'概念 · 通用原理',title:'NAT 地址转换',en:'Network Address Translation',sum:'内网用的是私网地址（例如 10.x.x.x），去互联网之前，防火墙把源地址换成公网地址，回程时再换回来。转换关系记在会话表里。',
  pts:['源 NAT：内网用户上网，最常见。','NAT Server（目的 NAT）：把 DMZ 里的服务器发布到公网，外部用户访问公网地址，被转到内部服务器。','USG12000 产品页列出的功能包括 NAT 和运营商级 NAT（CGN）。'],src:[SRC.usg12000]},
xLPU:{tag:'单板',title:'接口板 LPU',en:'Line Processing Unit',sum:'提供对外的物理端口，负责收发报文，并把需要做安全处理的流量送到业务处理板。端口直接做在板上。',
  pts:['USG12000 的接口板例如 4×400GE QSFP-DD、18×100GE QSFP28。','接口板把流量分给业务板的方式属于通用原理示意。'],src:[SRC.usg12000],drill:'点击单板查看内部'},
xport:{tag:'接口',title:'固定端口',en:'Fixed Port',sum:'直接做在接口板上的光口，插上光模块和光纤就能用。',pts:['防火墙上，每个业务接口都要加入一个安全区域。']},
});
Object.assign(KB_EN,{
swChassis:{title:'Chassis Switch',sum:'A high-capacity switch commonly used at the core of campus networks. Like a chassis router, it has MPUs, switch fabric, line cards, power and fans, but its strength is Layer-2 switching: lots of ports, isolation by VLAN, and forwarding by MAC address table. It can also route at Layer 3.',
  pts:['The key difference: a switch mainly forwards by Layer-2 MAC address (within a subnet), while a router forwards by Layer-3 IP address (between subnets). Today\'s core switches do both and are often called "Layer-3 switches".','High port density: a single card often has 48 GE or 10GE ports for connecting many access switches or servers.','Reference model CloudEngine S12700E, Huawei\'s flagship campus core switch. S12700E-4/-8/-12 have 4/8/12 service slots, 2 MPU slots each, 2/4/4 SFU slots, and 2/4/5 fan slots.','S12700E-8: 38.4 Tbit/s switching capacity (hardware-ready for 57.6 Tbit/s) and 28,800 Mpps forwarding; one switch manages 10,240 APs and 50,000+ wireless users.','The slot layout in this demo is simplified and does not match the real device.'],
  drill:'Click a board to look inside, or "How it works" at top left for VLANs and the MAC table'},
swLPU:{title:'Interface Card (Switch)',sum:'On a switch, ports are built right onto the card, with no subcards. When a packet arrives, the forwarding chip looks up the MAC address table (Layer 2) or the FIB (Layer 3) to pick the outgoing port.',pts:['S12700E offers many cards, e.g. 48×GE copper, 48×10GE optical, 40×25GE, 24×100GE.','Traffic between ports on the same card can be forwarded on the card; traffic between cards goes through the switch fabric. (generic principle)','Tables such as the MAC table, FIB and ACLs live on the card. (generic principle)']},
cmu:{title:'Centralized Monitoring Unit (CMU)',sum:'The S12700E hardware description lists it as the "Centralized Monitoring Unit", providing centralized monitoring of the device. It does not forward packets.',pts:['Not every device has a separate monitoring board; the router demo does not show one.']},
swfwd:{title:'Forwarding Chip',sum:'The core chip on a switch line card. For each Ethernet frame it first looks up the MAC table for Layer-2 forwarding; if the destination MAC belongs to the switch\'s own Layer-3 interface (VLANIF), it goes on to look up the FIB for Layer-3 forwarding.',pts:['Layer-2 forwarding does not change the packet; it only chooses the outgoing port.','Layer-3 forwarding works like a router: TTL minus 1 and a new L2 header.']},
swport:{title:'Access & Trunk Ports',sum:'Switch ports are typed by how they handle VLAN tags. An access port usually connects a PC or server and belongs to one VLAN; a trunk port usually connects another switch and carries frames of several VLANs.',pts:['Access port: untagged frames coming in are put into the port\'s VLAN (port default vlan); the tag is removed on the way out.','Trunk port: frames travel with an 802.1Q VLAN tag, so the far end knows which VLAN they belong to.','Huawei switches also have a Hybrid type that lets you choose which VLANs are tagged and which are not.'],note:'Access port commands come from a Huawei configuration example; trunk commands and interface numbers are illustrative.'},
vlan:{title:'VLAN (Virtual LAN)',sum:'Groups switch ports logically; each group is its own broadcast domain. Different VLANs cannot talk at Layer 2, as if they were on separate switches.',pts:['VLAN IDs range from 1 to 4094 and are carried in the frame\'s 802.1Q tag.','Benefits: smaller broadcast domains, separation of departments or services, better security.','To talk between VLANs, traffic must go through Layer 3: a router, or a VLANIF interface on a Layer-3 switch.']},
mactable:{title:'MAC Address Table',sum:'The "address book" a switch uses for Layer-2 forwarding: which MAC address is on which port, in which VLAN.',pts:['Learn: when a frame arrives, record its source MAC and incoming port.','Forward: look up the destination MAC; if found, send only out of that port.','Flood: if not found (or it is a broadcast), send a copy out of every other port in the same VLAN.','Entries age out after a period without traffic, so a device that moves gets learned again.'],drill:'Press the animation button at top left to watch the MAC table being learned entry by entry'},
vlanif:{title:'VLANIF Interface',sum:'A Layer-3 logical interface on a switch, one per VLAN. Give it an IP address and it becomes the gateway for PCs in that VLAN; traffic between VLANs is routed by it.',pts:['A PC\'s default gateway is set to the VLANIF IP address.','This is what lets a "Layer-3 switch" route.']},
fwChassis:{title:'Chassis Firewall',sum:'A security device at the network edge (the exit of data centers, large enterprises and campuses). A router cares about "which way"; a firewall also decides "allowed or not": it checks every connection against security zones and policies and only lets permitted traffic through.',
  pts:['Stateful inspection: the firewall creates a session for every permitted connection. Later packets are forwarded quickly by session lookup, and return traffic is allowed automatically.','Typical features: security policies, NAT, VPN, intrusion prevention, antivirus and other content security.','Reference model HiSecEngine USG12000, which Huawei calls the industry\'s first terabit-level AI firewall. USG12004 is 9.8 U and USG12008 is 15.8 U high; line cards go up to 18×100GE per slot, and there is a 4×400GE card.','Reliability: dual MPU backup, HSB hot standby, NSR and GR; redundant power and pluggable fan modules.','The service processing unit (SPU) and slot layout here are illustrative; the public product page does not give these board details for USG12000.'],
  drill:'Click a board to look inside, or "How it works" at top left for security policies and the session table'},
fwSPU:{title:'Service Processing Unit (SPU)',sum:'The board that does the heavy lifting in a security device: session management, policy matching, NAT and content inspection. Traffic comes in on a line card, is processed on the SPU, and leaves through a line card.',pts:['Security inspection is far more complex than plain forwarding — it looks at the application layer and even file contents — so it needs many CPU cores and lots of memory.','Several SPUs share the load, so performance scales with the number of boards.','This is an illustrative generic principle; the USG12000 public product page does not list specific service board models.']},
spucpu:{title:'Multi-core CPU',sum:'The multi-core CPUs on a service board handle session management, policy matching, content inspection and other heavy computation. The more complex the security service (decryption, antivirus), the more CPU it needs.'},
spumem:{title:'Memory',sum:'Holds the session table, signature databases, buffered packets and more. How many sessions fit decides how many connections the device can handle at once.'},
zone:{title:'Security Zone',sum:'A firewall groups the networks it connects into "zones", each with a security level. Traffic moving between zones is checked by security policies.',pts:['Predefined zones: Untrust (5, low, e.g. the Internet), DMZ (50, medium, servers that serve outside users), Trust (85, high, internal hosts), Local (100, highest, the device itself).','Once an interface joins a zone, the network behind it belongs to that zone; an interface can belong to only one zone.','You can also create zones with your own priority from 1 to 100; a bigger number means more trusted.'],note:CFG_NOTE[1],drill:'Press the animation button at top left to watch packets cross the firewall'},
secpolicy:{title:'Security Policy',sum:'The firewall\'s "door rules": from which zone and address, to which zone and address, which service, permit or deny. Packets are matched against the rules in order; if nothing matches, the default rule denies them.',pts:['Only the first packet of a connection needs a policy check: once it is permitted a session is created, and later and return packets just look up the session table. (generic principle)','Rules are matched top-down and matching stops at the first hit, so more specific rules go first. (generic principle)','Follow "least privilege": only permit the traffic the business really needs.'],note:CFG_NOTE[1]},
session:{title:'Session Table',sum:'For every permitted connection the firewall keeps a "session": protocol, source and destination addresses and ports, source and destination zones, the matched policy, the post-NAT address, remaining aging time and more.',pts:['Later packets that hit a session are forwarded directly without walking the policy list — faster, and return traffic is allowed automatically.','Command: display firewall session table [ verbose ]. With verbose it shows zones, TTL, outgoing interface, matched policy name, TCP state and more; post-NAT addresses appear in square brackets.','When troubleshooting, if no session is created at all, common causes are a security policy denying the traffic or a blacklisted source address.']},
nat:{title:'NAT (Network Address Translation)',sum:'Internal hosts use private addresses (such as 10.x.x.x). Before traffic goes to the Internet the firewall swaps the source address for a public one, and swaps it back on the return path. The mapping is kept in the session table.',pts:['Source NAT: internal users reaching the Internet — the most common case.','NAT Server (destination NAT): publishes a DMZ server on a public address; outside users reach the public address and are sent to the internal server.','The USG12000 product page lists NAT and carrier-grade NAT (CGN) among its features.']},
xLPU:{title:'Line Processing Unit (LPU)',sum:'Provides the external physical ports, sends and receives packets, and hands traffic that needs security processing to the service boards. Ports are built onto the card.',pts:['USG12000 line cards include 4×400GE QSFP-DD and 18×100GE QSFP28.','How the line card distributes traffic to service boards is an illustrative generic principle.']},
xport:{title:'Fixed Port',sum:'An optical port built directly onto the line card; plug in an optical module and fiber to use it.',pts:['On a firewall, every service interface must join a security zone.']},
});

Object.assign(SRC,{
  vlanWiki:['华为百科：什么是 VLAN','https://info.support.huawei.com/info-finder/encyclopedia/en/VLAN.html'],
  ipWiki:['华为百科：什么是 IP 路由','https://info.support.huawei.com/info-finder/encyclopedia/en/IP+routing.html'],
  natWiki:['华为百科：什么是 NAT','https://info.support.huawei.com/info-finder/encyclopedia/en/NAT.html'],
  ipsecWiki:['华为百科：什么是 IPsec','https://info.support.huawei.com/info-finder/encyclopedia/en/IPsec.html']});
Object.assign(SRC_EN,{'华为百科：什么是 VLAN':'Huawei IP Encyclopedia: What is VLAN','华为百科：什么是 IP 路由':'Huawei IP Encyclopedia: What is IP routing','华为百科：什么是 NAT':'Huawei IP Encyclopedia: What is NAT','华为百科：什么是 IPsec':'Huawei IP Encyclopedia: What is IPsec'});
KB.m2={tag:'模块',title:'网络基础',en:'Network Basics',sum:'M2 模块：数据通信网络的基础知识，包括分层与封装、以太网、IPv4/IPv6 地址、ARP、ICMP、TCP/UDP，以及运营商网络的分层、设备角色和设备的三个平面。',
  pts:['A 组讲网络基础：一个报文如何封装、在链路上如何寻址、如何在网段之间转发。','B 组讲运营商网络：网络如何分层，CE、PE、P 等设备各承担什么角色，设备内部的控制、转发、管理平面如何分工。','每课先讲概念（定义、作用、原理），再分步演示报文交互；建议按 A1 → B2 的顺序学习。']};
KB_EN.m2={title:'Network Basics',sum:'Module M2: the foundations of data communication networks: layering and encapsulation, Ethernet, IPv4/IPv6 addressing, ARP, ICMP, TCP/UDP, and the layers, device roles and three planes of carrier networks.',
  pts:['Group A covers networking fundamentals: how a packet is encapsulated, addressed on a link and forwarded between subnets.','Group B covers carrier networks: how they are layered, which roles CE, PE and P devices play, and how the control, forwarding and management planes divide the work inside a device.','Each lesson starts with the concept (definition, purpose, principle) and then walks through the packet exchange step by step; study from A1 to B2 in order.']};
TAG_EN['模块']='Module';
Object.assign(SRC,{arpWiki:['华为百科：什么是 ARP','https://info.support.huawei.com/info-finder/encyclopedia/en/ARP.html']});
SRC_EN['华为百科：什么是 ARP']='Huawei IP Encyclopedia: What is ARP';
Object.assign(SRC,{mtuWiki:['华为百科：什么是 MTU','https://info.support.huawei.com/info-finder/encyclopedia/en/MTU.html']});
Object.assign(SRC_EN,{'华为百科：什么是 MTU':'Huawei IP Encyclopedia: What is MTU'});
KB.encap={tag:'概念',title:'分层与封装',en:'Layering & Encapsulation',sum:'网络通信按功能分层，每层为上一层提供服务。发送端自上而下逐层添加头部（封装），接收端自下而上逐层去掉头部（解封装）。',
  pts:['TCP/IP 模型（RFC 1122）：应用层、传输层、网络层、链路层；链路层包含物理传输。','各层的数据单位：数据、段、报文（包）、帧、比特；寻址信息分别为端口号、IP 地址、MAC 地址。','以太网帧头 14 字节、帧尾 FCS 4 字节；帧长 64～1518 字节（不含 VLAN 标签）。','以太网默认 MTU 1500 字节；TCP MSS 通常为 1500 − 20 − 20 = 1460 字节。','主机处理全部各层；路由器转发时只处理到网络层，每段链路重新封装帧头。'],
  src:[SRC.mtuWiki,['RFC 1122 · Requirements for Internet Hosts','https://www.rfc-editor.org/rfc/rfc1122']]};
KB_EN.encap={title:'Layering & Encapsulation',sum:'Network communication is divided into layers by function, and each layer serves the one above it. The sender adds a header at each layer from top to bottom (encapsulation); the receiver removes them from bottom to top (decapsulation).',
  pts:['TCP/IP model (RFC 1122): application, transport, network and link layers; the link layer includes physical transmission.','Data units: data, segment, packet, frame, bits; addressing: port number, IP address, MAC address.','An Ethernet header is 14 bytes and the FCS trailer 4 bytes; frames are 64–1518 bytes (without a VLAN tag).','Default Ethernet MTU is 1500 bytes; TCP MSS is usually 1500 − 20 − 20 = 1460 bytes.','Hosts process every layer; a router processes up to the network layer when forwarding and rebuilds the frame header on each link.']};
KB.ethmac={tag:'概念',title:'以太网与 MAC 地址',en:'Ethernet & MAC Address',sum:'以太网是 IEEE 802.3 定义的局域网技术，以帧为单位在一段链路上传送数据。MAC 地址是 48 位的数据链路层地址，每个以太网接口各有一个。',
  pts:['帧结构：目的 MAC、源 MAC、类型（14 字节帧头）+ 载荷 + FCS（4 字节帧尾）；帧长 64～1518 字节（不含 VLAN 标签）。','类型字段：0x0800 IPv4，0x0806 ARP，0x86DD IPv6。','MAC 地址前 24 位为厂商标识 OUI；第一个字节最低位为 1 表示组播，48 位全 1 为广播。','接口接收目的 MAC 为本接口、广播或已加入组播地址的帧；FCS 校验失败的帧直接丢弃。','路由器不转发广播帧，每个三层接口隔离一个广播域。'],
  src:[SRC.mtuWiki,['RFC 9542 · IANA Considerations for IEEE 802 Parameters','https://www.rfc-editor.org/rfc/rfc9542']]};
KB_EN.ethmac={title:'Ethernet & MAC Address',sum:'Ethernet is the LAN technology defined by IEEE 802.3; it carries data over one link in frames. A MAC address is a 48-bit data-link-layer address, one per Ethernet interface.',
  pts:['Frame: destination MAC, source MAC, type (14-byte header) + payload + FCS (4-byte trailer); 64–1518 bytes without a VLAN tag.','Type field: 0x0800 IPv4, 0x0806 ARP, 0x86DD IPv6.','The first 24 bits are the vendor OUI; the lowest bit of the first byte set to 1 means multicast, and all 48 bits set means broadcast.','An interface accepts frames addressed to its own MAC, the broadcast address or a joined multicast group; frames that fail the FCS check are discarded.','Routers do not forward broadcasts; each Layer 3 interface bounds a broadcast domain.']};
/* A2 帧结构页：以太网帧各字段（Ethernet II 格式；字段长度和取值按 IEEE 802.3、RFC 9542） */
Object.assign(KB,{
'eth-dmac':{tag:'以太网帧',title:'目的 MAC 地址',en:'Destination MAC address',sum:'6 字节，标识帧的接收方。接收接口根据目的 MAC 决定是否接收该帧，交换机根据目的 MAC 决定从哪个端口转发。',
  sec:[{h:'MAC 地址结构',p:['MAC 地址共 48 位，通常写成 12 位十六进制数，华为设备上的格式为 xxxx-xxxx-xxxx。前 24 位为组织唯一标识符（OUI），由 IEEE 分配给厂商；后 24 位由厂商自行分配，保证同一厂商的每个接口地址不同。','第一个字节的最低位（I/G 位）为 0 表示单播地址，为 1 表示组播地址；48 位全为 1（FFFF-FFFF-FFFF）是广播地址。第一个字节的次低位（U/L 位）为 1 表示本地管理地址，即不是厂商烧录的全局地址。']},
    {h:'工作原理',p:['接口收到帧后比较目的 MAC：等于本接口 MAC、为广播地址或为本接口已加入的组播地址时接收，否则丢弃。','目的 MAC 只在一段链路内有效。报文经过路由器时，路由器为下一段链路重新封装帧头，目的 MAC 换成下一跳接口的 MAC 地址。']}],
  pts:['单播帧只由一个接口接收；广播帧由同一广播域内的所有接口接收。','IPv4 组播对应的 MAC 地址以 0100-5E 开头，IPv6 组播对应的 MAC 地址以 3333 开头。']},
'eth-smac':{tag:'以太网帧',title:'源 MAC 地址',en:'Source MAC address',sum:'6 字节，标识帧的发送接口，填写发送接口自身的 MAC 地址。源 MAC 必须是单播地址。',
  sec:[{h:'工作原理',p:['交换机根据收到的帧的源 MAC 和入端口学习 MAC 地址表，记录「该 MAC 地址位于哪个端口」，之后发往该地址的帧只从这个端口转发。','接收方需要回复时，以收到的帧的源 MAC 作为回复帧的目的 MAC。']}],
  pts:['源 MAC 与目的 MAC 一样只在一段链路内有效；路由器转发时把源 MAC 换成自己出接口的 MAC 地址。','MAC 地址的结构（OUI、I/G 位、U/L 位）与目的 MAC 相同。']},
'eth-type':{tag:'以太网帧',title:'类型字段',en:'EtherType',sum:'2 字节，标识载荷属于哪个上层协议。接收端根据类型字段把载荷交给对应的协议处理。',
  sec:[{h:'工作原理',p:['发送端按载荷的协议填写类型值，例如载荷是 IPv4 报文时填 0x0800。接收端校验通过并接收帧后，按类型值把载荷交给 IPv4、ARP 或 IPv6 模块。','该字段的值大于等于 0x0600 时表示类型（Ethernet II 格式）；小于等于 1500 时表示载荷长度（IEEE 802.3 格式）。IP 网络中使用的是 Ethernet II 格式。']}],
  protoH:['常见类型值','Common values'],
  proto:[['0x0800','IPv4'],['0x0806','ARP'],['0x86DD','IPv6'],['0x8100','VLAN 标签（IEEE 802.1Q）：类型字段位置先放 4 字节的 VLAN 标签，标签之后才是真正的类型字段'],['0x8847','MPLS 单播']],
  pts:['类型字段相当于数据链路层与网络层之间的「协议号」，作用与 IP 头中的协议号、TCP/UDP 头中的端口号类似。']},
'eth-pay':{tag:'以太网帧',title:'载荷',en:'Payload',sum:'承载上层协议的数据，例如一个完整的 IPv4 报文（IP 头 + TCP 头 + 应用数据）。长度为 46～1500 字节。',
  sec:[{h:'工作原理',p:['以太网不解析载荷内容，只负责把它完整送到链路对端。载荷属于哪个协议由类型字段说明。','载荷不足 46 字节时，发送端在后面补充填充字节，使整个帧达到最短 64 字节；接收端的上层协议根据自己头部中的长度字段去掉填充。','载荷最大 1500 字节，这一数值就是以太网接口默认的 MTU。超过 MTU 的 IPv4 报文需要分片，或由发送端减小报文长度。']}],
  pts:['帧的总长度 = 帧头 14 字节 + 载荷 + 帧尾 4 字节，因此为 64～1518 字节（不含 VLAN 标签）。','带一个 VLAN 标签时，帧头增加 4 字节，最长为 1522 字节。']},
'eth-fcs':{tag:'以太网帧',title:'帧校验序列 FCS',en:'Frame Check Sequence (FCS)',sum:'4 字节，位于帧尾，是对帧内容计算得到的 CRC-32 校验值，用于检测帧在传输中是否出错。',
  sec:[{h:'工作原理',p:['发送端对目的 MAC 到载荷末尾的全部内容做 CRC-32 计算，把结果写入 FCS。','接收端对收到的相同范围重新计算，结果与 FCS 不一致说明传输中有比特出错，接口直接丢弃该帧，不通知发送方。','以太网只检测错误，不纠正、不重传；数据丢失后由上层协议（例如 TCP）重传。']}],
  pts:['FCS 校验在比较目的 MAC 之前完成，校验失败的帧不再继续处理。','设备统计 CRC 错误帧的数量；华为设备可用 display interface 查看接口的错误统计，用于判断链路质量。']}});
Object.assign(KB_EN,{
'eth-dmac':{title:'Destination MAC address',sum:'6 bytes, identifies the receiver of the frame. The receiving interface uses it to decide whether to accept the frame, and a switch uses it to choose the output port.',
  sec:[{h:'MAC address structure',p:['A MAC address has 48 bits, usually written as 12 hexadecimal digits; Huawei devices show it as xxxx-xxxx-xxxx. The first 24 bits are the Organizationally Unique Identifier (OUI) assigned to the vendor by the IEEE; the last 24 bits are assigned by the vendor so that each of its interfaces has a different address.','The lowest bit of the first byte (I/G bit) is 0 for unicast and 1 for multicast; all 48 bits set to 1 (FFFF-FFFF-FFFF) is the broadcast address. The second-lowest bit (U/L bit) set to 1 marks a locally administered address rather than a globally unique one burned in by the vendor.']},
    {h:'How it works',p:['A receiving interface compares the destination MAC: it accepts the frame if it equals the interface MAC, is the broadcast address or is a multicast address the interface has joined, and discards it otherwise.','The destination MAC is valid on one link only. When a packet passes a router, the router builds a new frame header for the next link, with the next hop\'s MAC as the destination.']}],
  pts:['A unicast frame is accepted by one interface; a broadcast frame by every interface in the broadcast domain.','MAC addresses for IPv4 multicast start with 0100-5E; those for IPv6 multicast start with 3333.']},
'eth-smac':{title:'Source MAC address',sum:'6 bytes, identifies the sending interface and holds that interface\'s own MAC address. The source MAC must be a unicast address.',
  sec:[{h:'How it works',p:['A switch learns its MAC address table from the source MAC and ingress port of received frames, recording which port each MAC address is on; later frames to that address leave only through that port.','When the receiver replies, it uses the source MAC of the received frame as the destination MAC of the reply.']}],
  pts:['Like the destination MAC, the source MAC is valid on one link only; a router replaces it with the MAC of its outgoing interface.','The structure (OUI, I/G bit, U/L bit) is the same as for the destination MAC.']},
'eth-type':{title:'EtherType',sum:'2 bytes, identifies the upper-layer protocol of the payload. The receiver hands the payload to that protocol according to this field.',
  sec:[{h:'How it works',p:['The sender fills in the value for the payload protocol, e.g. 0x0800 for an IPv4 packet. After the frame passes the checks and is accepted, the receiver passes the payload to the IPv4, ARP or IPv6 module according to the value.','A value of 0x0600 or more is a type (Ethernet II format); a value of 1500 or less is the payload length (IEEE 802.3 format). IP networks use the Ethernet II format.']}],
  proto:[['0x0800','IPv4'],['0x0806','ARP'],['0x86DD','IPv6'],['0x8100','VLAN tag (IEEE 802.1Q): a 4-byte VLAN tag takes the type position, and the real type field follows the tag'],['0x8847','MPLS unicast']],
  pts:['The EtherType acts as the "protocol number" between the data link and network layers, like the protocol field in the IP header or the port numbers in TCP/UDP.']},
'eth-pay':{title:'Payload',sum:'Carries the upper-layer data, e.g. a complete IPv4 packet (IP header + TCP header + application data). Length: 46 to 1500 bytes.',
  sec:[{h:'How it works',p:['Ethernet does not interpret the payload; it only delivers it intact to the other end of the link. The type field says which protocol it belongs to.','If the payload is shorter than 46 bytes, the sender adds padding so that the frame reaches the 64-byte minimum; the upper-layer protocol at the receiver removes the padding using the length field in its own header.','The payload is at most 1500 bytes, which is the default MTU of an Ethernet interface. An IPv4 packet larger than the MTU must be fragmented, or the sender must send smaller packets.']}],
  pts:['Frame length = 14-byte header + payload + 4-byte trailer, so 64 to 1518 bytes (without a VLAN tag).','With one VLAN tag the header grows by 4 bytes and the maximum frame length is 1522 bytes.']},
'eth-fcs':{title:'Frame Check Sequence (FCS)',sum:'4 bytes at the end of the frame: a CRC-32 value computed over the frame, used to detect transmission errors.',
  sec:[{h:'How it works',p:['The sender computes a CRC-32 over everything from the destination MAC to the end of the payload and writes the result into the FCS.','The receiver recomputes it over the same range. A mismatch means bits were corrupted in transit, and the interface discards the frame without notifying the sender.','Ethernet only detects errors; it neither corrects nor retransmits. Lost data is retransmitted by upper-layer protocols such as TCP.']}],
  pts:['The FCS check comes before the destination MAC comparison; a frame that fails is not processed further.','Devices count CRC-error frames; on Huawei devices display interface shows the error counters, which indicate link quality.']}});
TAG_EN['以太网帧']='Ethernet frame';
/* A3 地址图页：IPv4 地址的各部分（RFC 791、RFC 4632 CIDR、RFC 1918、RFC 3021） */
Object.assign(KB,{
'ip-dotted':{tag:'IPv4 地址',title:'点分十进制',en:'Dotted decimal',sum:'IPv4 地址长 32 位，按 8 位分为 4 个字节，每个字节写成 0～255 的十进制数，字节之间用点分隔，例如 10.1.1.10。',
  sec:[{h:'工作原理',p:['每个字节的 8 位从高到低分别代表 128、64、32、16、8、4、2、1，为 1 的位相加即为该字节的十进制值。例如 00001010 中第 5 位和第 7 位为 1，8 + 2 = 10。','设备内部按 32 位二进制处理地址，点分十进制只是便于阅读和配置的写法。','IP 地址分配给接口，而不是分配给设备。路由器的每个三层接口各有自己的地址；主机通常只有一个接口地址。']}],
  protoH:['特殊地址段','Special address blocks'],
  proto:[['10.0.0.0/8、172.16.0.0/12、192.168.0.0/16','私有地址（RFC 1918），可在内部网络中重复使用，不在互联网上路由。'],['127.0.0.0/8','环回地址，发往该地址的报文不离开本机。'],['224.0.0.0/4','组播地址，标识一组接收者，不分配给单个接口。'],['255.255.255.255','受限广播地址，只在本网段内传播。']],
  pts:['MAC 地址只在一段链路内有效；IP 地址在整条路径上保持不变。']},
'ip-mask':{tag:'IPv4 地址',title:'掩码与前缀长度',en:'Mask and prefix length',sum:'掩码是与地址等长的 32 位数，前面连续若干位为 1，其余位为 0。为 1 的位对应网络部分，为 0 的位对应主机部分。前缀长度是掩码中 1 的个数，例如 /24 即 255.255.255.0。',
  sec:[{h:'工作原理',p:['IP 地址与掩码按位进行与运算，主机部分被清零，得到网络地址。主机用它判断目的地址是否与自己在同一网段，路由器用前缀长度进行最长匹配。','「地址/前缀长度」的写法来自 CIDR（无类域间路由，RFC 4632）。CIDR 取消了 A、B、C 类地址的固定边界，前缀长度可以是 0～32 之间的任意值。','在华为设备上配置接口地址时，掩码可写成前缀长度或点分十进制，例如 ip address 10.1.1.1 24 与 ip address 10.1.1.1 255.255.255.0 等价。']}],
  protoH:['常见掩码','Common masks'],
  proto:[['/8','255.0.0.0'],['/16','255.255.0.0'],['/24','255.255.255.0'],['/30','255.255.255.252'],['/32','255.255.255.255']],
  pts:['掩码中的 1 必须连续，不能与 0 交错。','前缀长度越长，网段越小，包含的地址越少。']},
'ip-net':{tag:'IPv4 地址',title:'网络部分',en:'Network part',sum:'地址中与掩码为 1 的位相对应的部分，标识地址所在的网段。同一网段内所有接口的网络部分相同。',
  sec:[{h:'工作原理',p:['把主机部分清零得到网络地址，再加上前缀长度就是网段，例如 10.1.1.0/24。路由表按网段记录目的地，路由器不需要为每台主机单独保存表项。','主机发送报文前，比较目的地址与本机地址的网络部分：相同则直接发送给目的主机，不同则发送给默认网关。','路由器查路由表时，取与目的地址匹配且前缀最长的表项转发报文（最长匹配原则）。']}],
  pts:['同一网段的接口必须连接在同一个二层网络中，彼此可直接通信。','网络规划时，不同链路使用的网段不能重叠。']},
'ip-host':{tag:'IPv4 地址',title:'主机部分',en:'Host part',sum:'地址中与掩码为 0 的位相对应的部分，标识网段内的某个接口。主机部分有 n 位时，该网段共有 2ⁿ 个地址。',
  sec:[{h:'工作原理',p:['主机部分全 0 的地址是网络地址，用于表示网段本身；主机部分全 1 的地址是该网段的广播地址（例如 10.1.1.255）。这两个地址不分配给接口，因此可用地址为 2ⁿ − 2 个。','前缀长度决定主机部分的位数：/24 有 8 位（254 个可用地址），/30 有 2 位（2 个可用地址），/32 没有主机部分，只表示一个地址。','点到点链路是例外：RFC 3021 允许使用 /31，两个地址都可分配给链路两端。']}],
  pts:['用户网段常用 /24，路由器互联链路常用 /30 或 /31，LoopBack 接口常用 /32。']}});
Object.assign(KB_EN,{
'ip-dotted':{title:'Dotted decimal',sum:'An IPv4 address is 32 bits long, split into 4 octets of 8 bits. Each octet is written as a decimal number from 0 to 255, separated by dots, e.g. 10.1.1.10.',
  sec:[{h:'How it works',p:['From high to low, the 8 bits of an octet stand for 128, 64, 32, 16, 8, 4, 2 and 1; adding the bits set to 1 gives the decimal value. In 00001010 the bits for 8 and 2 are set, so the value is 10.','Devices handle addresses as 32-bit binary numbers; dotted decimal is only a notation for reading and configuration.','IP addresses are assigned to interfaces, not devices. Each Layer 3 interface of a router has its own address; a host usually has one interface address.']}],
  proto:[['10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16','Private addresses (RFC 1918): reusable inside private networks and not routed on the Internet.'],['127.0.0.0/8','Loopback addresses: packets to them never leave the host.'],['224.0.0.0/4','Multicast addresses: identify a group of receivers and are not assigned to a single interface.'],['255.255.255.255','Limited broadcast: stays within the local subnet.']],
  pts:['A MAC address is valid only on one link; an IP address stays the same along the whole path.']},
'ip-mask':{title:'Mask and prefix length',sum:'The mask is a 32-bit number of the same length as the address: a run of 1 bits followed by 0 bits. The 1 bits mark the network part and the 0 bits the host part. The prefix length is the number of 1 bits, e.g. /24 is 255.255.255.0.',
  sec:[{h:'How it works',p:['ANDing the address with the mask bit by bit clears the host part and gives the network address. Hosts use it to decide whether a destination is on their subnet; routers use prefix lengths for longest-match lookup.','The address/prefix-length notation comes from CIDR (Classless Inter-Domain Routing, RFC 4632), which removed the fixed class A, B and C boundaries; the prefix length can be any value from 0 to 32.','On Huawei devices an interface mask can be given as a prefix length or in dotted decimal: ip address 10.1.1.1 24 is equivalent to ip address 10.1.1.1 255.255.255.0.']}],
  proto:[['/8','255.0.0.0'],['/16','255.255.0.0'],['/24','255.255.255.0'],['/30','255.255.255.252'],['/32','255.255.255.255']],
  pts:['The 1 bits of a mask must be contiguous and cannot alternate with 0 bits.','The longer the prefix, the smaller the subnet and the fewer addresses it contains.']},
'ip-net':{title:'Network part',sum:'The part of the address under the 1 bits of the mask; it identifies the subnet. All interfaces on the same subnet share the same network part.',
  sec:[{h:'How it works',p:['Clearing the host part gives the network address; with the prefix length it names the subnet, e.g. 10.1.1.0/24. Routing tables record destinations by subnet, so routers do not need an entry for every host.','Before sending, a host compares the network part of the destination with its own: if they match it sends directly to the destination host, otherwise to the default gateway.','When a router looks up its routing table, it forwards by the matching entry with the longest prefix (longest match).']}],
  pts:['Interfaces on the same subnet must be on the same Layer 2 network and can reach each other directly.','When planning a network, the subnets of different links must not overlap.']},
'ip-host':{title:'Host part',sum:'The part of the address under the 0 bits of the mask; it identifies an interface within the subnet. With n host bits the subnet has 2ⁿ addresses.',
  sec:[{h:'How it works',p:['The address with all host bits 0 is the network address, which names the subnet itself; the address with all host bits 1 is the subnet broadcast address (e.g. 10.1.1.255). Neither is assigned to an interface, so 2ⁿ − 2 addresses are usable.','The prefix length sets the number of host bits: /24 has 8 (254 usable addresses), /30 has 2 (2 usable), and /32 has none and denotes a single address.','Point-to-point links are an exception: RFC 3021 allows /31, with both addresses assigned to the two ends.']}],
  pts:['User subnets commonly use /24, router links /30 or /31, and LoopBack interfaces /32.']}});
TAG_EN['IPv4 地址']='IPv4 address';
/* A4 报文结构页：ARP 报文各字段（RFC 826；以太网上解析 IPv4 时的取值） */
Object.assign(KB,{
'arp-fixed':{tag:'ARP 报文',title:'硬件类型与协议类型',en:'Hardware and protocol types',sum:'ARP 报文的前 6 个字节说明要解析的是哪一种地址：硬件类型 1 表示以太网，协议类型 0x0800 表示 IPv4，硬件地址长度为 6 字节，协议地址长度为 4 字节。',
  sec:[{h:'工作原理',p:['ARP 的报文格式是通用的，可用于不同链路类型和网络层协议的组合。这四个字段告诉接收方后面地址字段的类型和长度。','在以太网上解析 IPv4 地址时，这四个字段的取值固定，整个 ARP 报文共 28 字节。','ARP 报文直接封装在以太网帧中，帧的类型字段为 0x0806。ARP 不经过 IP 层，因此只在一个广播域内有效，路由器不会把 ARP 报文转发到其他网段。']}],
  pts:['ARP 由 RFC 826 定义，只用于 IPv4；IPv6 网络中由邻居发现协议（ND）完成地址解析。']},
'arp-op':{tag:'ARP 报文',title:'操作码',en:'Opcode',sum:'2 字节，说明报文的类型：1 表示 ARP 请求，2 表示 ARP 应答。',
  sec:[{h:'工作原理',p:['请求以广播发送，以太网帧的目的 MAC 为 FFFF-FFFF-FFFF，同一广播域内的所有设备都会收到。只有目标 IP 为本接口地址的设备回复应答。','应答以单播发送，以太网帧的目的 MAC 为请求方的 MAC 地址，其他设备不会收到。','免费 ARP（Gratuitous ARP）是一种特殊的请求：发送方 IP 与目标 IP 都填自己的地址。设备用它检测 IP 地址冲突，或在接口 MAC 地址变化后通知同网段的其他设备更新表项。']}],
  pts:['一次地址解析通常只需一个请求和一个应答。']},
'arp-sender':{tag:'ARP 报文',title:'发送方 MAC 与 IP',en:'Sender MAC and IP',sum:'发送方填写自己接口的 MAC 地址和 IP 地址，各 6 字节和 4 字节。',
  sec:[{h:'工作原理',p:['接收方根据发送方字段生成或刷新 ARP 表项。目标设备收到请求后，先记录请求方的 IP 与 MAC 的对应关系，再回复应答，因此它以后向请求方发送报文时不需要再发请求。','按 RFC 826 的处理规则，其他收到广播请求的设备如果已有该发送方的表项，就用报文中的地址刷新；没有表项则不新建。','应答中的发送方字段就是解析结果：应答方填入自己的 IP 和 MAC，请求方据此生成表项。']}],
  pts:['ARP 表项有老化时间，到期后需要重新解析，以适应设备更换或地址变化。']},
'arp-target':{tag:'ARP 报文',title:'目标 MAC 与 IP',en:'Target MAC and IP',sum:'目标 IP 是要解析的地址。请求中目标 MAC 尚未知道，填全 0；应答中目标字段填请求方的 IP 和 MAC。',
  sec:[{h:'工作原理',p:['设备收到请求后比较目标 IP 与本接口地址：一致才回复应答，不一致则不回复。','主机解析的是下一跳的地址：目的主机在本网段时，目标 IP 是目的主机的地址；目的主机在其他网段时，目标 IP 是默认网关的地址，而不是最终目的地址。']}],
  pts:['同一网段内只有一个设备拥有该目标 IP，因此只有一个设备回复；如果出现两个回复，说明存在 IP 地址冲突。']}});
Object.assign(KB_EN,{
'arp-fixed':{title:'Hardware and protocol types',sum:'The first 6 bytes of an ARP packet say which kind of address is being resolved: hardware type 1 is Ethernet, protocol type 0x0800 is IPv4, the hardware address length is 6 bytes and the protocol address length is 4 bytes.',
  sec:[{h:'How it works',p:['The ARP packet format is generic and can serve different combinations of link types and network-layer protocols. These four fields tell the receiver the type and length of the address fields that follow.','When resolving IPv4 addresses on Ethernet, these four fields are fixed and the whole ARP packet is 28 bytes.','ARP packets are carried directly in Ethernet frames with type 0x0806. ARP does not pass through the IP layer, so it works only within one broadcast domain and routers do not forward ARP packets to other subnets.']}],
  pts:['ARP is defined in RFC 826 and is used only for IPv4; in IPv6 networks address resolution is done by Neighbor Discovery (ND).']},
'arp-op':{title:'Opcode',sum:'2 bytes giving the packet type: 1 for an ARP request, 2 for an ARP reply.',
  sec:[{h:'How it works',p:['A request is broadcast: the Ethernet destination MAC is FFFF-FFFF-FFFF and every device in the broadcast domain receives it. Only the device whose interface owns the target IP replies.','A reply is unicast: the Ethernet destination MAC is the requester\'s MAC, so other devices do not receive it.','A gratuitous ARP is a special request in which the sender IP and target IP are both the sender\'s own address. Devices use it to detect IP address conflicts, or to tell other devices on the subnet to update their entries after an interface MAC changes.']}],
  pts:['One resolution normally takes a single request and a single reply.']},
'arp-sender':{title:'Sender MAC and IP',sum:'The sender fills in the MAC address (6 bytes) and IP address (4 bytes) of its own interface.',
  sec:[{h:'How it works',p:['Receivers create or refresh ARP entries from the sender fields. The target device first records the requester\'s IP-to-MAC mapping and then replies, so it does not need its own request when it later sends to the requester.','Under the RFC 826 processing rules, other devices that receive the broadcast request refresh an existing entry for the sender with the addresses in the packet, but do not create a new one.','In a reply, the sender fields are the result: the replier fills in its own IP and MAC, and the requester creates its entry from them.']}],
  pts:['ARP entries age out; when they expire the address is resolved again, which accommodates device replacement or address changes.']},
'arp-target':{title:'Target MAC and IP',sum:'The target IP is the address to resolve. In a request the target MAC is not yet known and is all zeros; in a reply the target fields hold the requester\'s IP and MAC.',
  sec:[{h:'How it works',p:['A device that receives a request compares the target IP with its interface address and replies only if they match.','A host resolves the next hop: when the destination is on the local subnet, the target IP is the destination host; when it is on another subnet, the target IP is the default gateway, not the final destination.']}],
  pts:['Only one device on a subnet owns the target IP, so only one device replies; two replies indicate an IP address conflict.']}});
TAG_EN['ARP 报文']='ARP packet';
/* A5 ICMP（RFC 792；tracert 行为按华为公开文档） */
KB.icmp={tag:'概念',title:'ICMP 互联网控制报文协议',en:'ICMP',sum:'ICMP 是 IP 的配套协议，用于报告差错和传递诊断信息。ICMP 报文封装在 IP 报文中（协议号 1），由主机和路由器生成，ping 和 traceroute 都基于它工作。',
  pts:['查询报文：回显请求（类型 8）与回显应答（类型 0），用于 ping。','差错报文：目的不可达（类型 3）、超时（类型 11）等，由路由器或目的主机在无法处理报文时发出。','差错报文携带原报文的 IP 头和前 8 字节，接收方据此判断出错的是哪个报文。','不会为 ICMP 差错报文再生成差错报文，以免形成循环。'],
  src:[[ '华为百科：什么是 ICMP','https://info.support.huawei.com/info-finder/encyclopedia/en/ICMP.html'],['RFC 792 · ICMP','https://www.rfc-editor.org/rfc/rfc792']]};
KB_EN.icmp={title:'Internet Control Message Protocol',sum:'ICMP is a companion protocol of IP that reports errors and carries diagnostic information. ICMP messages are carried in IP packets (protocol 1) and are generated by hosts and routers; both ping and traceroute rely on it.',
  pts:['Query messages: Echo Request (type 8) and Echo Reply (type 0), used by ping.','Error messages: Destination Unreachable (type 3), Time Exceeded (type 11) and others, sent by a router or the destination host when it cannot process a packet.','An error message carries the original IP header and first 8 bytes, so the receiver knows which packet failed.','No ICMP error is generated about another ICMP error, which avoids loops.']};
SRC_EN['华为百科：什么是 ICMP']='Huawei IP Encyclopedia: What is ICMP';
Object.assign(KB,{
'icmp-ip':{tag:'ICMP 报文',title:'IP 封装',en:'IP encapsulation',sum:'ICMP 报文作为 IP 报文的载荷发送，IP 头的协议号为 1。ICMP 依赖 IP 传送，但它的作用是为 IP 报告差错和提供诊断，因此通常被视为网络层的一部分。',
  sec:[{h:'工作原理',p:['路由器或主机在处理 IP 报文时遇到问题（如 TTL 减为 0、找不到路由、端口没有应用监听），就生成一个 ICMP 差错报文，目的地址为原报文的源地址。','ICMP 差错报文只发给原报文的源端，中间经过的路由器照常转发，不做额外处理。']}],
  pts:['ICMP 报文也受 TTL 和路由约束；如果返回路径不通，源端收不到差错报文。']},
'icmp-type':{tag:'ICMP 报文',title:'类型与代码',en:'Type and code',sum:'类型（1 字节）表示报文的种类，代码（1 字节）在同一类型下进一步说明原因。两者组合确定报文的含义。',
  sec:[{h:'工作原理',p:['ping 使用类型 8（回显请求）和类型 0（回显应答），代码均为 0。','路由器把报文的 TTL 减为 0 时丢弃报文，并向源端发送类型 11、代码 0 的超时报文。','报文无法送达时发送类型 3（目的不可达），代码说明原因：0 网络不可达，1 主机不可达，3 端口不可达，4 需要分片但设置了 DF 位。']}],
  protoH:['常见类型','Common types'],
  proto:[['0','回显应答（Echo Reply）'],['3','目的不可达（Destination Unreachable）'],['8','回显请求（Echo Request）'],['11','超时（Time Exceeded）']],
  pts:['类型 3、代码 4 用于路径 MTU 发现：发送端据此减小报文长度。']},
'icmp-chk':{tag:'ICMP 报文',title:'校验和',en:'Checksum',sum:'2 字节，对整个 ICMP 报文（头部和数据）计算的校验和，用于检测 ICMP 报文在传输中是否出错。',
  sec:[{h:'工作原理',p:['发送方计算校验和时先把该字段置 0，再对整个 ICMP 报文按 16 位反码求和，取反后写入。','接收方用同样的方法校验，结果不正确的报文被丢弃。IP 头的校验和只覆盖 IP 头，不覆盖 ICMP 报文，因此 ICMP 需要自己的校验和。']}],
  pts:['IPv4 的 ICMP 校验和不包含伪首部；ICMPv6 的校验和包含 IPv6 伪首部。']},
'icmp-idseq':{tag:'ICMP 报文',title:'标识符与序号',en:'Identifier and sequence number',sum:'回显请求和回显应答中各 2 字节的字段。发送方填写，应答方原样带回，用于把应答与请求对应起来。',
  sec:[{h:'工作原理',p:['标识符区分同一主机上同时运行的多个 ping；序号区分同一次 ping 发出的多个请求，每发送一个请求加 1。','PC 收到应答后，用标识符和序号找到对应的请求，计算往返时间；如果某个序号的应答一直没有收到，就判定该请求超时。']}],
  pts:['这两个字段只存在于回显请求和应答中；差错报文在相同位置携带其他内容。']},
'icmp-data':{tag:'ICMP 报文',title:'数据',en:'Data',sum:'ICMP 报文头部之后的内容。回显请求中是发送方填充的任意数据，应答方原样带回；差错报文中是原报文的 IP 头和前 8 字节。',
  sec:[{h:'工作原理',p:['ping 可以指定数据长度（华为设备为 ping -s），用较大的报文测试链路能否承载、是否需要分片。','差错报文携带原报文的开头，其中包括原报文的源、目的端口或 ICMP 标识符，源端据此把差错报文交给对应的进程。']}],
  pts:['ping 时报文的总长度 = IP 头 20 字节 + ICMP 头 8 字节 + 数据长度。']}});
Object.assign(KB_EN,{
'icmp-ip':{title:'IP encapsulation',sum:'An ICMP message is sent as the payload of an IP packet with protocol number 1. ICMP depends on IP for delivery, but because it reports errors and diagnostics for IP it is usually regarded as part of the network layer.',
  sec:[{h:'How it works',p:['When a router or host hits a problem processing an IP packet (the TTL reaches 0, no route is found, no application listens on the port), it generates an ICMP error message addressed to the original packet\'s source.','An ICMP error is sent only to the original source; routers along the way forward it like any other packet.']}],
  pts:['ICMP messages are subject to TTL and routing too; if the return path is broken, the source never receives the error.']},
'icmp-type':{title:'Type and code',sum:'The type (1 byte) gives the kind of message and the code (1 byte) refines the reason within that type. Together they define the meaning of the message.',
  sec:[{h:'How it works',p:['ping uses type 8 (Echo Request) and type 0 (Echo Reply), both with code 0.','A router that decrements the TTL to 0 discards the packet and sends the source a Time Exceeded message, type 11, code 0.','When a packet cannot be delivered, type 3 (Destination Unreachable) is sent with a code giving the reason: 0 network unreachable, 1 host unreachable, 3 port unreachable, 4 fragmentation needed but DF set.']}],
  proto:[['0','Echo Reply'],['3','Destination Unreachable'],['8','Echo Request'],['11','Time Exceeded']],
  pts:['Type 3, code 4 is used for path MTU discovery: the sender reduces its packet size accordingly.']},
'icmp-chk':{title:'Checksum',sum:'2 bytes: a checksum over the whole ICMP message (header and data), used to detect transmission errors.',
  sec:[{h:'How it works',p:['The sender sets the field to 0, computes the 16-bit one\'s complement sum of the whole ICMP message and writes the complement.','The receiver checks it the same way and discards messages that fail. The IP header checksum covers only the IP header, not the ICMP message, so ICMP needs its own checksum.']}],
  pts:['The ICMP checksum for IPv4 does not include a pseudo-header; the ICMPv6 checksum includes the IPv6 pseudo-header.']},
'icmp-idseq':{title:'Identifier and sequence number',sum:'Two 2-byte fields in Echo Request and Echo Reply. The sender fills them in and the replier copies them back, so replies can be matched to requests.',
  sec:[{h:'How it works',p:['The identifier distinguishes several ping processes running on one host; the sequence number distinguishes the requests of one ping and increases by 1 per request.','When the PC receives a reply, it finds the request by identifier and sequence number and computes the round-trip time; a sequence number whose reply never arrives is reported as timed out.']}],
  pts:['These fields exist only in Echo Request and Reply; error messages carry other content in the same position.']},
'icmp-data':{title:'Data',sum:'The content after the ICMP header. In an Echo Request it is arbitrary data that the replier copies back; in an error message it is the original IP header and first 8 bytes.',
  sec:[{h:'How it works',p:['ping can set the data size (ping -s on Huawei devices) to test whether a link carries large packets or whether fragmentation is needed.','The start of the original packet carried in an error includes its source and destination ports or ICMP identifier, so the source can hand the error to the right process.']}],
  pts:['Total ping packet length = 20-byte IP header + 8-byte ICMP header + data length.']}});
TAG_EN['ICMP 报文']='ICMP message';
/* A6 TCP 与 UDP（RFC 9293、RFC 768） */
KB.tcpudp={tag:'概念',title:'TCP 与 UDP',en:'TCP & UDP',sum:'TCP 和 UDP 是两种传输层协议，都用端口号区分同一主机上的应用。TCP 面向连接、可靠、按序；UDP 无连接、不确认，开销小。',
  pts:['TCP 通过三次握手建立连接，用序号和确认号实现可靠传输，用窗口进行流量控制。','UDP 头部固定 8 字节，只有源端口、目的端口、长度和校验和。','使用 TCP 的常见应用：HTTP、SSH、BGP；使用 UDP 的常见应用：DNS、SNMP、syslog。','TCP 头和 UDP 头只由通信两端的主机处理，路由器转发时不读取。'],
  src:[['RFC 9293 · TCP','https://www.rfc-editor.org/rfc/rfc9293'],['RFC 768 · UDP','https://www.rfc-editor.org/rfc/rfc768']]};
KB_EN.tcpudp={title:'TCP & UDP',sum:'TCP and UDP are the two transport-layer protocols; both use port numbers to identify applications on a host. TCP is connection-oriented, reliable and in order; UDP is connectionless and unacknowledged, with low overhead.',
  pts:['TCP opens a connection with a three-way handshake, achieves reliable delivery with sequence and acknowledgment numbers, and uses the window for flow control.','The UDP header is a fixed 8 bytes: source port, destination port, length and checksum.','Common TCP applications: HTTP, SSH, BGP; common UDP applications: DNS, SNMP, syslog.','TCP and UDP headers are processed only by the two end hosts; routers do not read them when forwarding.']};
Object.assign(KB,{
'l4-port':{tag:'TCP / UDP 头',title:'源端口与目的端口',en:'Source and destination ports',sum:'各 16 位，取值 0～65535，标识通信两端主机上的应用进程。TCP 和 UDP 的端口号相互独立。',
  sec:[{h:'工作原理',p:['服务器上的应用在固定端口上等待请求，例如 Web 服务监听 TCP 80；客户端通常由操作系统临时分配一个较大的端口作为源端口。','接收端根据目的端口把数据交给对应的应用。源 IP、源端口、目的 IP、目的端口和协议这五个值（五元组）唯一确定一条连接或一个数据流。']}],
  protoH:['常见端口','Common ports'],
  proto:[['TCP 22','SSH'],['TCP 80 / 443','HTTP / HTTPS'],['TCP 179','BGP'],['UDP 53','DNS'],['UDP 161 / 162','SNMP / SNMP Trap'],['UDP 514','syslog']],
  pts:['0～1023 为知名端口，由 IANA 分配给常用服务。']},
'tcp-seq':{tag:'TCP / UDP 头',title:'序号',en:'Sequence number',sum:'32 位，表示本报文段数据部分第一个字节的编号。TCP 按字节编号，而不是按报文编号。',
  sec:[{h:'工作原理',p:['建立连接时，双方各自选取一个初始序号，并在 SYN 报文中告诉对方。SYN 和 FIN 各占用一个序号。','之后每发送 n 字节数据，序号增加 n。接收方根据序号把收到的数据按顺序排列，发现缺失的部分，并丢弃重复的数据。']}],
  pts:['初始序号随机选取，用来避免与旧连接的报文混淆，也增加了伪造报文的难度。']},
'tcp-ack':{tag:'TCP / UDP 头',title:'确认号',en:'Acknowledgment number',sum:'32 位，ACK 标志为 1 时有效，表示接收方期望收到的下一个字节的编号，即该编号之前的字节都已收到。',
  sec:[{h:'工作原理',p:['确认是累积的：确认号 1101 表示 1100 及之前的所有字节都已收到。接收方不必为每个报文段单独确认。','发送方在重传超时时间内没有收到覆盖某段数据的确认，就重传该数据；连续收到多个相同的确认号，也会提前重传（快速重传）。']}],
  pts:['确认号随数据一起捎带发送，双向都有数据时不需要单独的 ACK 报文。']},
'tcp-flags':{tag:'TCP / UDP 头',title:'首部长度与标志',en:'Header length and flags',sum:'首部长度（4 位）以 4 字节为单位表示 TCP 头的长度，最小值 5，即 20 字节；标志位说明报文段的作用。',
  sec:[{h:'工作原理',p:['建立连接时使用 SYN；确认时使用 ACK，连接建立后几乎所有报文段都带 ACK；关闭连接时使用 FIN；异常时用 RST 立即中止连接。','状态随标志变化：客户端发送 SYN 后进入 SYN_SENT，服务器收到 SYN 并回复 SYN+ACK 后进入 SYN_RCVD，握手完成后双方都是 ESTABLISHED。']}],
  protoH:['标志位','Flags'],
  proto:[['SYN','同步序号，请求建立连接'],['ACK','确认号有效'],['FIN','发送方数据已发完，请求关闭'],['RST','复位，立即中止连接'],['PSH','接收方应尽快把数据交给应用']],
  pts:['首部长度大于 5 时，表示头部带有选项，如 MSS、窗口扩大因子。']},
'tcp-win':{tag:'TCP / UDP 头',title:'窗口',en:'Window',sum:'16 位，表示发送这个报文段的一方当前还能接收多少字节，用于流量控制。',
  sec:[{h:'工作原理',p:['接收方根据自己的接收缓存剩余空间填写窗口值。发送方已发出但未被确认的数据量不能超过对方通告的窗口。','窗口为 0 时，发送方暂停发送，并定期探测对方窗口是否恢复。']}],
  pts:['窗口用于防止发送方压垮接收方；防止发送方压垮网络的是拥塞控制，两者是不同的机制。']},
'l4-chk':{tag:'TCP / UDP 头',title:'校验和与紧急指针',en:'Checksum and urgent pointer',sum:'校验和 16 位，覆盖伪首部（源 IP、目的 IP、协议号、长度）、TCP 或 UDP 头和数据，用于检测传输错误。紧急指针只在 URG 标志为 1 时有效，很少使用。',
  sec:[{h:'工作原理',p:['发送方计算校验和并写入，接收方用同样的方法校验，出错的报文段被丢弃。对 TCP 来说，丢弃后由重传恢复；对 UDP 来说，由应用自行处理。','伪首部包含 IP 地址，使得被投递到错误主机的报文也能被检测出来。']}],
  pts:['IPv4 中 UDP 校验和可以为 0，表示不计算；IPv6 中 UDP 校验和必须计算。']},
'udp-len':{tag:'TCP / UDP 头',title:'UDP 长度',en:'UDP length',sum:'16 位，表示 UDP 头和数据的总长度（字节），最小值为 8，即只有头部。',
  sec:[{h:'工作原理',p:['UDP 头只有四个字段：源端口、目的端口、长度和校验和，共 8 字节。没有序号、确认号和窗口，因此 UDP 不能发现丢失或乱序。','每个 UDP 数据报独立发送，接收方的一次接收对应发送方的一次发送，保留了报文边界。']}],
  pts:['应用需要可靠性时，可以在应用层自行实现确认和重传，例如 DNS 客户端超时后重发查询。']}});
Object.assign(KB_EN,{
'l4-port':{title:'Source and destination ports',sum:'16 bits each, values 0–65535, identifying the application processes on the two hosts. TCP and UDP port numbers are independent of each other.',
  sec:[{h:'How it works',p:['Server applications wait for requests on fixed ports, such as TCP 80 for a web service; a client usually gets a temporary high port from the operating system as its source port.','The receiver hands data to the application by destination port. Source IP, source port, destination IP, destination port and protocol (the 5-tuple) uniquely identify a connection or flow.']}],
  proto:[['TCP 22','SSH'],['TCP 80 / 443','HTTP / HTTPS'],['TCP 179','BGP'],['UDP 53','DNS'],['UDP 161 / 162','SNMP / SNMP Trap'],['UDP 514','syslog']],
  pts:['Ports 0–1023 are well-known ports assigned by IANA to common services.']},
'tcp-seq':{title:'Sequence number',sum:'32 bits: the number of the first data byte in this segment. TCP numbers bytes, not segments.',
  sec:[{h:'How it works',p:['At connection setup each side picks an initial sequence number and announces it in its SYN. SYN and FIN each consume one sequence number.','After that, sending n bytes advances the sequence number by n. The receiver uses sequence numbers to put data in order, detect gaps and discard duplicates.']}],
  pts:['Initial sequence numbers are random, which avoids confusion with segments from old connections and makes forged segments harder.']},
'tcp-ack':{title:'Acknowledgment number',sum:'32 bits, valid when the ACK flag is set: the number of the next byte the receiver expects, meaning all earlier bytes have arrived.',
  sec:[{h:'How it works',p:['Acknowledgments are cumulative: 1101 means every byte up to 1100 has arrived. The receiver does not have to acknowledge each segment separately.','If the sender gets no acknowledgment covering some data within the retransmission timeout, it resends that data; several duplicate acknowledgments also trigger an early resend (fast retransmit).']}],
  pts:['Acknowledgments ride on data segments, so no separate ACK is needed when data flows both ways.']},
'tcp-flags':{title:'Header length and flags',sum:'The header length (4 bits) gives the TCP header size in 4-byte units, at least 5 (20 bytes); the flag bits say what the segment does.',
  sec:[{h:'How it works',p:['SYN opens a connection; ACK acknowledges, and nearly every segment after setup carries it; FIN closes the connection; RST aborts it immediately when something is wrong.','States follow the flags: the client enters SYN_SENT after sending SYN, the server enters SYN_RCVD after receiving SYN and replying SYN+ACK, and both are ESTABLISHED once the handshake completes.']}],
  proto:[['SYN','Synchronize sequence numbers; request a connection'],['ACK','The acknowledgment number is valid'],['FIN','The sender has finished sending; request close'],['RST','Reset; abort the connection'],['PSH','The receiver should pass the data to the application promptly']],
  pts:['A header length above 5 means the header carries options, such as MSS or window scale.']},
'tcp-win':{title:'Window',sum:'16 bits: how many more bytes the sender of this segment can currently accept, used for flow control.',
  sec:[{h:'How it works',p:['The receiver fills in the window from the free space in its receive buffer. The amount of data a sender has in flight unacknowledged may not exceed the window the peer advertised.','When the window is 0 the sender pauses and periodically probes whether the window has reopened.']}],
  pts:['The window keeps a sender from overwhelming the receiver; keeping senders from overwhelming the network is congestion control, a separate mechanism.']},
'l4-chk':{title:'Checksum and urgent pointer',sum:'The 16-bit checksum covers a pseudo-header (source IP, destination IP, protocol, length), the TCP or UDP header and the data, to detect transmission errors. The urgent pointer is valid only when URG is set and is rarely used.',
  sec:[{h:'How it works',p:['The sender computes the checksum and the receiver verifies it the same way; failing segments are discarded. For TCP, retransmission then recovers the data; for UDP, the application must cope.','Because the pseudo-header includes the IP addresses, a segment delivered to the wrong host is also detected.']}],
  pts:['In IPv4 a UDP checksum of 0 means none was computed; in IPv6 the UDP checksum is mandatory.']},
'udp-len':{title:'UDP length',sum:'16 bits: the total length in bytes of the UDP header plus data, at least 8 (header only).',
  sec:[{h:'How it works',p:['The UDP header has only four fields, source port, destination port, length and checksum, 8 bytes in all. With no sequence number, acknowledgment or window, UDP cannot detect loss or reordering.','Each UDP datagram is sent independently; one receive at the receiver matches one send at the sender, preserving message boundaries.']}],
  pts:['Applications that need reliability can add acknowledgment and retransmission themselves, as a DNS client does by resending a query after a timeout.']}});
TAG_EN['TCP / UDP 头']='TCP / UDP header';
/* A7 IPv6 地址与 ND（RFC 4291、RFC 4861、RFC 4862） */
KB.ipv6nd={tag:'概念',title:'IPv6 地址与邻居发现',en:'IPv6 addressing & Neighbor Discovery',sum:'IPv6 地址长 128 位，解决了 IPv4 地址不足的问题。IPv6 没有广播；同一链路上的地址解析、重复地址检测等功能由 ICMPv6 的邻居发现协议（ND，RFC 4861）完成。',
  pts:['IPv6 基本头固定 40 字节，去掉了校验和与分片字段，增加了 20 位的流标签。','ND 使用五种 ICMPv6 报文：RS（133）、RA（134）、NS（135）、NA（136）、重定向（137）。','NS/NA 代替 ARP 完成地址解析；NS 发往被请求节点组播地址，而不是广播。','新地址启用前先做重复地址检测（DAD）。'],
  src:[['华为百科：什么是 IPv6','https://info.support.huawei.com/info-finder/encyclopedia/en/IPv6.html'],['RFC 4291 · IPv6 Addressing Architecture','https://www.rfc-editor.org/rfc/rfc4291'],['RFC 4861 · Neighbor Discovery','https://www.rfc-editor.org/rfc/rfc4861']]};
KB_EN.ipv6nd={title:'IPv6 addressing & Neighbor Discovery',sum:'IPv6 addresses are 128 bits long, which solves the shortage of IPv4 addresses. IPv6 has no broadcast; on-link address resolution, duplicate address detection and similar functions are done by Neighbor Discovery (ND, RFC 4861) in ICMPv6.',
  pts:['The IPv6 base header is a fixed 40 bytes; it drops the checksum and fragmentation fields and adds a 20-bit flow label.','ND uses five ICMPv6 messages: RS (133), RA (134), NS (135), NA (136) and Redirect (137).','NS/NA replace ARP for address resolution; an NS goes to a solicited-node multicast address, not to broadcast.','A new address goes through Duplicate Address Detection (DAD) before use.']};
Object.assign(KB,{
'v6-cmp':{tag:'IPv6 地址',title:'地址写法与压缩',en:'Notation and compression',sum:'IPv6 地址写成 8 组十六进制数，每组 16 位，用冒号分隔。地址可以按两条规则压缩书写，网段用「地址/前缀长度」表示。',
  sec:[{h:'压缩规则',p:['每组的前导 0 可以省略，例如 0DB8 写成 DB8，0000 写成 0。','连续的一个或多个全 0 组可以用 :: 代替，但一个地址中只能使用一次 ::，否则无法确定每处省略了几组。']}],
  proto:[['2001:0DB8:0000:0001:0000:0000:0000:0010','2001:DB8:0:1::10'],['FE80:0000:0000:0000:0000:0000:0000:0001','FE80::1'],['0000:…:0000:0001','::1（环回地址）']],protoH:['写法示例','Examples'],
  pts:['RFC 5952 建议用小写字母，并把 :: 用在最长的一段全 0 组上；华为设备的显示使用大写字母。']},
'v6-gp':{tag:'IPv6 地址',title:'全球路由前缀',en:'Global routing prefix',sum:'全球单播地址的高位部分，由地址分配机构或运营商分配给一个站点，用于在全网路由到该站点。',
  sec:[{h:'工作原理',p:['地址按层次分配：地址分配机构把大块前缀分给运营商，运营商再分给用户站点。前缀的层次使骨干网可以对路由进行汇总。','前缀长度随分配而定，常见的站点前缀为 /48，此时站点内还有 16 位可用于划分子网。']}],
  pts:['2001:DB8::/32 是 RFC 3849 规定的文档专用前缀，只用于示例，不在网络中使用。']},
'v6-sid':{tag:'IPv6 地址',title:'子网 ID',en:'Subnet ID',sum:'站点内部用于划分子网的位，位于全球路由前缀和接口标识之间。前缀加子网 ID 构成链路的 /64 网段前缀。',
  sec:[{h:'工作原理',p:['/48 的站点前缀留出 16 位子网 ID，最多可以划分 65536 个 /64 子网。','同一链路上的接口使用相同的 /64 前缀，与 IPv4 中同一网段使用相同的网络号相同。']}],
  pts:['点到点链路有时使用 /127 前缀，以节省地址（RFC 6164）。']},
'v6-iid':{tag:'IPv6 地址',title:'接口标识',en:'Interface ID',sum:'地址的低位部分，标识链路上的一个接口，通常为 64 位。',
  sec:[{h:'生成方式',p:['手工配置：例如 ::1、::10，常用于路由器和服务器，便于记忆。','EUI-64：由 48 位 MAC 地址中间插入 FFFE，并把第 7 位取反得到。','随机生成：主机常用随机接口标识，避免由 MAC 地址追踪设备（RFC 8981）。']}],
  pts:['同一链路上的接口标识必须唯一，由重复地址检测确认。']},
'v6-ll':{tag:'IPv6 地址',title:'链路本地地址',en:'Link-local address',sum:'前缀 FE80::/10，只在本链路有效，路由器不转发以它为源或目的地址的报文。每个启用 IPv6 的接口都自动生成一个链路本地地址。',
  sec:[{h:'用途',p:['邻居发现、路由协议（如 OSPFv3）的邻居通信都使用链路本地地址。','主机的默认网关通常是路由器的链路本地地址，由路由器通告（RA）报文告知。']}],
  pts:['不同接口可以使用相同的链路本地地址，因此使用时要同时指定出接口。']},
'v6-gua':{tag:'IPv6 地址',title:'全球单播地址',en:'Global unicast address',sum:'目前分配的范围是 2000::/3，在全网唯一并可路由，相当于 IPv4 的公网地址。',
  sec:[{h:'结构',p:['全球路由前缀 + 子网 ID + 接口标识，常见分配为 48 + 16 + 64 位。','主机可以手工配置、通过无状态地址自动配置（SLAAC，由 RA 中的前缀加接口标识生成）或 DHCPv6 获得地址。']}],
  pts:['一个接口可以同时有多个 IPv6 地址，例如一个链路本地地址和一个或多个全球单播地址。']},
'v6-ula':{tag:'IPv6 地址',title:'唯一本地地址',en:'Unique local address',sum:'前缀 FC00::/7（实际使用 FD00::/8），用于站点或机构内部通信，不在互联网上路由，类似 IPv4 的私网地址（RFC 4193）。',
  pts:['FD 之后的 40 位全局 ID 随机生成，使不同机构的地址基本不会重复，合并网络时无需重新编址。']},
'v6-mc':{tag:'IPv6 地址',title:'组播地址',en:'Multicast address',sum:'前缀 FF00::/8，标识一组接口，发往组播地址的报文由组内所有接口接收。IPv6 没有广播地址，原来由广播完成的功能都改用组播。',
  sec:[{h:'常用组播地址',p:['第 3、4 个十六进制位分别是标志和范围，FF02 表示链路本地范围。']}],
  proto:[['FF02::1','所有节点'],['FF02::2','所有路由器'],['FF02::5 / FF02::6','OSPFv3 路由器 / DR'],['FF02::1:FFxx:xxxx','被请求节点组播地址']],protoH:['常见地址','Common addresses'],
  pts:['IPv6 组播地址映射到以太网 MAC 时，用 33-33 加上地址的低 32 位。']},
'v6-spec':{tag:'IPv6 地址',title:'特殊地址',en:'Special addresses',sum:'::1 是环回地址，相当于 IPv4 的 127.0.0.1；:: 是未指定地址，表示「还没有地址」，只能作为源地址使用。',
  pts:['重复地址检测的 NS 以 :: 为源地址，因为要检测的地址尚未确认可用。','::/0 表示默认路由。']},
'nd-ns':{tag:'ND',title:'NS 与 NA',en:'NS and NA',sum:'NS（邻居请求，ICMPv6 类型 135）询问目标地址对应的链路层地址；NA（邻居通告，类型 136）给出回答。二者代替 ARP 的请求和应答，也用于邻居可达性检测和重复地址检测。',
  sec:[{h:'NA 的标志位',p:['R（Router）：发送方是路由器。','S（Solicited）：这是对 NS 的应答。','O（Override）：用 NA 中的链路层地址覆盖已有表项。']}],
  pts:['ND 报文的跳数限制固定为 255，接收方据此确认报文来自本链路。']},
'nd-snm':{tag:'ND',title:'被请求节点组播地址',en:'Solicited-node multicast address',sum:'由 FF02::1:FF00:0/104 加上单播地址的低 24 位组成。接口为自己的每个单播地址加入对应的组，NS 就发往这个组。',
  sec:[{h:'工作原理',p:['发送方只知道目标的 IPv6 地址，用它的低 24 位算出组播地址，再按 33-33 加低 32 位的规则得到以太网组播 MAC。','网卡只接收自己加入的组播 MAC，低 24 位不同的主机在网卡上就把帧过滤掉，不需要像 ARP 广播那样由每台主机的协议栈处理。']}],
  pts:['低 24 位相同的地址共用同一个被请求节点组，收到 NS 后再比较目标地址。']},
'nd-dad':{tag:'ND',title:'重复地址检测 DAD',en:'Duplicate Address Detection',sum:'接口启用新地址前，发送以该地址为目标、以 :: 为源的 NS；收不到 NA 才启用，收到 NA 说明地址已被占用（RFC 4862）。',
  sec:[{h:'工作原理',p:['检测期间地址处于试用（tentative）状态，接口只接收发往它的 NS 和 NA，不用它通信。','已使用该地址的接口回复 NA，由于 NS 的源地址是 ::，NA 发往所有节点组播地址 FF02::1。']}],
  pts:['链路本地地址和全球单播地址都要做 DAD。']}});
Object.assign(KB_EN,{
'v6-cmp':{title:'Notation and compression',sum:'An IPv6 address is written as 8 groups of 16 bits in hexadecimal, separated by colons. It can be shortened by two rules, and a prefix is written as address/prefix length.',
  sec:[{h:'Compression rules',p:['Leading zeros in each group may be dropped: 0DB8 becomes DB8 and 0000 becomes 0.','One run of one or more all-zero groups may be replaced by ::, but :: may appear only once in an address, otherwise the number of omitted groups would be ambiguous.']}],
  proto:[['2001:0DB8:0000:0001:0000:0000:0000:0010','2001:DB8:0:1::10'],['FE80:0000:0000:0000:0000:0000:0000:0001','FE80::1'],['0000:…:0000:0001','::1 (loopback)']],
  pts:['RFC 5952 recommends lowercase letters and using :: on the longest run of zero groups; Huawei devices display uppercase.']},
'v6-gp':{title:'Global routing prefix',sum:'The high-order part of a global unicast address, assigned to a site by a registry or provider and used to route to that site across the network.',
  sec:[{h:'How it works',p:['Addresses are assigned hierarchically: registries give large prefixes to providers, which assign smaller ones to customer sites. The hierarchy lets the backbone summarize routes.','The prefix length depends on the assignment; a common site prefix is /48, leaving 16 bits for subnets inside the site.']}],
  pts:['2001:DB8::/32 is the documentation prefix defined in RFC 3849, used only in examples and never on real networks.']},
'v6-sid':{title:'Subnet ID',sum:'Bits used inside the site to create subnets, between the global routing prefix and the interface ID. Prefix plus subnet ID make up the link\'s /64 prefix.',
  sec:[{h:'How it works',p:['A /48 site prefix leaves a 16-bit subnet ID, allowing up to 65,536 /64 subnets.','Interfaces on the same link share the same /64 prefix, just as hosts on an IPv4 subnet share a network number.']}],
  pts:['Point-to-point links sometimes use /127 to save addresses (RFC 6164).']},
'v6-iid':{title:'Interface ID',sum:'The low-order part of the address, identifying an interface on the link, usually 64 bits.',
  sec:[{h:'How it is formed',p:['Manual: for example ::1 or ::10, common on routers and servers because they are easy to remember.','EUI-64: insert FFFE in the middle of the 48-bit MAC address and invert bit 7.','Random: hosts often use random interface IDs so the device cannot be tracked by its MAC (RFC 8981).']}],
  pts:['Interface IDs must be unique on the link, which Duplicate Address Detection confirms.']},
'v6-ll':{title:'Link-local address',sum:'Prefix FE80::/10, valid only on the local link; routers do not forward packets with a link-local source or destination. Every IPv6-enabled interface generates one automatically.',
  sec:[{h:'Uses',p:['Neighbor Discovery and routing-protocol neighbors (such as OSPFv3) communicate with link-local addresses.','A host\'s default gateway is usually the router\'s link-local address, learned from Router Advertisements (RA).']}],
  pts:['Different interfaces can use the same link-local address, so the outgoing interface must be given along with it.']},
'v6-gua':{title:'Global unicast address',sum:'Currently allocated from 2000::/3; globally unique and routable, the counterpart of a public IPv4 address.',
  sec:[{h:'Structure',p:['Global routing prefix + subnet ID + interface ID, commonly 48 + 16 + 64 bits.','A host gets an address by manual configuration, by stateless address autoconfiguration (SLAAC: the RA prefix plus an interface ID) or by DHCPv6.']}],
  pts:['An interface can have several IPv6 addresses at once, such as one link-local and one or more global unicast addresses.']},
'v6-ula':{title:'Unique local address',sum:'Prefix FC00::/7 (FD00::/8 in practice), for communication inside a site or organization and not routed on the Internet, similar to IPv4 private addresses (RFC 4193).',
  pts:['The 40-bit global ID after FD is random, so different organizations\' addresses almost never collide and networks can be merged without renumbering.']},
'v6-mc':{title:'Multicast address',sum:'Prefix FF00::/8, identifying a group of interfaces; a packet sent to a multicast address is received by every member. IPv6 has no broadcast address; everything broadcast used to do now uses multicast.',
  sec:[{h:'Common multicast addresses',p:['The third and fourth hex digits are the flags and the scope; FF02 means link-local scope.']}],
  proto:[['FF02::1','All nodes'],['FF02::2','All routers'],['FF02::5 / FF02::6','OSPFv3 routers / DRs'],['FF02::1:FFxx:xxxx','Solicited-node multicast']],
  pts:['An IPv6 multicast address maps to an Ethernet MAC as 33-33 followed by the low 32 bits of the address.']},
'v6-spec':{title:'Special addresses',sum:'::1 is the loopback address, like IPv4 127.0.0.1; :: is the unspecified address, meaning "no address yet", and may be used only as a source.',
  pts:['The DAD NS uses :: as its source because the address being checked is not yet confirmed.','::/0 denotes the default route.']},
'nd-ns':{title:'NS and NA',sum:'A Neighbor Solicitation (NS, ICMPv6 type 135) asks for the link-layer address of a target address; a Neighbor Advertisement (NA, type 136) answers. Together they replace the ARP request and reply, and are also used for neighbor unreachability detection and duplicate address detection.',
  sec:[{h:'NA flags',p:['R (Router): the sender is a router.','S (Solicited): this is a reply to an NS.','O (Override): overwrite an existing entry with the link-layer address in the NA.']}],
  pts:['ND messages always use hop limit 255, which lets receivers confirm they come from the local link.']},
'nd-snm':{title:'Solicited-node multicast address',sum:'FF02::1:FF00:0/104 followed by the low 24 bits of a unicast address. An interface joins the group for each of its unicast addresses, and NS messages are sent to that group.',
  sec:[{h:'How it works',p:['The sender knows only the target\'s IPv6 address; it computes the group from the low 24 bits, then the Ethernet multicast MAC as 33-33 plus the low 32 bits.','A NIC accepts only the multicast MACs it has joined, so hosts with different low 24 bits filter the frame in hardware instead of every host\'s stack processing it, as with an ARP broadcast.']}],
  pts:['Addresses with the same low 24 bits share one solicited-node group; the target address is compared after the NS is received.']},
'nd-dad':{title:'Duplicate Address Detection',sum:'Before using a new address, an interface sends an NS targeting it with source ::; it enables the address only if no NA arrives, and an NA means the address is taken (RFC 4862).',
  sec:[{h:'How it works',p:['During detection the address is tentative: the interface accepts only NS and NA for it and does not communicate with it.','An interface already using the address replies with an NA; because the NS source is ::, the NA goes to the all-nodes address FF02::1.']}],
  pts:['Both link-local and global unicast addresses go through DAD.']}});
TAG_EN['IPv6 地址']='IPv6 address';TAG_EN['ND']='ND';TAG_EN['地址计算']='Address calculation';
/* A1 协议栈各层（点击协议栈中的层时显示） */
Object.assign(KB,{
'layer-app':{tag:'协议分层',title:'应用层',en:'Application layer',sum:'为应用程序提供网络服务，定义应用之间交换的报文格式、交互顺序和各字段含义。应用层协议运行在通信两端的主机上，路由器转发报文时不处理应用层数据。数据单位为数据（报文）。',
  sec:[{h:'工作原理',p:['应用层协议多采用客户端/服务器模式：客户端发送请求，服务器返回响应。例如浏览器向 Web 服务器发送 HTTP 请求，服务器返回网页内容。','应用程序把待发送的数据交给传输层，并选定使用 TCP 或 UDP 以及目的端口号；接收端的传输层根据端口号把数据交给对应的应用程序。']}],
  proto:[['HTTP / HTTPS','超文本传输协议，用于网页访问，默认使用 TCP 80；HTTPS 在 TLS 加密之上运行 HTTP，默认使用 TCP 443。'],['DNS','域名系统，把域名解析为 IP 地址，查询通常使用 UDP 53。'],['SSH','安全外壳协议，提供加密的远程登录，常用于登录网络设备的命令行，使用 TCP 22。'],['SNMP','简单网络管理协议，网管系统用它读取设备状态、接收告警，使用 UDP 161（查询）和 UDP 162（Trap）。'],['BGP','边界网关协议，在路由器之间交换路由信息，运行在 TCP 179 之上，按在协议栈中的位置属于应用层。']],
  pts:['常见协议：HTTP（网页）、DNS（域名解析）、SSH（远程登录）、SNMP（网络管理）。','应用层协议由传输层端口号标识，例如 HTTP 使用 TCP 80，DNS 使用 UDP 53。','应用层数据的格式由应用协议定义，下层协议不解析其内容。']},
'layer-tr':{tag:'协议分层',title:'传输层',en:'Transport layer',sum:'在两台主机的进程之间提供端到端的数据传输。传输层用端口号区分同一主机上的不同应用，并按应用需要提供可靠或不可靠的传输服务。数据单位为段（TCP）或数据报（UDP）。',
  sec:[{h:'工作原理',p:['发送时，传输层在应用数据前加上传输层头部，头部中的源端口号和目的端口号标识通信两端的进程；接收端根据目的端口号把数据交给对应的应用程序。','TCP 先通过三次握手建立连接。发送数据时按字节编号（序号），接收端返回确认号，超时未确认的数据会被重传。TCP 用接收窗口进行流量控制，用拥塞窗口进行拥塞控制。','UDP 不建立连接，加上 8 字节头部后直接发送，不确认、不重传，适用于查询类和实时类业务。']}],
  proto:[['TCP','传输控制协议（RFC 9293），面向连接、可靠、按序交付，头部最短 20 字节。HTTP、SSH、BGP 使用 TCP。'],['UDP','用户数据报协议（RFC 768），无连接，头部固定 8 字节。DNS、SNMP、TFTP 使用 UDP。']],
  pts:['源端口号和目的端口号用于区分同一主机上的不同进程。','TCP 面向连接，通过序号、确认和重传保证可靠传输，并进行流量控制和拥塞控制。','UDP 无连接，不保证可靠，开销小、时延低。','TCP 头和 UDP 头只由通信两端的主机处理，路由器转发时不读取。']},
'layer-net':{tag:'协议分层',title:'网络层',en:'Network layer',sum:'负责把报文从源主机送到目的主机，可跨越多个网段。网络层用 IP 地址标识接口，路由器根据目的 IP 地址逐跳选择路径。数据单位为报文（包）。',
  sec:[{h:'工作原理',p:['发送时，网络层在传输层数据前加上 IP 头，写入源 IP 地址、目的 IP 地址、TTL 和协议号。协议号标识上层协议，例如 6 表示 TCP，17 表示 UDP。','路由器收到报文后，用目的 IP 地址查路由表，按最长匹配原则选出出接口和下一跳，将 TTL 减 1 后从出接口发出。每台路由器独立做出转发决策，这一过程称为逐跳转发。','IP 是无连接、尽力而为的协议，不保证报文送达，也不保证顺序，可靠性由传输层的 TCP 负责。IPv4 报文长度超过出接口 MTU 且未设置 DF 位时，路由器可以将其分片。']}],
  proto:[['IPv4','网际协议第 4 版（RFC 791），地址长度 32 位，头部最短 20 字节。'],['IPv6','网际协议第 6 版（RFC 8200），地址长度 128 位，基本头部固定 40 字节，中间路由器不分片。'],['ICMP','互联网控制报文协议（RFC 792），用于报告差错和诊断，ping 使用 ICMP 回显请求和回显应答。'],['OSPF、IS-IS','内部网关协议，在路由器之间交换链路状态信息，计算出路由并写入路由表。OSPF 直接封装在 IP 中（协议号 89），IS-IS 直接封装在数据链路层帧中。']],
  pts:['IP 地址标识网络中的接口，源、目的 IP 地址在整条路径上保持不变。','IP 提供无连接、尽力而为的转发：路由器根据目的 IP 查路由表，逐跳转发。','TTL 每经过一台路由器减 1，减为 0 时报文被丢弃，用于防止环路。','路由器转发报文时处理到网络层为止。']},
'layer-link':{tag:'协议分层',title:'数据链路层',en:'Data link layer',sum:'在直接相连的两个节点之间传送帧。数据链路层负责成帧、按物理地址寻址和差错检测，帧头只在一段链路内有效。数据单位为帧。',
  sec:[{h:'工作原理',p:['发送时，数据链路层在 IP 报文前加上帧头（目的 MAC 地址、源 MAC 地址、类型），在末尾加上帧尾 FCS，组成以太网帧。','主机或路由器发送 IP 报文前需要知道下一跳的 MAC 地址；IPv4 网络通过 ARP，根据下一跳 IP 地址获取其 MAC 地址。','接收端检查目的 MAC 地址：是本接口地址、广播地址或已加入的组播地址才接收，否则丢弃；再用 FCS 校验，出错的帧被丢弃。']}],
  proto:[['以太网（Ethernet）','IEEE 802.3 定义，运营商网络中最常用的链路层协议，用 48 位 MAC 地址寻址。'],['ARP','地址解析协议（RFC 826），根据 IPv4 地址获取 MAC 地址，直接封装在以太网帧中（类型 0x0806）。'],['VLAN（IEEE 802.1Q）','在以太网帧头中插入 4 字节标签，在同一条物理链路上区分多条逻辑链路，路由器常用它配置子接口。'],['PPP','点到点协议（RFC 1661），用于点到点链路，帧中不需要 MAC 地址。']],
  pts:['以太网用 48 位 MAC 地址标识接口，类型字段标识上层协议（0x0800 为 IPv4，0x0806 为 ARP）。','帧尾的 FCS 用于检测传输错误，出错的帧被丢弃，数据链路层不重传。','帧头只在一段链路内有效，每经过一台路由器重新封装。','以太网默认 MTU 为 1500 字节，即一个帧可承载的 IP 报文最大长度。']},
'layer-phy':{tag:'协议分层',title:'物理层',en:'Physical layer',sum:'将帧转换为电信号或光信号，在传输介质上传送比特流。物理层规定接口的机械、电气和光学特性，以及传输速率和编码方式。数据单位为比特。',
  sec:[{h:'工作原理',p:['发送端按规定的编码方式把帧中的比特转换为线路信号（电平或光脉冲），接收端从信号中恢复出比特，再交给数据链路层。','物理层不解析帧的内容，只负责比特的发送和接收。接口的物理状态（Up / Down）由物理层检测：线缆断开或光信号丢失时，接口物理状态变为 Down。']}],
  protoH:['常见标准','Common standards'],
  proto:[['双绞线以太网（如 1000BASE-T）','使用 RJ45 电接口和双绞线，最大传输距离 100 米。'],['光纤以太网（如 10GBASE-LR、100GBASE-LR4）','通过光模块连接单模光纤，最大传输距离 10 千米。'],['光模块（SFP+、QSFP28 等）','插在设备接口上，完成电信号与光信号的转换；不同速率和距离使用不同类型的光模块。']],
  pts:['规定接口、线缆、速率和编码方式。','常见介质为双绞线和光纤；常见以太网速率有 GE、10GE、100GE 等。']}});
Object.assign(KB_EN,{
'layer-app':{title:'Application layer',sum:'Provides network services to applications and defines the message formats, exchange order and field meanings between them. Application protocols run on the two end hosts; routers do not process application data when forwarding. Data unit: data (message).',
  sec:[{h:'How it works',p:['Most application protocols use a client/server model: the client sends a request and the server returns a response. For example, a browser sends an HTTP request to a web server, which returns the page.','The application hands the data to the transport layer and chooses TCP or UDP and the destination port; at the receiver, the transport layer delivers the data to the matching application by port number.']}],
  proto:[['HTTP / HTTPS','Hypertext Transfer Protocol for web access, TCP 80 by default; HTTPS runs HTTP over TLS encryption, TCP 443 by default.'],['DNS','Domain Name System, resolves names to IP addresses; queries usually use UDP 53.'],['SSH','Secure Shell, encrypted remote login, commonly used to reach a device CLI; TCP 22.'],['SNMP','Simple Network Management Protocol, used by NMS to read device status and receive alarms; UDP 161 (queries) and UDP 162 (traps).'],['BGP','Border Gateway Protocol, exchanges routes between routers over TCP 179; by its position in the stack it is an application-layer protocol.']],
  pts:['Common protocols: HTTP (web), DNS (name resolution), SSH (remote login), SNMP (network management).','Application protocols are identified by transport-layer port numbers, e.g. HTTP on TCP 80 and DNS on UDP 53.','The format of application data is defined by the application protocol; lower layers do not interpret it.']},
'layer-tr':{title:'Transport layer',sum:'Provides end-to-end data transfer between processes on two hosts. It distinguishes applications on the same host by port number and offers reliable or unreliable delivery as the application needs. Data unit: segment (TCP) or datagram (UDP).',
  sec:[{h:'How it works',p:['When sending, the transport layer adds its header in front of the application data; the source and destination ports identify the processes at both ends, and the receiver delivers the data to the application by destination port.','TCP first sets up a connection with a three-way handshake. Data bytes are numbered (sequence numbers), the receiver returns acknowledgment numbers, and unacknowledged data is retransmitted after a timeout. TCP uses the receive window for flow control and the congestion window for congestion control.','UDP sets up no connection: it adds an 8-byte header and sends, with no acknowledgment or retransmission. It suits query and real-time traffic.']}],
  proto:[['TCP','Transmission Control Protocol (RFC 9293): connection-oriented, reliable, in-order; header at least 20 bytes. Used by HTTP, SSH and BGP.'],['UDP','User Datagram Protocol (RFC 768): connectionless, fixed 8-byte header. Used by DNS, SNMP and TFTP.']],
  pts:['Source and destination port numbers distinguish processes on the same host.','TCP is connection-oriented and provides reliable delivery through sequence numbers, acknowledgments and retransmission, with flow and congestion control.','UDP is connectionless and unreliable, with low overhead and delay.','TCP and UDP headers are processed only by the two end hosts; routers do not read them when forwarding.']},
'layer-net':{title:'Network layer',sum:'Delivers packets from the source host to the destination host across multiple subnets. It identifies interfaces by IP address, and routers choose the path hop by hop from the destination IP address. Data unit: packet.',
  sec:[{h:'How it works',p:['When sending, the network layer adds an IP header in front of the transport data, with the source and destination IP addresses, TTL and protocol number. The protocol number identifies the upper layer, e.g. 6 for TCP and 17 for UDP.','A router looks up the destination IP address in its routing table, selects the outgoing interface and next hop by longest match, decrements the TTL by 1 and sends the packet out. Each router decides independently; this is hop-by-hop forwarding.','IP is connectionless and best-effort: delivery and order are not guaranteed, and reliability is left to TCP. An IPv4 packet longer than the outgoing interface MTU can be fragmented by a router if the DF bit is not set.']}],
  proto:[['IPv4','Internet Protocol version 4 (RFC 791): 32-bit addresses, header at least 20 bytes.'],['IPv6','Internet Protocol version 6 (RFC 8200): 128-bit addresses, fixed 40-byte base header, no fragmentation by intermediate routers.'],['ICMP','Internet Control Message Protocol (RFC 792): error reporting and diagnostics; ping uses ICMP echo request and echo reply.'],['OSPF, IS-IS','Interior gateway protocols that exchange link-state information between routers and compute routes for the routing table. OSPF is carried directly in IP (protocol 89); IS-IS is carried directly in data link frames.']],
  pts:['IP addresses identify interfaces; the source and destination IP addresses stay the same along the path.','IP provides connectionless, best-effort forwarding: routers look up the destination IP in their routing tables and forward hop by hop.','The TTL is decremented at each router and the packet is discarded at 0, preventing loops.','A router processes up to the network layer when forwarding.']},
'layer-link':{title:'Data link layer',sum:'Carries frames between directly connected nodes. It handles framing, physical addressing and error detection; the frame header is valid on one link only. Data unit: frame.',
  sec:[{h:'How it works',p:['When sending, the data link layer adds a frame header (destination MAC, source MAC, type) in front of the IP packet and an FCS trailer at the end, forming an Ethernet frame.','Before sending an IP packet, a host or router needs the MAC address of the next hop; in IPv4 networks ARP obtains it from the next-hop IP address.','The receiver checks the destination MAC: the frame is accepted only if it is the interface address, the broadcast address or a joined multicast address; then the FCS is checked and errored frames are discarded.']}],
  proto:[['Ethernet','Defined in IEEE 802.3; the most common link-layer protocol in carrier networks, addressing by 48-bit MAC.'],['ARP','Address Resolution Protocol (RFC 826): obtains the MAC address for an IPv4 address; carried directly in Ethernet frames (type 0x0806).'],['VLAN (IEEE 802.1Q)','Inserts a 4-byte tag into the Ethernet header to separate several logical links on one physical link; routers commonly use it for sub-interfaces.'],['PPP','Point-to-Point Protocol (RFC 1661) for point-to-point links; its frames need no MAC addresses.']],
  pts:['Ethernet identifies interfaces by 48-bit MAC addresses; the type field identifies the upper-layer protocol (0x0800 IPv4, 0x0806 ARP).','The FCS trailer detects transmission errors; errored frames are discarded and not retransmitted at this layer.','The frame header is valid on one link only and is rebuilt at each router.','The default Ethernet MTU is 1500 bytes, the largest IP packet a frame can carry.']},
'layer-phy':{title:'Physical layer',sum:'Converts frames into electrical or optical signals and transmits the bit stream over the medium. It specifies the mechanical, electrical and optical properties of interfaces, as well as rates and encoding. Data unit: bits.',
  sec:[{h:'How it works',p:['The sender converts the bits of a frame into line signals (voltage levels or light pulses) using a defined encoding; the receiver recovers the bits from the signal and passes them to the data link layer.','The physical layer does not interpret frames; it only sends and receives bits. It detects the physical state of an interface (Up / Down): when a cable is unplugged or the optical signal is lost, the physical state goes Down.']}],
  proto:[['Twisted-pair Ethernet (e.g. 1000BASE-T)','RJ45 electrical interfaces over twisted pair, up to 100 m.'],['Fiber Ethernet (e.g. 10GBASE-LR, 100GBASE-LR4)','Optical modules over single-mode fiber, up to 10 km.'],['Optical modules (SFP+, QSFP28, etc.)','Plug into device ports and convert between electrical and optical signals; different rates and reaches use different module types.']],
  pts:['Specifies interfaces, cabling, rates and encoding.','Common media are twisted pair and fiber; common Ethernet rates include GE, 10GE and 100GE.']}});
TAG_EN['协议分层']='Protocol layer';
KB.arp={tag:'概念',title:'ARP 地址解析',en:'Address Resolution Protocol',sum:'地址解析协议，用于根据已知的 IPv4 地址获取同一网段内对应设备的 MAC 地址。以太网帧必须填写目的 MAC，因此与同网段设备首次通信前需要先进行 ARP 解析。',
  pts:['ARP 请求以广播发送（目的 MAC 全 F），同网段设备均能收到；只有目标设备回复应答，应答以单播发送。','ARP 报文 42 字节：14 字节以太网头 + 28 字节 ARP 信息；以太网类型 0x0806。','动态表项通过 ARP 报文学习，具有老化时间；静态表项由管理员手工配置。','访问其他网段时，主机解析的是默认网关的 MAC 地址，而非远端目的主机的 MAC 地址。'],
  cfg:['display arp'],run:false,src:[SRC.arpWiki,['RFC 826 · ARP','https://www.rfc-editor.org/rfc/rfc826']]};
KB_EN.arp={title:'ARP Address Resolution',sum:'Address Resolution Protocol: obtains the MAC address of a device on the same subnet from its known IPv4 address. Ethernet frames require a destination MAC, so ARP resolution precedes the first communication with a device on the subnet.',
  pts:['An ARP request is broadcast (destination MAC all F) and reaches every device on the subnet; only the target replies, by unicast.','An ARP packet is 42 bytes: a 14-byte Ethernet header plus 28 bytes of ARP data; EtherType 0x0806.','Dynamic entries are learned from ARP packets and age out; static entries are configured by hand.','For a remote destination, the PC resolves the default gateway\'s MAC, not the remote server\'s.']};
Object.assign(KB,{
trunkport:{tag:'接口',title:'Trunk 口',en:'Trunk Port',sum:'能同时承载多个 VLAN 的端口，常用在交换机之间，也用来连接路由器、防火墙、AP 等能识别 VLAN 标签的设备。帧在 Trunk 上带着 802.1Q 标签传，对端靠标签分辨它属于哪个 VLAN。',
  pts:['放行列表：port trunk allow-pass vlan 指定哪些 VLAN 能走这个口，不在列表里的 VLAN 的帧过不去。两端的放行列表要一致。','缺省 VLAN（PVID）：Trunk 口收到不带标签的帧，归入缺省 VLAN；发出时只有缺省 VLAN 的帧不带标签，其他 VLAN 的帧都带标签。有些厂商把它叫 Native VLAN。','对比 Access 口：一般只收发不带标签的帧，接电脑、服务器这类不处理标签的终端。','还有 Hybrid 口：可以按 VLAN 分别指定发出时带不带标签。'],
  cfg:['interface GigabitEthernet1/0/24',' port link-type trunk',' port trunk allow-pass vlan 10 20'],run:false,note:'命令格式参考华为交换机配置指南，接口编号为示意。',src:[SRC.vlanWiki],drill:'点左上角的动画按钮，看帧在 Trunk 上怎么带标签'},
dot1q:{tag:'概念 · 通用原理',title:'802.1Q VLAN 标签',en:'802.1Q VLAN Tag',sum:'IEEE 802.1Q 在以太网帧的源 MAC 后面插入一个 4 字节的 VLAN 标签。交换机读标签里的 VLAN ID（VID），就知道这个帧属于哪个 VLAN。',
  pts:['TPID 是 0x8100，表示"后面是 VLAN 标签"。','PRI 3 位，表示优先级，QoS 会用到。','VID 12 位，取值 0~4095，其中 0 和 4095 保留，能用的是 1~4094。','电脑、服务器发出的一般是不带标签的帧，标签由交换机在入口打上、在出口去掉。'],src:[SRC.vlanWiki]},
ipaddr:{tag:'概念',title:'IP 地址与掩码',en:'IP Address & Mask',sum:'IPv4 地址 32 位，写成 4 段十进制。掩码说明前多少位是网络号：10.1.1.1/24 表示前 24 位（10.1.1）是网段，最后 8 位是这台主机的编号。',
  pts:['/24 就是掩码 255.255.255.0。IP 和掩码按位与，得到网段地址 10.1.1.0。','主机位全 0 是网段地址，全 1 是广播地址，都不能分给设备。所以 /24 有 254 个可用地址，/30 只有 2 个，常用于两台设备点对点互连。','同一网段的设备可以直接通信；不同网段要经过路由器（网关）。','路由器每个三层接口配一个 IP 地址，不同接口的网段不能重叠。'],
  cfg:['system-view','interface GigabitEthernet1/0/0','ip address 10.1.1.1 24','commit','display this'],src:[SRC.ipWiki],drill:'点左上角「原理演示」看 IP 地址怎么生成直连路由'},
rtable:{tag:'概念',title:'路由表',en:'Routing Table',sum:'路由器转发报文用的"地图"。每条路由写着去哪个网段（Destination/Mask）、交给哪个下一跳（NextHop）、从哪个接口出去（Interface），以及路由从哪来（Proto）、优先级（Pre）和开销（Cost）。',
  pts:['直连路由（Direct）：接口 Up 并配了 IP 后自动生成。','静态路由（Static）：管理员手工配置，简单可控，但网络变了不会自动调整。','动态路由：OSPF、IS-IS、BGP、RIP 等协议自动学习，网络变化时自动更新。这些协议怎么工作，放在后面的协议模块里讲。','默认路由 0.0.0.0/0：能匹配所有目的地址，查不到更精确的路由时就用它。','查看命令：display ip routing-table。'],
  cfg:['display ip routing-table','system-view','ip route-static 0.0.0.0 0 198.51.100.2','commit'],run:false,note:CFG_NOTE[0],src:[SRC.ipWiki],drill:'点左上角的动画按钮，看路由怎么选、报文怎么查表'},
rselect:{tag:'概念',title:'路由选择',en:'Route Selection',sum:'去同一个网段可能有好几条路由，路由器先挑出最优的一条用来转发；转发报文时，再从表里找和目的地址最匹配的那条。',
  pts:['先比优先级（Pre）：数值越小越优先。华为设备上直连路由是 0，OSPF 是 10，静态路由是 60；255 表示来源不可靠。','优先级相同再比开销（Cost）：开销小的胜出。','最长匹配：一个目的地址能匹配多条路由时，选掩码最长、最精确的那条。比如 172.16.1.5 同时匹配 /16 和 /24，选 /24。','都匹配不上、也没有默认路由时，报文被丢弃，并给源端回 ICMP 消息。'],src:[SRC.ipWiki]},
ipfwd:{tag:'概念 · 通用原理',title:'逐跳转发',en:'Hop-by-hop Forwarding',sum:'每台路由器只负责把报文送到下一跳：查表、TTL 减 1、换二层头，然后交给下一台。一路接力，报文就到了目的地。',
  pts:['TTL（生存时间）每过一台路由器减 1，减到 0 就丢弃，防止报文因为路由环路一直绕圈。','不做 NAT 时，源和目的 IP 一路不变；二层 MAC 地址每一跳都会换。','多台路由器之间的逐跳转发，会在「基础组网」模块里详细演示。']},
natserver:{tag:'概念',title:'NAT Server',en:'NAT Server',sum:'把内网（通常是 DMZ）里的服务器"发布"到公网：外部用户访问一个公网地址和端口，防火墙把目的地址换成服务器的私网地址。它属于目的 NAT。',
  pts:['配置后设备生成 Server-map 表项，固定记录"公网地址:端口 ↔ 私网地址:端口"，配置不删就一直在。','首包匹配 Server-map，改写目的地址并建立会话；后续报文直接查会话表。','服务器回包时，按会话把源地址换回公网地址，外部用户始终只看到公网地址。','还要配安全策略，放行从 Untrust 访问这台服务器的流量。'],
  cfg:['nat server web protocol tcp global 198.51.100.10 80 inside 172.16.1.10 80'],run:false,note:CFG_NOTE[0],src:[SRC.natWiki],drill:'点左上角的动画按钮，看外部用户怎么访问到内部服务器'},
ipsec:{tag:'概念',title:'IPsec VPN',en:'IPsec VPN',sum:'在互联网上给两个私网之间建一条加密隧道。报文先加密、加上认证信息，再套上公网 IP 头穿过互联网，到对端校验、解密、还原。常用于总部和分支之间互连。',
  pts:['ESP 能加密数据，也能校验来源和完整性；AH 只认证、不加密。','隧道模式（通用原理）：整个原始 IP 报文被加密，外面套一个新的 IP 头，用的是两端网关的公网地址。','感兴趣流：用 ACL 指定哪些流量要走 IPsec，例如 10.1.1.0/24 ↔ 10.2.2.0/24。','IPsec 适合站点到站点组网；两端都要部署 VPN 网关，配置相对复杂。'],
  cfg:['acl number 3000',' rule permit ip source 10.1.1.0 0.0.0.255 destination 10.2.2.0 0.0.0.255','ipsec policy map1 10 isakmp',' security acl 3000',' ike-peer b',' proposal tran1','interface GigabitEthernet1/0/2',' ipsec policy map1'],run:false,note:CFG_NOTE[0],src:[SRC.ipsecWiki],drill:'点左上角的动画按钮，看报文怎么加密穿过互联网'},
ike:{tag:'概念',title:'IKE 协商',en:'IKE Negotiation',sum:'加密之前，双方要约定算法和密钥。IKE 协议自动完成这件事：先建 IKE SA，用来认证身份、安全地交换密钥；再在它的保护下建 IPsec SA，约定真正保护数据的算法和密钥。',
  pts:['SA（安全联盟）就是双方对"怎么保护数据"的约定：用 AH 还是 ESP、什么封装模式、什么加密和认证算法、密钥是什么。','身份认证常用预共享密钥（两端配同一个密钥）或数字证书。','有感兴趣流时才触发协商；隧道空闲一段时间后自动拆除。'],src:[SRC.ipsecWiki]}});
Object.assign(KB_EN,{
trunkport:{title:'Trunk Port',sum:'A port that carries frames of several VLANs at once. Trunks usually link switches together, and also connect routers, firewalls, APs and other tag-aware devices. Frames on a trunk carry an 802.1Q tag so the far end can tell which VLAN they belong to.',
  pts:['Allowed list: port trunk allow-pass vlan sets which VLANs may use the port; frames of other VLANs are blocked. Keep the lists consistent on both ends.','Default VLAN (PVID): untagged frames received on a trunk join the default VLAN; on the way out, only default-VLAN frames go untagged and all others keep their tags. Some vendors call it the native VLAN.','Compare access ports: they usually send and receive untagged frames only, for PCs and servers that don\'t handle tags.','There are also hybrid ports, which can choose per VLAN whether frames leave tagged or untagged.'],
  note:'Command format follows Huawei switch configuration guides; interface numbers are illustrative.',drill:'Press an animation button at top left to see frames tagged on the trunk'},
dot1q:{title:'802.1Q VLAN Tag',sum:'IEEE 802.1Q inserts a 4-byte VLAN tag after the source MAC of an Ethernet frame. Switches read the VLAN ID (VID) in the tag to know which VLAN the frame belongs to.',
  pts:['TPID is 0x8100, meaning "a VLAN tag follows".','PRI is 3 bits of priority, used by QoS.','VID is 12 bits, 0–4095; 0 and 4095 are reserved, so usable IDs are 1–4094.','PCs and servers normally send untagged frames; switches add the tag on the way in and remove it on the way out.']},
ipaddr:{title:'IP Address & Mask',sum:'An IPv4 address is 32 bits, written as four decimal numbers. The mask says how many leading bits are the network: 10.1.1.1/24 means the first 24 bits (10.1.1) are the subnet and the last 8 bits number this host.',
  pts:['/24 is mask 255.255.255.0. ANDing the IP with the mask gives the subnet address 10.1.1.0.','All-zero host bits are the subnet address and all-one host bits are the broadcast address; neither goes to a device. So a /24 has 254 usable addresses and a /30 only 2, which is common for point-to-point links.','Devices in the same subnet talk directly; different subnets need a router (gateway).','Each Layer-3 router interface gets an IP address, and subnets on different interfaces must not overlap.'],drill:'Open "How it works" at top left to see how addresses create direct routes'},
rtable:{title:'Routing Table',sum:'The router\'s map for forwarding. Each route says which subnet it leads to (Destination/Mask), the next hop (NextHop) and outgoing interface (Interface), plus where it came from (Proto), its preference (Pre) and cost (Cost).',
  pts:['Direct routes: created automatically when an interface is up and has an IP address.','Static routes: configured by hand — simple and predictable, but they don\'t adapt when the network changes.','Dynamic routes: learned automatically by protocols such as OSPF, IS-IS, BGP and RIP, and updated when the network changes. How those protocols work comes in the later protocol lessons.','Default route 0.0.0.0/0: matches every destination and is used when nothing more specific matches.','To view: display ip routing-table.'],drill:'Press an animation button at top left to see route selection and lookup',note:CFG_NOTE[1]},
rselect:{title:'Route Selection',sum:'There may be several routes to the same subnet. The router first picks the best one for forwarding; when forwarding a packet, it then finds the route that best matches the destination address.',
  pts:['Compare preference (Pre) first: lower wins. On Huawei devices direct routes are 0, OSPF 10, static 60; 255 marks an unreliable source.','Same preference? Compare cost: the lower cost wins.','Longest match: when an address matches several routes, the one with the longest, most specific mask wins. 172.16.1.5 matches both /16 and /24, so /24 is used.','If nothing matches and there is no default route, the packet is dropped and an ICMP message goes back to the source.']},
ipfwd:{title:'Hop-by-hop Forwarding',sum:'Each router only gets the packet to the next hop: look up the table, decrement TTL, write a new L2 header, and pass it on. Relay after relay, the packet reaches its destination.',
  pts:['TTL (time to live) drops by 1 at every router; at 0 the packet is dropped, so a routing loop can\'t keep it circling forever.','Without NAT, the source and destination IPs stay the same end to end; the L2 MAC addresses change at every hop.','Forwarding across several routers is shown in detail in the Basic Networking lesson.']},
natserver:{title:'NAT Server',sum:'Publishes an internal server (usually in the DMZ) to the Internet: outside users connect to a public address and port, and the firewall rewrites the destination to the server\'s private address. It is a form of destination NAT.',
  pts:['Configuring it creates a server-map entry, a fixed "public IP:port ↔ private IP:port" mapping that stays until the configuration is removed.','The first packet matches the server-map, its destination is rewritten, and a session is created; later packets just hit the session.','Replies from the server get their source rewritten back to the public address via the session, so outside users only ever see the public address.','A security policy must also permit traffic from Untrust to this server.'],drill:'Press the animation button at top left to see an outside user reach the internal server',note:CFG_NOTE[1]},
ipsec:{title:'IPsec VPN',sum:'Builds an encrypted tunnel across the Internet between two private networks. Packets are encrypted, given integrity data and wrapped in a public IP header to cross the Internet; the far end checks, decrypts and restores them. Commonly links branches to HQ.',
  pts:['ESP encrypts data and also authenticates the source and checks integrity; AH authenticates but does not encrypt.','Tunnel mode (generic principle): the whole original IP packet is encrypted and wrapped in a new IP header using the two gateways\' public addresses.','Interesting traffic: an ACL selects which traffic uses IPsec, e.g. 10.1.1.0/24 ↔ 10.2.2.0/24.','IPsec suits site-to-site networks; both sites need a VPN gateway, and configuration is relatively complex.'],drill:'Press the animation button at top left to see a packet encrypted across the Internet',note:CFG_NOTE[1]},
ike:{title:'IKE Negotiation',sum:'Before encrypting, both sides must agree on algorithms and keys. IKE does this automatically: first an IKE SA to authenticate each other and exchange keys securely, then, under its protection, an IPsec SA with the algorithms and keys that actually protect the data.',
  pts:['An SA (security association) is the agreement on how to protect data: AH or ESP, encapsulation mode, encryption and authentication algorithms, and keys.','Authentication usually uses a pre-shared key (the same key configured on both ends) or digital certificates.','Negotiation starts only when interesting traffic appears; an idle tunnel is torn down automatically.']}});
function ifKB(name){const i=IF[name];if(!i)return KB.physif;
  const up=phyUp(i),pu=protoUp(i);
  const rows=[['PHY',`<span class="pill ${up?'up':'down'}">${i.kind==='phy'&&!i.admin?'*down':up?'up':'down'}</span>`],['Protocol',`<span class="pill ${pu?'up':'down'}">${pu?'up':'down'}</span>`],[L('IP 地址','IP address'),i.ip?`${i.ip}/${i.len}`:L('未配置','not set')],[L('描述','Description'),i.desc||'—']];
  if(i.kind==='phy')rows.push([L('位置','Location'),L(`${i.slot} 号槽 · ${i.pic} 号子卡 · ${i.port} 号端口`,`slot ${i.slot} · subcard ${i.pic} · port ${i.port}`)],[L('速率','Speed'),i.speed],[L('光模块','Optics'),i.cable?L(`${i.optic} 已插入，光纤已连接`,`${i.optic} inserted, fiber connected`):L('未连接光纤','no fiber')],['MAC',macOf(name)]);
  if(i.kind==='sub')rows.push([L('父接口','Parent'),i.parent],['VLAN',i.vid??L('未配置','not set')]);
  const subs=Object.values(IF).filter(s=>s.parent===name).map(s=>s.name);
  if(subs.length)rows.push([L('子接口','Sub-interfaces'),subs.join('<br>')]);
  const cfg=['system-view',`interface ${name}`];if(i.desc)cfg.push(`description ${i.desc}`);if(i.ip)cfg.push(`ip address ${i.ip} ${len2mask(i.len)}`);cfg.push(i.admin?'undo shutdown':'shutdown','commit','display this');
  let why='';if(i.kind==='phy'){if(!i.admin)why=L('这个接口被 shutdown 了，执行 undo shutdown 即可打开。','This interface is shut down. Run undo shutdown (then commit) to turn it on.');else if(!i.cable)why=L('这个端口没有接光纤，所以 PHY 是 down。','No fiber is connected to this port, so PHY is down.');else if(!i.ip)why=L('物理层已经 up，但没有配置 IP 地址，所以 Protocol 是 down。','The physical layer is up, but there is no IP address, so Protocol is down.')}
  return {tag:L('接口','Interface'),title:name,en:i.kind==='phy'?`${i.speed} Ethernet`:i.kind==='sub'?'Sub-interface':'Logical interface',sum:why||L('接口状态正常，物理层和协议层都已 up。','The interface is healthy: both the physical and protocol layers are up.'),rows,pts:[],cfg,note:L('可以在命令行里修改它，例如 shutdown / undo shutdown、修改 IP，commit 后左侧视图会同步变化。','Change it in the CLI, e.g. shutdown / undo shutdown or a new IP; after commit the view on the left updates.'),
    links:[['ifname',L('接口命名规则','Interface naming')],['physif',L('PHY 和 Protocol 状态','PHY and Protocol status')],['subif',L('子接口','Sub-interfaces')]]}}

/* ============ 视图与状态 ============ */
const svg=document.getElementById('svg'),vp=document.getElementById('vp'),scene=document.getElementById('scene'),fx=document.getElementById('fx');
let view={k:'chassis'},sel=null,xray=false;

let RT=0;
function render(v,{fit=true,animate=true}={}){
  /* 同一个视图重画（切语言、命令行 commit）时，正在播放的机框、单板流程保持在原来的步骤 */
  const kx=Engine.on()&&Engine.ext()&&view.k===v.k&&view.n===v.n?{f:Engine.flow(),c:Engine.cur()}:null;
  if(MOD==='m2'&&v.k!=='topo')v={k:'mod'};if(MOD!=='m2'&&v.k==='mod')v={k:'chassis'};
  if(v.k==='topo'){if(!demos().length)v={k:'chassis'};else if(!demos().some(d=>d.id===v.d))v={k:'topo',d:demos()[0].id}}const tok=++RT;
  const doit=()=>{if(tok!==RT)return;view=v;scene.innerHTML='';fx.innerHTML='';if(!(v.k==='topo'&&demoOf(v).lesson)){Engine.unmount();Engine.lessonId=null}scene.classList.toggle('xray',xray&&v.k==='chassis');
    ({chassis:drawChassis,board:drawBoard,sub:drawSub,port:drawPort,topo:drawTopo,mod:drawMod})[v.k](v);
    drawCallouts(v);crumbs();flowButtons();if(fit)fitView();
    if(Engine.on()){Engine.start(keepStep?keepStep[0]:0);if(keepStep)Engine.jump(keepStep[1]);keepStep=null}
    else if(kx&&extLesson()){startFlow(kx.f);Engine.jump(kx.c)}
    document.getElementById('hint').textContent=v.k==='mod'?L('点击课程卡片开始学习 · 卡片上显示已看过的知识点','Click a lesson card to start · each card shows the concepts you have opened'):(LANG==='en'?{chassis:'Scroll or pinch to zoom · drag to pan · click a board, subcard or port to dive in',board:'The board is laid flat so you can see inside · click a chip to learn about it, click a subcard to go deeper',sub:'Click a port to see its interface · yellow is fiber, white is the optical module',port:'Click any block to learn about it · change the interface in the CLI and this view follows after commit',topo:'Press an animation button at top left · click any box to learn about it'}:{chassis:'滚轮或双指缩放 · 拖动平移 · 点击单板、子卡或端口深入查看',board:'单板平放展示，方便观察内部 · 点击芯片看讲解，点击子卡继续深入',sub:'点击端口查看接口 · 黄色的是光纤，白色的是光模块',port:'点击各个方块查看讲解 · 在命令行实验里修改接口，commit 后这里会同步变化',topo:'点左上角的动画按钮播放 · 点击任意方块查看讲解'})[v.k];
    document.getElementById('xray').hidden=v.k!=='chassis';
    if(sel){const e=scene.querySelector(`[data-id="${CSS.escape(sel)}"]`);if(e)e.classList.add('sel')}
    requestAnimationFrame(()=>scene.classList.remove('fade'))};
  if(animate&&scene.childNodes.length){scene.classList.add('fade');setTimeout(doit,200)}else doit();
}
function viewKB(v){if(v.k==='mod')return['m2'];if(v.k==='chassis')return[dv().kb];if(v.k==='topo')return[demoOf(v).kb];if(v.k==='board')return[skb(slotOf(v.n))];if(v.k==='sub')return[PICS[v.p].kb];return['iface',v.name]}
const slotOf=n=>dv().slots.find(s=>s.n===n);

function crumbs(){const c=document.getElementById('crumbs');c.innerHTML='';
  if(MOD==='m2'){c.hidden=false;c.setAttribute('aria-label',L('当前位置','You are here'));const items=[[L('网络基础 · 课程目录','Network Basics · lessons'),{k:'mod'}]];if(view.k==='topo'){const d=demoOf(view);items.push([d.code+' '+L(d.zh,d.en),view])}
    items.forEach(([t,v],idx)=>{if(idx){const i=document.createElement('i');i.textContent='›';c.appendChild(i)}const b=document.createElement('button');b.textContent=t;if(idx<items.length-1)b.onclick=()=>{sel=null;go(v)};c.appendChild(b)});devBar();demoBar();return}
  c.hidden=view.k==='topo';c.setAttribute('aria-label',L('当前位置','You are here'));const nm=DEV==='router'?sysname:dv().model;const items=[[L(`机框 ${nm}`,`Chassis ${nm}`),{k:'chassis'}]];
  if(view.k!=='chassis'&&view.k!=='topo'){const n=view.n??IF[view.name]?.slot;if(n){items.push([L(`${n} 号槽 · ${slotOf(n).type}`,`Slot ${n} · ${slotOf(n).type}`),{k:'board',n}])}}
  if(view.k==='sub'||(view.k==='port'&&IF[view.name]?.kind==='phy')){const i=IF[view.name];const n=view.n??i.slot,p=view.p??i.pic;items.push([L(`${p} 号子卡`,`Subcard ${p}`),{k:'sub',n,p}])}
  if(view.k==='port')items.push([view.name,view]);
  items.forEach(([t,v],idx)=>{if(idx){const s=document.createElement('i');s.textContent='›';c.appendChild(s)}const b=document.createElement('button');b.textContent=t;if(idx<items.length-1)b.onclick=()=>{sel=null;go(v)};c.appendChild(b)});devBar();demoBar()}

function go(v){render(v);const [k,a]=viewKB(v);showInfo(k,a);}

/* ---------- 机框 ---------- */
const W=560,D=380,H=600,SX=n=>20+(n-1)*52;
const GE_Z=k=>254-k*20, HG_Z=k=>392-k*48;
function drawChassis(){
  tRect(scene,0,-30,-20,W+40,D+70,'shadow');
  const ch=grp(scene,{kb:dv().kb,id:'chassis',tip:L('机框','Chassis')});
  box(ch,{x:0,y:0,z:0,w:W,d:D,h:H,mat:'metal'});
  tText(ch,H,24,40,DEV==='router'?L(`${sysname} · 框式路由器（演示机型）`,`${sysname} · chassis router (demo model)`):L(`${dv().model} · 框式${dv().zh}（简化示意）`,`${dv().model} · chassis ${dv().en.toLowerCase()} (simplified)`),'ink-l',15);
  tText(ch,H,24,64,L('10 个单板槽位 · 4 电源 · 1 风扇框','10 board slots · 4 PSUs · 1 fan tray'),'ink-l',11);
  const xr=el('g',{class:'xr'},scene);
  const bp=grp(xr,{kb:'backplane',id:'backplane',tip:L('背板','Backplane')});
  el('polygon',{class:'backplane',points:pts([[14,34,92],[546,34,92],[546,34,500],[14,34,500]])},bp);
  fText(bp,34,280,520,L('背板 Backplane','Backplane'),'ink-l',13,'middle');
  fRect(ch,D+.5,14,86,546,506,'recess');
  dv().slots.forEach(s=>drawSlot(s));
  for(let i=0;i<4;i++){const x=20+i*131;const g=grp(scene,{kb:'power',id:'pwr'+i,tip:L(`电源模块 PWR${i+1}`,`Power module PWR${i+1}`)});box(g,{x,y:D-2,z:12,w:124,d:8,h:66,mat:'psu'});
    for(let j=0;j<6;j++)fRect(g,D+6.2,x+48+j*11,24,x+53+j*11,66,'grille');fDot(g,D+6.2,x+14,64,3.2,'led on');fText(g,D+6.2,x+10,32,`PWR${i+1}`,'ink-d',10);fRect(g,D+6.2,x+104,26,x+116,62,'handle')}
  const fan=grp(scene,{kb:'fan',id:'fan',tip:L('风扇框','Fan tray')});box(fan,{x:20,y:D-2,z:512,w:520,d:8,h:76,mat:'psu'});
  for(let j=0;j<8;j++)fRect(fan,D+6.2,90,522+j*8,520,525+j*8,'grille');fText(fan,D+6.2,30,556,'FAN','ink-d',12);fDot(fan,D+6.2,40,530,3.2,'led on blink');
}
function drawSlot(s){
  const x0=SX(s.n),Y=D+6,px1=x0+2,px2=x0+50;
  const g=grp(scene,{cls:'slotg type-'+(s.type||'none'),kb:s.type?skb(s):'filler',id:'slot:'+s.n,go:s.type?'board:'+s.n:null,tip:s.type?L(`${s.n} 号槽 · ${kbOf(skb(s)).title}${s.role?'（'+s.role+'）':''}`,`Slot ${s.n} · ${kbOf(skb(s)).title}${s.role?' ('+(s.role==='主用'?'active':'standby')+')':''}`):L(`${s.n} 号槽 · 空（假面板）`,`Slot ${s.n} · empty (filler panel)`)});
  g.classList.add('slide');
  box(g,{x:px1,y:D,z:92,w:48,d:6,h:406,mat:s.type?'panel':'metal'});
  if(!s.type){[110,480].forEach(z=>fDot(g,Y,x0+26,z,3,'screw'));fText(g,Y,x0+26,300,L('空','empty'),'ink-l',11,'middle');return}
  fRect(g,Y,px1+8,484,px2-8,494,'handle');fRect(g,Y,px1+8,96,px2-8,106,'handle');
  fText(g,Y,x0+26,466,String(s.n),'ink-d',14,'middle');fText(g,Y,x0+26,452,s.type,'ink-d',9,'middle');
  fDot(g,Y,px1+12,436,2.6,'led on blink');fDot(g,Y,px1+24,436,2.6,s.type==='MPU'&&s.role==='主用'?'led on':'led');fDot(g,Y,px1+36,436,2.6,'led');
  if(s.type==='LPU'&&DEV==='router'){
    const w1=grp(g,{kb:'pic-100ge',id:`pic:${s.n}:1`,go:`sub:${s.n}:1`,tip:L(`${s.n} 号槽 1 号子卡 · 2×100GE`,`Slot ${s.n} subcard 1 · 2×100GE`)});
    fRect(w1,Y,px1+4,300,px2-4,426,'win');
    for(let k=0;k<2;k++){const name=portIf(s.n,1,k),z=HG_Z(k);const pg=grp(w1,{kb:'port',id:'p:'+name,go:'port:'+name,tip:name});fRect(pg,Y,px1+9,z-14,px2-9,z+14,'hole');fDot(pg,Y,px2-13,z+20,2.2,phyUp(IF[name])?'led on':'led')}
    const w0=grp(g,{kb:'pic-ge',id:`pic:${s.n}:0`,go:`sub:${s.n}:0`,tip:L(`${s.n} 号槽 0 号子卡 · 8×GE`,`Slot ${s.n} subcard 0 · 8×GE`)});
    fRect(w0,Y,px1+4,104,px2-4,284,'win');
    for(let k=0;k<8;k++){const name=portIf(s.n,0,k),z=GE_Z(k);const pg=grp(w0,{kb:'port',id:'p:'+name,go:'port:'+name,tip:name});fRect(pg,Y,px1+9,z-7,px2-16,z+7,'hole');fDot(pg,Y,px2-10,z,2.2,phyUp(IF[name])?'led on':'led')}
  }else if(s.type==='LPU'){
    const w=grp(g,{kb:DEV==='switch'?'swport':'xport',id:'ports:'+s.n,tip:DEV==='switch'?L('48×GE 电口（示意）','48×GE copper ports (illustrative)'):L('100GE / 10GE 光口（示意）','100GE / 10GE optical ports (illustrative)')});fRect(w,Y,px1+4,104,px2-4,426,'win');
    if(DEV==='switch'){for(let r=0;r<14;r++)for(let c=0;c<2;c++)fRect(w,Y,px1+8+c*18,404-r*21,px1+20+c*18,394-r*21,'hole')}
    else{for(let k=0;k<2;k++)fRect(w,Y,px1+9,392-k*44-14,px2-9,392-k*44+14,'hole');for(let k=0;k<8;k++)fRect(w,Y,px1+9,290-k*22,px2-16,280-k*22,'hole')}
  }else if(s.type==='CMU'){
    fText(g,Y,x0+26,410,'CMU','ink-cn',10,'middle');for(let j=0;j<6;j++)fRect(g,Y,px1+10,150+j*18,px2-10,156+j*18,'grille');
  }else if(s.type==='MPU'){
    fText(g,Y,x0+26,410,L(s.role,s.role==='主用'?'Active':'Standby'),'ink-cn',10,'middle');
    const m=grp(g,{kb:'mgmt',id:'mgmt:'+s.n,tip:L('Console / 管理网口 / USB','Console / MGMT ETH / USB')});
    [[360,'CON'],[310,'ETH'],[262,'USB']].forEach(([z,t])=>{fRect(m,Y,px1+10,z-12,px2-10,z+10,'hole');fText(m,Y,x0+26,z-20,t,'ink-d',8,'middle')});
  }else{for(let j=0;j<14;j++)fRect(g,Y,px1+10,150+j*18,px2-10,156+j*18,'grille')}
}

/* ---------- 单板 ---------- */
function drawBoard({n}){
  const s=slotOf(n),T=s.type,K=skb(s),BW=600,BD=400;
  tRect(scene,0,-20,-30,BW+30,BD+60,'shadow');
  const base=grp(scene,{kb:K,id:'board',tip:kbOf(K).title});
  box(base,{x:0,y:0,z:0,w:BW,d:BD,h:8,mat:'pcb'});
  const part=(kb,id,tip,b,extra)=>{const g=grp(scene,{kb,id:'c:'+id,tip});box(g,b);if(extra)extra(g);return g};
  const sink=(g,x,y,w,d,z,n2)=>{for(let i=0;i<n2;i++)box(g,{x:x+i*(w/n2),y,z,w:w/n2*.45,d,h:22,mat:'sink'})};
  // 连接器
  part('conn','conn',L('背板连接器','Backplane connector'),{x:50,y:0,z:8,w:500,d:20,h:40,mat:'conn'});
  if(T==='LPU'&&DEV==='router'){
    line3(scene,[[155,250,8.5],[155,175,8.5],[180,175,8.5]],'trace');line3(scene,[[445,250,8.5],[445,200,8.5],[250,170,8.5]],'trace');
    line3(scene,[[270,120,8.5],[300,125,8.5]],'trace');line3(scene,[[345,90,8.5],[345,20,8.5]],'trace');line3(scene,[[440,90,8.5],[270,100,8.5]],'trace c');line3(scene,[[475,140,8.5],[475,120,8.5]],'trace c');
    part('dcdc','dcdc',L('板载电源','On-board power'),{x:30,y:50,z:8,w:60,d:60,h:16,mat:'chip'});
    part('lcpu','lcpu',L('接口板 CPU','Line card CPU'),{x:440,y:60,z:8,w:70,d:58,h:8,mat:'chip'});
    part('tcam','tcam',L('表项存储 TCAM','Table memory TCAM'),{x:420,y:140,z:8,w:110,d:40,h:6,mat:'chip'});
    part('np','np',L('网络处理器 NP','Network processor NP'),{x:150,y:70,z:8,w:120,d:100,h:10,mat:'chip'},g=>sink(g,152,74,118,92,18,7));
    part('tm','tm',L('流量管理芯片 TM','Traffic manager TM'),{x:300,y:90,z:8,w:90,d:70,h:10,mat:'chip'});
    PICS.forEach(pc=>{const x=pc.p?320:30;const g=part(pc.kb,'pic'+pc.p,L(`${pc.p} 号子卡 · ${pc.name}`,`Subcard ${pc.p} · ${pc.en}`),{x,y:250,z:8,w:250,d:150,h:26,mat:'sub'});g.dataset.go=`sub:${n}:${pc.p}`;
      tText(g,34.1,x+14,280,L(`子卡 ${pc.p}`,`Subcard ${pc.p}`),'ink-cn',14);tText(g,34.1,x+14,300,L(pc.name,pc.en),'ink-cn',10)});
  }else if(T==='LPU'){
    line3(scene,[[210,170,8.5],[210,290,8.5]],'trace');line3(scene,[[270,120,8.5],[420,150,8.5]],'trace');line3(scene,[[440,90,8.5],[270,100,8.5]],'trace c');line3(scene,[[210,70,8.5],[210,20,8.5]],'trace');
    part('dcdc','dcdc',L('板载电源','On-board power'),{x:30,y:50,z:8,w:60,d:60,h:16,mat:'chip'});
    part(DEV==='switch'?'swfwd':'np','fwd',DEV==='switch'?L('转发芯片','Forwarding chip'):L('网络处理器 NP','Network processor NP'),{x:150,y:70,z:8,w:120,d:100,h:10,mat:'chip'},g=>sink(g,152,74,118,92,18,7));
    part('tcam','tcam',L('表项存储','Table memory'),{x:420,y:140,z:8,w:110,d:40,h:6,mat:'chip'});
    part('lcpu','lcpu',L('接口板 CPU','Line card CPU'),{x:440,y:60,z:8,w:70,d:58,h:8,mat:'chip'});
    [70,330].forEach((x,i)=>part('phy','phy'+i,L('PHY / MAC 芯片','PHY / MAC chip'),{x,y:290,z:8,w:180,d:60,h:8,mat:'chip'}));
  }else if(T==='SPU'){
    line3(scene,[[200,200,8.5],[200,20,8.5]],'trace');line3(scene,[[400,200,8.5],[400,20,8.5]],'trace');
    part('dcdc','dcdc',L('板载电源','On-board power'),{x:30,y:50,z:8,w:60,d:60,h:16,mat:'chip'});
    [130,330].forEach((x,i)=>part('spucpu','cpu'+i,L('多核处理器','Multi-core CPU'),{x,y:80,z:8,w:140,d:120,h:10,mat:'chip'},g=>sink(g,x+2,84,136,112,18,8)));
    for(let i=0;i<4;i++)part('spumem','mem'+i,L('大容量内存','Memory'),{x:130+i*24,y:240,z:8,w:12,d:150,h:28,mat:'chip'});
    for(let i=0;i<4;i++)part('spumem','mem'+(i+4),L('大容量内存','Memory'),{x:330+i*24,y:240,z:8,w:12,d:150,h:28,mat:'chip'});
  }else if(T==='CMU'){
    part('dcdc','dcdc',L('板载电源','On-board power'),{x:30,y:50,z:8,w:60,d:60,h:16,mat:'chip'});
    part('cmu','cmu',L('监控芯片','Monitoring chip'),{x:240,y:120,z:8,w:120,d:100,h:10,mat:'chip'});
    line3(scene,[[300,120,8.5],[300,20,8.5]],'trace');
  }else if(T==='MPU'){
    line3(scene,[[220,200,8.5],[220,20,8.5]],'trace');line3(scene,[[300,140,8.5],[340,140,8.5]],'trace');
    part('dcdc','dcdc',L('板载电源','On-board power'),{x:30,y:50,z:8,w:60,d:60,h:16,mat:'chip'});
    part('cpu','mpu-cpu',L('主控 CPU','Main CPU'),{x:150,y:80,z:8,w:140,d:120,h:10,mat:'chip'},g=>sink(g,152,84,136,112,18,8));
    scene.lastChild.dataset.kb='MPU';
    for(let i=0;i<4;i++)part('mem','mem'+i,L('内存 DDR','DDR memory'),{x:340+i*22,y:60,z:8,w:10,d:170,h:28,mat:'chip'});
    part('flash','flash',L('存储器 Flash/SSD','Flash / SSD storage'),{x:460,y:80,z:8,w:90,d:50,h:8,mat:'chip'});
    part('clock','clock',L('时钟模块','Clock module'),{x:460,y:160,z:8,w:90,d:60,h:12,mat:'sub'});
    part('mgmt','mgmtblk',L('管理接口','Management ports'),{x:60,y:300,z:8,w:300,d:100,h:20,mat:'cage'});
  }else{
    part('dcdc','dcdc',L('板载电源','On-board power'),{x:30,y:50,z:8,w:60,d:60,h:16,mat:'chip'});
    [120,330].forEach((x,i)=>part('swchip','sw'+i,L('交换芯片','Switch fabric chip'),{x,y:120,z:8,w:150,d:140,h:10,mat:'chip'},g=>sink(g,x+2,124,146,132,18,8)));
    line3(scene,[[195,120,8.5],[195,20,8.5]],'trace');line3(scene,[[405,120,8.5],[405,20,8.5]],'trace');
  }
  // 前面板
  const Y=BD+12,pn=grp(scene,{kb:K,id:'panel',tip:L(`${T} 前面板`,`${T} front panel`)});
  box(pn,{x:0,y:BD,z:0,w:BW,d:12,h:80,mat:'panel'});
  fRect(pn,Y,6,20,18,60,'handle');fRect(pn,Y,BW-18,20,BW-6,60,'handle');
  fDot(pn,Y,30,64,3,'led on blink');fDot(pn,Y,30,48,3,'led');fText(pn,Y,40,22,String(n),'ink-d',12);
  if(T==='LPU'&&DEV==='router'){
    fRect(pn,Y,30,10,282,72,'win');fRect(pn,Y,318,10,572,72,'win');
    for(let k=0;k<8;k++){const name=portIf(n,0,k),x=44+k*29;const pg=grp(scene,{kb:'port',id:'p:'+name,go:'port:'+name,tip:name});fRect(pg,Y+.2,x,26,x+22,44,'hole');fDot(pg,Y+.2,x+11,56,2.4,phyUp(IF[name])?'led on':'led');fText(pg,Y+.2,x+11,16,String(k),'ink-d',8,'middle')}
    for(let k=0;k<2;k++){const name=portIf(n,1,k),x=336+k*118;const pg=grp(scene,{kb:'port',id:'p:'+name,go:'port:'+name,tip:name});fRect(pg,Y+.2,x,22,x+100,52,'hole');fDot(pg,Y+.2,x+50,62,2.6,phyUp(IF[name])?'led on':'led');fText(pg,Y+.2,x+50,14,String(k),'ink-d',8,'middle')}
  }else if(T==='LPU'){
    const pg=grp(scene,{kb:DEV==='switch'?'swport':'xport',id:'fports',tip:DEV==='switch'?L('GE 电口（示意）','GE copper ports (illustrative)'):L('100GE / 10GE 光口（示意）','100GE / 10GE optical ports (illustrative)')});fRect(pg,Y,50,8,BW-30,74,'win');
    if(DEV==='switch'){for(let k=0;k<24;k++)for(let r=0;r<2;r++)fRect(pg,Y+.2,62+k*21,16+r*28,76+k*21,32+r*28,'hole')}
    else{for(let k=0;k<2;k++)fRect(pg,Y+.2,62+k*112,22,162+k*112,54,'hole');for(let k=0;k<8;k++)fRect(pg,Y+.2,300+k*32,28,322+k*32,48,'hole')}
  }else if(T==='MPU'){
    const m=grp(scene,{kb:'mgmt',id:'mgmt',tip:L('Console / 管理网口 / USB','Console / MGMT ETH / USB')});
    [[90,'CONSOLE'],[170,'MGMT ETH'],[250,'USB']].forEach(([x,t])=>{fRect(m,Y+.2,x,28,x+50,58,'hole');fText(m,Y+.2,x+25,18,t,'ink-d',8,'middle')});
    fText(pn,Y+.2,330,40,s.role==='主用'?'ACTIVE ●':'STANDBY','ink-d',11);
  }else{for(let j=0;j<20;j++)fRect(pn,Y,120+j*22,20,128+j*22,60,'grille')}
}

/* ---------- 子卡 ---------- */
function drawSub({n,p}){
  const pc=PICS[p],SW=520,SD=300;
  tRect(scene,0,-20,-30,SW+30,SD+120,'shadow');
  const base=grp(scene,{kb:pc.kb,id:'pic',tip:L(pc.name,pc.en)});box(base,{x:0,y:0,z:0,w:SW,d:SD,h:6,mat:'sub'});
  const c=grp(scene,{kb:'conn',id:'c:pconn',tip:L('子卡连接器（插到接口板上）','Subcard connector (plugs into the line card)')});box(c,{x:120,y:0,z:6,w:280,d:16,h:26,mat:'conn'});
  const ph=grp(scene,{kb:'phy',id:'c:phy',tip:L('PHY / MAC 芯片','PHY / MAC chip')});box(ph,{x:200,y:70,z:6,w:120,d:80,h:10,mat:'chip'});
  line3(scene,[[260,70,6.5],[260,22,6.5]],'trace');
  const ports=[];for(let k=0;k<pc.count;k++){const w=p?160:46,gap=p?60:12,x=p?70+k*(w+gap):20+k*(w+gap);ports.push({k,x,w,name:portIf(n,p,k)})}
  ports.forEach(o=>{line3(scene,[[o.x+o.w/2,210,6.5],[260,150,6.5]],'trace')});
  ports.forEach(o=>{const g=grp(scene,{kb:'port',id:'p:'+o.name+':cage',go:'port:'+o.name,tip:o.name});box(g,{x:o.x,y:210,z:6,w:o.w,d:90,h:p?36:22,mat:'cage'})});
  const Y=SD+10,pn=grp(scene,{kb:pc.kb,id:'ppanel',tip:L('子卡面板','Subcard panel')});box(pn,{x:0,y:SD,z:0,w:SW,d:10,h:84,mat:'panel'});
  ports.forEach(o=>{const i=IF[o.name];const g=grp(scene,{kb:'port',id:'p:'+o.name,go:'port:'+o.name,tip:`${o.name} · ${phyUp(i)?'up':'down'}`});
    const zt=p?48:34,zb=p?10:12;fRect(g,Y+.2,o.x,zb,o.x+o.w,zt,'hole');fDot(g,Y+.2,o.x+o.w/2,zt+10,2.8,phyUp(i)?'led on':'led');fText(g,Y+.2,o.x+o.w/2,zt+26,String(o.k),'ink-d',10,'middle')});
  ports.filter(o=>IF[o.name].cable).forEach(o=>{
    const zb=(p?10:12)+3,zt=(p?48:34)-3,ox=o.x+6,ow=o.w-12;
    const g=grp(scene,{kb:'optic',id:'opt:'+o.name,tip:L(`${pc.kind==='ge'?'SFP':'QSFP28'} 光模块`,`${pc.kind==='ge'?'SFP':'QSFP28'} optical module`)});box(g,{x:ox,y:Y,z:zb,w:ow,d:46,h:zt-zb,mat:'optic'});
    fRect(g,Y+46.2,ox+ow*.3,zb+2,ox+ow*.7,zb+6,'tab-blue');
    const f=grp(scene,{kb:'fiber',id:'fib:'+o.name,tip:L('光纤（LC 接头）','Fiber (LC connector)')});const cx=ox+ow/2,cz=(zb+zt)/2;
    line3(f,[[cx-4,Y+46,cz],[cx-4,Y+90,cz-6],[cx-4,Y+140,-30],[cx-4,Y+200,-70]],'fiber');line3(f,[[cx+4,Y+46,cz],[cx+4,Y+90,cz-6],[cx+4,Y+140,-30],[cx+4,Y+200,-70]],'fiber');
  });
}

/* ---------- 接口（2D） ---------- */
function drawPort({name}){
  const i=IF[name],g=scene;const phys=i.kind==='phy'?i:IF[i.parent]||i;const pname=phys.name;
  const T=(x,y,s,cls,anchor)=>{const t=el('text',{x,y,class:cls,'text-anchor':anchor||'start'},g);t.textContent=s;return t};
  // 命名解码
  const m=pname.match(/^([A-Za-z-]+|100GE)(\d+)\/(\d+)\/(\d+)$/)||[pname,pname,'','',''];
  const segs=[[m[1],L('接口类型','type')],[m[2],L('槽位号','slot')],['/',''],[m[3],L('子卡号','subcard')],['/',''],[m[4],L('端口号','port')]];
  const nameG=grp(g,{kb:'ifname',id:'ifname',tip:L('接口命名规则','Interface naming')});
  el('rect',{x:0,y:0,width:900,height:132,rx:12,class:'d-box'},nameG);
  T(20,28,L('接口名称怎么读','How to read an interface name'),'d-s');
  let x=20,ci=0;segs.forEach(([s,cap])=>{const t=T(x,82,s,'d-big '+(cap?'seg'+(ci):''));if(!cap)t.setAttribute('fill','var(--muted)');const w=t.getComputedTextLength()||s.length*20;
    if(cap){el('path',{d:`M${x} 94 v8 h${w} v-8`,class:'d-line'},nameG);T(x+w/2,120,cap,'d-s','middle');ci++}x+=w+4});
  T(x+24,70,L(`→ ${phys.slot??'-'} 号槽，${phys.pic??'-'} 号子卡，第 ${phys.port??'-'} 个口`,`→ slot ${phys.slot??'-'}, subcard ${phys.pic??'-'}, port ${phys.port??'-'}`),'d-t');
  T(x+24,94,L('点左侧面包屑可以回到对应的板卡','Use the breadcrumbs at top left to go back to the board'),'d-s');
  // 物理部分
  const ph=el('g',{transform:'translate(0,160)'},g);
  el('rect',{x:0,y:0,width:400,height:300,rx:12,class:'d-box'},ph);T(20,28,L('物理层：端口 + 光模块 + 光纤','Physical layer: port + optical module + fiber'),'d-s').parentNode===ph||0;
  ph.appendChild(g.lastChild);
  const pnl=grp(ph,{kb:'port',id:'d-port',tip:L('物理端口','Physical port')});el('rect',{x:60,y:60,width:24,height:200,class:'d-panel'},pnl);el('rect',{x:84,y:120,width:110,height:70,class:'d-cage'},pnl);el('rect',{x:30,y:126,width:54,height:58,class:'hole'},pnl);
  el('text',{x:72,y:282,class:'d-s','text-anchor':'middle'},pnl).textContent=L('面板 / 端口','Panel / port');
  if(phys.cable){const op=grp(ph,{kb:'optic',id:'d-opt',tip:L('光模块','Optical module')});el('rect',{x:-10,y:130,width:170,height:50,rx:4,class:'d-opt'},op);el('rect',{x:-24,y:140,width:16,height:30,class:'tab-blue'},op);
    el('text',{x:140,y:215,class:'d-s','text-anchor':'middle'},op).textContent=L(`${phys.optic} 光模块`,`${phys.optic} module`);
    const fb=grp(ph,{kb:'fiber',id:'d-fib',tip:L('光纤','Fiber')});el('path',{d:'M-24 150 C -80 150 -60 260 -140 270',class:'fiber'},fb);el('path',{d:'M-24 160 C -90 160 -70 270 -150 280',class:'fiber'},fb);
    el('text',{x:-130,y:250,class:'d-s','text-anchor':'middle'},fb).textContent=L('光纤','Fiber');
  }else{el('text',{x:-40,y:160,class:'d-s','text-anchor':'middle'},ph).textContent=L('未接光纤','No fiber')}
  const st=phyUp(phys);el('circle',{cx:240,cy:155,r:7,class:st?'st-up':'st-down'},ph);el('text',{x:256,y:160,class:'d-t'},ph).textContent=`PHY ${phys.kind==='phy'&&!phys.admin?'*down':st?'up':'down'}`;
  el('text',{x:226,y:190,class:'d-s'},ph).textContent=`${phys.speed||''} · ${phys.cable?L('光信号正常','light OK'):L('无光','no light')}`;
  // 逻辑层次
  const lg=el('g',{transform:'translate(440,160)'},g);
  const layer=(y,kb,id,title,sub,ok,cls='')=>{const b=grp(lg,{kb,id,tip:title});el('rect',{x:0,y,width:460,height:58,rx:10,class:'d-box '+cls},b);el('text',{x:16,y:y+24,class:'d-t'},b).textContent=title;el('text',{x:16,y:y+44,class:'d-m'},b).textContent=sub;
    if(ok!=null){el('circle',{cx:438,cy:y+29,r:7,class:ok?'st-up':'st-down'},b)}return b};
  layer(0,'physif','L-phy',L('物理接口 ','Physical interface ')+pname,`PHY ${st?'up':'down'} · ${phys.speed||''}`,st,'l1');
  layer(72,'mac','L-mac',L('数据链路层 · 以太网','Data link layer · Ethernet'),`MAC ${macOf(pname)} · MTU 1500`,st);
  layer(144,'l2l3','L-ip',L('网络层 · IP','Network layer · IP'),phys.ip?`${phys.ip}/${phys.len} · Protocol ${protoUp(phys)?'up':'down'}`:L('未配置 IP · Protocol down','No IP · Protocol down'),protoUp(phys));
  [36,108].forEach(y=>el('path',{d:`M230 ${y+22} v14`,class:'d-arrow'},lg));
  const subs=Object.values(IF).filter(s=>s.parent===pname);
  let sy=230;el('text',{x:0,y:sy,class:'d-s'},lg).textContent=subs.length?L('子接口（按 VLAN 拆分出的逻辑接口）','Sub-interfaces (logical interfaces split by VLAN)'):L('还没有子接口，可在命令行里创建','No sub-interfaces yet — create one in the CLI');
  subs.forEach((s,idx)=>{const b=grp(lg,{kb:'subif',id:'sub:'+s.name,go:'port:'+s.name,tip:s.name});const y=sy+12+idx*50;el('rect',{x:0,y,width:340,height:40,rx:8,class:'d-box'+(s.name===name?' l1':'')},b);
    el('text',{x:12,y:y+25,class:'d-m'},b).textContent=`${s.name.replace(/^GigabitEthernet/,'GE')}  VLAN ${s.vid??'-'}  ${s.ip?s.ip+'/'+s.len:''}`;el('circle',{cx:326,cy:y+20,r:6,class:protoUp(s)?'st-up':'st-down'},b);
    const v=grp(lg,{kb:'vpnpre',id:'vpn'+idx,tip:L('绑定 VPN 实例（L3VPN 课程）','Bind a VPN instance (L3VPN lesson)')});el('rect',{x:352,y,width:108,height:40,rx:8,class:'d-box ghost'},v);el('text',{x:406,y:y+25,class:'d-s','text-anchor':'middle'},v).textContent=L('→ VPN 实例','→ VPN instance');});
  // 逻辑接口
  const by=Math.max(500,160+sy+20+subs.length*50);const lo=el('g',{transform:`translate(0,${by})`},g);
  el('text',{x:0,y:0,class:'d-s'},lo).textContent=L('逻辑接口：不对应任何物理端口，由软件创建','Logical interfaces: no physical port behind them, created in software');
  [['loopback','LoopBack0',IF.LoopBack0?.ip?'1.1.1.1/32':''],['trunk','Eth-Trunk1',L('聚合 2 条链路','bundles 2 links')],['tunnel','Tunnel1',L('隧道（后续课程）','tunnel (later lesson)')],['null0','NULL0',L('黑洞接口','black hole')]].forEach(([kb,t,s],idx)=>{
    const b=grp(lo,{kb,id:'lg:'+kb,tip:t});const x=idx*228;el('rect',{x,y:14,width:212,height:58,rx:10,class:'d-box'},b);el('text',{x:x+14,y:38,class:'d-m'},b).textContent=t;el('text',{x:x+14,y:58,class:'d-s'},b).textContent=s});
}

const DEMOS={
  router:[{id:'route',zh:'IP 寻址与路由',en:'IP & routing',kb:'rtable',lesson:'route'}],
  switch:[{id:'mac',zh:'MAC 表与 VLAN',en:'MAC table & VLAN',kb:'mactable',lesson:'swmac'},{id:'trunk',zh:'Trunk 口',en:'Trunk ports',kb:'trunkport',lesson:'swtrunk'}],
  fw:[{id:'policy',zh:'安全策略与源 NAT',en:'Policy & source NAT',kb:'zone',lesson:'fwpolicy'},{id:'natsrv',zh:'NAT Server',en:'NAT Server',kb:'natserver',lesson:'fwnatsrv'},{id:'ipsec',zh:'IPsec VPN',en:'IPsec VPN',kb:'ipsec',lesson:'fwipsec'}]};
const demos=()=>MOD==='m2'?M2.filter(l=>l.lesson&&LESSONS[l.lesson]):(DEMOS[DEV]||[]),demoOf=v=>demos().find(d=>d.id===v.d)||demos()[0];
/* 原理演示都写成课程数据（demo.lesson，js/lessons/*.js），由 Engine 画和播（spec 002） */
let keepStep=null;
function drawTopo(v){const d=demoOf(v);keepStep=Engine.on()&&Engine.lessonId===d.lesson?[Engine.flow(),Engine.cur()]:null;Engine.mount(d.lesson);Engine.lessonId=d.lesson}
function topoFlows(){const d=demoOf(view);return (LESSONS[d.lesson]?.flows||[]).map(f=>({name:L(f.t[0],f.t[1]),color:DATA}))}
const demosEl=document.getElementById('demos');
function demoBar(){demosEl.innerHTML='';demosEl.hidden=MOD==='m2'||view.k!=='topo'||demos().length<2;if(demosEl.hidden)return;demos().forEach(d=>{const b=document.createElement('button');b.textContent=L(d.zh,d.en);b.setAttribute('aria-pressed',String(d.id===view.d));b.onclick=()=>{sel=null;go({k:'topo',d:d.id})};demosEl.appendChild(b)})}

/* ============ 引线标注（解剖图谱等风格显示） ============ */
const CALLOUTS={
  xLPU:()=>[['c:fwd'],['c:tcam'],['c:lcpu'],['c:phy0'],['c:conn'],['c:dcdc'],['fports']],
  SPU:()=>[['c:cpu0'],['c:cpu1'],['c:mem0'],['c:mem4'],['c:conn'],['c:dcdc']],
  CMU:()=>[['c:cmu'],['c:conn'],['c:dcdc']],
  chassis:()=>[['chassis',L('机框','Chassis')],['fan'],['slot:1'],['slot:5'],['slot:6',L('主控板（备用）','MPU (standby)')],['slot:7'],['slot:10'],['pwr0']],
  LPU:()=>[['c:np'],['c:tm'],['c:tcam'],['c:lcpu'],['c:conn'],['c:dcdc'],['c:pic0',L('子卡 0 · 8×GE','Subcard 0 · 8×GE')],['c:pic1',L('子卡 1 · 2×100GE','Subcard 1 · 2×100GE')],['panel',L('前面板','Front panel')]],
  MPU:()=>[['c:mpu-cpu',L('主控 CPU','Main CPU')],['c:mem0'],['c:flash'],['c:clock'],['c:conn'],['c:dcdc'],['mgmt']],
  SFU:()=>[['c:sw0'],['c:sw1'],['c:conn'],['c:dcdc'],['panel',L('前面板','Front panel')]],
  sub:v=>{const LL=[['c:phy'],['c:pconn',L('子卡连接器','Subcard connector')],['ppanel',L('子卡面板','Subcard panel')]];const c=Object.values(IF).find(i=>i.slot===v.n&&i.pic===v.p&&i.cable);if(c)LL.push(['opt:'+c.name],['fib:'+c.name]);LL.push([`p:${portIf(v.n,v.p,PICS[v.p].count-1)}:cage`,L('端口笼子','Port cage')]);return LL}};
const CIRC='①②③④⑤⑥⑦⑧⑨⑩';
function drawCallouts(v){const bs=v.k==='board'&&slotOf(v.n);const key=v.k==='chassis'?'chassis':bs?(bs.type==='LPU'&&DEV!=='router'?'xLPU':bs.type):v.k==='sub'?'sub':null;if(!key||!CALLOUTS[key])return;
  const sb=scene.getBBox(),cx=sb.x+sb.width/2,g=el('g',{class:'callouts'},scene);
  const items=CALLOUTS[key](v).map(([id,lab])=>{const e=scene.querySelector(`[data-id="${CSS.escape(id)}"]`);if(!e)return null;const b=e.getBBox();const k=KB[e.dataset.kb]||{};
    return {id,ax:b.x+b.width/2,ay:b.y+b.height/2,kb:e.dataset.kb,lab:lab||(LANG==='en'?(KB_EN[e.dataset.kb]||{}).title:k.title)||id,en:(LANG==='en'?k.title:k.en)||''}}).filter(Boolean);
  const gap=Math.max(36,sb.height/11);let num=0;
  [['L',items.filter(i=>i.ax<cx)],['R',items.filter(i=>i.ax>=cx)]].forEach(([side,arr])=>{arr.sort((a,b)=>a.ay-b.ay);let prev=-1e9;
    const x0=side==='L'?sb.x-sb.width*.12:sb.x+sb.width*1.12;
    arr.forEach(i=>{const y=Math.max(i.ay,prev+gap);prev=y;const n=CIRC[num++]||'•';
      const c=grp(g,{kb:i.kb,id:'co:'+i.id,tip:i.lab});const ex=side==='L'?x0+28:x0-28;
      el('path',{d:`M${i.ax} ${i.ay} L${ex} ${y} L${x0} ${y}`,class:'co-line'},c);el('circle',{cx:i.ax,cy:i.ay,r:3,class:'co-dot'},c);
      const t=el('text',{x:side==='L'?x0-6:x0+6,y:y+5,class:'co-t','text-anchor':side==='L'?'end':'start'},c);t.textContent=`${n} ${i.lab}`;
      if(i.en){const e2=el('text',{x:side==='L'?x0-6:x0+6,y:y+21,class:'co-e','text-anchor':side==='L'?'end':'start'},c);e2.textContent=i.en}})})}

/* ============ 适配视图 / 缩放平移 ============ */
let vt={k:1,x:0,y:0};const applyVT=()=>{vp.setAttribute('transform',`translate(${vt.x},${vt.y}) scale(${vt.k})`);if(Engine.ext())Engine.rescale()};
function fitView(){vt={k:1,x:0,y:0};applyVT();const b=scene.getBBox();const r=svg.getBoundingClientRect();if(!r.width||!r.height||!b.width)return;
  /* 给左上角的按钮区和底部字幕留出位置，让图形落在空白区域里 */
  const ov=document.querySelector('.ovl').getBoundingClientRect(),narrow=r.width<600;
  const top=Math.min(r.height*.45,Math.max(0,ov.bottom-r.top)+14),bot=Engine.on()?12:44,side=narrow?14:58,left=narrow?14:Engine.on()?18:side;
  const aw=r.width-side-left,ah=Math.max(80,r.height-top-bot),k=Math.min(aw/b.width,ah/b.height);
  const x0=b.x-left/k-(aw/k-b.width)/2,y0=b.y-top/k-(ah/k-b.height)/2;
  svg.setAttribute('viewBox',`${x0} ${y0} ${r.width/k} ${r.height/k}`)}
function svgPt(cx,cy){const p=svg.createSVGPoint();p.x=cx;p.y=cy;return p.matrixTransform(svg.getScreenCTM().inverse())}
function zoomAt(f,cx,cy){const p=svgPt(cx,cy);const k=Math.min(8,Math.max(.4,vt.k*f));f=k/vt.k;vt.x=p.x-(p.x-vt.x)*f;vt.y=p.y-(p.y-vt.y)*f;vt.k=k;applyVT()}
svg.addEventListener('wheel',e=>{e.preventDefault();zoomAt(Math.exp(-e.deltaY*.0015),e.clientX,e.clientY)},{passive:false});
const ptrs=new Map();let moved=0,last=null,pinch=null;
svg.addEventListener('pointerdown',e=>{svg.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});moved=0;last=svgPt(e.clientX,e.clientY);
  if(ptrs.size===2){const [a,b]=[...ptrs.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y)}}svg.classList.add('grabbing')});
svg.addEventListener('pointermove',e=>{
  if(!ptrs.has(e.pointerId)){hoverTip(e);return}
  const prev=ptrs.get(e.pointerId);moved+=Math.abs(e.clientX-prev.x)+Math.abs(e.clientY-prev.y);ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(ptrs.size===2&&pinch){const [a,b]=[...ptrs.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);zoomAt(d/pinch.d,(a.x+b.x)/2,(a.y+b.y)/2);pinch.d=d;return}
  const p=svgPt(e.clientX,e.clientY);vt.x+=p.x-last.x;vt.y+=p.y-last.y;applyVT();last=svgPt(e.clientX,e.clientY)});
const endPtr=e=>{ptrs.delete(e.pointerId);if(ptrs.size<2)pinch=null;if(!ptrs.size)svg.classList.remove('grabbing');else{const v=[...ptrs.values()][0];last=svgPt(v.x,v.y)}};
svg.addEventListener('pointerup',e=>{const single=ptrs.size===1&&!pinch;endPtr(e);if(single&&e.button===0)onPick(e)});svg.addEventListener('pointercancel',endPtr);
const tip=document.getElementById('tip'),stage=document.getElementById('stage');
function hoverTip(e){const t=e.target.closest&&e.target.closest('[data-tip]');if(!t){tip.hidden=true;return}const r=stage.getBoundingClientRect();tip.textContent=t.dataset.tip;tip.hidden=false;
  let x=e.clientX-r.left,y=e.clientY-r.top;if(x>r.width-200)x-=200;tip.style.left=x+'px';tip.style.top=y+'px'}
svg.addEventListener('pointerleave',()=>tip.hidden=true);
function onPick(e){if(moved>6)return;const hit=document.elementFromPoint(e.clientX,e.clientY);const t=hit&&hit.closest?hit.closest('[data-kb]'):null;
  scene.querySelectorAll('.sel').forEach(n=>n.classList.remove('sel'));
  if(hit&&hit.closest&&hit.closest('.e-pkt')){Cards.ping('card-pkt');return}
  if(!t){sel=null;if(Engine.on()){Engine.pick(null);Engine.notes();return}const [k,a]=viewKB(view);showInfo(k,a);return}
  if(t.dataset.go){const [kind,a,b]=t.dataset.go.split(':');const parts=t.dataset.go.slice(kind.length+1);sel=null;
    if(kind==='board'){const g=t;const v=P(0,140,0);g.style.transform=`translate(${v[0]}px,${v[1]}px)`;setTimeout(()=>go({k:'board',n:+a}),260);showInfo(t.dataset.kb);return}
    if(kind==='lesson'){go({k:'topo',d:a});return}
    if(kind==='sub'){go({k:'sub',n:+a,p:+b});return}
    if(kind==='port'){go({k:'port',name:parts});return}}
  if(Engine.on()){const nd=t.closest('.e-nd');Engine.pick(nd?nd.dataset.id.replace(/^n:/,''):null)}
  sel=t.dataset.id;t.classList.add('sel');showInfo(t.dataset.kb);
  {const ci=document.getElementById('card-info');if(ci&&ci.classList.contains('folded'))Cards.fold(ci,false)}}
document.getElementById('zin').onclick=()=>{const r=svg.getBoundingClientRect();zoomAt(1.3,r.left+r.width/2,r.top+r.height/2)};
document.getElementById('zout').onclick=()=>{const r=svg.getBoundingClientRect();zoomAt(1/1.3,r.left+r.width/2,r.top+r.height/2)};
document.getElementById('zfit').onclick=fitView;
document.getElementById('xray').onclick=e=>{xray=!xray;e.currentTarget.classList.toggle('on',xray);scene.classList.toggle('xray',xray);if(xray)showInfo('backplane')};
window.addEventListener('resize',()=>{clearTimeout(window._rz);window._rz=setTimeout(()=>{if(Engine.on())Engine.redraw();fitView()},150)});

/* ============ 讲解面板 ============ */
const paneInfo=document.getElementById('pane-info');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let infoKey=null;
function showInfo(key,arg){infoKey=[key,arg];markSeen(key==='iface'?'physif':key);const k=key==='iface'?ifKB(arg):kbOf(key);if(!k)return;
  let h=(Engine.on()?`<button class="btn back" id="backstep">${L('← 回到本步讲解','← Back to this step')}</button>`:'')+`<div class="eyebrow">${esc(k.tag)}</div><h2>${esc(k.title)}</h2><div class="en">${esc(k.en)}</div><p class="sum">${esc(k.sum)}</p>`;
  if(k.sec)h+=k.sec.map(x=>`<h3>${esc(x.h)}</h3>${x.p.map(t=>`<p class="para">${esc(t)}</p>`).join('')}`).join('');
  if(k.proto)h+=`<h3>${k.protoH?L(...k.protoH):L('常见协议','Common protocols')}</h3><ul class="proto">${k.proto.map(([n,d])=>`<li><b>${esc(n)}</b>${L('：',': ')}${esc(d)}</li>`).join('')}</ul>`;
  if(k.rows)h+=`<dl class="kv">${k.rows.map(([a,b])=>`<dt>${esc(a)}</dt><dd>${b}</dd>`).join('')}</dl>`;
  if(k.pts&&k.pts.length)h+=`<h3>${L('要点','Key points')}</h3><ul>${k.pts.map(p=>`<li>${esc(p)}</li>`).join('')}</ul>`;
  if(k.cfg)h+=`<div class="cfgbar"><h3>${L('配置示例','Config example')}</h3>${k.run===false?'':`<button class="btn" id="runcfg">${L('在命令行中运行','Run in CLI')}</button>`}</div><pre class="cfg">${k.cfg.map(esc).join('\n')}</pre>${k.note?`<div class="note">${esc(k.note)}</div>`:''}`;
  else if(k.note)h+=`<div class="note">${esc(k.note)}</div>`;
  if(k.links)h+=`<h3>${L('相关概念','Related')}</h3><div class="chips">${k.links.map(([a,b])=>`<button data-k="${a}">${esc(b)}</button>`).join('')}</div>`;
  if(k.drill)h+=`<div class="note" style="margin-top:14px">↖ ${esc(k.drill)}</div>`;
  if(k.src)h+=`<h3>${L('参考资料','Sources')}</h3><ul class="src">${k.src.map(([t,u])=>`<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(L(t,SRC_EN[t]||t))}</a></li>`).join('')}</ul>`;
  h+=`<p class="disclaimer">${L('个人学习项目，非华为官方内容。参数参考华为公开资料；标注「通用原理示意」的部分讲的是行业通用原理，不代表某款设备的具体实现。','A personal learning project, not official Huawei content. Figures follow Huawei public documents; parts marked "generic principle" describe common industry principles, not how any specific device implements them.')}</p>`;
  paneInfo.innerHTML=h;
  const rb=document.getElementById('runcfg');if(rb)rb.onclick=()=>{Cards.cli(true);runLines(k.cfg)};
  paneInfo.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>showInfo(b.dataset.k));
  const bk=document.getElementById('backstep');if(bk)bk.onclick=()=>Engine.notes();
}
/* ============ 舞台卡片（spec 002）：讲解 / 报文 / 命令行，可收起；全部在舞台上，没有右侧面板 ============ */
const appEl=document.getElementById('app');
const Cards={
  fold(card,on){card.classList.toggle('folded',on);card.querySelector('.fold').setAttribute('aria-expanded',String(!on));card.querySelector('.fold').textContent=on?'▸':'▾';
    store.set('dc-fold-'+card.id,on?'1':'0');Cards.rows()},
  /* 右侧卡片都收起（或关掉）时，宽屏上右栏让出来给舞台；展开任何一张再缩回（spec 002 5.4） */
  rows(){const vis=[...document.querySelectorAll('#cards>.card')].filter(c=>!c.hidden);const min=vis.length>0&&vis.every(c=>c.classList.contains('folded'));
    if(appEl.classList.contains('cards-min')!==min){appEl.classList.toggle('cards-min',min);clearTimeout(Cards._t);Cards._t=setTimeout(()=>window.dispatchEvent(new Event('resize')),320)}},
  cli(on){const c=document.getElementById('card-cli');c.hidden=!on;document.getElementById('clibtn').setAttribute('aria-pressed',String(on));document.getElementById('clibtn').classList.toggle('on',on);store.set('dc-cli',on?'1':'0');
    c.classList.remove('folded');Cards.rows();if(on&&Engine.on())Engine.cliAuto()},
  title(){document.getElementById('ct-info').textContent=Engine.on()?L('讲解与表项','Notes & tables'):L('讲解','Explain');
    document.getElementById('ct-pkt').textContent=L('报文','Packet');document.getElementById('ct-cli').textContent=L('命令行','CLI');document.getElementById('cs-cli').textContent=L('教学模拟','Teaching simulation');
    document.getElementById('lcli-note').textContent=L('命令风格参考华为配置指南，输出为节选、教学模拟。命令行跟着当前步骤的路由器走；黄色按钮是这一步推荐的命令。','Commands follow the Huawei configuration guide style; output is an excerpt and a teaching simulation. The CLI follows the router of the current step; the highlighted button is the command suggested for this step.');
    Cards.rows()},
  ping(id){const c=document.getElementById(id);if(c.classList.contains('folded'))Cards.fold(c,false);c.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});c.classList.remove('ping');void c.offsetWidth;c.classList.add('ping')}};
document.getElementById('clibtn').onclick=()=>{const on=document.getElementById('card-cli').hidden;Cards.cli(on);if(on&&matchMedia('(min-width:861px)').matches)(Engine.on()?document.getElementById('lcmd'):cmd).focus()};

/* ============ 动画：报文流 ============ */
const DATA='var(--accent)',CTRL='var(--ctrl)';
/* 「结构」模式里的流程在机框图、单板图上播放（spec 002 第 2、3 批）：路由器机框 → rchassis，路由器接口板 → rboard(槽位号)，交换机、防火墙机框 → dchassis(设备) */
function extLesson(){if(DEV!=='router')return view.k==='chassis'?['dchassis',DEV]:null;if(view.k==='chassis')return ['rchassis'];if(view.k==='board'&&slotOf(view.n)?.type==='LPU')return ['rboard',view.n];return null}
function extFlows(x){const D0=LESSONS[x[0]];const LL=typeof D0==='function'?D0(x[1]):D0;return LL?LL.flows.map((f,i)=>({name:L(f.t[0],f.t[1]),color:i?CTRL:DATA})):[]}
function startFlow(i){if(Engine.on()){Engine.start(i);return}const x=extLesson();if(!x)return;
  if(view.k==='chassis')scene.classList.add('xray');Engine.mount(x[0],i,x[1]);Engine.lessonId=x[0];Engine.arg=x[1];Engine.start(i);Cards.title();Cards.rows();
  requestAnimationFrame(()=>{fitView();Engine.redraw()})}
Engine.onScene=()=>fitView();  // 切到场景不同的流程后重新适配视图
Engine.onClose=()=>{const v=view;Engine.unmount();Engine.lessonId=null;go(v)};
function currentFlows(){const x=extLesson();if(x)return extFlows(x);return view.k==='topo'?topoFlows():[]}
const flowsEl=document.getElementById('flows');
function flowButtons(){flowsEl.innerHTML='';currentFlows().forEach((f,i)=>{const b=document.createElement('button');b.innerHTML=`<span class="num" style="--fc:${f.color}">${i+1}</span><span class="nm">${esc(f.name)}</span>`;b.title=`${i+1}. ${f.name}`;b.setAttribute('aria-label',`${i+1}. ${f.name}`);b.onclick=()=>startFlow(i);flowsEl.appendChild(b)})}
/* 屏幕上 1 像素对应多少场景单位：外部场景（机框图、单板图）里的报文块、轨迹按它缩放，保持屏幕上大小不变（engine.js 用） */
function upx(){const vb=svg.viewBox.baseVal,r=svg.getBoundingClientRect();return (vb&&vb.width&&r.width?vb.width/r.width:1)/vt.k}

/* ============ 命令行 ============ */
const out=document.getElementById('out'),cmd=document.getElementById('cmd'),promptEl=document.getElementById('prompt');
let mode='user',curIf=null;const hist=[];let hi=0;
const prompt=()=>{const f=pending?'*':'~';return mode==='user'?`<${sysname}>`:mode==='sys'?`[${f}${sysname}]`:`[${f}${sysname}-${curIf}]`};
function stageCfg(){pending=true;promptEl.textContent=prompt()}
function commitCfg(){Object.keys(IF).forEach(k=>{if(!CIF[k])delete IF[k]});Object.entries(clone(CIF)).forEach(([k,v])=>IF[k]=v);sysname=csys;pending=false;refresh()}
function candDiff(){const LL=[];if(csys!==sysname)LL.push(`sysname ${csys}`,'#');Object.values(CIF).forEach(i=>{const a=ifCfg(i).join('\n'),b=IF[i.name]?ifCfg(IF[i.name]).join('\n'):null;if(a!==b){LL.push(...ifCfg(i),'#')}});return LL}
function print(s,cls){const span=document.createElement('span');if(cls)span.className=cls;span.textContent=s+'\n';out.appendChild(span);out.scrollTop=out.scrollHeight}
const len2mask=l=>{const m=l?(0xffffffff<<(32-l))>>>0:0;return [24,16,8,0].map(s=>(m>>>s)&255).join('.')};
function mask2len(m){if(/^\d+$/.test(m)){const n=+m;return n>=0&&n<=32?n:null}const p=m.split('.').map(Number);if(p.length!==4||p.some(v=>isNaN(v)||v<0||v>255))return null;const b=p.reduce((a,v)=>a*256+v,0).toString(2).padStart(32,'0');return /^1*0*$/.test(b)?b.indexOf('0')===-1?32:b.indexOf('0'):null}
const ipOk=s=>/^(\d{1,3})(\.\d{1,3}){3}$/.test(s)&&s.split('.').every(v=>+v<=255);
function normIf(s){s=s.replace(/\s+/g,'');const m=s.match(/^(gigabitethernet|gigabit|ge|g|100ge|loopback|loop|lo|null|eth-trunk)([\d/]+)(?:\.(\d+))?$/i);if(!m)return null;
  const t=m[1].toLowerCase();const type=/^(g|ge|gigabit|gigabitethernet)$/.test(t)?'GigabitEthernet':t==='100ge'?'100GE':/^lo/.test(t)?'LoopBack':t==='null'?'NULL':'Eth-Trunk';return type+m[2]+(m[3]?'.'+m[3]:'')}
const kw=(tok,word,min=1)=>tok&&tok.length>=min&&word.startsWith(tok.toLowerCase());
const pad=(s,n)=>String(s).padEnd(n);
function sortIfs(){const order={phy:0,sub:1,loop:2,null:3};return Object.values(IF).sort((a,b)=>(order[a.kind]-order[b.kind])||((a.slot||0)-(b.slot||0))||((a.pic||0)-(b.pic||0))||((a.port||0)-(b.port||0))||a.name.localeCompare(b.name,undefined,{numeric:true}))}
function ifCfg(i){const LL=[`interface ${i.name}`];if(i.desc)LL.push(` description ${i.desc}`);if(i.kind!=='phy'||!i.admin)if(!i.admin)LL.push(' shutdown');if(i.vid)LL.push(` dot1q termination vid ${i.vid}`);if(i.ip)LL.push(` ip address ${i.ip} ${len2mask(i.len)}`);return LL}
function exec(line){const raw=line.trim();print(prompt()+raw,'p');if(!raw)return;const t=raw.split(/\s+/),t0=t[0];
  const err=(m)=>print(m||`Error: Unrecognized command found at '^' position.  ${L('（演示版支持的命令可输入 ? 查看）','(type ? to see the commands this demo supports)')}`,'e');
  if(t0==='?'||t0==='help'){help();return}
  if(kw(t0,'display',3)){
    const a=t[1];
    if(kw(a,'device',3)){print(`${sysname}'s Device status:\nSlot   Type   Online    Register     Status   Role\n------------------------------------------------------`);SLOTS.forEach(s=>print(`${pad(s.n,7)}${pad(s.type||'-',7)}${pad(s.type?'Present':'Absent',10)}${pad(s.type?(s.role==='主用'?'NA':'Registered'):'-',13)}${pad(s.type?'Normal':'-',9)}${s.role==='主用'?'Master':s.role==='备用'?'Slave':s.type?'NA':'-'}`));['PWR1','PWR2','PWR3','PWR4','FAN'].forEach(p=>print(`${pad(p,7)}${pad(p==='FAN'?'FAN':'PWR',7)}${pad('Present',10)}${pad('Registered',13)}${pad('Normal',9)}NA`));return}
    if(kw(a,'version',1)){print(`Demo Router Software, Version 1.0 (${L('教学模拟','teaching simulation')})\n${sysname} uptime is 0 week, 0 day, 1 hour\nMPU(Master) 5 : uptime is 0 week, 0 day, 1 hour\nMPU(Slave)  6 : uptime is 0 week, 0 day, 1 hour`);return}
    if(kw(a,'interface',3)&&kw(t[2],'brief',1)){print('PHY: Physical\n*down: administratively down\nInterface                        PHY      Protocol');sortIfs().forEach(i=>print(`${pad(i.name,33)}${pad(i.admin?phyUp(i)?'up':'down':'*down',9)}${protoUp(i)?'up':'down'}`));return}
    if(kw(a,'ip',2)&&kw(t[2],'interface',3)&&kw(t[3],'brief',1)){print('*down: administratively down\nInterface                        IP Address/Mask      Physical   Protocol');sortIfs().filter(i=>i.ip||i.kind==='null').forEach(i=>print(`${pad(i.name,33)}${pad(i.ip?i.ip+'/'+i.len:'unassigned',21)}${pad(i.admin?phyUp(i)?'up':'down':'*down',11)}${protoUp(i)?'up':'down'}`));return}
    if(kw(a,'interface',3)&&t[2]){const n=normIf(t.slice(2).join(''));const i=IF[n];if(!i){err('Error: Wrong parameter found at \'^\' position.');return}
      print(`${n} current state : ${i.admin?phyUp(i)?'UP':'DOWN':'Administratively DOWN'}\nLine protocol current state : ${protoUp(i)?'UP':'DOWN'}\nDescription: ${i.desc||''}\nRoute Port,The Maximum Transmit Unit is 1500\nInternet Address is ${i.ip?i.ip+'/'+i.len:'not configured'}\nIP Sending Frames' Format is PKTFMT_ETHNT_2, Hardware address is ${macOf(i.parent||n)}${i.speed?`\nPort BW: ${i.speed.replace('bps','')}, Transceiver: ${i.cable?i.optic:'absent'}`:''}`);return}
    if(kw(a,'transceiver',2)){const n=normIf(t.slice(3).join(''));const i=IF[n];if(!i||i.kind!=='phy'){err('Error: Wrong parameter found at \'^\' position.');return}if(!i.cable){print(`${n} transceiver information:\nThe transceiver is absent.`);return}
      print(`${n} transceiver information:\n-------------------------------------------\n Transceiver Type      : ${i.optic==='SFP'?'1000_BASE_LX_SFP':'100GBASE_LR4_QSFP28'}\n Connector Type        : LC\n Wavelength(nm)        : ${i.optic==='SFP'?'1310':'1295/1300/1304/1309'}\n Transfer Distance(m)  : 10000(9um)\n Current Rx Power(dBm) : -5.62\n Current Tx Power(dBm) : -2.31\n Default Rx Power High Threshold(dBm) : 0.50\n Default Rx Power Low  Threshold(dBm) : -20.00`);return}
    if(kw(a,'this',2)){if(mode==='if')(IF[curIf]?ifCfg(IF[curIf]):[`interface ${curIf}`]).concat(['#','return']).forEach(l=>print(l));else if(mode==='sys')print(`#\n sysname ${sysname}\n#\nreturn`);else err();return}
    if(kw(a,'current-configuration',3)){print(`#\nsysname ${sysname}\n#`);sortIfs().filter(i=>i.ip||i.desc||!i.admin||i.kind!=='phy').forEach(i=>{ifCfg(i).forEach(l=>print(l));print('#')});print('return');return}
    if(kw(a,'configuration',3)&&kw(t[2],'candidate',2)){if(mode==='user'){err();return}const LL=candDiff();if(!LL.length)print(L('（教学模拟）当前没有未提交的配置。','(Teaching simulation) No uncommitted changes.'),'h');else{print('#');LL.forEach(l=>print(l));print('return')}return}
    err();return}
  if(kw(t0,'system-view',3)){if(mode==='user'){mode='sys';print('Enter system view, return user view with return command.','h')}return}
  if(kw(t0,'return',3)){mode='user';curIf=null;if(pending)print(L('提示（教学模拟）：还有未提交的配置，回到系统视图执行 commit 才会生效。','Note (teaching simulation): there are uncommitted changes. Go back to system view and run commit to apply them.'),'h');return}
  if(kw(t0,'quit',1)){if(mode==='if'){mode='sys';curIf=null}else if(mode==='sys')mode='user';return}
  if(mode==='user'){err();return}
  if(kw(t0,'commit',3)){if(pending){commitCfg();print(L('（教学模拟）配置已提交生效，左侧设备图已更新。','(Teaching simulation) Changes committed; the device view on the left is updated.'),'h')}return}
  if(kw(t0,'clear',2)&&kw(t[1],'configuration',3)&&kw(t[2],'candidate',2)){CIF=clone(IF);csys=sysname;pending=false;if(mode==='if'&&!CIF[curIf]){mode='sys';curIf=null}print(L('（教学模拟）未提交的配置已清除。','(Teaching simulation) Uncommitted changes cleared.'),'h');return}
  if(kw(t0,'sysname',3)&&mode==='sys'&&t[1]){csys=t[1].slice(0,30);stageCfg();return}
  if(kw(t0,'interface',3)){const n=normIf(t.slice(1).join(''));if(!n){err('Error: Wrong parameter found at \'^\' position.');return}
    if(!CIF[n]){const base=n.split('.')[0];if(n.includes('.')&&CIF[base]&&CIF[base].kind==='phy'){addIf(n,{kind:'sub',parent:base},CIF)}else if(/^LoopBack\d+$/.test(n)){addIf(n,{kind:'loop'},CIF)}else if(n.startsWith('Eth-Trunk')){err(L('Info: 演示版暂不支持 Eth-Trunk。','Info: The demo does not support Eth-Trunk yet.'));return}else{err(L(`Error: 接口 ${n} 不存在。本机接口板在 ${LPUS.join('、')} 号槽，GE 端口 0-7，100GE 端口 0-1。`,`Error: Interface ${n} does not exist. Line cards are in slots ${LPUS.join(', ')}; GE ports 0-7, 100GE ports 0-1.`));return}stageCfg()}
    mode='if';curIf=n;return}
  if(mode!=='if'){err();return}
  const i=CIF[curIf];const undo=kw(t0,'undo',2);const c=undo?t.slice(1):t;
  if(kw(c[0],'shutdown',4)){if(i.kind==='null'){err(L('Error: NULL 接口不支持该操作。','Error: This operation is not supported on the NULL interface.'));return}i.admin=undo;stageCfg();return}
  if(kw(c[0],'description',4)){i.desc=undo?'':c.slice(1).join(' ').slice(0,60);stageCfg();return}
  if(kw(c[0],'ip',2)&&kw(c[1],'address',3)){if(i.kind==='null'){err(L('Error: NULL 接口不能配置 IP 地址。','Error: The NULL interface cannot have an IP address.'));return}
    if(undo){i.ip=null;i.len=null;stageCfg();return}if(!ipOk(c[2]||'')){err('Error: Wrong parameter found at \'^\' position.  '+L('格式：ip address 10.1.1.1 255.255.255.252 或 ip address 10.1.1.1 30','Format: ip address 10.1.1.1 255.255.255.252 or ip address 10.1.1.1 30'));return}
    const LL=mask2len(c[3]||'');if(LL==null){err(L('Error: 掩码无效。','Error: Invalid mask.'));return}
    const dup=Object.values(CIF).find(o=>o!==i&&o.ip&&o.len&&LL&&sameNet(o.ip,o.len,c[2],LL));if(dup){err(`Error: The specified IP address conflicts with ${dup.name}.`);return}
    i.ip=c[2];i.len=LL;stageCfg();return}
  if(kw(c[0],'dot1q',3)){if(i.kind!=='sub'){err(L('Error: 只有子接口才能配置 dot1q termination vid。','Error: Only sub-interfaces support dot1q termination vid.'));return}if(undo){i.vid=null;stageCfg();return}const v=+c[3];if(!(v>=1&&v<=4094)){err(L('Error: VLAN ID 范围是 1-4094。','Error: The VLAN ID range is 1-4094.'));return}i.vid=v;stageCfg();return}
  err()}
function ip2n(s){return s.split('.').reduce((a,v)=>a*256+ +v,0)}
function sameNet(a,la,b,lb){const l=Math.min(la,lb);if(!l)return false;const m=Math.pow(2,32-l);return Math.floor(ip2n(a)/m)===Math.floor(ip2n(b)/m)}
function help(){const H={user:['display device            查看单板状态','display version           查看软件版本','display interface brief   查看所有接口状态','display ip interface brief  查看三层接口','display interface <名称>   查看接口详情','display transceiver interface <名称>  查看光模块','display current-configuration  查看已生效的配置','system-view               进入系统视图'],
  sys:['interface <名称>          进入接口视图，如 interface GE1/0/2','interface GE1/0/0.300     创建子接口','interface LoopBack1       创建环回接口','sysname <名字>            修改设备名','commit                    提交配置，改动这时才生效','display configuration candidate  查看还没提交的改动','clear configuration candidate    放弃还没提交的改动','display ...               任意视图都能用','quit / return             返回'],
  if:['ip address <IP> <掩码>    配置 IP，掩码可写 24 或 255.255.255.0','undo ip address           删除 IP','shutdown / undo shutdown  关闭 / 打开接口','description <文字>        接口描述','dot1q termination vid <N> 子接口终结 VLAN','display this              查看本接口已生效的配置','commit                    提交配置','quit                      返回系统视图']};
  const HE={user:['display device            board status','display version           software version','display interface brief   status of all interfaces','display ip interface brief  layer-3 interfaces','display interface <name>  interface details','display transceiver interface <name>  optical module','display current-configuration  configuration in effect','system-view               enter system view'],
  sys:['interface <name>          enter interface view, e.g. interface GE1/0/2','interface GE1/0/0.300     create a sub-interface','interface LoopBack1       create a loopback interface','sysname <name>            rename the device','commit                    commit; changes take effect now','display configuration candidate  show uncommitted changes','clear configuration candidate    discard uncommitted changes','display ...               works in any view','quit / return             go back'],
  if:['ip address <IP> <mask>    set IP; mask as 24 or 255.255.255.0','undo ip address           remove IP','shutdown / undo shutdown  turn interface off / on','description <text>        interface description','dot1q termination vid <N> terminate a VLAN on a sub-interface','display this              committed config of this interface','commit                    commit changes','quit                      back to system view']};
  (LANG==='en'?HE:H)[mode].forEach(l=>print(l,'h'))}
function refresh(){promptEl.textContent=prompt();const keepVT={...vt};render(view,{fit:false,animate:false});vt=keepVT;applyVT();if(infoKey&&infoKey[0]==='iface')showInfo('iface',infoKey[1])}
function runLines(lines){let d=0;lines.forEach(l=>setTimeout(()=>{exec(l);promptEl.textContent=prompt()},d+=260))}
cmd.addEventListener('keydown',e=>{if(e.key==='Enter'){const v=cmd.value;if(v.trim()){hist.push(v)}hi=hist.length;cmd.value='';exec(v);promptEl.textContent=prompt()}
  else if(e.key==='ArrowUp'){if(hi>0){hi--;cmd.value=hist[hi]}e.preventDefault()}else if(e.key==='ArrowDown'){if(hi<hist.length){hi++;cmd.value=hist[hi]||''}e.preventDefault()}});
const chipsEl=document.getElementById('chips');
['display device','display interface brief','display ip interface brief','display current-configuration','?'].forEach(c=>{const b=document.createElement('button');b.textContent=c;b.onclick=()=>{exec(c);promptEl.textContent=prompt()};chipsEl.appendChild(b)});
const welcome=()=>print(L('欢迎使用模拟路由器（教学模拟）。命令风格参考华为配置指南：配置命令先进入「候选配置」，提示符变成 [*HUAWEI]，执行 commit 后才生效。\n输入 ? 查看当前视图可用的命令。试试：display device','Welcome to the simulated router (teaching simulation). Commands follow the Huawei configuration guide: config changes go into a "candidate configuration" first (the prompt shows [*HUAWEI]) and only take effect after commit.\nType ? to see the commands for the current view. Try: display device'),'h');welcome();

/* ============ 启动 ============ */
/* ============ 风格与探索进度 ============ */
const SKINS=[
  ['notebook','手账笔记',['#2b59c3','#ffde59','#f3f6fb'],'方格纸、手绘线条、荧光笔标题','Notebook','Grid paper, hand-drawn lines, highlighter titles'],
  ['anatomy','解剖图谱',['#9e2b25','#e8b4a0','#efe6d6'],'像医学解剖图：剖面、阴影线、编号引线标注','Anatomy Atlas','Like a medical atlas: cutaways, hatching, numbered callouts'],
  ['whiteboard','白板手绘',['#1d1d1f','#e8453c','#ffffff'],'白板马克笔，草图感，手写标注','Whiteboard','Marker on a whiteboard, sketchy, handwritten notes'],
  ['chalk','黑板粉笔',['#2c4a3e','#f5e27a','#f4a3b5'],'课堂黑板，彩色粉笔勾画','Chalkboard','Classroom blackboard with colored chalk'],
  ['blueprint','晒图蓝图',['#0d3b78','#dbe9ff','#5fa8ff'],'工程晒图，白线描在深蓝底上','Blueprint','White lines on deep-blue engineering prints'],
  ['neon','霓虹机房',['#070b1a','#19e3ff','#ff3dbb'],'深色科幻，发光描边','Neon Server Room','Dark sci-fi with glowing outlines'],
  ['blocks','积木乐园',['#bfe3ff','#ff8a3d','#8c6bff'],'粗描边、高饱和，板卡按类型上色','Toy Blocks','Bold outlines, saturated colors, boards colored by type'],
  ['eng','工程素描',['#e8ecef','#0a7c89','#9ca7b0'],'冷静克制的工业设计稿','Engineering Sketch','Calm, restrained industrial design drawing']];
const store={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
const skinsEl=document.getElementById('skins');
const swatch=c=>`<span class="sw" style="background:linear-gradient(135deg,${c[2]} 0 40%,${c[0]} 40% 70%,${c[1]} 70%)"></span>`;
skinsEl.innerHTML=`<button id="langbtn"></button><button id="skinbtn" aria-haspopup="true" aria-expanded="false"></button><div class="skinmenu" id="skinmenu" hidden role="menu"></div>`;
const skinBtn=document.getElementById('skinbtn'),skinMenu=document.getElementById('skinmenu');
function buildSkinMenu(){skinMenu.innerHTML='';SKINS.forEach(([id,name,c,desc,nameEn,descEn])=>{const b=document.createElement('button');b.dataset.s=id;b.setAttribute('role','menuitemradio');b.innerHTML=`${swatch(c)}<span><b>${L(name,nameEn)}</b><small>${L(desc,descEn)}</small></span>`;b.onclick=()=>{setSkin(id);skinMenu.hidden=true;skinBtn.setAttribute('aria-expanded','false')};skinMenu.appendChild(b)})}
buildSkinMenu();
skinBtn.onclick=e=>{e.stopPropagation();skinMenu.hidden=!skinMenu.hidden;skinBtn.setAttribute('aria-expanded',String(!skinMenu.hidden))};
document.addEventListener('click',e=>{if(!skinsEl.contains(e.target)){skinMenu.hidden=true;skinBtn.setAttribute('aria-expanded','false')}});
function setSkin(id){const k=SKINS.find(s=>s[0]===id)||SKINS[0];document.documentElement.dataset.skin=k[0];store.set('dc-skin',k[0]);
  skinBtn.innerHTML=`${swatch(k[2])}${L('风格：'+k[1],'Style: '+k[4])} ▾`;skinMenu.querySelectorAll('button').forEach(b=>b.setAttribute('aria-checked',b.dataset.s===k[0]));setTimeout(fitView,60)}
let seen=new Set();try{seen=new Set(JSON.parse(store.get('dc-seen')||'[]'))}catch(e){}
function markSeen(k){if(!KB[k])return;const isNew=!seen.has(k);seen.add(k);if(isNew)store.set('dc-seen',JSON.stringify([...seen]));updXP(isNew)}
function updXP(pop){const n=[...seen].filter(k=>KB[k]).length,t=Object.keys(KB).length;document.getElementById('xpn').textContent=`${n}/${t}`;document.getElementById('xpb').style.width=(n/t*100)+'%';
  if(pop){const x=document.getElementById('xp');x.classList.remove('pop');void x.offsetWidth;x.classList.add('pop')}}
/* ============ 设备切换 ============ */
const devbarEl=document.getElementById('devbar');
/* 导航三层（spec 002 5.2）：设备标签页 → 结构 | 原理 → 面包屑或流程编号 */
function devBar(){devbarEl.innerHTML='';devbarEl.hidden=MOD==='m2';if(MOD==='m2')return;const tabs=document.createElement('div');tabs.className='devtabs';tabs.setAttribute('role','tablist');
  Object.entries(DEVS).forEach(([id,d])=>{const b=document.createElement('button');b.textContent=L(d.zh,d.en);b.setAttribute('role','tab');b.setAttribute('aria-selected',String(id===DEV));b.onclick=()=>setDev(id);tabs.appendChild(b)});
  devbarEl.appendChild(tabs);
  if(demos().length){const seg=document.createElement('div');seg.className='seg';seg.setAttribute('role','group');seg.setAttribute('aria-label',L('模式','Mode'));
    [[L('结构','Structure'),view.k!=='topo',{k:'chassis'}],[L('原理','How it works'),view.k==='topo',{k:'topo'}]].forEach(([t,on,v])=>{const b=document.createElement('button');b.textContent=t;b.setAttribute('aria-pressed',String(on));b.onclick=()=>{if(!on){sel=null;go(v)}};seg.appendChild(b)});
    devbarEl.appendChild(seg)}}
function setDev(id){if(!DEVS[id])return;DEV=id;store.set('dc-dev',id);sel=null;go({k:'chassis'})}

/* ============ 模块（spec 003 第 2 节）：顶部模块栏是学习路径，M2 有自己的课程目录页 ============ */
/* M2 课程清单：有 lesson 的已经上线，batch 表示在第几批开发 */
const M2=[
  {g:'A',id:'encap',code:'A1',zh:'分层与封装',en:'Layering & encapsulation',kb:'encap',lesson:'encap'},
  {g:'A',id:'eth',code:'A2',zh:'以太网与 MAC',en:'Ethernet & MAC',kb:'ethmac',lesson:'eth'},
  {g:'A',id:'ipv4',code:'A3',zh:'IPv4 地址与子网',en:'IPv4 addressing & subnets',kb:'ipaddr',lesson:'ipv4'},
  {g:'A',id:'arp',code:'A4',zh:'ARP 地址解析',en:'ARP address resolution',kb:'arp',lesson:'arp'},
  {g:'A',id:'icmp',code:'A5',zh:'ICMP：ping 与 traceroute',en:'ICMP: ping & traceroute',kb:'icmp',lesson:'icmp'},
  {g:'A',id:'tcpudp',code:'A6',zh:'TCP 与 UDP',en:'TCP & UDP',kb:'tcpudp',lesson:'tcpudp'},
  {g:'A',id:'ipv6',code:'A7',zh:'IPv6 地址与 ND',en:'IPv6 addressing & ND',kb:'ipv6nd',lesson:'ipv6'},
  {g:'B',code:'B1',zh:'网络分层与设备角色',en:'Network layers & device roles',batch:3},
  {g:'B',code:'B2',zh:'三个平面与 RIB/FIB',en:'Three planes & RIB/FIB',batch:3}];
let MOD=store.get('dc-mod')==='m2'?'m2':'dev';
const modEls=()=>[...document.querySelectorAll('#modules button')];
function modBtns(){modEls().forEach((b,i)=>{const m=['dev','m2'][i];if(!m)return;b.disabled=false;b.classList.toggle('on',m===MOD);b.setAttribute('aria-pressed',String(m===MOD));b.onclick=()=>setMod(m)})}
function setMod(m){if(m===MOD&&!(m==='m2'&&view.k==='topo'))return;MOD=m;store.set('dc-mod',m);sel=null;modBtns();go({k:m==='m2'?'mod':'chassis'})}
/* 每课的进度：这课用到的讲解条目里，已经看过几个（沿用「已探索」记录，不新增存储） */
function lessonKBs(l){const D=LESSONS[l.lesson];if(!D)return[];return [...new Set([D.kb,...D.flows.flatMap(f=>f.kb||[]),...((D.scene&&D.scene.nodes)||[]).map(n=>n.kb)])].filter(k=>KB[k])}
function drawMod(){const r=svg.getBoundingClientRect(),one=r.width<640,CW=one?320:340,CH=62,GAP=12,COLX=one?[0,0]:[0,CW+40];
  el('text',{x:0,y:22,class:'m-title'},scene).textContent=L('网络基础','Network Basics');
  el('text',{x:0,y:46,class:'d-s'},scene).textContent=L('按顺序学习：后一课会用到前一课的报文和表项。','Study in order: each lesson builds on the packets and tables before it.');
  let yB=0;
  [['A',L('A　网络基础','A · Networking fundamentals')],['B',L('B　运营商网络与设备','B · Carrier networks & devices')]].forEach(([g,title],gi)=>{
    const x0=COLX[gi];let y=one&&gi===1?yB+24:72;
    el('text',{x:x0,y:y+14,class:'m-group'},scene).textContent=title;y+=28;
    M2.filter(l=>l.g===g).forEach(l=>{const on=!!(l.lesson&&LESSONS[l.lesson]);
      const b=grp(scene,{kb:on?l.kb:'m2',id:'ls:'+l.code,go:on?'lesson:'+l.id:null,tip:l.code+' '+L(l.zh,l.en),cls:'m-card'+(on?'':' off')});
      el('rect',{x:x0,y,width:CW,height:CH,rx:10,class:'d-box'+(on?' l1':' ghost')},b);
      el('text',{x:x0+16,y:y+26,class:'m-name'},b).textContent=l.code+'  '+L(l.zh,l.en);
      let sub;if(on){const ks=lessonKBs(l),n=ks.filter(k=>seen.has(k)).length;sub=L(`${LESSONS[l.lesson].flows.length} 个流程 · 已看 ${n}/${ks.length} 个知识点`,`${LESSONS[l.lesson].flows.length} flows · ${n}/${ks.length} concepts opened`);
        const bw=CW-32;el('rect',{x:x0+16,y:y+CH-12,width:bw,height:3,rx:1.5,class:'m-bar'},b);if(n)el('rect',{x:x0+16,y:y+CH-12,width:bw*n/ks.length,height:3,rx:1.5,class:'m-bar on'},b)}
      else sub=L(`第 ${l.batch} 批开发中`,`Coming in batch ${l.batch}`);
      el('text',{x:x0+16,y:y+44,class:'d-s'},b).textContent=sub;y+=CH+GAP});
    yB=y})}

/* ============ 语言切换 ============ */
const STATIC_TXT=[ // [选择器, 属性, 中文, English]
  ['.brand b','textContent','数通设备实验室','DataCom Lab'],['.brand span','textContent','DataCom Lab','数通设备实验室'],
  ['#modules','aria-label','课程','Lessons'],['#modules button:nth-child(1)','textContent','设备结构与基础配置','Device Basics'],
  ['#modules button:nth-child(2)','textContent','网络基础','Network Basics'],
  ['#xp','title','点过的部件和概念会被记录','Parts and concepts you open are counted'],['#xp span','textContent','已探索','Explored'],
  ['#skins','aria-label','页面风格','Page style'],
  ['#zin','title','放大','Zoom in'],['#zin','aria-label','放大','Zoom in'],['#zout','title','缩小','Zoom out'],['#zout','aria-label','缩小','Zoom out'],
  ['#zfit','title','重置视角','Reset view'],['#zfit','aria-label','重置视角','Reset view'],['#xray','title','透视机框','X-ray chassis'],['#xray','aria-label','透视机框','X-ray chassis'],
  ['#devbar','aria-label','设备','Devices'],['#demos','aria-label','演示','Demos'],['#svg','aria-label','设备视图','Device view'],['#clibtn','title','命令行','CLI'],['#cliclose','title','关闭命令行','Close CLI'],['#sclose','textContent','✕ 结束演示','✕ End demo'],['#cliclose','aria-label','关闭命令行','Close CLI'],['#clibtn','aria-label','命令行','CLI'],['#sprev','textContent','‹ 上一步','‹ Back'],['#sreplay','title','重播这一步','Replay this step'],['#sreplay','aria-label','重播这一步','Replay this step'],['#slist','title','步骤列表','All steps'],['#slist','aria-label','步骤列表','All steps'],['#lcmd','placeholder','输入命令，? 查看帮助','Type a command, ? for help'],['#lcmd','aria-label','命令输入','Command input'],['#lclidev','aria-label','设备','Device'],
  ['#cli-main > .note','innerHTML',document.querySelector('#cli-main > .note').innerHTML,'<b>Teaching simulation</b>: commands follow the Huawei configuration guide. Config commands first change the "candidate configuration" (the prompt shows <code>*</code>); only after <code>commit</code> do they take effect and show on the device at left. For example, <code>shutdown</code> an interface, then <code>commit</code>, and its port LED goes dark.'],
  ['#cmd','aria-label','命令输入','Command input'],['#cmd','placeholder','输入命令，? 查看帮助','Type a command, ? for help']];
const langBtn=document.getElementById('langbtn');
function applyStatic(){document.documentElement.lang=L('zh-CN','en');document.title=L('数通设备实验室','DataCom Lab');
  STATIC_TXT.forEach(([sel,prop,zh,en])=>{const e=document.querySelector(sel);if(!e)return;const v=L(zh,en);if(prop==='textContent'||prop==='innerHTML')e[prop]=v;else e.setAttribute(prop,v)});
  langBtn.textContent=L('EN','中文');langBtn.title=L('Switch to English','切换到中文');langBtn.setAttribute('aria-label',langBtn.title)}
function setLang(l){LANG=l==='en'?'en':'zh';store.set('dc-lang',LANG);applyStatic();if(window.splitterLabel)splitterLabel();buildSkinMenu();setSkin(document.documentElement.dataset.skin);
  Engine.lang();Cards.title();const keepVT={...vt};render(view,{fit:false,animate:false});vt=keepVT;applyVT();if(infoKey&&!Engine.on())showInfo(infoKey[0],infoKey[1]);welcome()}
langBtn.onclick=e=>{e.stopPropagation();setLang(LANG==='en'?'zh':'en')};
/* 启动放在 DOMContentLoaded：课程数据文件在 app.js 之后加载（ADR 0004） */
document.addEventListener('DOMContentLoaded',()=>{
applyStatic();
document.getElementById('cliclose').onclick=()=>Cards.cli(false);
document.querySelectorAll('#cards>.card').forEach(c=>{if(!c.querySelector('.fold'))return;c.querySelector('.card-h').addEventListener('click',e=>{if(c.classList.contains('folded')&&!e.target.closest('button'))Cards.fold(c,false)});c.querySelector('.fold').onclick=()=>Cards.fold(c,!c.classList.contains('folded'));if(store.get('dc-fold-'+c.id)==='1')Cards.fold(c,true)});
Cards.title();
setSkin(store.get('dc-skin')||'notebook');
if(store.get('dc-cli')==='1')Cards.cli(true);
modBtns();render({k:MOD==='m2'?'mod':'chassis'},{animate:false});{const [k,a]=viewKB(view);showInfo(k,a)}});
/* 舞台与右栏之间的分隔条：拖动调整右栏宽度，记在 localStorage dc-cardsw；双击恢复默认（2026-12-30 用户要求） */
(()=>{const app=document.getElementById('app'),cards=document.getElementById('cards');const sp=document.createElement('div');sp.className='splitter';sp.id='splitter';
  sp.setAttribute('role','separator');sp.setAttribute('aria-orientation','vertical');sp.tabIndex=0;cards.prepend(sp);
  const lab=()=>{const t=L('拖动调整舞台和讲解栏的宽度，双击恢复默认','Drag to resize the stage and the side panel; double-click to reset');sp.title=t;sp.setAttribute('aria-label',t)};lab();window.splitterLabel=lab;
  const clampW=w=>Math.round(Math.max(300,Math.min(app.clientWidth-420,w)));
  const setW=(w,save)=>{if(w==null){app.style.removeProperty('--cardsw');if(save)store.set('dc-cardsw','')}else{w=clampW(w);app.style.setProperty('--cardsw',w+'px');if(save)store.set('dc-cardsw',String(w))}};
  const done=()=>{if(Engine.on())Engine.redraw();fitView()};
  const saved=+store.get('dc-cardsw');if(saved)setW(saved);
  sp.addEventListener('pointerdown',e=>{e.preventDefault();sp.setPointerCapture(e.pointerId);app.classList.add('dragging');
    const right=app.getBoundingClientRect().right-(parseFloat(getComputedStyle(cards).paddingRight)||0);
    const mv=ev=>setW(right-ev.clientX-4,false),up=ev=>{sp.removeEventListener('pointermove',mv);sp.removeEventListener('pointerup',up);app.classList.remove('dragging');setW(right-ev.clientX-4,true);done()};
    sp.addEventListener('pointermove',mv);sp.addEventListener('pointerup',up)});
  sp.addEventListener('dblclick',()=>{setW(null,true);setTimeout(done,320)});
  sp.addEventListener('keydown',e=>{if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;e.preventDefault();setW(cards.offsetWidth+(e.key==='ArrowLeft'?24:-24),true);done()});
})();
