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
   foot:['直连路由只覆盖本设备接口所在的网段；其他网段的路由需要通过静态路由或动态路由协议获得。','Direct routes cover only the subnets of the device\'s own interfaces; routes to other subnets are obtained through static routes or dynamic routing protocols.'],
   steps:[
    {dev:'r1',hl:['r1'],ops:[],cli:'display ip interface brief',
     t:['在 GE1/0/0 上配置 IP 地址 10.1.1.1/24。/24 为掩码长度，表示前 24 位为网络部分，后 8 位为主机部分。','Configure IP address 10.1.1.1/24 on GE1/0/0. /24 is the mask length: the first 24 bits are the network part and the last 8 bits the host part.'],
     pts:[['10.1.1.1/24 的网络部分为 10.1.1，主机部分为 .1。','In 10.1.1.1/24 the network part is 10.1.1 and the host part is .1.'],['路由器的每个三层接口都需要配置 IP 地址，不同接口所在的网段不能重叠。','Each Layer 3 router interface requires an IP address, and the subnets of different interfaces must not overlap.']]},
    {dev:'r1',hl:['r1'],ops:[],
     t:['IP 地址与掩码 255.255.255.0 按位与，得到网络地址 10.1.1.0。该网段的可用主机地址为 10.1.1.1～10.1.1.254，10.1.1.255 为广播地址。','ANDing the address with mask 255.255.255.0 gives network address 10.1.1.0. Usable host addresses are 10.1.1.1–10.1.1.254, and 10.1.1.255 is the broadcast address.'],
     pts:[['主机部分全 0 为网络地址，全 1 为广播地址，均不分配给设备。因此 /24 有 254 个可用地址，/30 只有 2 个。','All-zero host bits form the network address and all-one host bits the broadcast address; neither is assigned to a device. A /24 therefore has 254 usable addresses and a /30 only 2.']]},
    {dev:'r1',hl:['r1'],ops:[...add('r1.rt','d1'),{fly:['r1.rt','d1','mid:pc']}],cli:'display ip routing-table',
     t:['接口状态为 Up 且配置了 IP 地址后，路由器自动生成直连路由 10.1.1.0/24（协议类型 Direct，优先级 0），无需手工配置。','Once the interface is Up and has an IP address, the router automatically generates direct route 10.1.1.0/24 (protocol Direct, preference 0) without manual configuration.']},
    {dev:'r1',hl:['r1','r2','isp'],ops:[...add('r1.rt','d2','d3'),{fly:['r1.rt','d2','mid:r2']},{fly:['r1.rt','d3','mid:isp']}],
     t:['GE1/0/1 和 GE1/0/2 同样生成直连路由。/30 网段只有 2 个可用地址，适用于两台设备之间的点到点互联。','GE1/0/1 and GE1/0/2 generate direct routes in the same way. A /30 subnet has only 2 usable addresses, which suits a point-to-point link between two devices.']},
    {dev:'pc',hl:['pc'],ops:[],tb:{'pc.rt':{pick:'p2',legend:['「★ 选中」：发往其他网段的报文均发送给默认网关 10.1.1.1。','"★ chosen": packets for other subnets are sent to the default gateway 10.1.1.1.']}},
     t:['PC 的地址 10.1.1.10/24 与 GE1/0/0 位于同一网段，因此 PC 的默认网关配置为 10.1.1.1。发往其他网段的报文由 PC 发送给网关。','The PC\'s address 10.1.1.10/24 is on the same subnet as GE1/0/0, so its default gateway is 10.1.1.1. The PC sends packets for other subnets to the gateway.']}]},

  /* ---------- 流程 2：路由选择 ---------- */
  {id:'select',t:['路由选择：优先级与最长匹配','Route selection: preference and longest match'],kb:['rselect','rtable'],tbls:['rt'],
   init:del('r1.rt','o1','s1','o2'),
   foot:['同一目的网段存在多条路由时，先比较优先级，再比较开销，选出最优路由；转发报文时按最长匹配原则查表。','When several routes exist for the same destination, preference and then cost select the best route; packet forwarding then looks up the table by longest match.'],
   steps:[
    {dev:'r1',hl:['r1'],ops:[],cli:'display ip routing-table',
     t:['路由有三种来源：直连路由（由接口自动生成）、静态路由（由管理员手工配置）和动态路由（由 OSPF、IS-IS、BGP 等协议学习）。','Routes have three sources: direct routes (generated from interfaces), static routes (configured manually) and dynamic routes (learned by protocols such as OSPF, IS-IS and BGP).'],
     pts:[['静态路由配置简单、可控，但网络拓扑变化时不能自动调整。','Static routes are simple and controllable but do not adapt automatically to topology changes.'],['默认路由 0.0.0.0/0 匹配所有目的地址，仅在没有更精确的路由时使用。','The default route 0.0.0.0/0 matches every destination and is used only when no more specific route exists.']]},
    {dev:'r1',hl:['r2','r1'],ops:[...add('r1.rt','o1','o2'),{fly:['r1.rt','o1','r2']},{fly:['r1.rt','o2','r2']}],
     t:['邻居 R2 通过 OSPF 通告 172.16.0.0/16 和 172.16.1.0/24 两个网段，R1 学习到两条动态路由。','Neighbor R2 advertises 172.16.0.0/16 and 172.16.1.0/24 through OSPF, and R1 learns two dynamic routes.'],
     pts:[['动态路由随网络拓扑变化自动更新。','Dynamic routes are updated automatically as the topology changes.']]},
    {dev:'r1',hl:['r1','isp'],ops:[...add('r1.rt','s1'),{fly:['r1.rt','s1']}],tb:{'r1.rt':{match:['o1','s1'],pick:'o1',legend:['172.16.0.0/16 有两条路由：「★ 选中」的 OSPF 路由优先级为 10，小于静态路由的 60，因此生效；静态路由作为备份。','172.16.0.0/16 has two routes: the "★ chosen" OSPF route has preference 10, lower than the static route\'s 60, so it is active; the static route serves as a backup.']}},
     t:['管理员另外配置了一条经运营商到达 172.16.0.0/16 的静态路由。同一网段存在两条路由时，先比较优先级（Pre），数值小者优先：OSPF 的 10 小于静态路由的 60，OSPF 路由生效，静态路由作为备份。','An administrator also configures a static route to 172.16.0.0/16 through the ISP. With two routes for the same prefix, preference (Pre) is compared first and the lower value wins: OSPF\'s 10 is lower than the static route\'s 60, so the OSPF route is active and the static route serves as a backup.'],
     pts:[['华为设备的缺省优先级：直连 0，OSPF 10，静态 60；255 表示来源不可信。','Huawei default preferences: direct 0, OSPF 10, static 60; 255 marks an untrusted source.'],['优先级相同时，再比较开销（Cost），数值小者优先。','With equal preference, cost is compared and the lower value wins.']]},
    {dev:'r1',hl:['pc','r1'],ops:[{at:'pc'},{add:['data',DATA_L]},{add:['tcp',TCP_L]},{add:['ipv4',IP_L]},{add:['eth',ETH('r1a','pc')]},{move:['pc','r1']}],
     t:['R1 收到 PC 发送的报文，目的地址为 172.16.1.5。','R1 receives a packet from the PC destined for 172.16.1.5.']},
    {dev:'r1',hl:['r1'],ops:[{del:'eth'}],tb:{'r1.rt':{match:['o1','o2','def'],pick:'o2'}},cli:'display ip routing-table 172.16.1.5',
     t:['查表：172.16.0.0/16、172.16.1.0/24 和默认路由 0.0.0.0/0 均包含该地址。按最长匹配原则，选择掩码最长的 172.16.1.0/24。','Lookup: 172.16.0.0/16, 172.16.1.0/24 and the default route 0.0.0.0/0 all contain the address. By longest match, the route with the longest mask, 172.16.1.0/24, is selected.'],
     pts:[['最长匹配：目的地址同时匹配多条路由时，选择掩码最长的路由。','Longest match: when a destination matches several routes, the route with the longest mask is chosen.']]},
    {dev:'r1',hl:['r2'],ops:[{set:['ipv4.ttl','63']},{set:['ipv4.chk',V('0x3d1e','示意','example')]},{add:['eth',ETH('r2a','r1b')]},{move:['r1','r2']}],
     t:['R1 按该路由从 GE1/0/1 将报文发送给下一跳 10.2.2.2。发送前 TTL 减 1，并重新封装以太网头。','Following this route, R1 sends the packet out of GE1/0/1 to next hop 10.2.2.2. Before sending, it decrements the TTL and rebuilds the Ethernet header.']}]},

  /* ---------- 流程 3：逐跳转发（M1 原型评审过的 11 步） ---------- */
  {id:'fwd',t:['逐跳转发','Hop-by-hop forwarding'],kb:['ipfwd'],start:'pc',
   init:del('r1.rt','s1'),
   foot:['转发过程中源、目的 IP 地址保持不变；源、目的 MAC 地址在每一跳重新封装；TTL 每经过一台路由器减 1。','Along the path the source and destination IP addresses stay the same, the source and destination MACs are rewritten at every hop, and the TTL is decremented by 1 at each router.'],
   steps:[
    {dev:'pc',hl:['pc'],ops:[{add:['data',DATA_L]},{add:['tcp',TCP_L]},{add:['ipv4',IP_L]}],
     t:['PC 上的浏览器访问服务器 172.16.1.5 的网页。HTTP 请求交给 TCP，添加源端口 50000、目的端口 80；再交给 IP，添加源 IP、目的 IP 和 TTL。','A browser on the PC requests a web page from server 172.16.1.5. The HTTP request is passed to TCP, which adds source port 50000 and destination port 80, and then to IP, which adds the source IP, destination IP and TTL.'],
     pts:[['封装由内向外依次添加头部：数据 → TCP → IP → 以太网。报文卡片中外层在上。','Encapsulation adds headers from the inside out: data → TCP → IP → Ethernet. The packet card lists the outer layer first.']]},
    {dev:'pc',hl:['pc'],tb:{'pc.rt':{pick:'p2',legend:['「★ 选中」：目的地址不在本网段，使用默认网关 10.1.1.1。','"★ chosen": the destination is not on the local subnet, so the default gateway 10.1.1.1 is used.']},'pc.arp':{pick:'q1',legend:['「★ 选中」：网关 IP 对应的 MAC 地址，作为以太网头的目的 MAC。','"★ chosen": the MAC address of the gateway IP, used as the Ethernet destination MAC.']}},ops:[{add:['eth',ETH('r1a','pc')]}],
     t:['PC 判断目的地址 172.16.1.5 不在本网段 10.1.1.0/24，报文应发往默认网关 10.1.1.1。PC 在 ARP 缓存中查到网关的 MAC 地址，封装以太网头。','The PC determines that 172.16.1.5 is not on its subnet 10.1.1.0/24, so the packet goes to the default gateway 10.1.1.1. The PC finds the gateway\'s MAC address in its ARP cache and adds the Ethernet header.'],
     pts:[['目的地址在本网段时直接发送，不在本网段时发给网关；该判断依据本机的 IP 地址和掩码。','A destination on the local subnet is reached directly, otherwise through the gateway; the decision uses the host\'s own IP address and mask.'],
          ['ARP 将 IP 地址解析为 MAC 地址（RFC 826）。此处假设 ARP 缓存中已有网关的表项。','ARP resolves an IP address to a MAC address (RFC 826). Here the gateway entry is assumed to be in the ARP cache already.']]},
    {dev:'pc',hl:['r1'],ops:[{move:['pc','r1']}],
     t:['报文从 PC 的网卡发出，经链路到达 R1 的 GE1/0/0 接口。','The frame leaves the PC\'s NIC and reaches R1 GE1/0/0 over the link.']},
    {dev:'r1',hl:['r1'],ops:[{del:'eth'}],
     t:['R1 判断目的 MAC 为本接口的 MAC 地址，接收该帧并去掉以太网头，交由网络层处理 IP 报文。','R1 determines that the destination MAC is its interface\'s own MAC, accepts the frame, removes the Ethernet header and passes the IP packet to the network layer.'],
     pts:[['以太网头只在一段链路（一跳）内有效，每经过一台路由器都会被去掉并重新封装。','An Ethernet header is valid only on one link (one hop); each router removes it and builds a new one.']]},
    {dev:'r1',hl:['r1'],tb:{'r1.rt':{match:['o1','o2','def'],pick:'o2'}},cli:'display ip routing-table 172.16.1.5',ops:[],
     t:['R1 以目的 IP 172.16.1.5 查找路由表。172.16.0.0/16、172.16.1.0/24 和默认路由 0.0.0.0/0 均匹配，按最长匹配选择 172.16.1.0/24：下一跳 10.2.2.2，出接口 GE1/0/1。','R1 looks up destination IP 172.16.1.5 in its routing table. 172.16.0.0/16, 172.16.1.0/24 and the default route 0.0.0.0/0 all match; longest match selects 172.16.1.0/24: next hop 10.2.2.2, egress GE1/0/1.'],
     pts:[['最长匹配：目的地址同时匹配多条路由时，选择掩码最长的路由。','Longest match: when a destination matches several routes, the route with the longest mask is chosen.']]},
    {dev:'r1',hl:['r1'],ops:[{set:['ipv4.ttl','63']},{set:['ipv4.chk',V('0x3d1e','示意','example')]}],
     t:['转发前，R1 将 TTL 减 1（64 → 63）。IP 头发生变化，首部校验和需要重新计算。源 IP 和目的 IP 保持不变。','Before forwarding, R1 decrements the TTL (64 → 63). Because the IP header has changed, the header checksum is recalculated. The source and destination IPs remain unchanged.'],
     pts:[['TTL 减为 0 的报文被丢弃，以防止报文在路由环路中无限转发（RFC 791）。','A packet whose TTL reaches 0 is discarded, which prevents packets from circulating indefinitely in a routing loop (RFC 791).'],
          ['IPv4 首部校验和只覆盖 IP 头，不覆盖数据。图中的校验和数值为示意。','The IPv4 header checksum covers only the header, not the data. The checksum values shown are illustrative.'],
          ['若没有匹配的路由（也没有默认路由），路由器丢弃报文，并向源端发送 ICMP 差错报文。','If no route matches and there is no default route, the router discards the packet and sends an ICMP error message to the source.']]},
    {dev:'r1',hl:['r1'],tb:{'r1.arp':{pick:'a2',legend:ARP_LEGEND}},cli:'display arp',ops:[{add:['eth',ETH('r2a','r1b')]}],
     t:['R1 在 ARP 表中查到下一跳 10.2.2.2 的 MAC 地址，封装新的以太网头：源 MAC 为出接口 GE1/0/1 的 MAC，目的 MAC 为 R2 接口的 MAC。','R1 finds the MAC address of next hop 10.2.2.2 in its ARP table and builds a new Ethernet header: the source MAC is that of egress GE1/0/1 and the destination MAC is that of R2\'s interface.']},
    {dev:'r1',hl:['r2'],ops:[{move:['r1','r2']}],
     t:['报文从 R1 的 GE1/0/1 发出，到达 R2。','The frame leaves R1 GE1/0/1 and reaches R2.']},
    {dev:'r2',hl:['r2'],tb:{'r2.rt':{match:['x3'],pick:'x3'},'r2.arp':{pick:'b2',legend:['「★ 选中」：目的地址位于直连网段，直接查询目的 IP（服务器）的 MAC 地址。','"★ chosen": the destination is on a directly connected subnet, so the MAC of the destination IP (the server) is looked up directly.']}},cli:'display ip routing-table 172.16.1.5',
     ops:[{del:'eth'},{set:['ipv4.ttl','62']},{set:['ipv4.chk',V('0x3e1e','示意','example')]},{add:['eth',ETH('srv','r2b')]}],
     t:['R2 执行相同的处理：去掉以太网头，查表命中直连路由 172.16.1.0/24（服务器位于该网段），TTL 由 63 减为 62，再封装新的以太网头发送给服务器。','R2 performs the same processing: it removes the Ethernet header, matches direct route 172.16.1.0/24 (the server\'s subnet), decrements the TTL from 63 to 62 and builds a new Ethernet header toward the server.'],
     pts:[['命中直连路由时，目的地址位于本网段，因此 R2 解析的是服务器 172.16.1.5 本身的 MAC 地址。','When a direct route matches, the destination is on the local subnet, so R2 resolves the MAC address of server 172.16.1.5 itself.']]},
    {dev:'r2',hl:['srv'],ops:[{move:['r2','srv']}],
     t:['报文从 R2 的 GE1/0/0 发出，到达服务器。','The frame leaves R2 GE1/0/0 and reaches the server.']},
    {dev:'srv',hl:['srv'],ops:[{del:'eth'},{del:'ipv4'},{del:'tcp'}],
     t:['服务器确认目的 MAC 和目的 IP 均为本机地址，逐层解封装：以太网头 → IP 头 → TCP 头，并按目的端口 80 将 HTTP 请求交给 Web 服务。','The server confirms that the destination MAC and IP are its own and decapsulates layer by layer: Ethernet → IP → TCP, delivering the HTTP request to the web service on destination port 80.']}]}]};
}
