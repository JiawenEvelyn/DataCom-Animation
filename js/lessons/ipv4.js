/* 课程：A3 IPv4 地址与子网（spec 003 第 4 节）
   新写流程 0 认识 IPv4 地址、1 掩码与网段、2 同网段还是交给网关；
   之后接现有「IP 寻址与路由」课（route.js）的 3 个流程，场景、表项共用，原课仍留在路由器的原理演示里。
   依赖 route.js 先加载。 */
{
const R=LESSONS.route;
const V=(v,zh,en)=>({v,o:zh?[zh,en]:null});
const MAC={pc:'0200-0000-0010',r1a:'0200-0000-0101'};
const NETS_COLS=[['网段','Subnet'],['地址数','Addresses'],['可用主机地址','Usable hosts'],['典型用途','Typical use']];
const IPH={src:V('10.1.1.10','PC','PC'),dst:V('172.16.1.5','服务器','Server'),ttl:'64',proto:V('6','TCP','TCP')};
/* ---------- 舞台（2026-12-30：按 A1 的规则，「认识」页和掩码计算用地址图，不用拓扑） ----------
   OCT：四个字节在宽屏的 x、手机的 vx */
const OX=[300,440,580,720],OVX=[152,234,316,398];
const BIN=n=>n.toString(2).padStart(8,'0');
/* 一行地址：标签节点 + 4 个字节节点（t 十进制，s 二进制） */
function addrRow(id,y,vy,label,sub,oct,o){const r=[{id,kb:o.kb,x:120,y,w:180,h:64,vx:52,vy,vw:104,vh:56,dn:o.dn,t:label,s:sub?[sub]:[],from:o.from,cls:o.cls}];
  oct.forEach((v,i)=>r.push({id:id+(i+1),kb:o.okb||o.kb,x:OX[i],y,w:124,h:64,vx:OVX[i],vy,vw:78,vh:56,dn:o.dn,t:String(v),s:[BIN(v)],from:o.from,cls:o.cls}));return r}
/* 流程 0 的场景：地址行、掩码行，下方网络部分和主机部分；点字节或掩码后在右侧（手机在下方）显示细节框 */
function introScene(){const D=['IPv4 地址','IPv4 address'];
  const nodes=[...addrRow('a',150,100,['IP 地址','IP address'],'10.1.1.10',[10,1,1,10],{kb:'ip-dotted',dn:D}),
    ...addrRow('m',320,230,['掩码 /24','Mask /24'],'255.255.255.0',[255,255,255,0],{kb:'ip-mask',dn:D}),
    {id:'net',kb:'ip-net',x:440,y:490,w:404,h:70,vx:234,vy:350,vw:242,vh:64,dn:D,t:['网络部分：前 24 位','Network part: 24 bits'],s:[['网段 10.1.1.0/24','Subnet 10.1.1.0/24']]},
    {id:'host',kb:'ip-host',x:720,y:490,w:124,h:70,vx:398,vy:350,vw:78,vh:64,dn:D,t:['主机部分','Host part'],s:[['后 8 位','8 bits']]},
    {id:'dA',kb:'ip-dotted',x:1010,y:150,w:300,h:84,vx:230,vy:470,vw:390,vh:76,cls:'det',dn:D,when:['a1','a2','a3','a4','a'],t:['每 8 位转为一个十进制数','Each 8 bits → one decimal number'],s:['00001010 = 8 + 2 = 10',['32 位 = 4 个字节，用点分隔','32 bits = 4 octets, dot-separated']]},
    {id:'dM',kb:'ip-mask',x:1010,y:320,w:300,h:84,vx:230,vy:470,vw:390,vh:76,cls:'det',dn:D,when:['m1','m2','m3','m4','m'],t:['前缀长度 = 掩码中 1 的个数','Prefix length = number of 1 bits'],s:['/24 = 255.255.255.0',['1 → 网络部分，0 → 主机部分','1 → network, 0 → host']]}];
  const links=[{a:'a4',b:'dA',when:['a1','a2','a3','a4','a']},{a:'m4',b:'dM',when:['m1','m2','m3','m4','m']}].map(l=>({...l,pa:'',pb:'',ha:'',hb:'',net:'',cls:'det'}));
  const areas=[{t:['网络部分','Network part'],kb:'ip-net',x:228,y:70,w:424,h:330,v:[106,40,256,250]},{t:['主机部分','Host part'],kb:'ip-host',x:660,y:70,w:120,h:330,v:[354,40,88,250]}];
  return {pad:40,areas,nodes,links}}
/* 流程 1 的场景：按位与的竖式（IP 地址、掩码 → 网络地址、广播地址），右侧对比 /24、/30、/32 */
function maskScene(){const D=['PC 10.1.1.10/24','PC 10.1.1.10/24'];
  const nodes=[...addrRow('pc',130,100,['IP 地址','IP address'],'10.1.1.10',[10,1,1,10],{kb:'ip-dotted',dn:D}),
    ...addrRow('mk',230,170,['掩码 /24','Mask /24'],'255.255.255.0',[255,255,255,0],{kb:'ip-mask',dn:D}),
    ...addrRow('nw',350,260,['网络地址','Network addr.'],['主机位清零','host bits → 0'],[10,1,1,0],{kb:'ip-net',dn:D,from:0}),
    ...addrRow('bc',450,330,['广播地址','Broadcast'],['主机位全 1','host bits → 1'],[10,1,1,255],{kb:'ip-host',dn:D,from:1}),
    {id:'n24',kb:'ip-host',x:1010,y:150,w:280,h:76,vx:230,vy:430,vw:400,vh:60,dn:D,from:1,t:['/24：主机部分 8 位','/24: 8 host bits'],s:[['2⁸ = 256 个地址，可用 254','2⁸ = 256 addresses, 254 usable']]},
    {id:'n30',kb:'ip-host',x:1010,y:290,w:280,h:76,vx:230,vy:505,vw:400,vh:60,dn:D,from:2,t:['/30：主机部分 2 位','/30: 2 host bits'],s:[['4 个地址，可用 2（点到点互联）','4 addresses, 2 usable (point-to-point)']]},
    {id:'n32',kb:'ip-host',x:1010,y:430,w:280,h:76,vx:230,vy:580,vw:400,vh:60,dn:D,from:3,t:['/32：主机部分 0 位','/32: 0 host bits'],s:[['只有 1 个地址（LoopBack）','a single address (LoopBack)']]}];
  const areas=[{t:['网络部分（掩码为 1）','Network part (mask 1s)'],kb:'ip-net',x:228,y:55,w:424,h:450,v:[106,50,256,320]},{t:['主机部分','Host part'],kb:'ip-host',x:660,y:55,w:120,h:450,v:[354,50,88,320]}];
  return {pad:40,areas,nodes,links:[]}}
/* 流程 2 的场景：顶部一小条 PC—R1—服务器，中间是 PC 的判断过程 */
function localScene(){const D=['PC','PC'];
  const nodes=[{id:'pc',kb:'ipaddr',x:200,y:60,w:150,h:46,vx:70,vy:40,vw:110,vh:44,pk:'b',t:['PC','PC']},
    {id:'r1',kb:'ipfwd',x:600,y:60,w:170,h:46,vx:235,vy:40,vw:130,vh:44,pk:'b',dn:['路由器 R1','Router R1'],t:['R1（网关）','R1 (gateway)']},
    {id:'srv',kb:'ipaddr',x:1000,y:60,w:150,h:46,vx:400,vy:40,vw:110,vh:44,t:['服务器','Server']},
    {id:'self',kb:'ip-net',x:600,y:220,w:340,h:70,vx:235,vy:160,vw:340,vh:64,dn:D,t:['本机 10.1.1.10/24','This host 10.1.1.10/24'],s:[['本网段 10.1.1.0/24','Local subnet 10.1.1.0/24']]},
    {id:'c1',kb:'ip-net',x:340,y:360,w:340,h:76,vx:115,vy:280,vw:220,vh:70,dn:D,from:0,t:['目的 10.1.1.20','Dest. 10.1.1.20'],s:['AND /24 → 10.1.1.0',['与本网段相同','same as local subnet']]},
    {id:'c2',kb:'ip-net',x:860,y:360,w:340,h:76,vx:355,vy:280,vw:220,vh:70,dn:D,from:1,t:['目的 172.16.1.5','Dest. 172.16.1.5'],s:['AND /24 → 172.16.1.0',['与本网段不同','different subnet']]},
    {id:'o1',kb:'ipaddr',x:340,y:490,w:340,h:76,vx:115,vy:400,vw:220,vh:70,dn:D,from:0,t:['直接发送','Send directly'],s:[['目的 MAC = 10.1.1.20 的 MAC','Dest. MAC = MAC of 10.1.1.20'],['通过 ARP 获取','obtained via ARP']]},
    {id:'o2',kb:'rtable',x:860,y:490,w:340,h:76,vx:355,vy:400,vw:220,vh:70,dn:D,from:1,t:['交给网关 10.1.1.1','Send to gateway 10.1.1.1'],s:[['目的 MAC = R1 GE1/0/0 的 MAC','Dest. MAC = MAC of R1 GE1/0/0'],['命中默认路由 0.0.0.0/0','matches default route 0.0.0.0/0']]}];
  const L=(a,b,from,cls)=>({a,b,pa:'',pb:'',ha:'',hb:'',net:'',from,cls,vlab:false});
  const links=[L('pc','r1'),L('r1','srv'),L('self','c1',0,'det'),L('self','c2',1,'det'),L('c1','o1',0,'det'),L('c2','o2',1,'det')];
  return {pad:40,nodes,links}}

LESSONS.ipv4={
  id:'ipv4',kb:'ipaddr',t:['IPv4 地址与子网','IPv4 addressing & subnets'],
  src:[['RFC 791 · Internet Protocol','https://www.rfc-editor.org/rfc/rfc791'],['RFC 4632 · CIDR','https://www.rfc-editor.org/rfc/rfc4632'],
    ['RFC 3021 · 31-bit prefixes','https://www.rfc-editor.org/rfc/rfc3021'],...R.src.filter(s=>!/rfc791|rfc826|rfc9293/.test(s[1]))],
  scene:R.scene,cli:R.cli,
  tables:{...R.tables,
    pc:{...R.tables.pc,
      nets:{t:['常见前缀长度','Common prefix lengths'],cols:NETS_COLS,
        look:[['前缀长度','Prefix length'],['前缀长度','Prefix length']],legend:['「★」：本步讲解的前缀长度。','"★": the prefix length explained in this step.'],rows:[
        {id:'n24',c:['10.1.1.0/24','256',['254（.1～.254）','254 (.1–.254)'],['用户网段','User subnet']]},
        {id:'n30',c:['10.2.2.0/30','4',['2（.1、.2）','2 (.1, .2)'],['点到点互联','Point-to-point link']]},
        {id:'n32',c:['1.1.1.1/32','1',['1（本地址）','1 (the address itself)'],['LoopBack 接口','LoopBack interface']]}]}}},
  flows:[
  /* ---------- 流程 0：认识 IPv4 地址（2026-12-30：一页讲完，舞台是 32 位地址图） ---------- */
  {id:'intro',t:['认识 IPv4 地址','About IPv4 addresses'],kb:['ipaddr'],page:true,scene:introScene(),
   /* 点字节或掩码：右侧报文卡片显示一个 IPv4 头示例 */
   pick:Object.fromEntries(['a','a1','a2','a3','a4','m','m1','m2','m3','m4'].map(k=>[k,[{add:['ipv4',IPH]}]])),
   steps:[
    {dev:'a',hl:[],ops:[],
     t:['IPv4 地址是 RFC 791 定义的 32 位网络层地址，用于标识网络中的一个接口，通常写成点分十进制，例如 10.1.1.10。地址分为网络部分和主机部分，掩码确定二者的分界：路由器按网络部分转发报文，同一网段内各接口的网络部分相同。','An IPv4 address is the 32-bit network-layer address defined in RFC 791. It identifies an interface and is usually written in dotted decimal, such as 10.1.1.10. The address has a network part and a host part, separated by the mask: routers forward by the network part, and interfaces on the same subnet share it.'],
     tip:['点击地址或掩码的某个字节，或下方的网络部分、主机部分，查看细节和讲解。','Click an octet of the address or mask, or the network or host part below, to see details and notes.']}]},

  /* ---------- 流程 1：掩码与网段（2026-12-30：按位与的竖式图，不用拓扑） ---------- */
  {id:'mask',t:['掩码与网段','Masks and subnets'],kb:['ipaddr'],tbls:['nets'],scene:maskScene(),
   init:[{row:['pc.nets','del','n24']},{row:['pc.nets','del','n30']},{row:['pc.nets','del','n32']}],
   foot:['网络地址 = IP 地址与掩码按位与。前缀长度越长，网段越小：/24 用于用户网段，/30 用于点到点互联，/32 用于 LoopBack 地址。','Network address = IP address AND mask. The longer the prefix, the smaller the subnet: /24 for user subnets, /30 for point-to-point links, /32 for LoopBack addresses.'],
   steps:[
    {dev:'pc',hl:['nw','nw1','nw2','nw3','nw4'],ops:[],
     t:['PC 的地址为 10.1.1.10/24。将 IP 地址与掩码逐位进行与运算：掩码为 1 的位保留，为 0 的位清零。前 3 个字节不变，第 4 字节变为 0，得到网络地址 10.1.1.0。','The PC\'s address is 10.1.1.10/24. ANDing the address with the mask bit by bit keeps the bits under 1s and clears those under 0s. The first three octets are unchanged and the fourth becomes 0, giving network address 10.1.1.0.'],
     pts:[['网络地址标识一个网段，路由表中的目的网段就是网络地址加前缀长度，例如 10.1.1.0/24。','The network address identifies a subnet; a routing-table destination is a network address with a prefix length, such as 10.1.1.0/24.']]},
    {dev:'pc',hl:['bc','bc4','n24'],ops:[{row:['pc.nets','add','n24']}],
     tb:{'pc.nets':{pick:'n24'}},
     t:['/24 的主机部分为 8 位，共 2⁸ = 256 个地址。主机部分全 0 为网络地址 10.1.1.0，全 1 为广播地址 10.1.1.255，二者不能分配给接口，可用地址为 254 个。','A /24 has an 8-bit host part, giving 2⁸ = 256 addresses. All-zero host bits form the network address 10.1.1.0 and all-one bits the broadcast address 10.1.1.255; neither can be assigned, leaving 254 usable addresses.'],
     pts:[['可用主机地址数 = 2^(32 − 前缀长度) − 2。','Usable hosts = 2^(32 − prefix length) − 2.']]},
    {dev:'pc',hl:['n30'],ops:[{row:['pc.nets','add','n30']}],
     tb:{'pc.nets':{pick:'n30'}},
     t:['路由器之间的互联链路常用 /30，例如 10.2.2.0/30。/30 的主机部分为 2 位，共 4 个地址，去掉网络地址和广播地址后只有 .1 和 .2 两个可用地址，正好分配给链路两端。','Links between routers commonly use /30, such as 10.2.2.0/30. A /30 has a 2-bit host part and 4 addresses; after the network and broadcast addresses, only .1 and .2 remain, one for each end of the link.'],
     pts:[['点到点链路使用 /30 可以节约地址。RFC 3021 还允许点到点链路使用 /31，两个地址都可分配。','Using /30 on point-to-point links conserves addresses. RFC 3021 also allows /31 on point-to-point links, where both addresses are usable.']]},
    {dev:'pc',hl:['n32'],ops:[{row:['pc.nets','add','n32']}],
     tb:{'pc.nets':{pick:'n32'}},
     t:['/32 的前缀长度为 32 位，只包含一个地址，常用于 LoopBack 接口。LoopBack 接口是设备上的逻辑接口，只要设备运行就保持 Up，适合用作设备的管理地址和路由协议的 Router ID。','A /32 has a 32-bit prefix and contains a single address. It is commonly used on LoopBack interfaces, which are logical interfaces that stay Up while the device runs, making them suitable for management addresses and routing-protocol Router IDs.'],
     pts:[['表中 1.1.1.1/32 为示意地址。','The address 1.1.1.1/32 in the table is illustrative.']]}]},

  /* ---------- 流程 2：同网段还是交给网关（2026-12-30：中间是 PC 的判断过程，拓扑缩成顶部一小条） ---------- */
  {id:'local',t:['同网段还是交给网关','Same subnet or gateway'],kb:['ipaddr','rtable'],start:'pc',tbls:['rt'],scene:localScene(),
   foot:['主机发送报文前，用自己的地址和掩码判断目的地址是否在本网段：在本网段则直接发给目的主机，不在则发给默认网关。','Before sending, a host uses its own address and mask to decide whether the destination is on the local subnet: if so it sends directly to the destination, otherwise to the default gateway.'],
   steps:[
    {dev:'pc',hl:['self','c1','o1'],ops:[{add:['data',{body:V('ICMP Echo','ping','ping')}]},{add:['ipv4',{src:V('10.1.1.10','PC','PC'),dst:V('10.1.1.20','同网段主机','host on the subnet'),ttl:'64',proto:V('1','ICMP','ICMP')}]},
       {add:['eth',{dmac:V('0200-0000-0020','10.1.1.20 的 MAC（ARP 解析）','MAC of 10.1.1.20 (via ARP)'),smac:V(MAC.pc,'PC','PC'),type:V('0x0800','IPv4','IPv4')}]}],
     tb:{'pc.rt':{pick:'p1',legend:['「★」：10.1.1.20 与掩码 /24 相与得到 10.1.1.0，与本机网段相同，匹配直连路由（On-link）。','"★": 10.1.1.20 AND /24 gives 10.1.1.0, the same as the local subnet, so it matches the on-link route.']}},
     t:['PC 访问 10.1.1.20：用本机掩码 /24 计算，目的网络地址为 10.1.1.0，与本机所在网段相同。PC 直接向该主机发送，目的 MAC 为该主机的 MAC 地址。','The PC accesses 10.1.1.20. Applying its /24 mask gives network 10.1.1.0, the same as its own subnet, so the PC sends directly to that host, using the host\'s MAC as the destination.'],
     pts:[['同网段通信不经过路由器；目的 MAC 通过 ARP 解析目的主机得到。','Traffic within a subnet does not pass through a router; the destination MAC is obtained by resolving the destination host with ARP.']]},
    {dev:'pc',hl:['self','c2','o2','r1'],ops:[{set:['ipv4.dst',V('172.16.1.5','服务器','Server')]},{set:['eth.dmac',V(MAC.r1a,'R1 GE1/0/0（网关）','R1 GE1/0/0 (gateway)')]},{move:['pc','r1']}],
     tb:{'pc.rt':{pick:'p2',legend:['「★」：172.16.1.5 不在 10.1.1.0/24 内，只匹配默认路由，下一跳为网关 10.1.1.1。','"★": 172.16.1.5 is outside 10.1.1.0/24 and matches only the default route, next hop gateway 10.1.1.1.']}},
     t:['PC 访问服务器 172.16.1.5：目的网络地址为 172.16.1.0，与本机网段不同。PC 查路由表命中默认路由，将报文发给网关 10.1.1.1，目的 MAC 为 R1 GE1/0/0 的 MAC 地址。','The PC accesses the server at 172.16.1.5. Its network address 172.16.1.0 differs from the local subnet, so the PC\'s routing table matches the default route and the packet goes to gateway 10.1.1.1, with R1 GE1/0/0\'s MAC as the destination.'],
     pts:[['默认网关通常通过 DHCP 获得或手工配置，在主机路由表中表现为一条 0.0.0.0/0 的默认路由。','The default gateway is learned via DHCP or configured manually and appears in the host routing table as a 0.0.0.0/0 default route.']]},
    {dev:'pc',hl:['self','c1','c2'],ops:[{at:'pc'}],
     tb:{'pc.rt':{match:['p1','p2'],legend:['主机路由表通常只有直连网段和默认路由两类表项。','A host routing table usually contains only the connected subnet and the default route.']}},
     t:['结论：主机只依据本机的 IP 地址和掩码判断目的地址是否在本网段，不需要了解网络的其他部分。掩码配置错误会导致判断错误，例如把其他网段的地址当作本网段地址直接发送。','Conclusion: a host decides locality using only its own IP address and mask, without knowing anything else about the network. A wrong mask leads to wrong decisions, such as sending directly to an address that is actually on another subnet.']}]},
  ...R.flows]};
}
