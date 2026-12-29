/* 课程：A1 分层与封装（spec 003 第 4 节）
   流程 0 认识分层与封装、1 发送端逐层封装、2 接收端逐层解封装、3 路由器处理到哪一层。
   帧长、MTU、MSS 数值来自华为百科「什么是 MTU」；地址、MAC、端口、FCS 值都是示意。
   RFC 1122 的 TCP/IP 模型是四层（链路层包含物理传输），这里把物理层单列一行，便于说明比特发送。 */
{
const MAC={pc:'0200-0000-0010',r1a:'0200-0000-0101',r1b:'0200-0000-0102',srv:'0200-0000-0050'};
const OWN={pc:['PC','PC'],r1a:['R1 GE1/0/0','R1 GE1/0/0'],r1b:['R1 GE1/0/1','R1 GE1/0/1'],srv:['服务器','Server']};
const V=(v,zh,en)=>({v,o:zh?[zh,en]:null});
const mac=k=>V(MAC[k],...OWN[k]);
const DATA={body:V('GET / HTTP/1.1','HTTP 请求','HTTP request')};
const TCP={sport:'50000',dport:V('80','HTTP','HTTP'),flags:'PSH, ACK'};
const IP={src:V('10.1.1.10','PC','PC'),dst:V('172.16.1.5','服务器','Server'),ttl:'64',proto:V('6','TCP','TCP')};
const ETH=(d,s)=>({dmac:mac(d),smac:mac(s),type:V('0x0800','IPv4','IPv4')});
const FCS=v=>({fcs:V(v,'示意','example')});
/* 一个完整的帧：外层在前，FCS 是尾部，用 ins 放到数据后面 */
const FRAME=(d,s,f)=>[{add:['data',DATA]},{add:['tcp',TCP]},{add:['ipv4',IP]},{add:['eth',ETH(d,s)]},{ins:['fcs',FCS(f),'data']}];
/* ---------- 舞台：以协议栈为中心（2026-12-29 用户评审：分层知识用分层图讲，不用 PC—R1—服务器 拓扑） ----------
   流程 0～2：一台设备的协议栈（5 层竖排），报文块画在层的右侧（pk:'r'），沿层上下移动；
   流程 3：PC、R1、服务器三列协议栈，R1 只有下三层。 */
const LAYER_T={app:[['应用层','Application'],'HTTP、DNS'],tr:[['传输层','Transport'],'TCP、UDP'],net:[['网络层','Network'],'IPv4、IPv6'],
  link:[['数据链路层','Data link'],'Ethernet'],phy:[['物理层','Physical'],['光纤、网线','Fiber, copper']]};
const ORDER=['app','tr','net','link','phy'];
/* 一台设备的协议栈：dev 设备名，med 底部传输介质的说明（可省略） */
function stackScene(dev,med){
  const nodes=ORDER.map((k,i)=>({id:k,kb:'encap',x:300,y:60+i*90,w:240,h:60,vx:120,vy:60+i*84,vw:190,vh:56,pk:'r',dn:dev,t:LAYER_T[k][0],s:[LAYER_T[k][1]]}));
  const links=ORDER.slice(1).map((k,i)=>({a:ORDER[i],b:k,pa:'',pb:'',ha:'',hb:'',net:''}));
  if(med){nodes.push({id:'med',kb:'encap',x:300,y:520,w:240,h:44,vx:120,vy:490,vw:190,vh:40,pk:'r',dn:dev,t:med});links.push({a:'phy',b:'med',pa:'',pb:'',ha:'',hb:'',net:''})}
  return {vpad:300,rpad:340,areas:[{t:dev,kb:'encap',x:160,y:-30,w:280,h:med?580:490,v:[10,-30,220,med?548:470]}],nodes,links}}
/* 流程 3：三列协议栈 */
function threeStacks(){const nodes=[],links=[];
  const col=(p,x,vx,keys,dev)=>keys.forEach((k,i)=>{const y=60+ORDER.indexOf(k)*90;
    nodes.push({id:p+k,kb:'encap',x,y,w:150,h:54,vx,vy:60+ORDER.indexOf(k)*84,vw:110,vh:50,dn:dev,pk:k==='phy'&&p!=='r'?'b':undefined,t:LAYER_T[k][0]});
    if(i)links.push({a:p+keys[i-1],b:p+k,pa:'',pb:'',ha:'',hb:'',net:''})});
  col('p',110,65,ORDER,['PC','PC']);col('r',450,195,['net','link','phy'],['路由器 R1','Router R1']);col('s',790,500,ORDER,['服务器','Server']);
  links.push({a:'pphy',b:'rphy',pa:'eth0',pb:'GE1/0/0',ha:'',hb:'',net:'10.1.1.0/24',vlab:false},{a:'rphy',b:'sphy',pa:'GE1/0/1',pb:'eth0',ha:'',hb:'',net:'172.16.1.0/24',vlab:false});
  return {pad:80,areas:[{t:['PC','PC'],kb:'encap',x:25,y:-25,w:170,h:480,v:[5,-25,120,450]},{t:['路由器 R1','Router R1'],kb:'encap',x:365,y:95,w:170,h:360,v:[135,90,120,335]},
    {t:['服务器','Server'],kb:'encap',x:705,y:-25,w:170,h:480,v:[440,-25,120,450]}],nodes,links}}

LESSONS.encap={
  id:'encap',kb:'encap',t:['分层与封装','Layering & encapsulation'],
  src:[[['华为百科：什么是 MTU','Huawei IP Encyclopedia: What is MTU'],'https://info.support.huawei.com/info-finder/encyclopedia/en/MTU.html'],
    ['RFC 1122 · Requirements for Internet Hosts','https://www.rfc-editor.org/rfc/rfc1122'],
    ['RFC 791 · IPv4','https://www.rfc-editor.org/rfc/rfc791'],['RFC 9293 · TCP','https://www.rfc-editor.org/rfc/rfc9293']],
  scene:threeStacks(),
  tables:{
    rnet:{rt:{t:['R1 路由表（节选）','R1 routing table (excerpt)'],cols:['Destination/Mask','Proto','NextHop','Interface'],rows:[
      {id:'d1',c:['10.1.1.0/24','Direct','10.1.1.1','GE1/0/0']},{id:'d2',c:['172.16.1.0/24','Direct','172.16.1.1','GE1/0/1']}]}}},
  flows:[
  /* ---------- 流程 0：认识分层与封装（2026-12-29 用户评审：不分步，一页讲清各层原理；保留数据链路层的封装动画） ---------- */
  {id:'intro',t:['认识分层与封装','About layering & encapsulation'],kb:['encap'],start:'app',scene:stackScene(['TCP/IP 协议栈','TCP/IP stack']),
   steps:[
    {dev:'link',hl:['link'],ops:[...FRAME('r1a','pc','0x5A3C91E2'),{at:'link'}],
     t:['分层将网络通信功能划分为若干层次，每层完成特定功能并为上一层提供服务。发送时各层依次在数据前添加本层头部（封装），图中的以太网帧即封装完成的结果；接收时各层依次去掉本层头部（解封装）。','Layering divides network communication into levels; each performs a specific function and serves the layer above. When sending, each layer adds its own header in front of the data (encapsulation), producing the Ethernet frame shown; when receiving, each layer removes its header (decapsulation).'],
     sec:[
      {h:['应用层 · 数据','Application layer · data'],p:[
        ['为应用程序提供网络服务，定义应用之间交换的报文格式和交互规则，例如 HTTP（网页）、DNS（域名解析）、SSH（远程登录）。','Provides network services to applications and defines the message formats and exchange rules between them, e.g. HTTP (web), DNS (name resolution) and SSH (remote login).'],
        ['应用层协议由传输层端口号标识，例如 HTTP 使用 TCP 80，DNS 使用 UDP 53。','Application protocols are identified by transport-layer port numbers, e.g. HTTP on TCP 80 and DNS on UDP 53.']]},
      {h:['传输层 · 段 / 数据报','Transport layer · segment / datagram'],p:[
        ['在两台主机的进程之间提供端到端的数据传输，用源端口号和目的端口号区分同一主机上的不同进程。','Provides end-to-end data transfer between processes on two hosts; source and destination port numbers distinguish processes on the same host.'],
        ['TCP 面向连接，通过序号、确认和重传保证可靠传输，并进行流量控制和拥塞控制；UDP 无连接，不保证可靠，开销小、时延低。','TCP is connection-oriented and provides reliable delivery through sequence numbers, acknowledgments and retransmission, with flow and congestion control; UDP is connectionless and unreliable, with low overhead and delay.']]},
      {h:['网络层 · 报文（包）','Network layer · packet'],p:[
        ['负责把报文从源主机送到目的主机，可跨越多个网段。IP 地址标识网络中的接口，在整条路径上保持不变。','Delivers packets from the source host to the destination host across multiple subnets. IP addresses identify interfaces and stay the same along the path.'],
        ['IP 提供无连接、尽力而为的转发：路由器根据目的 IP 查路由表，逐跳转发；TTL 每经过一台路由器减 1，用于防止环路。','IP provides connectionless, best-effort forwarding: routers look up the destination IP in their routing tables and forward hop by hop; the TTL is decremented at each router to prevent loops.']]},
      {h:['数据链路层 · 帧','Data link layer · frame'],p:[
        ['在直接相连的两个节点之间传送帧。以太网用 MAC 地址标识接口，类型字段标识上层协议（0x0800 为 IPv4）。','Carries frames between directly connected nodes. Ethernet identifies interfaces by MAC address, and the type field identifies the upper-layer protocol (0x0800 for IPv4).'],
        ['帧尾的 FCS 用于检测传输错误，出错的帧被丢弃，链路层不重传。帧头只在一段链路内有效，每一跳重新封装。','The FCS trailer detects transmission errors; errored frames are discarded and not retransmitted at this layer. The header is valid on one link only and is rebuilt at each hop.']]},
      {h:['物理层 · 比特','Physical layer · bits'],p:[
        ['将帧转换为电信号或光信号，在传输介质上传送比特流。','Converts frames into electrical or optical signals and transmits the bit stream over the medium.'],
        ['规定接口、线缆、速率和编码方式，例如双绞线、光纤，GE、10GE、100GE 等速率。','Specifies interfaces, cabling, rates and encoding, such as twisted pair or fiber at GE, 10GE or 100GE.']]}]}]},

  /* ---------- 流程 1：发送端逐层封装 ---------- */
  {id:'send',t:['发送端逐层封装','Encapsulation at the sender'],kb:['encap'],start:'app',scene:stackScene(['发送端 PC','Sender: PC'],['传输介质 → R1','Medium → R1']),
   foot:['发送端自上而下逐层封装：数据 → TCP 段 → IP 报文 → 以太网帧 → 比特。每层只添加本层的头部，不修改上层内容。','The sender encapsulates from top to bottom: data → TCP segment → IP packet → Ethernet frame → bits. Each layer adds only its own header and leaves the upper-layer content unchanged.'],
   steps:[
    {dev:'app',hl:['app'],ops:[{at:'app'},{add:['data',DATA]}],
     t:['应用层：浏览器生成 HTTP 请求，请求获取服务器上的网页。这部分内容称为数据（载荷）。','Application layer: the browser builds an HTTP request for a web page on the server. This content is the data (payload).'],
     pts:[['应用层数据的格式由应用协议定义，下层协议不解析其内容。','The format of application data is defined by the application protocol; lower layers do not interpret it.']]},
    {dev:'tr',hl:['tr'],ops:[{move:['app','tr']},{add:['tcp',TCP]}],
     t:['传输层：TCP 在数据前加上 TCP 头，其中源端口 50000 由系统分配，目的端口 80 表示 HTTP 服务。加上 TCP 头后的数据称为 TCP 段。','Transport layer: TCP adds a TCP header in front of the data, with source port 50000 assigned by the system and destination port 80 for HTTP. The result is a TCP segment.'],
     pts:[['端口号用于区分同一主机上的不同应用。','Port numbers distinguish applications on the same host.'],
          ['TCP 头（不含选项）为 20 字节。','A TCP header without options is 20 bytes.']]},
    {dev:'net',hl:['net'],ops:[{move:['tr','net']},{add:['ipv4',IP]}],
     t:['网络层：IP 在 TCP 段前加上 IP 头，写入源 IP 10.1.1.10、目的 IP 172.16.1.5 和 TTL。协议字段 6 表示载荷为 TCP。加上 IP 头后称为 IP 报文。','Network layer: IP adds an IP header in front of the segment with source IP 10.1.1.10, destination IP 172.16.1.5 and the TTL. Protocol 6 indicates a TCP payload. The result is an IP packet.'],
     pts:[['IP 头（不含选项）为 20 字节。','An IP header without options is 20 bytes.'],
          ['源、目的 IP 地址在整个转发路径上保持不变。','The source and destination IP addresses stay the same along the whole path.']]},
    {dev:'link',hl:['link'],ops:[{move:['net','link']},{add:['eth',ETH('r1a','pc')]},{ins:['fcs',FCS('0x5A3C91E2'),'data']}],
     t:['数据链路层：以太网在 IP 报文前加上 14 字节的帧头（目的 MAC、源 MAC、类型），在尾部加上 4 字节的 FCS，构成以太网帧。目的地址在其他网段，因此目的 MAC 为网关 R1 的接口 MAC。','Data link layer: Ethernet adds a 14-byte header (destination MAC, source MAC, type) in front of the IP packet and a 4-byte FCS at the end, forming an Ethernet frame. The destination is on another subnet, so the destination MAC is that of gateway R1\'s interface.'],
     pts:[['FCS（Frame Check Sequence，帧校验序列）由发送端根据帧内容计算，接收端据此判断帧在传输中是否出错。','The FCS (Frame Check Sequence) is computed by the sender over the frame content; the receiver uses it to detect transmission errors.'],
          ['以太网帧最短 64 字节，最长 1518 字节（不含 VLAN 标签）。','An Ethernet frame is 64 to 1518 bytes long (without a VLAN tag).']]},
    {dev:'phy',hl:['phy','med'],ops:[{move:['link','phy']},{move:['phy','med']}],
     t:['物理层：网卡将帧转换为比特流，以电信号或光信号的形式发送到传输介质上。','Physical layer: the NIC converts the frame into a bit stream and transmits it onto the medium as electrical or optical signals.'],
     pts:[['以太网默认 MTU 为 1500 字节，指一个帧能承载的 IP 报文最大长度。','The default Ethernet MTU is 1500 bytes, the largest IP packet a frame can carry.'],
          ['MSS = 1500 − 20（IP 头）− 20（TCP 头）= 1460 字节，即一个 TCP 段通常可携带的最大数据量。','MSS = 1500 − 20 (IP header) − 20 (TCP header) = 1460 bytes, the usual maximum payload of one TCP segment.']]}]},

  /* ---------- 流程 2：接收端逐层解封装 ---------- */
  {id:'recv',t:['接收端逐层解封装','Decapsulation at the receiver'],kb:['encap'],start:'med',scene:stackScene(['接收端 服务器','Receiver: Server'],['传输介质 ← R1','Medium ← R1']),init:FRAME('srv','r1b','0x91D04B7A'),
   foot:['接收端自下而上逐层解封装：每层检查本层头部中与自己相关的字段，确认无误后去掉头部，根据头部中的类型、协议号或端口号交给上一层。','The receiver decapsulates from bottom to top: each layer checks the fields addressed to it, removes its header and hands the rest up according to the type, protocol number or port in that header.'],
   steps:[
    {dev:'phy',hl:['med','phy'],ops:[{move:['med','phy']}],
     t:['物理层：服务器的网卡从传输介质上接收比特流，还原为以太网帧。该帧由 R1 的 GE1/0/1 发出。','Physical layer: the server\'s NIC receives the bit stream from the medium and reassembles the Ethernet frame sent by R1 GE1/0/1.']},
    {dev:'link',hl:['link'],ops:[{move:['phy','link']},{del:'fcs'},{del:'eth'}],
     t:['数据链路层：网卡重新计算 FCS 并与帧尾比较，二者一致；目的 MAC 为本机 MAC。去掉帧头和 FCS，类型字段 0x0800 表明载荷交给 IPv4 处理。','Data link layer: the NIC recomputes the FCS and it matches the trailer; the destination MAC is its own. It removes the header and FCS, and type 0x0800 hands the payload to IPv4.'],
     pts:[['FCS 不一致的帧直接丢弃，不通知发送方。','A frame with a mismatched FCS is discarded without notifying the sender.']]},
    {dev:'net',hl:['net'],ops:[{move:['link','net']},{del:'ipv4'}],
     t:['网络层：目的 IP 172.16.1.5 为本机地址，去掉 IP 头。协议字段 6 表明载荷交给 TCP 处理。','Network layer: the destination IP 172.16.1.5 is the server\'s own address, so it removes the IP header. Protocol 6 hands the payload to TCP.']},
    {dev:'app',hl:['tr','app'],ops:[{move:['net','tr']},{del:'tcp'},{move:['tr','app']}],
     t:['传输层：根据目的端口 80 将数据交给 Web 服务进程，去掉 TCP 头。应用层收到的 HTTP 请求与 PC 发出的内容一致。','Transport layer: destination port 80 identifies the web service, so TCP removes its header and delivers the data. The HTTP request the application receives is identical to what the PC sent.'],
     pts:[['封装与解封装对称：发送端加上的每个头部，都由接收端对应的层去掉。','Encapsulation and decapsulation are symmetric: every header the sender adds is removed by the same layer at the receiver.']]}]},

  /* ---------- 流程 3：路由器处理到网络层（三列协议栈） ---------- */
  {id:'router',t:['路由器处理到网络层','A router stops at the network layer'],kb:['encap'],start:'pphy',init:FRAME('r1a','pc','0x5A3C91E2'),
   foot:['路由器转发报文时只处理到网络层：去掉入接口的帧头，按 IP 头查路由表，再封装出接口的新帧头。TCP 头和数据原样转发。','When forwarding, a router processes only up to the network layer: it removes the ingress frame header, looks up the IP header in the routing table and adds a new frame header for the egress link. The TCP header and data are forwarded unchanged.'],
   steps:[
    {dev:'rnet',hl:['pphy','rphy','rlink','rnet'],ops:[{move:['pphy','rphy']},{move:['rphy','rlink']},{del:'fcs'},{del:'eth'},{move:['rlink','rnet']}],
     t:['PC 发出的帧到达 R1 的 GE1/0/0。R1 的数据链路层校验 FCS 无误，目的 MAC 为本接口 MAC，去掉帧头和 FCS，将 IP 报文交给网络层。','The frame from the PC reaches R1 GE1/0/0. R1\'s data link layer finds the FCS correct and the destination MAC equal to the interface\'s own, removes the header and FCS, and passes the IP packet to the network layer.'],
     pts:[['R1 只有下三层参与转发：物理层、数据链路层和网络层。','Only R1\'s lower three layers take part in forwarding: physical, data link and network.']]},
    {dev:'rnet',hl:['rnet'],ops:[{set:['ipv4.ttl','63']}],
     tb:{'rnet.rt':{pick:'d2',legend:['「★」：目的 IP 172.16.1.5 匹配直连网段 172.16.1.0/24，出接口 GE1/0/1。','"★": destination 172.16.1.5 matches the direct subnet 172.16.1.0/24, egress GE1/0/1.']}},
     t:['网络层：R1 读取目的 IP 172.16.1.5，查路由表得到出接口 GE1/0/1，并将 TTL 减 1。TCP 头和数据不做处理。','Network layer: R1 reads destination IP 172.16.1.5, finds egress GE1/0/1 in the routing table and decrements the TTL. The TCP header and data are not processed.'],
     pts:[['路由器是三层设备，转发时不读取传输层及以上的内容。','A router is a Layer 3 device and does not read the transport layer or above when forwarding.'],
          ['TTL 改变后，IP 头校验和需要重新计算。','After the TTL changes, the IP header checksum is recalculated.']]},
    {dev:'rnet',hl:['rnet','rlink','rphy','sphy'],ops:[{move:['rnet','rlink']},{add:['eth',ETH('srv','r1b')]},{ins:['fcs',FCS('0x91D04B7A'),'data']},{move:['rlink','rphy']},{move:['rphy','sphy']}],
     t:['数据链路层：R1 为出接口所在链路封装新的帧头和 FCS，目的 MAC 为服务器的 MAC，源 MAC 为 GE1/0/1 的 MAC，经物理层发往服务器。','Data link layer: R1 builds a new frame header and FCS for the egress link, with the server\'s MAC as destination and GE1/0/1\'s MAC as source, and sends it through the physical layer to the server.'],
     pts:[['帧头只在一段链路内有效，每经过一台路由器都会重新封装；FCS 也随之重新计算。','A frame header is valid only on one link and is rebuilt at every router; the FCS is recalculated as well.'],
          ['服务器收到后自下而上逐层解封装，过程与接收端逐层解封装相同。','The server then decapsulates from the bottom up, in the same way as decapsulation at the receiver.']]}]}]};
}
