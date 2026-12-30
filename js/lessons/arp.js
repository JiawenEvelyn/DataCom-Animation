/* 课程：A4 ARP（spec 003 第 4 节）
   流程 0 认识 ARP、1 同网段解析（M2 动效原型）、2 跨网段解析网关、3 表项老化。
   老化时间、探测次数是可配置参数，这里不写具体数值（华为百科只列出参数名称）。
   地址、MAC（本地管理地址段）都是示意。接入交换机只负责把帧转发出去，MAC 学习在交换机演示里讲过。 */
{
const MAC={pc:'0200-0000-0010',pc2:'0200-0000-0020',r1a:'0200-0000-0101',r1b:'0200-0000-0102',srv:'0200-0000-0050'};
const OWN={pc:['PC','PC'],pc2:['PC2','PC2'],r1a:['R1 GE1/0/0','R1 GE1/0/0'],srv:['服务器','Server']};
const V=(v,zh,en)=>({v,o:zh?[zh,en]:null});
const mac=k=>V(MAC[k],...OWN[k]);
const BCAST=V('FFFF-FFFF-FFFF','广播','broadcast');
const ZERO=V('0000-0000-0000','还不知道，填 0','unknown, all zeros');
const ip=(a,zh,en)=>V(a,zh,en);
const ETH_ARP=(d,s)=>({dmac:d,smac:s,type:V('0x0806','ARP','ARP')});
const REQ={op:V('1','请求','request'),smac:mac('pc'),sip:ip('10.1.1.10','PC','PC'),tmac:ZERO,tip:ip('10.1.1.20','PC2','PC2')};
const ICMP={body:V('ICMP Echo','ping','ping')};
const IPV4={src:ip('10.1.1.10','PC','PC'),dst:ip('10.1.1.20','PC2','PC2'),ttl:'64',proto:V('1','ICMP','ICMP')};
const IPSRV={src:ip('10.1.1.10','PC','PC'),dst:ip('172.16.1.5','服务器','Server'),ttl:'64',proto:V('1','ICMP','ICMP')};
const COLS=['IP','MAC','Type','Interface'];
const R1COLS=['IP ADDRESS','MAC ADDRESS','INTERFACE'];

/* ---------- 流程 0 的舞台：ARP 报文结构图（2026-12-30：按 A1 的规则，不用拓扑） ----------
   上方是以太网帧头（类型 0x0806），下方是 28 字节的 ARP 报文，按行排列；点字段后右侧（手机在下方）显示细节框 */
function arpScene(){const D=['ARP 报文','ARP packet'];
  const F=(id,kb,x,y,w,vy,t,s)=>({id,kb,x,y,w,h:70,vx:110,vy,vw:200,vh:60,dn:D,t,s});
  const B=n=>[n+' 字节',n+(n>1?' bytes':' byte')];
  const nodes=[
    {id:'eth',kb:'eth-type',x:560,y:95,w:780,h:60,vx:215,vy:40,vw:410,vh:56,dn:D,t:['以太网帧头','Ethernet header'],s:[['目的 MAC · 源 MAC · 类型 0x0806（ARP）','Dest. MAC · Source MAC · Type 0x0806 (ARP)']]},
    F('ht','arp-fixed',250,245,140,150,['硬件类型','Hardware type'],[B(2),['1（以太网）','1 (Ethernet)']]),
    F('pt','arp-fixed',396,245,140,216,['协议类型','Protocol type'],[B(2),['0x0800（IPv4）','0x0800 (IPv4)']]),
    F('hl','arp-fixed',537,245,130,282,['硬件地址长度','HW length'],[B(1),'6']),
    F('pl','arp-fixed',673,245,130,348,['协议地址长度','Proto. length'],[B(1),'4']),
    F('op','arp-op',842,245,196,414,['操作码','Opcode'],[B(2),['1 请求 · 2 应答','1 request · 2 reply']]),
    F('sm','arp-sender',390,345,420,480,['发送方 MAC','Sender MAC'],[B(6),MAC.pc]),
    F('si','arp-sender',773,345,334,546,['发送方 IP','Sender IP'],[B(4),'10.1.1.10']),
    F('tm','arp-target',390,445,420,612,['目标 MAC','Target MAC'],[B(6),['0000-0000-0000（请求中未知）','0000-0000-0000 (unknown in a request)']]),
    F('ti','arp-target',773,445,334,678,['目标 IP','Target IP'],[B(4),['10.1.1.20（要解析的地址）','10.1.1.20 (address to resolve)']])];
  const det=(id,kb,y,vy,when,t,s)=>({id,kb,x:1140,y,w:300,h:84,vx:330,vy,vw:210,vh:76,cls:'det',dn:D,when,t,s});
  nodes.push(det('dF','arp-fixed',245,216,['ht','pt','hl','pl'],['以太网上解析 IPv4','IPv4 over Ethernet'],[['四个字段取值固定','Fixed values'],['ARP 报文共 28 字节','ARP packet: 28 bytes']]),
    det('dO','arp-op',245,414,['op'],['1 = 请求，2 = 应答','1 = request, 2 = reply'],[['请求：广播发送','Request: broadcast'],['应答：单播返回','Reply: unicast']]),
    det('dS','arp-sender',345,513,['sm','si'],['发送方：自己的地址','Sender: own addresses'],[['接收方据此生成或刷新表项','Receivers learn or refresh entries'],['应答中即为解析结果','In a reply: the result']]),
    det('dT','arp-target',445,645,['tm','ti'],['目标 IP：要解析的地址','Target IP: address to resolve'],[['请求中目标 MAC 填全 0','Target MAC all zeros in a request'],['目标 IP 是本机才回复','Reply only if the target IP is own']]));
  const links=[['op','dO',['op']],['pl','dF',['ht','pt','hl','pl']],['si','dS',['sm','si']],['ti','dT',['tm','ti']]].map(([a,b,when])=>({a,b,when,pa:'',pb:'',ha:'',hb:'',net:'',cls:'det'}));
  const areas=[{t:['ARP 报文（28 字节）','ARP packet (28 bytes)'],kb:'arp',x:165,y:180,w:790,h:310,v:[0,85,220,631]}];
  return {pad:40,areas,nodes,links}}

LESSONS.arp={
  id:'arp',kb:'arp',t:['ARP 地址解析','ARP address resolution'],
  src:[[['华为百科：什么是 ARP','Huawei IP Encyclopedia: What is ARP'],'https://info.support.huawei.com/info-finder/encyclopedia/en/ARP.html'],
    ['RFC 826 · ARP','https://www.rfc-editor.org/rfc/rfc826']],
  scene:{
    nodes:[
      {id:'pc',kb:'ipaddr',x:120,y:200,vx:95,vy:60,vw:150,t:['PC','PC'],s:['10.1.1.10/24',MAC.pc]},
      {id:'pc2',kb:'ipaddr',pk:'b',x:420,y:400,vx:300,vy:60,vw:150,t:['PC2','PC2'],s:['10.1.1.20/24',MAC.pc2]},
      {id:'sw',kb:'arp',x:420,y:200,vx:197,vy:200,w:200,vw:180,t:['接入交换机','Access switch'],s:[['二层转发（示意）','Layer 2 (illustrative)']]},
      {id:'r1',kb:'arp',x:720,y:200,vx:197,vy:340,t:['路由器 R1','Router R1'],s:['10.1.1.1/24',MAC.r1a]},
      {id:'srv',kb:'ipaddr',x:1000,y:200,vx:197,vy:480,t:['服务器','Server'],s:['172.16.1.5/24',['在另一个网段','on another subnet']]}],
    links:[
      {a:'pc',b:'sw',pa:'',pb:'',ha:'.10',hb:'',net:''},
      {a:'pc2',b:'sw',pa:'',pb:'',ha:'.20',hb:'',net:''},
      {a:'sw',b:'r1',pa:'',pb:'GE1/0/0',ha:'',hb:'.1',net:'10.1.1.0/24'},
      {a:'r1',b:'srv',pa:'GE1/0/1',pb:'eth0',ha:'.1',hb:'.5',net:'172.16.1.0/24'}]},
  tables:{
    pc:{arp:{t:['PC ARP 缓存','PC ARP cache'],cols:COLS,rows:[{id:'p2',c:['10.1.1.20',MAC.pc2,'dynamic','eth0']},{id:'g1',c:['10.1.1.1',MAC.r1a,'dynamic','eth0']}]}},
    pc2:{arp:{t:['PC2 ARP 缓存','PC2 ARP cache'],cols:COLS,rows:[{id:'k1',c:['10.1.1.10',MAC.pc,'dynamic','eth0']}]}},
    r1:{arp:{t:['R1 ARP 表 display arp（节选）','R1: display arp (excerpt)'],cols:R1COLS,rows:[{id:'k0',c:['10.1.1.10',MAC.pc,'GE1/0/0']},{id:'s1',c:['172.16.1.5',MAC.srv,'GE1/0/1']}]}}},
  flows:[
  /* ---------- 流程 0：认识 ARP（2026-12-30：一页讲完，舞台是 ARP 报文结构图，点字段看细节和讲解） ---------- */
  {id:'intro',t:['认识 ARP','About ARP'],kb:['arp'],page:true,scene:arpScene(),
   /* 点字段：右侧报文卡片显示 PC 解析 10.1.1.20 的 ARP 请求 */
   pick:Object.fromEntries(['ht','pt','hl','pl','op','sm','si','tm','ti','eth'].map(k=>[k,[{add:['arp',REQ]},{add:['eth',ETH_ARP(BCAST,mac('pc'))]}]])),
   steps:[
    {dev:'eth',hl:[],ops:[],
     t:['ARP（Address Resolution Protocol，地址解析协议，RFC 826）根据已知的 IPv4 地址获取同一网段内对应接口的 MAC 地址。发送以太网帧必须填写目的 MAC，而发送方通常只知道对端的 IP 地址，因此需要先解析。请求以广播发送，目标设备以单播回复应答，解析结果存入 ARP 表，在老化时间内重复使用。','ARP (Address Resolution Protocol, RFC 826) obtains the MAC address of the interface that owns a known IPv4 address on the same subnet. An Ethernet frame needs a destination MAC, while the sender usually knows only the peer\'s IP address, so the address must be resolved first. The request is broadcast, the target replies by unicast, and the result is stored in the ARP table and reused until it ages out.'],
     tip:['点击 ARP 报文中的某个字段，图中显示该字段的细节，右侧显示它的作用和工作原理。','Click a field of the ARP packet to see its details in the diagram and how it works on the right.']}]},

  /* ---------- 流程 1：同网段解析（原型，6 步） ---------- */
  {id:'same',t:['同网段地址解析','Address resolution on the same subnet'],kb:['arp'],start:'pc',
   init:[{row:['pc.arp','del','p2']},{row:['pc.arp','del','g1']},{row:['pc2.arp','del','k1']},{row:['r1.arp','del','k0']}],
   foot:['ARP 请求以广播发送，同一广播域内的设备均能收到；只有目标设备回复应答，应答以单播发送。通信双方均记录对端的 IP 与 MAC 映射，后续数据帧据此封装目的 MAC。','The ARP request is broadcast and reaches every device in the broadcast domain; only the target replies, by unicast. Both sides record the peer\'s IP-to-MAC mapping and use it as the destination MAC for later frames.'],
   steps:[
    {dev:'pc',hl:['pc'],ops:[],
     t:['PC 需要向同网段的 PC2（10.1.1.20）发送 ping 报文。封装以太网头需要 PC2 的 MAC 地址，但 ARP 缓存中没有对应表项。','The PC needs to send a ping to PC2 (10.1.1.20) on the same subnet. Encapsulating the Ethernet header requires PC2\'s MAC address, but the ARP cache has no matching entry.'],
     pts:[['目的地址与本机在同一网段时，ARP 直接解析目的主机的 MAC 地址。','When the destination is on the local subnet, ARP resolves the MAC address of the destination host itself.'],
          ['待发送的 ping 报文缓存在 PC 中，地址解析完成后再发送。','The pending ping is held in the PC and sent after resolution completes.']]},
    {dev:'pc',hl:['pc','sw'],ops:[{add:['arp',REQ]},{add:['eth',ETH_ARP(BCAST,mac('pc'))]},{move:['pc','sw']}],
     t:['PC 发送 ARP 请求：操作码为 1；发送方 IP 和 MAC 为本机地址；目标 IP 为 10.1.1.20；目标 MAC 未知，填充全 0。以太网头的目的 MAC 为全 F，即广播地址。','The PC sends an ARP request: opcode 1; sender IP and MAC are its own; target IP is 10.1.1.20; the target MAC is unknown and set to all zeros. The Ethernet destination MAC is all F, the broadcast address.'],
     pts:[['以太网类型字段 0x0806 表示帧中承载的是 ARP 报文。','EtherType 0x0806 indicates that the frame carries an ARP packet.'],
          ['ARP 报文长度为 42 字节，其中以太网头 14 字节，ARP 数据 28 字节。','An ARP packet is 42 bytes long: a 14-byte Ethernet header and 28 bytes of ARP data.']]},
    {dev:'r1',hl:['pc2','r1'],ops:[{moves:[['sw','pc2'],['sw','r1']]}],
     t:['交换机将广播帧从除入端口外的所有端口转发，同网段的 PC2 和 R1 均收到该请求。R1 判断目标 IP 不是本接口地址，不回复应答。','The switch forwards the broadcast out of every port except the ingress port, so PC2 and R1 on the subnet both receive the request. R1 determines that the target IP is not its interface address and does not reply.'],
     pts:[['根据 RFC 826 的处理规则：若已有发送方的表项则予以更新；仅当本机是目标时才新建表项。因此 R1 的 ARP 表未发生变化。','Under the RFC 826 rules, an existing entry for the sender is updated, but a new entry is created only when the receiver is the target. R1\'s ARP table therefore does not change.'],
          ['广播报文仅在本广播域内传播，路由器不会将其转发到其他接口。','A broadcast is confined to its broadcast domain; the router does not forward it to other interfaces.']]},
    {dev:'pc2',hl:['pc2'],ops:[{at:'pc2'},{row:['pc2.arp','add','k1']}],
     t:['PC2 判断目标 IP 为本机地址，首先根据请求中的发送方字段生成表项：10.1.1.10 对应 PC 的 MAC 地址。','PC2 determines that the target IP is its own address and first creates an entry from the sender fields of the request: 10.1.1.10 maps to the PC\'s MAC address.'],
     pts:[['RFC 826 规定目标设备在发送应答前先记录发送方的映射，因此应答报文和后续通信无需再次解析。','RFC 826 has the target record the sender\'s mapping before replying, so neither the reply nor later traffic needs another resolution.']]},
    {dev:'pc2',hl:['pc2','sw','pc'],ops:[{set:['arp.op',V('2','应答','reply')]},{set:['arp.tmac',mac('pc')]},{set:['arp.tip',ip('10.1.1.10','PC','PC')]},{set:['arp.smac',mac('pc2')]},{set:['arp.sip',ip('10.1.1.20','PC2','PC2')]},
       {set:['eth.dmac',mac('pc')]},{set:['eth.smac',mac('pc2')]},{move:['pc2','sw']},{move:['sw','pc']}],
     t:['PC2 回复 ARP 应答：操作码改为 2，发送方与目标字段互换，发送方 MAC 填入 PC2 的 MAC 地址，即请求方所需的解析结果。应答以单播发送给 PC。','PC2 returns an ARP reply: the opcode becomes 2, the sender and target fields are swapped, and the sender MAC is set to PC2\'s MAC address, which is the result the requester needs. The reply is unicast to the PC.'],
     pts:[['RFC 826 中，应答由请求报文交换发送方与目标字段并修改操作码生成。','In RFC 826, the reply is built from the request by swapping the sender and target fields and changing the opcode.'],
          ['交换机已从广播帧中学习到 PC 的 MAC 地址所在端口，因此应答只从该端口转发。','The switch has learned the PC\'s port from the broadcast frame, so the reply is forwarded out of that port only.']]},
    {dev:'pc',hl:['pc','sw','pc2'],ops:[{row:['pc.arp','add','p2']},{del:'eth'},{del:'arp'},{add:['data',ICMP]},{add:['ipv4',IPV4]},{add:['eth',{dmac:mac('pc2'),smac:mac('pc'),type:V('0x0800','IPv4','IPv4')}]},{move:['pc','sw']},{move:['sw','pc2']}],
     t:['PC 将 10.1.1.20 与 PC2 MAC 地址的映射写入 ARP 缓存，随后封装缓存中的 ping 报文：以太网头的目的 MAC 为 PC2 的 MAC 地址，以单播发送。','The PC writes the mapping of 10.1.1.20 to PC2\'s MAC address into its ARP cache, then encapsulates the pending ping with PC2\'s MAC as the Ethernet destination and sends it by unicast.'],
     pts:[['动态表项具有老化时间。老化前设备会发送探测报文，未收到应答时删除表项。','Dynamic entries have an aging time. Before an entry ages out the device sends probes and deletes the entry if no reply is received.'],
          ['表项有效期内，发往 PC2 的报文直接查询 ARP 缓存，不再发送 ARP 请求。','While the entry is valid, packets to PC2 use the ARP cache directly without another ARP request.']]}]},

  /* ---------- 流程 2：跨网段解析网关 ---------- */
  {id:'gw',t:['跨网段解析网关','Resolving the gateway across subnets'],kb:['arp'],start:'pc',
   init:[{row:['pc.arp','del','g1']},{row:['r1.arp','del','k0']}],
   foot:['目的地址不在本网段时，主机解析的是网关的 MAC 地址，而不是目的主机的 MAC 地址。报文在每一段链路上重新封装以太网头，IP 头的源、目的地址保持不变。','When the destination is on another subnet, the host resolves the gateway\'s MAC address rather than the destination host\'s. The Ethernet header is rebuilt on every link, while the source and destination IP addresses stay the same.'],
   steps:[
    {dev:'pc',hl:['pc','r1'],ops:[{add:['data',ICMP]},{add:['ipv4',IPSRV]},{add:['eth',{dmac:V('????-????-????','未知','unknown'),smac:mac('pc'),type:V('0x0800','IPv4','IPv4')}]}],
     t:['PC 需要向服务器 172.16.1.5 发送 ping 报文。PC 用本机掩码 /24 计算网络地址：10.1.1.0 与 172.16.1.0 不同，目的地址不在本网段，报文应发往默认网关 10.1.1.1。','The PC needs to ping the server at 172.16.1.5. Applying its /24 mask, the PC compares network addresses: 10.1.1.0 differs from 172.16.1.0, so the destination is off-subnet and the packet goes to the default gateway 10.1.1.1.'],
     pts:[['跨网段通信时，以太网头的目的 MAC 应为网关接口的 MAC 地址；IP 头的目的地址仍为服务器地址。','For off-subnet traffic, the Ethernet destination MAC is the gateway interface\'s MAC address, while the IP destination remains the server\'s address.'],
          ['PC 的 ARP 缓存中没有 10.1.1.1 的表项，需要先解析网关的 MAC 地址。','The PC\'s ARP cache has no entry for 10.1.1.1, so it must first resolve the gateway\'s MAC address.']]},
    {dev:'r1',hl:['pc','sw','pc2','r1'],ops:[{del:'eth'},{del:'ipv4'},{del:'data'},{add:['arp',{...REQ,tip:ip('10.1.1.1','网关','gateway')}]},{add:['eth',ETH_ARP(BCAST,mac('pc'))]},{move:['pc','sw']},{moves:[['sw','pc2'],['sw','r1']]}],
     t:['PC 广播 ARP 请求，目标 IP 为网关地址 10.1.1.1。交换机将请求泛洪到 PC2 和 R1；PC2 不是目标且没有 PC 的表项，丢弃该请求。','The PC broadcasts an ARP request whose target IP is the gateway address 10.1.1.1. The switch floods it to PC2 and R1; PC2 is not the target and has no entry for the PC, so it discards the request.'],
     pts:[['ARP 请求中的目标 IP 为网关地址，而不是服务器地址。ARP 只在本网段内解析地址。','The target IP of the request is the gateway address, not the server address. ARP resolves addresses only within the local subnet.']]},
    {dev:'r1',hl:['r1','sw','pc'],ops:[{at:'r1'},{row:['r1.arp','add','k0']},{set:['arp.op',V('2','应答','reply')]},{set:['arp.tmac',mac('pc')]},{set:['arp.tip',ip('10.1.1.10','PC','PC')]},{set:['arp.smac',mac('r1a')]},{set:['arp.sip',ip('10.1.1.1','R1 GE1/0/0','R1 GE1/0/0')]},
       {set:['eth.dmac',mac('pc')]},{set:['eth.smac',mac('r1a')]},{move:['r1','sw']},{move:['sw','pc']}],
     tb:{'r1.arp':{pick:'k0',legend:['「★」：R1 是请求的目标，根据请求中的发送方字段新建 PC 的表项。','"★": R1 is the target, so it creates an entry for the PC from the sender fields of the request.']}},
     t:['R1 判断目标 IP 为接口 GE1/0/0 的地址，记录 PC 的表项，并以单播回复 ARP 应答。应答中的发送方 MAC 为 GE1/0/0 的 MAC 地址。','R1 determines that the target IP is the address of interface GE1/0/0, records an entry for the PC, and returns a unicast ARP reply. The sender MAC in the reply is the MAC address of GE1/0/0.'],
     pts:[['路由器的每个三层以太网接口都有各自的 MAC 地址，应答中填写的是接收请求的接口的 MAC 地址。','Each Layer 3 Ethernet interface on a router has its own MAC address; the reply carries the MAC of the interface that received the request.']]},
    {dev:'pc',hl:['pc','sw','r1'],ops:[{row:['pc.arp','add','g1']},{del:'eth'},{del:'arp'},{add:['data',ICMP]},{add:['ipv4',IPSRV]},{add:['eth',{dmac:mac('r1a'),smac:mac('pc'),type:V('0x0800','IPv4','IPv4')}]},{move:['pc','sw']},{move:['sw','r1']}],
     tb:{'pc.arp':{pick:'g1',legend:['「★」：网关表项。所有发往其他网段的报文都使用这条表项封装目的 MAC。','"★": the gateway entry. Every packet to another subnet uses it for the destination MAC.']}},
     t:['PC 写入网关表项后封装 ping 报文：IP 头的目的地址为 172.16.1.5，以太网头的目的 MAC 为 R1 GE1/0/0 的 MAC 地址。','After storing the gateway entry, the PC encapsulates the ping: the IP destination is 172.16.1.5, and the Ethernet destination MAC is the MAC of R1 GE1/0/0.'],
     pts:[['同一个网关表项可用于发往所有其他网段的报文，PC 无需解析远端主机的 MAC 地址。','The same gateway entry serves packets to every other subnet; the PC never resolves the MAC addresses of remote hosts.']]},
    {dev:'r1',hl:['r1','srv'],ops:[{at:'r1'},{set:['ipv4.ttl','63']},{set:['eth.dmac',mac('srv')]},{set:['eth.smac',V(MAC.r1b,'R1 GE1/0/1','R1 GE1/0/1')]},{move:['r1','srv']}],
     tb:{'r1.arp':{pick:'s1',legend:['「★」：出接口 GE1/0/1 上服务器的表项，提供下一段链路的目的 MAC。','"★": the server\'s entry on egress GE1/0/1 supplies the destination MAC for the next link.']}},
     t:['R1 查路由表确定出接口为 GE1/0/1，再查 ARP 表获得服务器的 MAC 地址。R1 将 TTL 减 1，重新封装以太网头后转发给服务器。','R1 looks up its routing table to find egress interface GE1/0/1, then looks up its ARP table for the server\'s MAC address. R1 decrements the TTL, rebuilds the Ethernet header and forwards the packet to the server.'],
     pts:[['以太网头只在一段链路内有效，路由器转发时会重新封装；IP 头的源、目的地址不变。','An Ethernet header is valid only on one link and is rebuilt at each router; the source and destination IP addresses do not change.'],
          ['若 R1 的 ARP 表中没有服务器的表项，R1 会在 GE1/0/1 所在网段发送 ARP 请求进行解析。','If R1 had no entry for the server, it would send an ARP request on the GE1/0/1 subnet to resolve it.']]}]},

  /* ---------- 流程 3：表项老化（华为百科 ARP 词条：老化探测、接口 Down 立即删除） ---------- */
  {id:'aging',t:['表项老化','Entry aging'],kb:['arp'],start:'r1',
   init:[],
   foot:['动态 ARP 表项依靠老化机制保持准确：老化时间到期后设备发送探测，收到应答则更新表项，未收到则删除表项；接口 Down 时，该接口的动态表项立即删除。老化时间、探测次数和探测方式均可配置。','Dynamic ARP entries stay accurate through aging: when the aging time expires the device sends probes, updates the entry on a reply and deletes it otherwise; when an interface goes Down its dynamic entries are deleted immediately. The aging time, probe count and probe mode are configurable.'],
   steps:[
    {dev:'r1',hl:['r1'],ops:[],
     tb:{'r1.arp':{match:['k0','s1'],legend:['两条均为动态表项，各自独立计算老化时间。','Both are dynamic entries, each with its own aging timer.']}},
     t:['R1 的 ARP 表中有两条动态表项：PC（GE1/0/0）和服务器（GE1/0/1）。动态表项由 ARP 报文自动生成，并设有老化时间。','R1\'s ARP table holds two dynamic entries: the PC (GE1/0/0) and the server (GE1/0/1). Dynamic entries are created from ARP packets and have an aging time.'],
     pts:[['动态表项的老化参数包括老化时间、老化探测次数和老化探测方式。','The aging parameters of a dynamic entry are the aging time, the number of aging probes and the probe mode.'],
          ['静态表项由管理员手工配置，不会老化。','Static entries are configured manually and do not age.']]},
    {dev:'r1',hl:['r1','sw','pc'],ops:[{add:['arp',{op:V('1','请求','request'),smac:mac('r1a'),sip:ip('10.1.1.1','R1 GE1/0/0','R1 GE1/0/0'),tmac:ZERO,tip:ip('10.1.1.10','PC','PC')}]},{add:['eth',ETH_ARP(mac('pc'),mac('r1a'))]},{move:['r1','sw']},{move:['sw','pc']}],
     tb:{'r1.arp':{pick:'k0',legend:['「★」：老化时间到期，R1 对该表项发送老化探测。','"★": the aging time has expired and R1 probes this entry.']}},
     t:['PC 表项的老化时间到期，R1 发送老化探测报文。探测报文是一个 ARP 请求，目的 MAC 使用表项中已记录的 PC 的 MAC 地址，以单播发送。','The PC entry\'s aging time expires and R1 sends an aging probe. The probe is an ARP request whose destination MAC is the PC MAC already recorded in the entry, sent by unicast.'],
     pts:[['默认情况下，前几次探测以单播发送，最后一次以广播发送；对端 MAC 地址固定时，可配置为全部单播探测。','By default the earlier probes are unicast and only the last one is broadcast; when the peer MAC is fixed, the interface can be configured to unicast all probes.']]},
    {dev:'r1',hl:['pc','sw','r1'],ops:[{at:'pc'},{set:['arp.op',V('2','应答','reply')]},{set:['arp.tmac',mac('r1a')]},{set:['arp.tip',ip('10.1.1.1','R1 GE1/0/0','R1 GE1/0/0')]},{set:['arp.smac',mac('pc')]},{set:['arp.sip',ip('10.1.1.10','PC','PC')]},
       {set:['eth.dmac',mac('r1a')]},{set:['eth.smac',mac('pc')]},{move:['pc','sw']},{move:['sw','r1']}],
     tb:{'r1.arp':{pick:'k0',legend:['「★」：收到应答，表项更新，老化时间重新计算。','"★": a reply arrived, so the entry is updated and its aging timer restarts.']}},
     t:['PC 回复 ARP 应答。R1 收到应答后更新该表项，并重新开始计算老化时间。','The PC returns an ARP reply. R1 updates the entry and restarts its aging timer.']},
    {dev:'r1',hl:['r1','srv'],ops:[{at:'r1'},{set:['arp.op',V('1','请求','request')]},{set:['arp.smac',V(MAC.r1b,'R1 GE1/0/1','R1 GE1/0/1')]},{set:['arp.sip',ip('172.16.1.1','R1 GE1/0/1','R1 GE1/0/1')]},{set:['arp.tmac',ZERO]},{set:['arp.tip',ip('172.16.1.5','服务器','Server')]},
       {set:['eth.dmac',mac('srv')]},{set:['eth.smac',V(MAC.r1b,'R1 GE1/0/1','R1 GE1/0/1')]},{move:['r1','srv']}],
     tb:{'r1.arp':{pick:'s1',legend:['「★」：服务器表项的老化时间到期，R1 对其发送老化探测。','"★": the server entry\'s aging time has expired and R1 probes it.']}},
     t:['服务器表项的老化时间也已到期，R1 从 GE1/0/1 向服务器发送老化探测。此时服务器已断电。','The server entry\'s aging time has also expired, so R1 sends an aging probe to the server out of GE1/0/1. The server has already powered off.'],
     pts:[['老化探测与普通 ARP 请求格式相同，目标 IP 为表项中的 IP 地址。','An aging probe has the same format as an ordinary ARP request; its target IP is the IP address in the entry.']]},
    {dev:'r1',hl:['r1','srv'],ops:[{drop:true},{row:['r1.arp','del','s1']}],
     tb:{'r1.arp':{legend:['服务器的表项已删除；之后发往服务器的报文需要重新发送 ARP 请求。','The server entry has been deleted; later packets to the server trigger a new ARP request.']}},
     t:['服务器没有回复应答。R1 达到配置的探测次数后仍未收到应答，删除该表项。','The server does not reply. After the configured number of probes without a reply, R1 deletes the entry.'],
     pts:[['老化机制使 ARP 表只保留当前可达的邻居，避免报文被封装到已失效的 MAC 地址。','Aging keeps only reachable neighbors in the ARP table, so packets are not encapsulated with stale MAC addresses.']]},
    {dev:'r1',hl:['r1','sw'],ops:[{at:'r1'},{row:['r1.arp','del','k0']}],
     tb:{'r1.arp':{legend:['GE1/0/0 Down 后，该接口的动态表项立即删除，不等待老化。','When GE1/0/0 goes Down its dynamic entries are deleted at once, without waiting for aging.']}},
     t:['接口 GE1/0/0 的链路断开，接口状态变为 Down。R1 立即删除该接口上的全部动态 ARP 表项。','The link on GE1/0/0 fails and the interface goes Down. R1 immediately deletes all dynamic ARP entries on that interface.'],
     pts:[['接口恢复 Up 后，表项需要通过新的 ARP 交互重新生成。','After the interface comes back Up, the entries are rebuilt through new ARP exchanges.']]}]}]};
}
