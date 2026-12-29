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
const STACK_COLS=[['层','Layer'],['协议示例','Protocols'],['数据单位','Data unit'],['寻址信息','Addressing']];
const ROWS=[
  {id:'app',c:[['应用层','Application'],'HTTP、DNS',['数据','Data'],['—','—']]},
  {id:'tr',c:[['传输层','Transport'],'TCP、UDP',['段 / 数据报','Segment / datagram'],['端口号','Port number']]},
  {id:'net',c:[['网络层','Network'],'IPv4、IPv6',['报文（包）','Packet'],['IP 地址','IP address']]},
  {id:'link',c:[['数据链路层','Data link'],'Ethernet',['帧','Frame'],['MAC 地址','MAC address']]},
  {id:'phy',c:[['物理层','Physical'],['光纤、网线','Fiber, copper'],['比特','Bits'],['—','—']]}];
const stack=t=>({t,cols:STACK_COLS,rows:ROWS,look:[['当前层','Current layer'],['当前层','Current layer']],
  legend:['「★」：当前正在处理的层次。','"★": the layer being processed in this step.']});

LESSONS.encap={
  id:'encap',kb:'encap',t:['分层与封装','Layering & encapsulation'],
  src:[[['华为百科：什么是 MTU','Huawei IP Encyclopedia: What is MTU'],'https://info.support.huawei.com/info-finder/encyclopedia/en/MTU.html'],
    ['RFC 1122 · Requirements for Internet Hosts','https://www.rfc-editor.org/rfc/rfc1122'],
    ['RFC 791 · IPv4','https://www.rfc-editor.org/rfc/rfc791'],['RFC 9293 · TCP','https://www.rfc-editor.org/rfc/rfc9293']],
  scene:{pad:90,
    nodes:[
      {id:'pc',kb:'encap',x:150,y:200,vy:70,t:['PC','PC'],s:['10.1.1.10/24',['浏览器','Web browser']]},
      {id:'r1',kb:'encap',x:520,y:200,vy:230,t:['路由器 R1','Router R1'],s:[['三层设备','Layer 3 device']]},
      {id:'srv',kb:'encap',x:890,y:200,vy:390,t:['服务器','Server'],s:['172.16.1.5/24','Web :80']}],
    links:[
      {a:'pc',b:'r1',pa:'eth0',pb:'GE1/0/0',ha:'.10',hb:'.1',net:'10.1.1.0/24'},
      {a:'r1',b:'srv',pa:'GE1/0/1',pb:'eth0',ha:'.1',hb:'.5',net:'172.16.1.0/24'}]},
  tables:{
    pc:{stack:stack(['PC 协议栈','PC protocol stack'])},
    srv:{stack:stack(['服务器协议栈','Server protocol stack'])},
    r1:{stack:stack(['R1 处理的层次','Layers processed by R1']),
        rt:{t:['R1 路由表（节选）','R1 routing table (excerpt)'],cols:['Destination/Mask','Proto','NextHop','Interface'],rows:[
          {id:'d1',c:['10.1.1.0/24','Direct','10.1.1.1','GE1/0/0']},{id:'d2',c:['172.16.1.0/24','Direct','172.16.1.1','GE1/0/1']}]}}},
  flows:[
  /* ---------- 流程 0：认识分层与封装（不传报文） ---------- */
  {id:'intro',t:['认识分层与封装','About layering & encapsulation'],kb:['encap'],start:'pc',tbls:['stack'],
   foot:['网络通信按功能分层，每层只处理本层的头部。发送时自上而下逐层封装，接收时自下而上逐层解封装。','Network communication is divided into layers by function, and each layer processes only its own header. The sender encapsulates from top to bottom; the receiver decapsulates from bottom to top.'],
   steps:[
    {dev:'pc',hl:['pc','r1','srv'],ops:[],
     tb:{'pc.stack':{match:['app','tr','net','link','phy'],legend:['RFC 1122 定义的 TCP/IP 模型为四层，其中链路层包含物理传输；此处将物理层单列。','RFC 1122 defines four TCP/IP layers, with physical transmission inside the link layer; it is listed separately here.']}},
     t:['定义：分层是将网络通信功能划分为若干层次，每层完成特定功能，并为上一层提供服务。TCP/IP 模型自上而下为应用层、传输层、网络层和链路层。','Definition: layering divides network communication into levels; each layer performs a specific function and serves the layer above. The TCP/IP model has, from top to bottom, the application, transport, network and link layers.'],
     pts:[['应用层负责具体业务，传输层负责端到端的数据传送，网络层负责跨网段寻址与转发，链路层负责在一段链路上传送帧。','The application layer serves applications, the transport layer delivers data end to end, the network layer addresses and forwards across subnets, and the link layer carries frames over one link.'],
          ['各层使用各自的寻址信息：传输层用端口号，网络层用 IP 地址，链路层用 MAC 地址。','Each layer has its own addressing: port numbers at the transport layer, IP addresses at the network layer and MAC addresses at the link layer.']]},
    {dev:'pc',hl:['pc','r1','srv'],ops:[],
     tb:{'pc.stack':{pick:'net',legend:['「★」：每层只关心本层的功能，例如网络层只负责把报文送到目的 IP 地址。','"★": each layer handles only its own function; the network layer, for example, only delivers the packet to the destination IP.']}},
     t:['作用：分层后各层功能相互独立。某一层的技术变化，例如链路由以太网换成其他介质，不影响其他层；设备也只需处理与其功能相关的层次。','Purpose: layering keeps the functions independent. A change in one layer, such as replacing Ethernet with another medium, does not affect the others, and each device processes only the layers related to its function.'],
     pts:[['主机处理全部各层；路由器转发报文时只处理到网络层；二层交换机只处理到数据链路层。','A host processes all layers; a router processes up to the network layer when forwarding; a Layer 2 switch processes up to the data link layer.']]},
    {dev:'pc',hl:['pc'],ops:FRAME('r1a','pc','0x5A3C91E2'),
     tb:{'pc.stack':{match:['app','tr','net','link'],legend:['每层在上层数据外加一个本层头部，链路层还在尾部加 FCS。','Each layer adds its own header around the data from above; the link layer also appends an FCS trailer.']}},
     t:['原理：发送时，每层在上一层交下来的数据前加上本层头部，这一过程称为封装；接收时，每层读取并去掉本层头部，再交给上一层，称为解封装。','How it works: when sending, each layer adds its own header in front of the data from the layer above; this is encapsulation. When receiving, each layer reads and removes its header and passes the rest up; this is decapsulation.'],
     pts:[['右侧报文卡片自外向内依次为以太网头、IP 头、TCP 头、数据和帧尾 FCS。','The packet card lists, from outside in, the Ethernet header, IP header, TCP header, payload and FCS trailer.'],
          ['此时报文已封装完成，尚未发送。','The frame is complete but has not been sent yet.']]}]},

  /* ---------- 流程 1：发送端逐层封装 ---------- */
  {id:'send',t:['发送端逐层封装','Encapsulation at the sender'],kb:['encap'],start:'pc',tbls:['stack'],
   foot:['发送端自上而下逐层封装：数据 → TCP 段 → IP 报文 → 以太网帧 → 比特。每层只添加本层的头部，不修改上层内容。','The sender encapsulates from top to bottom: data → TCP segment → IP packet → Ethernet frame → bits. Each layer adds only its own header and leaves the upper-layer content unchanged.'],
   steps:[
    {dev:'pc',hl:['pc'],ops:[{add:['data',DATA]}],
     tb:{'pc.stack':{pick:'app'}},
     t:['应用层：浏览器生成 HTTP 请求，请求获取服务器上的网页。这部分内容称为数据（载荷）。','Application layer: the browser builds an HTTP request for a web page on the server. This content is the data (payload).'],
     pts:[['应用层数据的格式由应用协议定义，下层协议不解析其内容。','The format of application data is defined by the application protocol; lower layers do not interpret it.']]},
    {dev:'pc',hl:['pc'],ops:[{add:['tcp',TCP]}],
     tb:{'pc.stack':{pick:'tr'}},
     t:['传输层：TCP 在数据前加上 TCP 头，其中源端口 50000 由系统分配，目的端口 80 表示 HTTP 服务。加上 TCP 头后的数据称为 TCP 段。','Transport layer: TCP adds a TCP header in front of the data, with source port 50000 assigned by the system and destination port 80 for HTTP. The result is a TCP segment.'],
     pts:[['端口号用于区分同一主机上的不同应用。','Port numbers distinguish applications on the same host.'],
          ['TCP 头（不含选项）为 20 字节。','A TCP header without options is 20 bytes.']]},
    {dev:'pc',hl:['pc'],ops:[{add:['ipv4',IP]}],
     tb:{'pc.stack':{pick:'net'}},
     t:['网络层：IP 在 TCP 段前加上 IP 头，写入源 IP 10.1.1.10、目的 IP 172.16.1.5 和 TTL。协议字段 6 表示载荷为 TCP。加上 IP 头后称为 IP 报文。','Network layer: IP adds an IP header in front of the segment with source IP 10.1.1.10, destination IP 172.16.1.5 and the TTL. Protocol 6 indicates a TCP payload. The result is an IP packet.'],
     pts:[['IP 头（不含选项）为 20 字节。','An IP header without options is 20 bytes.'],
          ['源、目的 IP 地址在整个转发路径上保持不变。','The source and destination IP addresses stay the same along the whole path.']]},
    {dev:'pc',hl:['pc'],ops:[{add:['eth',ETH('r1a','pc')]},{ins:['fcs',FCS('0x5A3C91E2'),'data']}],
     tb:{'pc.stack':{pick:'link'}},
     t:['数据链路层：以太网在 IP 报文前加上 14 字节的帧头（目的 MAC、源 MAC、类型），在尾部加上 4 字节的 FCS，构成以太网帧。目的地址在其他网段，因此目的 MAC 为网关 R1 的接口 MAC。','Data link layer: Ethernet adds a 14-byte header (destination MAC, source MAC, type) in front of the IP packet and a 4-byte FCS at the end, forming an Ethernet frame. The destination is on another subnet, so the destination MAC is that of gateway R1\'s interface.'],
     pts:[['FCS（Frame Check Sequence，帧校验序列）由发送端根据帧内容计算，接收端据此判断帧在传输中是否出错。','The FCS (Frame Check Sequence) is computed by the sender over the frame content; the receiver uses it to detect transmission errors.'],
          ['以太网帧最短 64 字节，最长 1518 字节（不含 VLAN 标签）。','An Ethernet frame is 64 to 1518 bytes long (without a VLAN tag).']]},
    {dev:'pc',hl:['pc','r1'],ops:[{move:['pc','r1']}],
     tb:{'pc.stack':{pick:'phy'}},
     t:['物理层：网卡将帧转换为比特流，以电信号或光信号的形式发送到链路上。','Physical layer: the NIC converts the frame into a bit stream and transmits it on the link as electrical or optical signals.'],
     pts:[['以太网默认 MTU 为 1500 字节，指一个帧能承载的 IP 报文最大长度。','The default Ethernet MTU is 1500 bytes, the largest IP packet a frame can carry.'],
          ['MSS = 1500 − 20（IP 头）− 20（TCP 头）= 1460 字节，即一个 TCP 段通常可携带的最大数据量。','MSS = 1500 − 20 (IP header) − 20 (TCP header) = 1460 bytes, the usual maximum payload of one TCP segment.']]}]},

  /* ---------- 流程 2：接收端逐层解封装 ---------- */
  {id:'recv',t:['接收端逐层解封装','Decapsulation at the receiver'],kb:['encap'],start:'r1',tbls:['stack'],
   foot:['接收端自下而上逐层解封装：每层检查本层头部中与自己相关的字段，确认无误后去掉头部，根据头部中的类型、协议号或端口号交给上一层。','The receiver decapsulates from bottom to top: each layer checks the fields addressed to it, removes its header and hands the rest up according to the type, protocol number or port in that header.'],
   steps:[
    {dev:'srv',hl:['r1','srv'],ops:[...FRAME('srv','r1b','0x91D04B7A'),{move:['r1','srv']}],
     tb:{'srv.stack':{pick:'phy'}},
     t:['服务器的网卡从链路上接收比特流，还原为以太网帧。该帧由 R1 的 GE1/0/1 发出。','The server\'s NIC receives the bit stream from the link and reassembles the Ethernet frame sent by R1 GE1/0/1.']},
    {dev:'srv',hl:['srv'],ops:[{at:'srv'},{del:'fcs'},{del:'eth'}],
     tb:{'srv.stack':{pick:'link'}},
     t:['数据链路层：网卡重新计算 FCS 并与帧尾比较，二者一致；目的 MAC 为本机 MAC。去掉帧头和 FCS，类型字段 0x0800 表明载荷交给 IPv4 处理。','Data link layer: the NIC recomputes the FCS and it matches the trailer; the destination MAC is its own. It removes the header and FCS, and type 0x0800 hands the payload to IPv4.'],
     pts:[['FCS 不一致的帧直接丢弃，不通知发送方。','A frame with a mismatched FCS is discarded without notifying the sender.']]},
    {dev:'srv',hl:['srv'],ops:[{del:'ipv4'}],
     tb:{'srv.stack':{pick:'net'}},
     t:['网络层：目的 IP 172.16.1.5 为本机地址，去掉 IP 头。协议字段 6 表明载荷交给 TCP 处理。','Network layer: the destination IP 172.16.1.5 is the server\'s own address, so it removes the IP header. Protocol 6 hands the payload to TCP.']},
    {dev:'srv',hl:['srv'],ops:[{del:'tcp'}],
     tb:{'srv.stack':{match:['tr','app'],legend:['传输层按目的端口 80 把数据交给 Web 服务。','The transport layer delivers the data to the web service by destination port 80.']}},
     t:['传输层：根据目的端口 80 将数据交给 Web 服务进程，去掉 TCP 头。应用层收到的 HTTP 请求与 PC 发出的内容一致。','Transport layer: destination port 80 identifies the web service, so TCP removes its header and delivers the data. The HTTP request the application receives is identical to what the PC sent.'],
     pts:[['封装与解封装对称：发送端加上的每个头部，都由接收端对应的层去掉。','Encapsulation and decapsulation are symmetric: every header the sender adds is removed by the same layer at the receiver.']]}]},

  /* ---------- 流程 3：路由器处理到哪一层 ---------- */
  {id:'router',t:['路由器处理到网络层','A router stops at the network layer'],kb:['encap'],start:'pc',tbls:['stack','rt'],
   foot:['路由器转发报文时只处理到网络层：去掉入接口的帧头，按 IP 头查路由表，再封装出接口的新帧头。TCP 头和数据原样转发。','When forwarding, a router processes only up to the network layer: it removes the ingress frame header, looks up the IP header in the routing table and adds a new frame header for the egress link. The TCP header and data are forwarded unchanged.'],
   steps:[
    {dev:'r1',hl:['pc','r1'],ops:[...FRAME('r1a','pc','0x5A3C91E2'),{move:['pc','r1']},{del:'fcs'},{del:'eth'}],
     tb:{'r1.stack':{pick:'link'}},
     t:['R1 的 GE1/0/0 收到帧，校验 FCS 无误，目的 MAC 为本接口 MAC。R1 去掉帧头和 FCS，将 IP 报文交给网络层。','R1 GE1/0/0 receives the frame; the FCS is correct and the destination MAC is the interface\'s own. R1 removes the header and FCS and passes the IP packet to the network layer.']},
    {dev:'r1',hl:['r1'],ops:[{set:['ipv4.ttl','63']}],
     tb:{'r1.rt':{pick:'d2',legend:['「★」：目的 IP 172.16.1.5 匹配直连网段 172.16.1.0/24，出接口 GE1/0/1。','"★": destination 172.16.1.5 matches the direct subnet 172.16.1.0/24, egress GE1/0/1.']}},
     t:['网络层：R1 读取目的 IP 172.16.1.5，查路由表得到出接口 GE1/0/1，并将 TTL 减 1。TCP 头和数据不做处理。','Network layer: R1 reads destination IP 172.16.1.5, finds egress GE1/0/1 in the routing table and decrements the TTL. The TCP header and data are not processed.'],
     pts:[['路由器是三层设备，转发时不读取传输层及以上的内容。','A router is a Layer 3 device and does not read the transport layer or above when forwarding.'],
          ['TTL 改变后，IP 头校验和需要重新计算。','After the TTL changes, the IP header checksum is recalculated.']]},
    {dev:'r1',hl:['r1','srv'],ops:[{add:['eth',ETH('srv','r1b')]},{ins:['fcs',FCS('0x91D04B7A'),'data']},{move:['r1','srv']}],
     tb:{'r1.stack':{pick:'link',legend:['「★」：在出接口重新封装帧头，源 MAC 为 GE1/0/1 的 MAC。','"★": a new frame header is built on the egress interface, with GE1/0/1\'s MAC as the source.']}},
     t:['数据链路层：R1 为出接口所在链路封装新的帧头和 FCS，目的 MAC 为服务器的 MAC，源 MAC 为 GE1/0/1 的 MAC，然后发出。','Data link layer: R1 builds a new frame header and FCS for the egress link, with the server\'s MAC as destination and GE1/0/1\'s MAC as source, and sends the frame.'],
     pts:[['帧头只在一段链路内有效，每经过一台路由器都会重新封装；FCS 也随之重新计算。','A frame header is valid only on one link and is rebuilt at every router; the FCS is recalculated as well.']]}]}]};
}
