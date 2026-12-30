/* 课程：A7 IPv6 地址与 ND（spec 003 第 4 节）
   流程 0 认识 IPv6 地址（128 位地址结构图）、1 NS/NA 地址解析、2 重复地址检测 DAD。
   报文格式与取值按 RFC 4291（地址）、RFC 4861（ND：类型 135/136、R/S/O 标志、跳数限制 255、邻居状态）、
   RFC 4862（DAD：源地址 ::，冲突时 NA 发往 FF02::1）。地址和 MAC 都是示意（2001:DB8::/32 是文档专用前缀）。
   2026-12-30：流程 1、2 的拓扑缩成顶部一小条，中间画被请求节点组播地址的计算。 */
{
const V=(v,zh,en)=>({v,o:zh?[zh,en]:null});
const MAC={pc:'0200-0000-0010',r1:'0200-0000-0101',pc2:'0200-0000-0020'};
const A={pc:'2001:DB8:0:1::10',r1:'2001:DB8:0:1::1'};
const D=['IPv6 地址','IPv6 address'];
const ETH6=(d,s)=>({dmac:d,smac:s,type:V('0x86DD','IPv6','IPv6')});
const B=n=>[n+' 位',n+' bits'];

/* ---------- 流程 0 的舞台：128 位地址结构图 + 地址类型 ---------- */
function addrScene(){
  const grid=DG.grid({x0:150,y0:210,W:900,rowH:84,dn:D,vy0:150,vx:110,vw:200,rows:[[
    {id:'gp',kb:'v6-gp',bits:48,t:['全球路由前缀','Global routing prefix'],s:[B(48),'2001:0DB8:0000']},
    {id:'sid',kb:'v6-sid',bits:16,t:['子网 ID','Subnet ID'],s:[B(16),'0001']},
    {id:'iid',kb:'v6-iid',bits:64,t:['接口标识','Interface ID'],s:[B(64),'0000:0000:0000:0010']}]]});
  const det=(id,kb,vy,t,s)=>DG.det(id,kb,[1290,210],[335,vy],[id.slice(1)],t,s,{dn:D,w:320,vw:240});
  const T=(id,kb,x,vx,vy,t,s)=>({id,kb,x,y:480,w:178,h:66,vx,vy,vw:200,vh:58,dn:D,t,s});
  const nodes=[
    {id:'full',kb:'v6-cmp',x:600,y:80,w:900,h:58,vx:215,vy:40,vw:410,vh:56,dn:D,t:['完整写法：8 组，每组 16 位','Full notation: 8 groups of 16 bits'],s:['2001:0DB8:0000:0001:0000:0000:0000:0010']},
    ...grid,
    {id:'cmp',kb:'v6-cmp',x:600,y:340,w:900,h:58,vx:215,vy:350,vw:410,vh:56,dn:D,t:['压缩写法','Compressed notation'],s:['2001:DB8:0:1::10',['省略前导 0；一段连续的全 0 组写成 ::','leading zeros dropped; one run of zero groups as ::']]},
    det('dgp','v6-gp',150,['分配给一个站点','Assigned to a site'],[['标识一个站点','identifies a site'],['长度随分配而定，常见 48 位','length varies; often 48 bits']]),
    det('dsid','v6-sid',216,['站点内部划分子网','Subnets within the site'],[['16 位，最多 65536 个子网','16 bits: up to 65,536 subnets'],['前缀 + 子网 = /64 网段','prefix + subnet = a /64']]),
    det('diid','v6-iid',282,['标识链路上的一个接口','Identifies an interface on the link'],[['通常为 64 位','usually 64 bits'],['手工配置、EUI-64 或随机生成','manual, EUI-64 or random']]),
    T('ll','v6-ll',225,110,450,['链路本地地址','Link-local'],['FE80::/10',['只在本链路有效','valid on the link only']]),
    T('gua','v6-gua',412,320,450,['全球单播地址','Global unicast'],['2000::/3',['全网可路由','globally routable']]),
    T('ula','v6-ula',600,110,516,['唯一本地地址','Unique local'],['FC00::/7',['站点内部使用','used inside a site']]),
    T('mc','v6-mc',787,320,516,['组播地址','Multicast'],['FF00::/8',['IPv6 没有广播','IPv6 has no broadcast']]),
    T('spec','v6-spec',975,215,582,['特殊地址','Special addresses'],[['::1 环回地址','::1 loopback'],[':: 未指定地址',':: unspecified']])];
  const links=[DG.link('gp','dgp',['gp']),DG.link('sid','dsid',['sid']),DG.link('iid','diid',['iid'])];
  const areas=[{t:['128 位 IPv6 地址（以 2001:DB8:0:1::10/64 为例）','A 128-bit IPv6 address (2001:DB8:0:1::10/64 as an example)'],kb:'ipv6nd',x:130,y:150,w:940,h:120,v:[0,100,220,222]},
    {t:['地址类型（按前缀区分）','Address types (by prefix)'],kb:'v6-ll',x:120,y:420,w:960,h:120,v:[0,400,430,220]}];
  return {pad:40,areas,nodes,links}}

/* ---------- 流程 1、2 的舞台：顶部一小条拓扑，中间是地址计算 ---------- */
function calcScene(o){
  const C=(id,kb,x,y,vy,t,s,from)=>({id,kb,x,y,w:330,h:70,vx:200,vy:vy+(o.dy||0),vw:340,vh:62,from,dn:['地址计算','Address calculation'],t,s});
  const nodes=[...o.strip,
    C('c1','v6-iid',220,260,190,o.c1t,[o.addr],o.from),
    C('c2','nd-snm',600,260,280,['取地址的低 24 位','Take the low 24 bits'],[o.low],o.from),
    C('c3','nd-snm',980,260,370,['被请求节点组播地址','Solicited-node multicast address'],[o.snm,['FF02::1:FF00:0/104 + 低 24 位','FF02::1:FF00:0/104 + low 24 bits']],o.from),
    C('c4','nd-snm',980,400,460,['对应的以太网组播 MAC','Matching Ethernet multicast MAC'],[o.mac,['33-33 + 低 32 位','33-33 + low 32 bits']],o.from)];
  const links=[...o.links,...[['c1','c2'],['c2','c3'],['c3','c4']].map(([a,b])=>({a,b,pa:'',pb:'',ha:'',hb:'',net:'',cls:'det',from:o.from}))];
  return {pad:50,nodes,links,areas:[{t:['计算 NS 的目的地址','Computing the NS destination'],kb:'nd-snm',x:40,y:200,w:1140,h:250,from:o.from,v:[0,140+(o.dy||0),400,360]}]}}

const PC0={id:'pc',kb:'ipv6nd',x:200,y:70,w:230,vx:95,vy:45,vw:170,t:['PC','PC'],s:[A.pc,MAC.pc]};
const R10={id:'r1',kb:'ipv6nd',x:1000,y:70,w:230,vx:305,vy:45,vw:170,t:['路由器 R1','Router R1'],s:[A.r1,MAC.r1]};

LESSONS.ipv6={
  id:'ipv6',kb:'ipv6nd',t:['IPv6 地址与 ND','IPv6 addressing & ND'],
  src:[[['华为百科：什么是 IPv6','Huawei IP Encyclopedia: What is IPv6'],'https://info.support.huawei.com/info-finder/encyclopedia/en/IPv6.html'],
    ['RFC 4291 · IPv6 Addressing Architecture','https://www.rfc-editor.org/rfc/rfc4291'],
    ['RFC 4861 · Neighbor Discovery for IPv6','https://www.rfc-editor.org/rfc/rfc4861'],
    ['RFC 4862 · IPv6 Stateless Address Autoconfiguration','https://www.rfc-editor.org/rfc/rfc4862']],
  scene:{nodes:[PC0,R10],links:[{a:'pc',b:'r1',pa:'',pb:'GE1/0/0',ha:'::10',hb:'::1',net:'2001:DB8:0:1::/64'}]},
  tables:{
    pc:{nd:{t:['PC IPv6 邻居表','PC IPv6 neighbor table'],look:[['匹配邻居','Match neighbor'],['匹配邻居','Match neighbor']],cols:['IPv6 Address','Link-layer','State'],rows:[{id:'n1',c:[A.r1,'-','INCOMPLETE']}]}},
    r1:{nd:{t:['R1 IPv6 邻居表（示意）','R1 IPv6 neighbor table (illustrative)'],cols:['IPv6 Address','Link-layer','State','Interface'],rows:[{id:'m1',c:[A.pc,MAC.pc,'STALE','GE1/0/0']}]}}},
  flows:[
  /* ---------- 流程 0：认识 IPv6 地址（一页，128 位地址结构图） ---------- */
  {id:'intro',t:['认识 IPv6 地址','About IPv6 addresses'],kb:['ipv6nd'],page:true,scene:addrScene(),
   pick:Object.fromEntries(['full','gp','sid','iid','cmp','ll','gua','ula','mc','spec'].map(k=>[k,[{add:['ipv6',{src:V(A.pc,'PC','PC'),dst:V(A.r1,'R1','R1'),nh:V('58','ICMPv6','ICMPv6'),hlim:'64'}]}]])),
   steps:[
    {dev:'full',hl:[],ops:[],
     t:['IPv6（Internet Protocol version 6，RFC 8200）的地址长度为 128 位，写成 8 组十六进制数，每组 16 位，用冒号分隔。全球单播地址分为三部分：全球路由前缀、子网 ID 和接口标识，前两部分合起来是 64 位的网段前缀。IPv6 不使用广播，原来由广播完成的功能改用组播，ARP 由 ICMPv6 的邻居发现（ND，Neighbor Discovery）代替。','IPv6 (Internet Protocol version 6, RFC 8200) uses 128-bit addresses written as 8 groups of 16 bits in hexadecimal, separated by colons. A global unicast address has three parts: the global routing prefix, the subnet ID and the interface ID; the first two together form the 64-bit network prefix. IPv6 has no broadcast: what broadcast used to do is done with multicast, and ARP is replaced by Neighbor Discovery (ND) in ICMPv6.'],
     tip:['点击地址的某个部分或某类地址，图中显示细节，右侧显示它的作用和工作原理。','Click a part of the address or an address type to see its details in the diagram and how it works on the right.']}]},

  /* ---------- 流程 1：NS/NA 地址解析 ---------- */
  {id:'nsna',t:['NS/NA 地址解析','NS/NA address resolution'],kb:['ipv6nd','nd-ns'],start:'pc',tbls:['nd'],
   scene:calcScene({strip:[PC0,R10],links:[{a:'pc',b:'r1',pa:'',pb:'GE1/0/0',ha:'',hb:'',net:''}],from:1,
     c1t:['要解析的地址：R1','Address to resolve: R1'],addr:A.r1,low:['…:0000:0001 → 00:0001','…:0000:0001 → 00:0001'],snm:'FF02::1:FF00:1',mac:'3333-FF00-0001'}),
   init:[{row:['pc.nd','del','n1']},{row:['r1.nd','del','m1']}],
   foot:['ND 用 NS 和 NA 代替 ARP 的请求和应答。NS 发往目标地址的被请求节点组播地址，链路上只有少数接口会处理它，而不是像 ARP 广播那样由所有主机处理。','ND replaces the ARP request and reply with NS and NA. An NS goes to the solicited-node multicast address of the target, so only a few interfaces on the link process it, instead of every host as with an ARP broadcast.'],
   steps:[
    {dev:'pc',hl:['pc'],ops:[],
     t:['PC 要向同一链路上的 R1（2001:DB8:0:1::1）发送报文。封装以太网头需要 R1 的 MAC 地址，但 IPv6 邻居表中没有对应表项。','The PC needs to send a packet to R1 (2001:DB8:0:1::1) on the same link. Encapsulating the Ethernet header requires R1\'s MAC address, but the IPv6 neighbor table has no matching entry.'],
     pts:[['IPv6 邻居表的作用与 IPv4 的 ARP 表相同：保存同一链路上邻居的 IPv6 地址与链路层地址的映射。','The IPv6 neighbor table plays the role of the IPv4 ARP table: it maps the IPv6 addresses of on-link neighbors to their link-layer addresses.']]},
    {dev:'pc',hl:['pc','r1','c1','c2','c3','c4'],ops:[{add:['icmp6',{type:V('135','NS 邻居请求','Neighbor Solicitation'),flags:V('—','NS 没有标志位','no flags in an NS'),target:V(A.r1,'要解析的地址','address to resolve'),lla:V(MAC.pc,'PC 的 MAC','PC MAC')}]},
       {add:['ipv6',{src:V(A.pc,'PC','PC'),dst:V('FF02::1:FF00:1','被请求节点组播地址','solicited-node multicast'),nh:V('58','ICMPv6','ICMPv6'),hlim:V('255','ND 报文固定为 255','always 255 for ND')}]},
       {add:['eth',ETH6(V('3333-FF00-0001','组播 MAC','multicast MAC'),V(MAC.pc,'PC','PC'))]},
       {row:['pc.nd','add','n1']},{move:['pc','r1']}],
     tb:{'pc.nd':{legend:['INCOMPLETE：已发送 NS，尚未收到 NA。','INCOMPLETE: NS sent, no NA received yet.']}},
     t:['PC 发送 NS（Neighbor Solicitation，邻居请求，ICMPv6 类型 135）：目标地址为 R1 的地址，选项中携带 PC 的 MAC。IPv6 目的地址不是 R1 的地址，而是由它计算出的被请求节点组播地址 FF02::1:FF00:1，以太网目的 MAC 为对应的组播 MAC 3333-FF00-0001。PC 新建表项，状态为 INCOMPLETE。','The PC sends a Neighbor Solicitation (NS, ICMPv6 type 135) whose target is R1\'s address, with the PC\'s MAC in an option. The IPv6 destination is not R1\'s address but the solicited-node multicast address computed from it, FF02::1:FF00:1, and the Ethernet destination is the matching multicast MAC 3333-FF00-0001. The PC creates an entry in the INCOMPLETE state.'],
     pts:[['被请求节点组播地址由 FF02::1:FF00:0/104 加上目标地址的低 24 位组成。每个接口为自己的每个单播地址加入对应的组。','A solicited-node multicast address is FF02::1:FF00:0/104 plus the low 24 bits of the target address. Every interface joins the group for each of its unicast addresses.'],
          ['跳数限制固定为 255。接收方只处理跳数限制为 255 的 ND 报文，以此保证报文来自本链路，没有经过路由器转发。','The hop limit is always 255. Receivers accept ND messages only with hop limit 255, which proves they come from the local link and were not routed.']]},
    {dev:'r1',hl:['r1','pc'],ops:[{at:'r1'},{row:['r1.nd','add','m1']},{clear:true},
       {add:['icmp6',{type:V('136','NA 邻居通告','Neighbor Advertisement'),flags:V('R=1 S=1 O=1','路由器、应答、覆盖','router, solicited, override'),target:V(A.r1,'R1 自己的地址','R1 own address'),lla:V(MAC.r1,'R1 的 MAC（解析结果）','R1 MAC (the result)')}]},
       {add:['ipv6',{src:V(A.r1,'R1','R1'),dst:V(A.pc,'PC','PC'),nh:V('58','ICMPv6','ICMPv6'),hlim:'255'}]},
       {add:['eth',ETH6(V(MAC.pc,'PC','PC'),V(MAC.r1,'R1','R1'))]},{move:['r1','pc']}],
     tb:{'r1.nd':{legend:['R1 根据 NS 中的源地址和链路层地址选项生成表项，状态为 STALE。','R1 creates an entry from the NS source address and link-layer address option, in the STALE state.']}},
     t:['R1 已加入 FF02::1:FF00:1 组，收到 NS 后发现目标地址是自己的地址，回复 NA（Neighbor Advertisement，邻居通告，ICMPv6 类型 136）。NA 以单播发给 PC，选项中携带 R1 的 MAC；S 标志为 1 表示这是对 NS 的应答，R 标志为 1 表示发送方是路由器。','R1 has joined FF02::1:FF00:1; it receives the NS, finds that the target is its own address and replies with a Neighbor Advertisement (NA, ICMPv6 type 136). The NA is unicast to the PC with R1\'s MAC in an option; the S flag set to 1 marks it as a reply to an NS, and the R flag set to 1 means the sender is a router.'],
     pts:[['O（Override）标志为 1 时，接收方用 NA 中的链路层地址覆盖已有表项。','When the O (override) flag is set, the receiver overwrites an existing entry with the link-layer address in the NA.'],
          ['R1 从 NS 中学到 PC 的地址，但这一信息未经确认，表项状态为 STALE。','R1 learns the PC\'s address from the NS, but this has not been confirmed, so the entry is STALE.']]},
    {dev:'pc',hl:['pc'],ops:[{at:'pc'},{cell:['pc.nd','n1',1,MAC.r1]},{cell:['pc.nd','n1',2,'REACHABLE']}],
     tb:{'pc.nd':{pick:'n1',legend:['REACHABLE：最近确认过邻居可达。超过可达时间后变为 STALE，再次使用时经 DELAY、PROBE 状态重新确认。','REACHABLE: reachability was confirmed recently. After the reachable time it becomes STALE; when used again it is reconfirmed through the DELAY and PROBE states.']}},
     t:['PC 收到 NA，把 R1 的 MAC 写入邻居表，状态变为 REACHABLE。缓存的报文以 R1 的 MAC 为目的 MAC 封装后发出。','The PC receives the NA, writes R1\'s MAC into the neighbor table and the state becomes REACHABLE. The held packet is encapsulated with R1\'s MAC as the destination MAC and sent.'],
     pts:[['邻居状态共五种：INCOMPLETE、REACHABLE、STALE、DELAY、PROBE（RFC 4861）。','There are five neighbor states: INCOMPLETE, REACHABLE, STALE, DELAY and PROBE (RFC 4861).']]}]},

  /* ---------- 流程 2：重复地址检测 DAD ---------- */
  {id:'dad',t:['重复地址检测 DAD','Duplicate Address Detection'],kb:['ipv6nd','nd-dad'],start:'pc',
   scene:calcScene({strip:[{...PC0,s:[[A.pc+'（试用）',A.pc+' (tentative)'],MAC.pc]},
       {id:'lan',kb:'nd-dad',x:600,y:70,w:150,h:46,vx:200,vy:120,vw:110,vh:40,t:['链路','Link'],s:[]},
       {...R10},
       {id:'pc2',kb:'nd-dad',pk:'r',x:600,y:155,w:230,vx:200,vy:200,vw:200,from:2,cls:'bad',t:['PC2（地址冲突时）','PC2 (if duplicate)'],s:[A.pc,MAC.pc2]}],
     links:[{a:'pc',b:'lan',pa:'',pb:'',ha:'',hb:'',net:''},{a:'lan',b:'r1',pa:'',pb:'',ha:'',hb:'',net:''},{a:'pc2',b:'lan',pa:'',pb:'',ha:'',hb:'',net:'',from:2}],from:0,dy:100,
     c1t:['要检测的地址：PC 自己的新地址','Address to check: the PC\'s new address'],addr:A.pc,low:['…:0000:0010 → 00:0010','…:0000:0010 → 00:0010'],snm:'FF02::1:FF00:10',mac:'3333-FF00-0010'}),
   foot:['DAD 在地址启用前确认链路上没有其他接口使用同一地址：发送以自己的新地址为目标的 NS，收不到 NA 才启用。全球单播地址和链路本地地址都要经过 DAD。','DAD confirms, before an address is used, that no other interface on the link has it: the node sends an NS targeting its new address and enables the address only if no NA comes back. Both global unicast and link-local addresses go through DAD.'],
   steps:[
    {dev:'pc',hl:['pc','lan','r1','c1','c2','c3','c4'],ops:[{add:['icmp6',{type:V('135','NS 邻居请求','Neighbor Solicitation'),flags:V('—','NS 没有标志位','no flags in an NS'),target:V(A.pc,'自己的新地址','own new address'),lla:V('—','不携带：源地址未指定','omitted: source is unspecified')}]},
       {add:['ipv6',{src:V('::','未指定地址','unspecified address'),dst:V('FF02::1:FF00:10','被请求节点组播地址','solicited-node multicast'),nh:V('58','ICMPv6','ICMPv6'),hlim:'255'}]},
       {add:['eth',ETH6(V('3333-FF00-0010','组播 MAC','multicast MAC'),V(MAC.pc,'PC','PC'))]},{move:['pc','lan']},{move:['lan','r1']}],
     t:['PC 配置了新地址 2001:DB8:0:1::10，该地址先处于试用（tentative）状态，不能用于通信。PC 发送 NS，目标地址就是这个新地址；源地址为未指定地址 ::，因为新地址尚未确认可用；目的地址为新地址的被请求节点组播地址 FF02::1:FF00:10。','The PC is configured with the new address 2001:DB8:0:1::10, which starts as tentative and cannot be used yet. The PC sends an NS whose target is this new address; the source is the unspecified address :: because the new address is not yet confirmed; the destination is its solicited-node multicast address FF02::1:FF00:10.'],
     pts:[['R1 没有加入 FF02::1:FF00:10 组（它的地址低 24 位不同），网卡直接过滤这个帧。','R1 has not joined FF02::1:FF00:10 (its address has different low 24 bits), so its NIC filters the frame.'],
          ['源地址为 :: 时 NS 不携带源链路层地址选项。','When the source is ::, the NS carries no source link-layer address option.']]},
    {dev:'pc',hl:['pc'],ops:[{clear:true},{at:'pc'}],
     t:['在等待时间内没有收到以该地址为目标的 NA，说明链路上没有其他接口使用这个地址。地址从试用状态变为可用，PC 开始用它收发报文。','No NA for this address arrives within the wait time, so no other interface on the link uses it. The address leaves the tentative state and the PC starts sending and receiving with it.'],
     pts:[['发送 NS 的次数和间隔可以配置；RFC 4862 默认发送 1 次，等待 1 秒。','The number of NS transmissions and the interval are configurable; RFC 4862 defaults to one transmission and a 1-second wait.']]},
    {dev:'pc2',hl:['pc2','lan','pc'],ops:[{clear:true},
       {add:['icmp6',{type:V('136','NA 邻居通告','Neighbor Advertisement'),flags:V('S=0 O=1','不是应答，覆盖','not solicited, override'),target:V(A.pc,'冲突的地址','duplicate address'),lla:V(MAC.pc2,'PC2 的 MAC','PC2 MAC')}]},
       {add:['ipv6',{src:V(A.pc,'PC2','PC2'),dst:V('FF02::1','所有节点组播地址','all-nodes multicast'),nh:V('58','ICMPv6','ICMPv6'),hlim:'255'}]},
       {add:['eth',ETH6(V('3333-0000-0001','组播 MAC','multicast MAC'),V(MAC.pc2,'PC2','PC2'))]},{move:['pc2','lan']},{move:['lan','pc']}],
     t:['另一种情况：链路上的 PC2 已经在使用 2001:DB8:0:1::10。PC2 收到 DAD 的 NS 后回复 NA。由于 NS 的源地址是 ::，无法单播回复，NA 发往所有节点组播地址 FF02::1，S 标志为 0。PC 收到后判定地址重复，不启用该地址。','The other case: PC2 on the link already uses 2001:DB8:0:1::10. PC2 receives the DAD NS and replies with an NA. Because the NS source is ::, a unicast reply is impossible, so the NA goes to the all-nodes multicast address FF02::1 with the S flag 0. The PC concludes the address is a duplicate and does not enable it.'],
     pts:[['手工配置的地址重复时需要人工处理，例如更换地址。','A duplicate manually configured address needs manual action, such as changing the address.']]}]}]};
}
