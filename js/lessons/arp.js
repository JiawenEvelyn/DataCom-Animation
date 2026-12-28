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
  {id:'intro',t:['认识 ARP：是什么、为什么、怎么做','Meet ARP: what, why and how'],kb:['arp'],start:'pc',
   init:[{row:['pc.arp','del','p2']},{row:['pc2.arp','del','k1']}],
   foot:['ARP 只做一件事：已知 IP，问出 MAC。下一个流程一步步看这一问一答。','ARP does one job: given an IP, find the MAC. The next flow walks through the question and answer step by step.'],
   steps:[
    {dev:'pc',hl:['pc','pc2','r1'],ops:[],
     t:['ARP（Address Resolution Protocol，地址解析协议）：已经知道同一网段里某台设备的 IP 地址，用 ARP 问出它的 MAC 地址。','ARP (Address Resolution Protocol): when you know the IP address of a device on your subnet, ARP finds its MAC address.'],
     pts:[['IP 地址是逻辑地址，管「发给谁」；MAC 地址是网卡的硬件地址，管「这一段链路上交给哪块网卡」。','An IP address is logical and says who the packet is for; a MAC address belongs to the NIC and says which card on this link gets the frame.'],
          ['ARP 定义在 RFC 826，IPv4 网络都靠它。IPv6 不用 ARP，改用 ND 协议（A7 课讲）。','ARP is defined in RFC 826 and every IPv4 network relies on it. IPv6 uses ND instead (lesson A7).']]},
    {dev:'pc',hl:['pc'],ops:[{add:['data',ICMP]},{add:['ipv4',IPV4]},{add:['eth',{dmac:V('????-????-????','不知道','unknown'),smac:mac('pc'),type:V('0x0800','IPv4','IPv4')}]}],
     t:['为什么需要：PC 想 ping PC2，IP 头里的目的地址 10.1.1.20 已经有了，可以太网头的目的 MAC 还是问号。不填 MAC，这个帧就发不出去。','Why it is needed: the PC wants to ping PC2. The IP header already has destination 10.1.1.20, but the Ethernet destination MAC is still a question mark. Without it the frame cannot be sent.'],
     pts:[['以太网上的网卡只收「目的 MAC 是自己」或广播的帧，所以必须先知道对方的 MAC。','An Ethernet NIC only accepts frames addressed to its own MAC or to broadcast, so the sender must learn the peer\'s MAC first.'],
          ['这个报文现在只是在 PC 里准备好了，还没有发出去。','This packet is only prepared inside the PC; it has not been sent.']]},
    {dev:'pc',hl:['pc','sw','pc2','r1'],ops:[{row:['pc.arp','add','p2']},{set:['eth.dmac',mac('pc2')]}],
     tb:{'pc.arp':{pick:'p2',legend:['「★」：问到的答案存在 ARP 缓存里，下次给 PC2 发报文直接查这一行。','"★": the answer is cached; the next packet to PC2 just looks up this row.']}},
     t:['怎么做：PC 先广播问一句「谁是 10.1.1.20？请告诉 10.1.1.10」，只有 PC2 单播回答「是我，我的 MAC 是 ……」。PC 把答案存进 ARP 缓存，以后直接用。','How it works: the PC broadcasts "Who has 10.1.1.20? Tell 10.1.1.10", and only PC2 answers by unicast: "That\'s me, my MAC is …". The PC stores the answer in its ARP cache and reuses it.'],
     pts:[['一问（请求，广播）一答（应答，单播）一记（缓存，有老化时间），这就是 ARP 的全部原理。','Ask (request, broadcast), answer (reply, unicast), remember (cache, with aging): that is all of ARP.'],
          ['有了答案，以太网头的目的 MAC 就从问号变成了 PC2 的 MAC。下一个流程「同网段解析」把这一问一答拆开，看每个字段怎么填。','With the answer, the Ethernet destination MAC changes from a question mark to PC2\'s MAC. The next flow, "Same subnet", takes the exchange apart and shows how every field is filled.']]}]},

  /* ---------- 流程 1：同网段解析（原型，6 步） ---------- */
  {id:'same',t:['同网段解析：问一句「谁是 10.1.1.20」','Same subnet: asking "who has 10.1.1.20?"'],kb:['arp'],start:'pc',
   init:[{row:['pc.arp','del','p2']},{row:['pc2.arp','del','k1']}],
   foot:['ARP 请求广播出去，所有人都收到；只有目标回应答，应答是单播。双方各自记下对方的 IP 和 MAC，之后的数据帧就知道目的 MAC 填什么了。','The ARP request is broadcast so everyone hears it; only the target answers, by unicast. Both sides record each other\'s IP and MAC, so later frames know which destination MAC to use.'],
   steps:[
    {dev:'pc',hl:['pc'],ops:[],
     t:['PC 要 ping 同网段的 PC2（10.1.1.20）。封装以太网头需要 PC2 的 MAC，可 ARP 缓存里还没有这一项。','The PC wants to ping PC2 (10.1.1.20) on the same subnet. The Ethernet header needs PC2\'s MAC, but the ARP cache has no entry yet.'],
     pts:[['IP 地址说的是「发给谁」，MAC 地址说的是「这一段链路上交给哪块网卡」。ARP 负责把前者翻译成后者（RFC 826）。','The IP address says who the packet is for; the MAC address says which NIC on this link gets the frame. ARP translates the first into the second (RFC 826).'],
          ['要发的 ping 先在 PC 里等着，解析完再发。','The ping waits inside the PC until resolution finishes.']]},
    {dev:'pc',hl:['pc','sw'],ops:[{add:['arp',REQ]},{add:['eth',ETH_ARP(BCAST,mac('pc'))]},{move:['pc','sw']}],
     t:['PC 发出 ARP 请求：操作码 1，发送方写自己的 IP 和 MAC，目标 IP 写 10.1.1.20，目标 MAC 还不知道，填全 0。以太网头的目的 MAC 是全 F，也就是广播。','The PC sends an ARP request: opcode 1, its own IP and MAC as sender, target IP 10.1.1.20, and an all-zero target MAC because it is unknown. The Ethernet destination MAC is all F: broadcast.'],
     pts:[['以太网类型 0x0806 表示里面装的是 ARP，不是 IP 报文。','EtherType 0x0806 means the frame carries ARP, not an IP packet.'],
          ['ARP 报文一共 42 字节：14 字节以太网头 + 28 字节 ARP 信息。','An ARP packet is 42 bytes: a 14-byte Ethernet header plus 28 bytes of ARP data.']]},
    {dev:'r1',hl:['pc2','r1'],ops:[{moves:[['sw','pc2'],['sw','r1']]}],
     t:['广播帧被交换机从其他所有端口发出，同网段的 PC2 和 R1 都收到了。R1 一看目标 IP 不是自己，不回应答。','The switch sends the broadcast out of every other port, so PC2 and R1 on the same subnet both receive it. R1 sees the target IP is not its own and does not reply.'],
     pts:[['按 RFC 826 的收包规则：表里已经有发送方的表项就顺手刷新，没有就不新建；只有自己是目标时才新建表项。所以 R1 的 ARP 表没有变化。','Under RFC 826\'s receive rules, a device refreshes an existing entry for the sender but creates a new one only if it is the target. So R1\'s ARP table does not change.'],
          ['广播只在本网段（一个广播域）里传，路由器不会把它转发到别的接口。','A broadcast stays within the subnet (one broadcast domain); the router does not forward it to other interfaces.']]},
    {dev:'pc2',hl:['pc2'],ops:[{at:'pc2'},{row:['pc2.arp','add','k1']}],
     t:['PC2 发现目标 IP 正是自己。它先把请求里的发送方信息记下来：10.1.1.10 对应 PC 的 MAC。','PC2 sees that the target IP is its own. It first records the sender from the request: 10.1.1.10 maps to the PC\'s MAC.'],
     pts:[['先记下对方，是因为它马上要回应答，而且对方多半很快还会发数据过来。','It records the sender first because it is about to reply, and the sender will most likely send data soon.']]},
    {dev:'pc2',hl:['pc2','sw','pc'],ops:[{set:['arp.op',V('2','应答','reply')]},{set:['arp.tmac',mac('pc')]},{set:['arp.tip',ip('10.1.1.10','PC','PC')]},{set:['arp.smac',mac('pc2')]},{set:['arp.sip',ip('10.1.1.20','PC2','PC2')]},
       {set:['eth.dmac',mac('pc')]},{set:['eth.smac',mac('pc2')]},{move:['pc2','sw']},{move:['sw','pc']}],
     t:['PC2 回 ARP 应答：操作码改成 2，把发送方和目标对调，发送方 MAC 填上自己的 MAC，这正是 PC 要的答案。应答直接单播给 PC。','PC2 replies: opcode becomes 2, sender and target are swapped, and the sender MAC is filled with its own MAC, which is exactly the answer the PC wanted. The reply goes straight to the PC by unicast.'],
     pts:[['RFC 826 的做法就是在原报文上对调字段、改操作码再发回去，所以字段变化看得很清楚。','RFC 826 builds the reply by swapping the fields of the request and changing the opcode, which is why the field changes are easy to follow.'],
          ['交换机刚才从广播帧学到了 PC 的 MAC 在哪个端口，所以应答只从那一个端口发出。','The switch learned the PC\'s port from the broadcast, so the reply leaves on that one port only.']]},
    {dev:'pc',hl:['pc','sw','pc2'],ops:[{row:['pc.arp','add','p2']},{del:'eth'},{del:'arp'},{add:['data',ICMP]},{add:['ipv4',IPV4]},{add:['eth',{dmac:mac('pc2'),smac:mac('pc'),type:V('0x0800','IPv4','IPv4')}]},{move:['pc','sw']},{move:['sw','pc2']}],
     t:['PC 把 10.1.1.20 → PC2 的 MAC 写进 ARP 缓存。等着的 ping 终于可以发了：以太网头的目的 MAC 填 PC2 的 MAC，单播过去。','The PC writes 10.1.1.20 → PC2\'s MAC into its ARP cache. The waiting ping can finally go: the Ethernet destination MAC is PC2\'s MAC, sent by unicast.'],
     pts:[['动态表项有老化时间，到期前会先探测，收不到应答才删除（流程 3 演示）。','Dynamic entries age out; before deletion the device probes and removes the entry only if no reply comes (shown in flow 3).'],
          ['之后再给 PC2 发报文，直接查缓存，不用再问。','Later packets to PC2 just use the cache; no need to ask again.']]}]}]};
}
