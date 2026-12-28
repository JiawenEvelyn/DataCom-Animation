/* 课程：A4 ARP（spec 003 第 4 节）
   M2 原型（spec 003 第 6.1 节）：先只做流程 1「同网段解析」，评审动效后再补流程 2、3。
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
const COLS=['IP','MAC','Type','Interface'];
const R1COLS=['IP ADDRESS','MAC ADDRESS','INTERFACE'];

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
    pc:{arp:{t:['PC ARP 缓存','PC ARP cache'],cols:COLS,rows:[{id:'p2',c:['10.1.1.20',MAC.pc2,'dynamic','eth0']}]}},
    pc2:{arp:{t:['PC2 ARP 缓存','PC2 ARP cache'],cols:COLS,rows:[{id:'k1',c:['10.1.1.10',MAC.pc,'dynamic','eth0']}]}},
    r1:{arp:{t:['R1 ARP 表 display arp（节选）','R1: display arp (excerpt)'],cols:R1COLS,rows:[{id:'s1',c:['172.16.1.5',MAC.srv,'GE1/0/1']}]}}},
  flows:[
  /* ---------- 流程 0：认识 ARP（每课先讲概念，spec 003 第 4 节） ---------- */
  {id:'intro',t:['认识 ARP','About ARP'],kb:['arp'],start:'pc',
   init:[{row:['pc.arp','del','p2']},{row:['pc2.arp','del','k1']}],
   foot:['ARP 的作用是根据已知的 IPv4 地址获取对应的 MAC 地址。后续流程将逐步展示请求与应答的报文交互。','ARP obtains the MAC address that corresponds to a known IPv4 address. The following flow shows the request and reply exchange step by step.'],
   steps:[
    {dev:'pc',hl:['pc','pc2','r1'],ops:[],
     t:['定义：ARP（Address Resolution Protocol，地址解析协议）用于将同一网段内设备的 IP 地址解析为对应的 MAC 地址。','Definition: ARP (Address Resolution Protocol) resolves the IP address of a device on the same subnet to its MAC address.'],
     pts:[['IP 地址是网络层的逻辑地址，用于标识报文的目的主机；MAC 地址是数据链路层的物理地址，用于在一段链路上标识接收报文的网卡。','An IP address is a network-layer logical address that identifies the destination host; a MAC address is a data-link-layer physical address that identifies the receiving NIC on a link.'],
          ['ARP 由 RFC 826 定义，用于 IPv4 网络。IPv6 网络中由邻居发现协议（ND）完成地址解析。','ARP is defined in RFC 826 and is used in IPv4 networks. In IPv6 networks, address resolution is performed by Neighbor Discovery (ND).']]},
    {dev:'pc',hl:['pc'],ops:[{add:['data',ICMP]},{add:['ipv4',IPV4]},{add:['eth',{dmac:V('????-????-????','未知','unknown'),smac:mac('pc'),type:V('0x0800','IPv4','IPv4')}]}],
     t:['作用：PC 向 PC2 发送 ping 报文时，IP 头中的目的地址 10.1.1.20 已经确定，但以太网头中的目的 MAC 地址未知，数据帧无法封装完成。','Purpose: when the PC sends a ping to PC2, the destination address 10.1.1.20 in the IP header is known, but the destination MAC in the Ethernet header is not, so the frame cannot be completed.'],
     pts:[['以太网接口只接收目的 MAC 为本接口 MAC 或广播地址的帧，因此发送前必须获得对端的 MAC 地址。','An Ethernet interface accepts only frames whose destination MAC is its own MAC or the broadcast address, so the sender must obtain the peer\'s MAC address before sending.'],
          ['此时报文仅在 PC 内部完成了封装准备，尚未发送。','At this point the packet has only been prepared inside the PC and has not been sent.']]},
    {dev:'pc',hl:['pc','sw','pc2','r1'],ops:[{row:['pc.arp','add','p2']},{set:['eth.dmac',mac('pc2')]}],
     tb:{'pc.arp':{pick:'p2',legend:['「★」：解析结果存入 ARP 缓存，后续发往 PC2 的报文直接查询该表项。','"★": the resolved entry is stored in the ARP cache; later packets to PC2 look up this entry directly.']}},
     t:['原理：PC 以广播方式发送 ARP 请求，询问 10.1.1.20 对应的 MAC 地址；PC2 识别出目标 IP 为本机地址，以单播方式回复 ARP 应答。PC 将结果写入 ARP 缓存。','How it works: the PC broadcasts an ARP request asking for the MAC address of 10.1.1.20; PC2 recognizes the target IP as its own and returns a unicast ARP reply. The PC writes the result into its ARP cache.'],
     pts:[['ARP 的工作过程可归纳为三点：请求以广播发送，应答以单播返回，结果写入缓存并按老化时间更新。','The ARP process has three parts: the request is broadcast, the reply is unicast, and the result is cached and refreshed according to an aging timer.'],
          ['获得解析结果后，以太网头的目的 MAC 地址由未知更新为 PC2 的 MAC 地址，数据帧可以发送。','With the result, the Ethernet destination MAC changes from unknown to PC2\'s MAC address and the frame can be sent.']]}]},

  /* ---------- 流程 1：同网段解析（原型，6 步） ---------- */
  {id:'same',t:['同网段地址解析','Address resolution on the same subnet'],kb:['arp'],start:'pc',
   init:[{row:['pc.arp','del','p2']},{row:['pc2.arp','del','k1']}],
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
          ['表项有效期内，发往 PC2 的报文直接查询 ARP 缓存，不再发送 ARP 请求。','While the entry is valid, packets to PC2 use the ARP cache directly without another ARP request.']]}]}]};
}
