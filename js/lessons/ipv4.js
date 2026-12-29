/* 课程：A3 IPv4 地址与子网（spec 003 第 4 节）
   新写流程 0 认识 IPv4 地址、1 掩码与网段、2 同网段还是交给网关；
   之后接现有「IP 寻址与路由」课（route.js）的 3 个流程，场景、表项共用，原课仍留在路由器的原理演示里。
   依赖 route.js 先加载。 */
{
const R=LESSONS.route;
const V=(v,zh,en)=>({v,o:zh?[zh,en]:null});
const MAC={pc:'0200-0000-0010',r1a:'0200-0000-0101'};
const CALC_COLS=[['项目','Item'],['点分十进制','Dotted decimal'],['第 4 字节（二进制）','4th octet (binary)']];
const NETS_COLS=[['网段','Subnet'],['地址数','Addresses'],['可用主机地址','Usable hosts'],['典型用途','Typical use']];

LESSONS.ipv4={
  id:'ipv4',kb:'ipaddr',t:['IPv4 地址与子网','IPv4 addressing & subnets'],
  src:[['RFC 791 · Internet Protocol','https://www.rfc-editor.org/rfc/rfc791'],['RFC 4632 · CIDR','https://www.rfc-editor.org/rfc/rfc4632'],
    ['RFC 3021 · 31-bit prefixes','https://www.rfc-editor.org/rfc/rfc3021'],...R.src.filter(s=>!/rfc791|rfc826|rfc9293/.test(s[1]))],
  scene:R.scene,cli:R.cli,
  tables:{...R.tables,
    pc:{...R.tables.pc,
      calc:{t:['PC 地址计算 10.1.1.10/24','PC address calculation 10.1.1.10/24'],cols:CALC_COLS,
        look:[['按位与','Bitwise AND'],['计算结果','Result']],legend:['「★」：本步得到的计算结果。','"★": the result obtained in this step.'],rows:[
        {id:'ip',c:[['IP 地址','IP address'],'10.1.1.10','00001010']},
        {id:'mask',c:[['掩码 /24','Mask /24'],'255.255.255.0','00000000']},
        {id:'net',c:[['网络地址','Network address'],'10.1.1.0','00000000']},
        {id:'bc',c:[['广播地址','Broadcast address'],'10.1.1.255','11111111']}]},
      nets:{t:['常见前缀长度','Common prefix lengths'],cols:NETS_COLS,
        look:[['前缀长度','Prefix length'],['前缀长度','Prefix length']],legend:['「★」：本步讲解的前缀长度。','"★": the prefix length explained in this step.'],rows:[
        {id:'n24',c:['10.1.1.0/24','256',['254（.1～.254）','254 (.1–.254)'],['用户网段','User subnet']]},
        {id:'n30',c:['10.2.2.0/30','4',['2（.1、.2）','2 (.1, .2)'],['点到点互联','Point-to-point link']]},
        {id:'n32',c:['1.1.1.1/32','1',['1（本地址）','1 (the address itself)'],['LoopBack 接口','LoopBack interface']]}]}}},
  flows:[
  /* ---------- 流程 0：认识 IPv4 地址（不传报文） ---------- */
  {id:'intro',t:['认识 IPv4 地址','About IPv4 addresses'],kb:['ipaddr'],start:'pc',tbls:['calc'],
   init:[{row:['pc.calc','del','net']},{row:['pc.calc','del','bc']}],
   foot:['IPv4 地址由网络部分和主机部分组成，掩码确定二者的分界。路由器根据网络部分转发报文，同一网段的主机网络部分相同。','An IPv4 address consists of a network part and a host part, and the mask marks the boundary. Routers forward by the network part, and hosts on the same subnet share it.'],
   steps:[
    {dev:'pc',hl:['pc','r1','r2','srv'],ops:[],
     tb:{'pc.calc':{pick:'ip',legend:['32 位地址每 8 位一组，转换为十进制后用点分隔。','The 32 bits are grouped into four octets, each written in decimal and separated by dots.']}},
     t:['定义：IPv4 地址是 RFC 791 定义的 32 位网络层地址，用于标识网络中的一个接口，通常以点分十进制表示，例如 10.1.1.10。','Definition: an IPv4 address is the 32-bit network-layer address defined in RFC 791. It identifies an interface on the network and is usually written in dotted decimal, such as 10.1.1.10.'],
     pts:[['IP 地址分配给接口，而不是设备。路由器有多个接口，每个接口配置各自的地址。','IP addresses are assigned to interfaces, not devices. A router has several interfaces, each with its own address.']]},
    {dev:'pc',hl:['pc','r1','r2','srv'],ops:[],
     t:['作用：IP 地址使报文能够跨越多个网段送达目的主机。路由器只需记录网段，而不必记录每一台主机，路由表的规模因此得到控制。','Purpose: IP addresses let packets cross many subnets to reach the destination host. Routers record subnets rather than individual hosts, which keeps routing tables small.'],
     pts:[['MAC 地址只在一段链路内有效；IP 地址在整条路径上保持不变。','A MAC address is valid only on one link; an IP address stays the same along the whole path.']]},
    {dev:'pc',hl:['pc'],ops:[],
     tb:{'pc.calc':{match:['ip','mask'],legend:['/24 的掩码前 3 个字节全为 1，对应网络部分；第 4 字节全为 0，对应主机部分。','A /24 mask has all 1s in the first three octets (network part) and all 0s in the fourth (host part).']}},
     t:['原理：掩码是与地址等长的 32 位数，前面连续为 1 的位对应网络部分，其余位对应主机部分。/24 表示掩码前 24 位为 1，即 255.255.255.0。','How it works: the mask is a 32-bit number of the same length; its leading 1 bits mark the network part and the rest the host part. /24 means the first 24 bits are 1, i.e. 255.255.255.0.'],
     pts:[['「地址/前缀长度」的写法来自 CIDR（RFC 4632），不再受 A、B、C 类地址的固定边界限制。','The address/prefix-length notation comes from CIDR (RFC 4632), which removed the fixed class A, B and C boundaries.']]}]},

  /* ---------- 流程 1：掩码与网段 ---------- */
  {id:'mask',t:['掩码与网段','Masks and subnets'],kb:['ipaddr'],start:'pc',tbls:['calc','nets'],
   init:[{row:['pc.calc','del','net']},{row:['pc.calc','del','bc']},{row:['pc.nets','del','n24']},{row:['pc.nets','del','n30']},{row:['pc.nets','del','n32']}],
   foot:['网络地址 = IP 地址与掩码按位与。前缀长度越长，网段越小：/24 用于用户网段，/30 用于点到点互联，/32 用于 LoopBack 地址。','Network address = IP address AND mask. The longer the prefix, the smaller the subnet: /24 for user subnets, /30 for point-to-point links, /32 for LoopBack addresses.'],
   steps:[
    {dev:'pc',hl:['pc'],ops:[{row:['pc.calc','add','net']}],
     tb:{'pc.calc':{match:['ip','mask'],pick:'net',legend:['「★」：IP 地址与掩码逐位相与：掩码为 1 的位保留（前 3 个字节不变），为 0 的位清零（第 4 字节变为 0）。','"★": the address ANDed bit by bit with the mask: bits under 1 are kept (first three octets unchanged), bits under 0 are cleared (fourth octet becomes 0).']}},
     t:['PC 的地址为 10.1.1.10/24。将 IP 地址与掩码逐位进行与运算，主机部分清零，得到网络地址 10.1.1.0。','The PC\'s address is 10.1.1.10/24. ANDing the address with the mask bit by bit clears the host part and gives the network address 10.1.1.0.'],
     pts:[['网络地址标识一个网段，路由表中的目的网段就是网络地址加前缀长度，例如 10.1.1.0/24。','The network address identifies a subnet; a routing-table destination is a network address with a prefix length, such as 10.1.1.0/24.']]},
    {dev:'pc',hl:['pc','r1'],ops:[{row:['pc.calc','add','bc']},{row:['pc.nets','add','n24']}],
     tb:{'pc.nets':{pick:'n24'}},
     t:['/24 的主机部分为 8 位，共 2⁸ = 256 个地址。主机部分全 0 为网络地址 10.1.1.0，全 1 为广播地址 10.1.1.255，二者不能分配给主机，可用地址为 254 个。','A /24 has an 8-bit host part, giving 2⁸ = 256 addresses. All-zero host bits form the network address 10.1.1.0 and all-one bits the broadcast address 10.1.1.255; neither can be assigned, leaving 254 usable addresses.'],
     pts:[['可用主机地址数 = 2^(32 − 前缀长度) − 2。','Usable hosts = 2^(32 − prefix length) − 2.']]},
    {dev:'r1',hl:['r1','r2'],ops:[{row:['pc.nets','add','n30']}],tbls:['rt'],
     tb:{'r1.rt':{pick:'d2',legend:['「★」：R1 与 R2 之间的互联网段 10.2.2.0/30。','"★": the R1–R2 link subnet 10.2.2.0/30.']}},
     t:['R1 与 R2 之间的互联链路使用 10.2.2.0/30。/30 的主机部分为 2 位，共 4 个地址，去掉网络地址和广播地址后只有 .1 和 .2 两个可用地址，正好分配给链路两端。','The R1–R2 link uses 10.2.2.0/30. A /30 has a 2-bit host part and 4 addresses; after the network and broadcast addresses, only .1 and .2 remain, one for each end of the link.'],
     pts:[['点到点链路使用 /30 可以节约地址。RFC 3021 还允许点到点链路使用 /31，两个地址都可分配。','Using /30 on point-to-point links conserves addresses. RFC 3021 also allows /31 on point-to-point links, where both addresses are usable.']]},
    {dev:'pc',hl:['r1'],ops:[{row:['pc.nets','add','n32']}],
     tb:{'pc.nets':{pick:'n32'}},
     t:['/32 的前缀长度为 32 位，只包含一个地址，常用于 LoopBack 接口。LoopBack 接口是设备上的逻辑接口，只要设备运行就保持 Up，适合用作设备的管理地址和路由协议的 Router ID。','A /32 has a 32-bit prefix and contains a single address. It is commonly used on LoopBack interfaces, which are logical interfaces that stay Up while the device runs, making them suitable for management addresses and routing-protocol Router IDs.'],
     pts:[['表中 1.1.1.1/32 为示意地址。','The address 1.1.1.1/32 in the table is illustrative.']]}]},

  /* ---------- 流程 2：同网段还是交给网关 ---------- */
  {id:'local',t:['同网段还是交给网关','Same subnet or gateway'],kb:['ipaddr','rtable'],start:'pc',tbls:['rt'],
   foot:['主机发送报文前，用自己的地址和掩码判断目的地址是否在本网段：在本网段则直接发给目的主机，不在则发给默认网关。','Before sending, a host uses its own address and mask to decide whether the destination is on the local subnet: if so it sends directly to the destination, otherwise to the default gateway.'],
   steps:[
    {dev:'pc',hl:['pc'],ops:[{add:['data',{body:V('ICMP Echo','ping','ping')}]},{add:['ipv4',{src:V('10.1.1.10','PC','PC'),dst:V('10.1.1.20','同网段主机','host on the subnet'),ttl:'64',proto:V('1','ICMP','ICMP')}]},
       {add:['eth',{dmac:V('0200-0000-0020','10.1.1.20 的 MAC（ARP 解析）','MAC of 10.1.1.20 (via ARP)'),smac:V(MAC.pc,'PC','PC'),type:V('0x0800','IPv4','IPv4')}]}],
     tb:{'pc.rt':{pick:'p1',legend:['「★」：10.1.1.20 与掩码 /24 相与得到 10.1.1.0，与本机网段相同，匹配直连路由（On-link）。','"★": 10.1.1.20 AND /24 gives 10.1.1.0, the same as the local subnet, so it matches the on-link route.']}},
     t:['PC 访问 10.1.1.20：用本机掩码 /24 计算，目的网络地址为 10.1.1.0，与本机所在网段相同。PC 直接向该主机发送，目的 MAC 为该主机的 MAC 地址。','The PC accesses 10.1.1.20. Applying its /24 mask gives network 10.1.1.0, the same as its own subnet, so the PC sends directly to that host, using the host\'s MAC as the destination.'],
     pts:[['同网段通信不经过路由器；目的 MAC 通过 ARP 解析目的主机得到。','Traffic within a subnet does not pass through a router; the destination MAC is obtained by resolving the destination host with ARP.']]},
    {dev:'pc',hl:['pc','r1'],ops:[{set:['ipv4.dst',V('172.16.1.5','服务器','Server')]},{set:['eth.dmac',V(MAC.r1a,'R1 GE1/0/0（网关）','R1 GE1/0/0 (gateway)')]},{move:['pc','r1']}],
     tb:{'pc.rt':{pick:'p2',legend:['「★」：172.16.1.5 不在 10.1.1.0/24 内，只匹配默认路由，下一跳为网关 10.1.1.1。','"★": 172.16.1.5 is outside 10.1.1.0/24 and matches only the default route, next hop gateway 10.1.1.1.']}},
     t:['PC 访问服务器 172.16.1.5：目的网络地址为 172.16.1.0，与本机网段不同。PC 查路由表命中默认路由，将报文发给网关 10.1.1.1，目的 MAC 为 R1 GE1/0/0 的 MAC 地址。','The PC accesses the server at 172.16.1.5. Its network address 172.16.1.0 differs from the local subnet, so the PC\'s routing table matches the default route and the packet goes to gateway 10.1.1.1, with R1 GE1/0/0\'s MAC as the destination.'],
     pts:[['默认网关通常通过 DHCP 获得或手工配置，在主机路由表中表现为一条 0.0.0.0/0 的默认路由。','The default gateway is learned via DHCP or configured manually and appears in the host routing table as a 0.0.0.0/0 default route.']]},
    {dev:'pc',hl:['pc'],ops:[{at:'pc'}],
     tb:{'pc.rt':{match:['p1','p2'],legend:['主机路由表通常只有直连网段和默认路由两类表项。','A host routing table usually contains only the connected subnet and the default route.']}},
     t:['结论：主机只依据本机的 IP 地址和掩码判断目的地址是否在本网段，不需要了解网络的其他部分。掩码配置错误会导致判断错误，例如把其他网段的地址当作本网段地址直接发送。','Conclusion: a host decides locality using only its own IP address and mask, without knowing anything else about the network. A wrong mask leads to wrong decisions, such as sending directly to an address that is actually on another subnet.']}]},
  ...R.flows]};
}
