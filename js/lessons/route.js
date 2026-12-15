/* 课程：IP 寻址与路由（路由器）
   spec 002 第 6 节迁移批次 1（样板课）。只有数据，没有绘图代码。
   地址、MAC（本地管理地址段）、校验和都是示意。 */
{
const MAC={pc:'0200-0000-0010',r1a:'0200-0000-0101',r1b:'0200-0000-0102',r2a:'0200-0000-0201',r2b:'0200-0000-0202',srv:'0200-0000-0050'};
const OWN={pc:['PC','PC'],r1a:['R1 GE1/0/0','R1 GE1/0/0'],r1b:['R1 GE1/0/1','R1 GE1/0/1'],r2a:['R2 GE1/0/1','R2 GE1/0/1'],r2b:['R2 GE1/0/0','R2 GE1/0/0'],srv:['服务器','Server']};
const mac=k=>({v:MAC[k],o:OWN[k]});
const V=(v,zh,en)=>({v,o:zh?[zh,en]:null});
const ETH=(d,s)=>({dmac:mac(d),smac:mac(s),type:V('0x0800','IPv4','IPv4')});
const DATA_L={body:V('GET / HTTP/1.1','HTTP 请求','HTTP request')};
const TCP_L={sport:'50000',dport:V('80','HTTP','HTTP'),flags:'PSH, ACK'};
const IP_L={src:V('10.1.1.10','PC','PC'),dst:V('172.16.1.5','服务器','Server'),ttl:'64',proto:V('6','TCP','TCP'),chk:V('0x3c1e','示意','example')};
const RT_COLS=['Destination/Mask','Proto','Pre','Cost','NextHop','Interface'];
const ARP_COLS=['IP ADDRESS','MAC ADDRESS','INTERFACE'];
const ARP_LEGEND=['「★ 选中」：用下一跳 IP 查到的表项，得到要写进以太网头的目的 MAC。','"★ chosen": the entry found with the next-hop IP, giving the destination MAC for the new Ethernet header.'];
const del=(key,...ids)=>ids.map(id=>({row:[key,'del',id]}));
const add=(key,...ids)=>ids.map(id=>({row:[key,'add',id]}));

LESSONS.route={
  id:'route',kb:'rtable',t:['IP 寻址与路由','IP addressing & routing'],
  src:[['RFC 791 · Internet Protocol','https://www.rfc-editor.org/rfc/rfc791'],['RFC 826 · ARP','https://www.rfc-editor.org/rfc/rfc826'],
    ['RFC 9293 · TCP','https://www.rfc-editor.org/rfc/rfc9293'],[['华为百科：什么是 IP 路由','Huawei Info-Finder: What is IP routing'],'https://info.support.huawei.com/info-finder/encyclopedia/en/IP+routing.html']],
  scene:{
    nodes:[
      {id:'pc',kb:'ipaddr',x:90,y:190,vy:70,t:['PC','PC'],s:['10.1.1.10/24','GW 10.1.1.1']},
      {id:'r1',kb:'ipfwd',x:380,y:190,vy:210,t:['路由器 R1','Router R1'],cli:'R1'},
      {id:'r2',kb:'rtable',x:680,y:190,vy:350,t:['路由器 R2','Router R2'],cli:'R2'},
      {id:'srv',kb:'ipaddr',x:970,y:190,vy:490,t:['服务器','Server'],s:['172.16.1.5/24','Web :80']},
      {id:'isp',kb:'rtable',x:380,y:340,vx:335,vy:282,w:170,vw:120,t:['运营商 ISP','ISP'],s:['198.51.100.2',['通往互联网','to the Internet']]}],
    links:[
      {a:'pc',b:'r1',pa:'eth0',pb:'GE1/0/0',ha:'.10',hb:'.1',net:'10.1.1.0/24'},
      {a:'r1',b:'r2',pa:'GE1/0/1',pb:'GE1/0/1',ha:'.1',hb:'.2',net:'10.2.2.0/30'},
      {a:'r2',b:'srv',pa:'GE1/0/0',pb:'eth0',ha:'.1',hb:'.5',net:'172.16.1.0/24'},
      {a:'r1',b:'isp',pa:'GE1/0/2',ha:'.1',hb:'.2',net:'198.51.100.0/30',vlab:false}]},
  tables:{
    pc:{rt:{t:['PC 路由表（简化）','PC routing table (simplified)'],cols:['Destination/Mask','NextHop','Interface'],rows:[{id:'p1',c:['10.1.1.0/24','On-link','eth0']},{id:'p2',c:['0.0.0.0/0','10.1.1.1','eth0']}]},
        arp:{t:['PC ARP 缓存','PC ARP cache'],cols:['IP','MAC','Interface'],rows:[{id:'q1',c:['10.1.1.1',MAC.r1a,'eth0']}]}},
    r1:{rt:{t:['R1 路由表 display ip routing-table（节选）','R1: display ip routing-table (excerpt)'],cols:RT_COLS,rows:[
          {id:'d1',c:['10.1.1.0/24','Direct','0','0','10.1.1.1','GE1/0/0']},{id:'d2',c:['10.2.2.0/30','Direct','0','0','10.2.2.1','GE1/0/1']},
          {id:'d3',c:['198.51.100.0/30','Direct','0','0','198.51.100.1','GE1/0/2']},{id:'o1',c:['172.16.0.0/16','OSPF','10','2','10.2.2.2','GE1/0/1']},
          {id:'s1',c:['172.16.0.0/16','Static','60','0','198.51.100.2','GE1/0/2'],off:['备用，不生效','backup, not used']},
          {id:'o2',c:['172.16.1.0/24','OSPF','10','3','10.2.2.2','GE1/0/1']},{id:'def',c:['0.0.0.0/0','Static','60','0','198.51.100.2','GE1/0/2']}]},
        arp:{t:['R1 ARP 表 display arp（节选）','R1: display arp (excerpt)'],cols:ARP_COLS,rows:[{id:'a1',c:['10.1.1.10',MAC.pc,'GE1/0/0']},{id:'a2',c:['10.2.2.2',MAC.r2a,'GE1/0/1']}]}},
    r2:{rt:{t:['R2 路由表 display ip routing-table（节选）','R2: display ip routing-table (excerpt)'],cols:RT_COLS,rows:[
          {id:'x1',c:['10.1.1.0/24','OSPF','10','2','10.2.2.1','GE1/0/1']},{id:'x2',c:['10.2.2.0/30','Direct','0','0','10.2.2.2','GE1/0/1']},
          {id:'x3',c:['172.16.1.0/24','Direct','0','0','172.16.1.1','GE1/0/0']}]},
        arp:{t:['R2 ARP 表 display arp（节选）','R2: display arp (excerpt)'],cols:ARP_COLS,rows:[{id:'b1',c:['10.2.2.1',MAC.r1b,'GE1/0/1']},{id:'b2',c:['172.16.1.5',MAC.srv,'GE1/0/0']}]}}},
  cli:{r1:{ifs:[['GE1/0/0','10.1.1.1/24'],['GE1/0/1','10.2.2.1/30'],['GE1/0/2','198.51.100.1/30']]},r2:{ifs:[['GE1/0/0','172.16.1.1/24'],['GE1/0/1','10.2.2.2/30']]}},
  flows:[
  /* ---------- 流程 1：IP 地址与直连路由 ---------- */
  {id:'addr',t:['IP 地址与直连路由','IP addresses and direct routes'],kb:['ipaddr','l2l3'],tbls:['rt'],
   init:del('r1.rt','d1','d2','d3','o1','s1','o2','def'),
   foot:['直连路由只覆盖自己接口所在的网段；更远的网段要靠静态路由或动态路由协议。','Direct routes only cover the router\'s own interface subnets; farther networks need static routes or a routing protocol.'],
   steps:[
    {dev:'r1',hl:['r1'],ops:[],cli:'display ip interface brief',
     t:['给 GE1/0/0 配置 IP 地址 10.1.1.1/24。/24 是掩码长度：前 24 位是网络号，后 8 位是主机号。','Configure 10.1.1.1/24 on GE1/0/0. /24 is the mask length: the first 24 bits are the network, the last 8 the host.'],
     pts:[['10.1.1.1/24 = 网络号 10.1.1 + 主机号 .1。','10.1.1.1/24 = network 10.1.1 + host .1.'],['路由器的每个三层接口都要有 IP 地址，不同接口的网段不能重叠。','Every layer-3 router interface needs an IP address, and subnets on different interfaces must not overlap.']]},
    {dev:'r1',hl:['r1'],ops:[],
     t:['IP 和掩码 255.255.255.0 按位与，得到网段 10.1.1.0。这个网段可用的主机地址是 10.1.1.1 ~ 10.1.1.254，10.1.1.255 是广播地址。','ANDing the IP with mask 255.255.255.0 gives subnet 10.1.1.0. Usable hosts are 10.1.1.1 – 10.1.1.254; 10.1.1.255 is the broadcast address.'],
     pts:[['主机位全 0 是网段地址，全 1 是广播地址，都不分给设备。所以 /24 有 254 个可用地址，/30 只有 2 个。','All-zero host bits are the subnet address and all-one host bits are the broadcast address; neither goes to a device. So a /24 has 254 usable addresses and a /30 only 2.']]},
    {dev:'r1',hl:['r1'],ops:[...add('r1.rt','d1'),{fly:['r1.rt','d1','mid:pc']}],cli:'display ip routing-table',
     t:['接口 Up 又配了 IP，路由器自动生成一条直连路由 10.1.1.0/24（Proto 是 Direct，优先级 0），不用手工配。','With the interface up and addressed, the router automatically adds a direct route 10.1.1.0/24 (Proto Direct, preference 0). Nothing to configure.']},
    {dev:'r1',hl:['r1','r2','isp'],ops:[...add('r1.rt','d2','d3'),{fly:['r1.rt','d2','mid:r2']},{fly:['r1.rt','d3','mid:isp']}],
     t:['GE1/0/1 和 GE1/0/2 也一样生成直连路由。/30 的网段只有 2 个可用地址，正好给两台设备点对点互连。','GE1/0/1 and GE1/0/2 get direct routes the same way. A /30 has only 2 usable addresses, just right for a point-to-point link.']},
    {dev:'pc',hl:['pc'],ops:[],tb:{'pc.rt':{pick:'p2',legend:['「★ 选中」：去其他网段的报文都交给默认网关 10.1.1.1。','"★ chosen": anything for another subnet goes to the default gateway 10.1.1.1.']}},
     t:['PC 10.1.1.10/24 和 GE1/0/0 在同一网段，所以 PC 的默认网关填 10.1.1.1。去其他网段的报文，PC 都先交给网关。','PC 10.1.1.10/24 is in the same subnet as GE1/0/0, so its default gateway is 10.1.1.1. Anything for another subnet goes to the gateway first.']}]},

  /* ---------- 流程 2：多条路由怎么选 ---------- */
  {id:'select',t:['多条路由怎么选：优先级与最长匹配','Choosing among routes: preference and longest match'],kb:['rselect','rtable'],tbls:['rt'],
   init:del('r1.rt','o1','s1','o2'),
   foot:['同一网段有多条路由时，先比优先级、再比开销，选出的最优路由用来转发；转发时按最长匹配查表。','For one prefix, preference then cost picks the best route for forwarding; forwarding then uses longest match.'],
   steps:[
    {dev:'r1',hl:['r1'],ops:[],cli:'display ip routing-table',
     t:['路由有三个来源：直连（接口自动生成）、静态（管理员手工配置）、动态（OSPF、IS-IS、BGP 等协议自动学到）。','Routes come from three sources: direct (from interfaces), static (configured by hand) and dynamic (learned by protocols such as OSPF, IS-IS and BGP).'],
     pts:[['静态路由简单可控，但网络变化时不会自己调整。','Static routes are simple and predictable, but they don\'t adapt when the network changes.'],['默认路由 0.0.0.0/0 匹配所有目的地址，没有更具体的路由时才用它。','The default route 0.0.0.0/0 matches every destination and is used only when nothing more specific matches.']]},
    {dev:'r1',hl:['r2','r1'],ops:[...add('r1.rt','o1','o2'),{fly:['r1.rt','o1','r2']},{fly:['r1.rt','o2','r2']}],
     t:['邻居 R2 运行 OSPF，把它后面的 172.16.0.0/16 和 172.16.1.0/24 通告过来，R1 自动学到两条动态路由。','Neighbor R2 runs OSPF and advertises 172.16.0.0/16 and 172.16.1.0/24; R1 learns two dynamic routes automatically.'],
     pts:[['OSPF 怎么交换路由，在 IGP 课程里讲。','How OSPF exchanges routes is covered in the IGP lessons.']]},
    {dev:'r1',hl:['r1','isp'],ops:[...add('r1.rt','s1'),{fly:['r1.rt','s1']}],tb:{'r1.rt':{match:['o1','s1'],pick:'o1',legend:['同一网段 172.16.0.0/16 有两条路由：「★ 选中」的 OSPF 路由优先级 10，比静态路由的 60 小，所以生效；静态路由留作备份。','Two routes for 172.16.0.0/16: the "★ chosen" OSPF route has preference 10, lower than the static route\'s 60, so it is used; the static route waits as a backup.']}},
     t:['管理员另外配了一条去 172.16.0.0/16 的静态路由，经运营商走。同一网段有两条路由，先比优先级（Pre），数值小的优先：OSPF 10 小于静态 60，OSPF 路由生效，静态的留作备份。','An admin also configured a static route to 172.16.0.0/16 via the ISP. Two routes for one prefix: lower preference (Pre) wins. OSPF 10 beats static 60, so OSPF is used and the static route waits as a backup.'],
     pts:[['华为设备上：直连 0，OSPF 10，静态 60；255 表示来源不可靠。','On Huawei devices direct routes are 0, OSPF 10, static 60; 255 marks an unreliable source.'],['优先级相同时，再比开销（Cost），小的优先。','With equal preference, the lower cost wins.']]},
    {dev:'r1',hl:['pc','r1'],ops:[{at:'pc'},{add:['data',DATA_L]},{add:['tcp',TCP_L]},{add:['ipv4',IP_L]},{add:['eth',ETH('r1a','pc')]},{move:['pc','r1']}],
     t:['PC 发来一个报文，目的地址 172.16.1.5。','The PC sends a packet to 172.16.1.5.']},
    {dev:'r1',hl:['r1'],ops:[{del:'eth'}],tb:{'r1.rt':{match:['o1','o2','def'],pick:'o2'}},cli:'display ip routing-table 172.16.1.5',
     t:['查表：172.16.0.0/16、172.16.1.0/24 和默认路由 0.0.0.0/0 都包含这个地址。按最长匹配，选掩码最长、最精确的 172.16.1.0/24。','Lookup: 172.16.0.0/16, 172.16.1.0/24 and the default route 0.0.0.0/0 all contain this address. Longest match picks the most specific one, 172.16.1.0/24.'],
     pts:[['最长匹配：一个地址同时落在几个网段里时，掩码越长、越精确的路由越优先。','Longest match: when an address falls in several prefixes, the longest, most specific mask wins.']]},
    {dev:'r1',hl:['r2'],ops:[{set:['ipv4.ttl','63']},{set:['ipv4.chk',V('0x3d1e','示意','example')]},{add:['eth',ETH('r2a','r1b')]},{move:['r1','r2']}],
     t:['按这条路由，从 GE1/0/1 发给下一跳 10.2.2.2。发出前 TTL 减 1、换上新的以太网头，第三个流程会一步步拆开看。','Following that route, the packet goes out GE1/0/1 to next hop 10.2.2.2. Before sending, TTL drops by 1 and a new Ethernet header is written; the third flow takes this apart step by step.']}]},

  /* ---------- 流程 3：逐跳转发（M1 原型评审过的 11 步） ---------- */
  {id:'fwd',t:['逐跳转发：一个报文从 PC 到服务器','Hop by hop: one packet from the PC to the server'],kb:['ipfwd'],start:'pc',
   init:del('r1.rt','s1'),
   foot:['源 IP 和目的 IP 一路不变；源 MAC 和目的 MAC 每一跳都换；TTL 每经过一台路由器减 1。','Source and destination IPs never change; source and destination MACs change at every hop; TTL drops by 1 at every router.'],
   steps:[
    {dev:'pc',hl:['pc'],ops:[{add:['data',DATA_L]},{add:['tcp',TCP_L]},{add:['ipv4',IP_L]}],
     t:['PC 上的浏览器要访问服务器 172.16.1.5 的网页。HTTP 请求先交给 TCP，加上源端口 50000、目的端口 80；再交给 IP，加上源 IP、目的 IP 和 TTL。','A browser on the PC requests a web page from server 172.16.1.5. The HTTP request goes to TCP, which adds source port 50000 and destination port 80, then to IP, which adds source IP, destination IP and TTL.'],
     pts:[['封装是从里往外加头：数据 → TCP → IP → 以太网。报文卡片里外层在上。','Encapsulation adds headers from the inside out: data → TCP → IP → Ethernet. In the packet card the outer layer is on top.']]},
    {dev:'pc',hl:['pc'],tb:{'pc.rt':{pick:'p2',legend:['「★ 选中」：目的地址不在本网段，走默认网关 10.1.1.1。','"★ chosen": the destination is not on the local subnet, so the default gateway 10.1.1.1 is used.']},'pc.arp':{pick:'q1',legend:['「★ 选中」：用网关 IP 查到的 MAC，写进以太网头的目的 MAC。','"★ chosen": the MAC found for the gateway IP, written as the destination MAC.']}},ops:[{add:['eth',ETH('r1a','pc')]}],
     t:['PC 判断目的 172.16.1.5 不在自己的网段 10.1.1.0/24，要交给默认网关 10.1.1.1。它在 ARP 缓存里查到网关的 MAC，封装以太网头。','The PC sees that 172.16.1.5 is not in its own subnet 10.1.1.0/24, so the packet goes to the default gateway 10.1.1.1. It finds the gateway\'s MAC in its ARP cache and adds an Ethernet header.'],
     pts:[['同网段直接发给对方，不同网段交给网关。这个判断靠自己的 IP 地址和掩码。','Same subnet: send directly. Different subnet: send to the gateway. The PC decides using its own IP address and mask.'],
          ['ARP 把 IP 地址解析成 MAC 地址（RFC 826）。这里假设 ARP 缓存里已经有表项，ARP 的交互过程放在后面的课程演示。','ARP resolves an IP address to a MAC address (RFC 826). Here the entry is assumed to be cached already; the ARP exchange itself comes in a later lesson.']]},
    {dev:'pc',hl:['r1'],ops:[{move:['pc','r1']}],
     t:['报文从 PC 的网卡发出，经过链路到达 R1 的 GE1/0/0 接口。','The frame leaves the PC\'s NIC and arrives at R1\'s GE1/0/0 over the link.']},
    {dev:'r1',hl:['r1'],ops:[{del:'eth'}],
     t:['R1 看到目的 MAC 是自己接口的 MAC，收下报文，剥掉以太网头，露出 IP 头。','R1 sees that the destination MAC is its own interface\'s MAC, accepts the frame, and strips the Ethernet header to reach the IP header.'],
     pts:[['以太网头只在一段链路（一跳）上有效，每过一台路由器都会被剥掉、再重新封装。','An Ethernet header is only valid on one link (one hop). Every router strips it and writes a new one.']]},
    {dev:'r1',hl:['r1'],tb:{'r1.rt':{match:['o1','o2','def'],pick:'o2'}},cli:'display ip routing-table 172.16.1.5',ops:[],
     t:['R1 拿目的 IP 172.16.1.5 查路由表。172.16.0.0/16、172.16.1.0/24 和默认路由 0.0.0.0/0 都能匹配，按最长匹配选掩码最长的 172.16.1.0/24：下一跳 10.2.2.2，出接口 GE1/0/1。','R1 looks up destination IP 172.16.1.5. 172.16.0.0/16, 172.16.1.0/24 and the default route 0.0.0.0/0 all match; longest match picks 172.16.1.0/24: next hop 10.2.2.2, out GE1/0/1.'],
     pts:[['最长匹配：一个地址同时落在几个网段里时，掩码越长、越精确的路由越优先。','Longest match: when an address falls in several prefixes, the longest, most specific mask wins.']]},
    {dev:'r1',hl:['r1'],ops:[{set:['ipv4.ttl','63']},{set:['ipv4.chk',V('0x3d1e','示意','example')]}],
     t:['转发前，R1 把 TTL 减 1（64 → 63）。IP 头变了，首部校验和要重新计算。源 IP 和目的 IP 不变。','Before forwarding, R1 decrements TTL (64 → 63). Because the IP header changed, its checksum is recomputed. Source and destination IPs stay the same.'],
     pts:[['TTL 减到 0 的报文会被丢弃，这样路由环路里的报文不会永远转下去（RFC 791）。','A packet whose TTL reaches 0 is dropped, so packets caught in a routing loop don\'t circle forever (RFC 791).'],
          ['IPv4 首部校验和只覆盖 IP 头，不覆盖数据。图中的校验和数值是示意。','The IPv4 header checksum covers only the header, not the data. The checksum values shown are examples.'],
          ['如果查不到任何路由（也没有默认路由），路由器会丢弃报文，并给源端回一个 ICMP 消息。','If no route matches (and there is no default route), the router drops the packet and sends an ICMP message back to the source.']]},
    {dev:'r1',hl:['r1'],tb:{'r1.arp':{pick:'a2',legend:ARP_LEGEND}},cli:'display arp',ops:[{add:['eth',ETH('r2a','r1b')]}],
     t:['R1 在 ARP 表里查到下一跳 10.2.2.2 的 MAC，封装新的以太网头：源 MAC 换成出接口 GE1/0/1 的 MAC，目的 MAC 换成 R2 的 MAC。','R1 finds next hop 10.2.2.2\'s MAC in its ARP table and writes a new Ethernet header: source MAC = its outgoing GE1/0/1, destination MAC = R2.']},
    {dev:'r1',hl:['r2'],ops:[{move:['r1','r2']}],
     t:['报文从 R1 的 GE1/0/1 发出，到达 R2。','The frame leaves R1 on GE1/0/1 and arrives at R2.']},
    {dev:'r2',hl:['r2'],tb:{'r2.rt':{match:['x3'],pick:'x3'},'r2.arp':{pick:'b2',legend:['「★ 选中」：直连网段里，直接查目的 IP（服务器）的 MAC。','"★ chosen": on a directly connected subnet, the MAC of the destination IP (the server) is looked up directly.']}},cli:'display ip routing-table 172.16.1.5',
     ops:[{del:'eth'},{set:['ipv4.ttl','62']},{set:['ipv4.chk',V('0x3e1e','示意','example')]},{add:['eth',ETH('srv','r2b')]}],
     t:['R2 重复同样的过程：剥掉以太网头，查表命中直连路由 172.16.1.0/24（服务器就在这个网段），TTL 63 → 62，再封装新的以太网头发给服务器。','R2 does the same: strips the Ethernet header, hits the direct route 172.16.1.0/24 (the server is on that subnet), decrements TTL 63 → 62, and writes a new Ethernet header toward the server.'],
     pts:[['命中直连路由时，目的地址就在本网段，所以 R2 用 ARP 找的是服务器 172.16.1.5 自己的 MAC。','With a direct route the destination is on the local subnet, so R2 looks up the MAC of the server 172.16.1.5 itself.']]},
    {dev:'r2',hl:['srv'],ops:[{move:['r2','srv']}],
     t:['报文从 R2 的 GE1/0/0 发出，到达服务器。','The frame leaves R2 on GE1/0/0 and reaches the server.']},
    {dev:'srv',hl:['srv'],ops:[{del:'eth'},{del:'ipv4'},{del:'tcp'}],
     t:['服务器发现目的 MAC、目的 IP 都是自己，逐层剥开：以太网头 → IP 头 → TCP 头，按目的端口 80 把 HTTP 请求交给 Web 服务。','The server sees its own MAC and IP, so it strips the layers one by one: Ethernet → IP → TCP, and hands the HTTP request to the web service on port 80.']}]}]};
}
