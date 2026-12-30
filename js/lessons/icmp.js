/* 课程：A5 ICMP：ping 与 traceroute（spec 003 第 4 节）
   流程 0 认识 ICMP（报文结构图）、1 ping、2 traceroute。
   类型和代码按 RFC 792；tracert 按华为设备的做法：发 UDP 探测报文，目的端口大于 32768，
   终点回端口不可达（华为 S 系列故障处理指南「ping 和 tracert」、华为百科「什么是 ICMP」）。
   地址、标识符、往返时间都是示意。 */
{
const V=(v,zh,en)=>({v,o:zh?[zh,en]:null});
const IP={pc:'10.1.1.10',r1:'10.1.1.1',r2:'10.2.2.2',srv:'172.16.1.5'};
const ip=(k,zh,en)=>V(IP[k],zh,en);
const REQ=[{add:['data',{body:V('abcdefgh…','32 字节数据（示意）','32 bytes of data (example)')}]},{add:['icmp',{type:V('8','回显请求','Echo Request'),code:'0',id:V('0x1a2b','示意','example'),seq:'1'}]},
  {add:['ipv4',{src:ip('pc','PC','PC'),dst:ip('srv','服务器','Server'),ttl:'64',proto:V('1','ICMP','ICMP')}]}];
const D=['ICMP 报文','ICMP message'];
function icmpScene(){const B=n=>[n+' 字节',n+(n>1?' bytes':' byte')];
  const nodes=[{id:'ip',kb:'icmp-ip',x:480,y:90,w:760,h:60,vx:215,vy:40,vw:410,vh:56,dn:D,t:['IPv4 头','IPv4 header'],s:[['协议号 1 表示载荷是 ICMP','Protocol 1: the payload is ICMP']]},
    ...DG.grid({x0:100,y0:230,W:760,dn:D,vy0:170,rows:[
      [{id:'type',kb:'icmp-type',bits:8,t:['类型','Type'],s:[B(1),['8 回显请求','8 Echo Request']]},{id:'code',kb:'icmp-type',bits:8,t:['代码','Code'],s:[B(1),'0']},{id:'chk',kb:'icmp-chk',bits:16,t:['校验和','Checksum'],s:[B(2),['覆盖整个 ICMP 报文','covers the whole message']]}],
      [{id:'idn',kb:'icmp-idseq',bits:16,t:['标识符','Identifier'],s:[B(2),['0x1a2b（示意）','0x1a2b (example)']]},{id:'seq',kb:'icmp-idseq',bits:16,t:['序号','Sequence number'],s:[B(2),'1']}],
      [{id:'data',kb:'icmp-data',bits:32,t:['数据','Data'],s:[['长度可变','variable length'],['应答原样带回','echoed back in the reply']]}]]}),
    DG.det('dT','icmp-type',[1110,230],[330,203],['type','code'],['常见类型','Common types'],[['0 回显应答 · 8 回显请求','0 Echo Reply · 8 Echo Request'],['3 目的不可达 · 11 超时','3 Unreachable · 11 Time Exceeded']],{dn:D}),
    DG.det('dC','icmp-chk',[1110,230],[330,302],['chk'],['校验和','Checksum'],[['对整个 ICMP 报文计算','computed over the whole message'],['出错的报文被丢弃','errored messages are discarded']],{dn:D}),
    DG.det('dI','icmp-idseq',[1110,310],[330,401],['idn','seq'],['匹配请求与应答','Matching request and reply'],[['应答中原样带回','copied into the reply'],['序号每发一个加 1','sequence +1 per request']],{dn:D}),
    DG.det('dD','icmp-data',[1110,390],[330,500],['data'],['数据','Data'],[['ping -s 可指定长度','size set with ping -s'],['差错报文：原 IP 头 + 8 字节','errors: original IP header + 8 bytes']],{dn:D})];
  const links=[DG.link('chk','dT',['type','code']),DG.link('chk','dC',['chk']),DG.link('seq','dI',['idn','seq']),DG.link('data','dD',['data'])];
  return {pad:40,areas:[{t:['ICMP 报文（回显请求 / 应答）','ICMP message (Echo Request / Reply)'],kb:'icmp',x:85,y:165,w:790,h:290,v:[0,110,220,430]}],nodes,links}}

LESSONS.icmp={
  id:'icmp',kb:'icmp',t:['ICMP：ping 与 traceroute','ICMP: ping & traceroute'],
  src:[[['华为百科：什么是 ICMP','Huawei IP Encyclopedia: What is ICMP'],'https://info.support.huawei.com/info-finder/encyclopedia/en/ICMP.html'],
    [['华为 S 系列交换机故障处理指南：ping 和 tracert','Huawei S Series Troubleshooting: ping and tracert'],'https://support.huawei.com/enterprise/en/doc/EDOC1000091883/2ca0085c/ping-and-tracert'],
    ['RFC 792 · ICMP','https://www.rfc-editor.org/rfc/rfc792']],
  scene:{pad:60,nodes:[
      {id:'pc',kb:'icmp',x:100,y:200,vy:70,t:['PC','PC'],s:['10.1.1.10/24']},
      {id:'r1',kb:'icmp',x:400,y:200,vy:210,t:['路由器 R1','Router R1'],s:['GE1/0/0 10.1.1.1']},
      {id:'r2',kb:'icmp',x:700,y:200,vy:350,t:['路由器 R2','Router R2'],s:['GE1/0/1 10.2.2.2']},
      {id:'srv',kb:'icmp',x:1000,y:200,vy:490,t:['服务器','Server'],s:['172.16.1.5/24']}],
    links:[{a:'pc',b:'r1',pa:'',pb:'GE1/0/0',ha:'.10',hb:'.1',net:'10.1.1.0/24'},{a:'r1',b:'r2',pa:'GE1/0/1',pb:'GE1/0/1',ha:'.1',hb:'.2',net:'10.2.2.0/30'},
      {a:'r2',b:'srv',pa:'GE1/0/0',pb:'',ha:'.1',hb:'.5',net:'172.16.1.0/24'}]},
  tables:{pc:{
    ping:{t:['PC：ping 172.16.1.5 的结果','PC: ping 172.16.1.5 results'],look:[['匹配请求','Match request'],['匹配请求','Match request']],legend:['「★」：与应答对应的请求。','"★": the request that matches the reply.'],cols:[['序号','Seq'],['应答来源','Reply from'],['TTL','TTL'],['往返时间','Round trip']],rows:[
      {id:'p1',c:['1','172.16.1.5','62',['2 ms（示意）','2 ms (example)']]}]},
    trace:{t:['PC：tracert 172.16.1.5 的结果','PC: tracert 172.16.1.5 results'],look:[['记录这一跳','Record hop'],['记录这一跳','Record hop']],legend:['「★」：本步得到的这一跳。','"★": the hop learned in this step.'],cols:[['跳','Hop'],['地址','Address'],['收到的 ICMP','ICMP received']],rows:[
      {id:'h1',c:['1','10.1.1.1',['超时（类型 11）','Time Exceeded (type 11)']]},{id:'h2',c:['2','10.2.2.2',['超时（类型 11）','Time Exceeded (type 11)']]},
      {id:'h3',c:['3','172.16.1.5',['端口不可达（类型 3，代码 3）','Port Unreachable (type 3, code 3)']]}]}}},
  flows:[
  /* ---------- 流程 0：认识 ICMP（一页，报文结构图） ---------- */
  {id:'intro',t:['认识 ICMP','About ICMP'],kb:['icmp'],page:true,scene:icmpScene(),
   pick:Object.fromEntries(['ip','type','code','chk','idn','seq','data'].map(k=>[k,REQ])),
   steps:[
    {dev:'ip',hl:[],ops:[],
     t:['ICMP（Internet Control Message Protocol，互联网控制报文协议，RFC 792）用于在 IP 网络中报告差错和传递诊断信息。ICMP 报文封装在 IP 报文中，IP 头的协议号为 1。报文分两类：查询报文（如回显请求与应答，ping 使用）和差错报文（如超时、目的不可达，traceroute 依赖它们）。','ICMP (Internet Control Message Protocol, RFC 792) reports errors and carries diagnostic information in IP networks. ICMP messages are carried in IP packets with protocol number 1. There are two kinds: query messages (such as Echo Request and Reply, used by ping) and error messages (such as Time Exceeded and Destination Unreachable, which traceroute relies on).'],
     tip:['点击 ICMP 报文中的某个字段，图中显示该字段的细节，右侧显示它的作用和工作原理。','Click a field of the ICMP message to see its details in the diagram and how it works on the right.']}]},

  /* ---------- 流程 1：ping ---------- */
  {id:'ping',t:['ping','ping'],kb:['icmp'],start:'pc',tbls:['ping'],init:[{row:['pc.ping','del','p1']}],
   foot:['ping 发送 ICMP 回显请求，目的主机回复回显应答。收到应答说明双向可达，往返时间反映链路时延；超时未收到应答则说明某个方向不通，或报文被过滤。','ping sends ICMP Echo Requests and the destination replies with Echo Replies. A reply shows two-way reachability and the round-trip time reflects delay; no reply within the timeout means one direction is broken or the packets are filtered.'],
   steps:[
    {dev:'pc',hl:['pc'],ops:[...REQ],
     t:['PC 执行 ping 172.16.1.5，构造 ICMP 回显请求：类型 8，代码 0，标识符区分本次 ping 进程，序号从 1 开始。报文封装在 IP 头中，协议号为 1。','The PC runs ping 172.16.1.5 and builds an ICMP Echo Request: type 8, code 0, an identifier for this ping process and sequence number 1. It is carried in an IP packet with protocol number 1.'],
     pts:[['标识符和序号由发送方填写，用于把收到的应答与发出的请求对应起来。','The identifier and sequence number are set by the sender to match replies to requests.']]},
    {dev:'pc',hl:['r1','r2','srv'],ops:[{move:['pc','r1']},{set:['ipv4.ttl','63']},{move:['r1','r2']},{set:['ipv4.ttl','62']},{move:['r2','srv']}],
     t:['R1、R2 按目的地址查路由表逐跳转发，每经过一台路由器 TTL 减 1。报文到达服务器时 TTL 为 62。','R1 and R2 forward the packet hop by hop by looking up the destination address, decrementing the TTL by 1 at each router. The packet reaches the server with TTL 62.'],
     pts:[['路由器转发回显请求时不处理 ICMP 内容，只处理 IP 头。','Routers forwarding the Echo Request do not process the ICMP content, only the IP header.']]},
    {dev:'pc',hl:['srv','r2','r1','pc'],ops:[{set:['icmp.type',V('0','回显应答','Echo Reply')]},{set:['ipv4.src',ip('srv','服务器','Server')]},{set:['ipv4.dst',ip('pc','PC','PC')]},{set:['ipv4.ttl','64']},
       {move:['srv','r2']},{set:['ipv4.ttl','63']},{move:['r2','r1']},{set:['ipv4.ttl','62']},{move:['r1','pc']}],
     t:['服务器回复回显应答：类型 0，代码 0，标识符、序号和数据与请求相同；源、目的地址对调。应答经 R2、R1 返回 PC。','The server replies with an Echo Reply: type 0, code 0, with the same identifier, sequence number and data as the request, and the source and destination addresses swapped. The reply returns to the PC via R2 and R1.'],
     pts:[['请求和应答可能走不同的路径；ping 通说明两个方向都可达。','The request and reply may take different paths; a successful ping shows both directions work.']]},
    {dev:'pc',hl:['pc'],ops:[{row:['pc.ping','add','p1']},{at:'pc'}],
     tb:{'pc.ping':{pick:'p1',legend:['「★」：按标识符和序号匹配到的请求；往返时间 = 收到应答的时刻 − 发送请求的时刻。','"★": the request matched by identifier and sequence number; round-trip time = reply arrival time − request send time.']}},
     t:['PC 按标识符和序号把应答与请求对应起来，计算往返时间并显示结果。应答的 TTL 为 62，说明应答经过了 2 台路由器（发送端初始 TTL 为 64 时）。','The PC matches the reply to its request by identifier and sequence number, computes the round-trip time and prints the result. The reply\'s TTL of 62 shows it crossed 2 routers (with an initial TTL of 64).'],
     pts:[['默认情况下 ping 连续发送多个请求，序号依次加 1；超时未收到应答时显示 Request time out。','By default ping sends several requests with increasing sequence numbers; when no reply arrives in time it prints Request time out.'],
          ['华为设备上 ping 的常用参数：-c 发送次数，-s 报文长度，-t 超时时间。','Common ping options on Huawei devices: -c count, -s packet size, -t timeout.']]}]},

  /* ---------- 流程 2：traceroute（华为设备命令为 tracert） ---------- */
  {id:'trace',t:['traceroute','traceroute'],kb:['icmp'],start:'pc',tbls:['trace'],init:[{row:['pc.trace','del','h1']},{row:['pc.trace','del','h2']},{row:['pc.trace','del','h3']}],
   foot:['traceroute 依次发送 TTL 为 1、2、3……的探测报文，每一跳的路由器在 TTL 减为 0 时回复超时报文，从而得到路径上每一跳的地址；探测报文到达终点后，终点回复端口不可达，探测结束。','traceroute sends probes with TTL 1, 2, 3 and so on. Each router on the path replies with Time Exceeded when the TTL reaches 0, revealing its address; when a probe reaches the destination, the destination replies with Port Unreachable and the trace ends.'],
   steps:[
    {dev:'pc',hl:['pc','r1'],ops:[{add:['data',{body:V('0x00…','探测数据（示意）','probe data (example)')}]},{add:['udp',{sport:'49152',dport:V('33435','大于 32768（示意）','above 32768 (example)')}]},{add:['ipv4',{src:ip('pc','PC','PC'),dst:ip('srv','服务器','Server'),ttl:'1',proto:V('17','UDP','UDP')}]},
       {move:['pc','r1']},{set:['ipv4.ttl',V('0','R1 减 1 后为 0','0 after R1 decrements')]},{drop:true}],
     t:['PC 执行 tracert 172.16.1.5，发送第一个 UDP 探测报文，TTL 为 1。R1 转发前将 TTL 减 1，结果为 0，丢弃该报文。','The PC runs tracert 172.16.1.5 and sends the first UDP probe with TTL 1. R1 decrements the TTL before forwarding; it becomes 0 and the probe is discarded.'],
     pts:[['华为设备的 tracert 发送 UDP 探测报文，未指定 -p 时目的端口取大于 32768 的值，通常不会有应用监听该端口。','Huawei tracert sends UDP probes; without -p the destination port is above 32768, where normally no application listens.']]},
    {dev:'pc',hl:['r1','pc'],ops:[{clear:true},{add:['icmp',{type:V('11','超时','Time Exceeded'),code:V('0','传输中 TTL 超时','TTL exceeded in transit'),orig:V('IPv4 + UDP 8 B','探测报文的 IP 头和前 8 字节','IP header and first 8 bytes of the probe')}]},
       {add:['ipv4',{src:ip('r1','R1 GE1/0/0','R1 GE1/0/0'),dst:ip('pc','PC','PC'),ttl:'255',proto:V('1','ICMP','ICMP')}]},{at:'r1'},{move:['r1','pc']},{row:['pc.trace','add','h1']}],
     tb:{'pc.trace':{pick:'h1'}},
     t:['R1 向 PC 发送 ICMP 超时报文（类型 11，代码 0），源地址为 R1 的接口地址 10.1.1.1。PC 由此得到第 1 跳的地址。','R1 sends an ICMP Time Exceeded message (type 11, code 0) to the PC, with R1\'s interface address 10.1.1.1 as the source. The PC learns the address of hop 1.'],
     pts:[['差错报文中携带原报文的 IP 头和前 8 字节，PC 据此判断这个差错对应哪一个探测报文。','An error message carries the original IP header and first 8 bytes, which tell the PC which probe it refers to.'],
          ['ICMP 超时报文的 TTL 由 R1 自己设置，与探测报文无关；这里的 255 为示意。','The TTL of the Time Exceeded message is set by R1 itself, independent of the probe; 255 here is illustrative.']]},
    {dev:'pc',hl:['r1','r2','pc'],ops:[{clear:true},{add:['data',{body:V('0x00…','探测数据（示意）','probe data (example)')}]},{add:['udp',{sport:'49152',dport:V('33436','每个探测递增（示意）','incremented per probe (example)')}]},{add:['ipv4',{src:ip('pc','PC','PC'),dst:ip('srv','服务器','Server'),ttl:'2',proto:V('17','UDP','UDP')}]},
       {at:'pc'},{move:['pc','r1']},{set:['ipv4.ttl','1']},{move:['r1','r2']},{clear:true},
       {add:['icmp',{type:V('11','超时','Time Exceeded'),code:'0',orig:V('IPv4 + UDP 8 B','探测报文的 IP 头和前 8 字节','IP header and first 8 bytes of the probe')}]},{add:['ipv4',{src:ip('r2','R2 GE1/0/1','R2 GE1/0/1'),dst:ip('pc','PC','PC'),ttl:'255',proto:V('1','ICMP','ICMP')}]},
       {move:['r2','r1']},{move:['r1','pc']},{row:['pc.trace','add','h2']}],
     tb:{'pc.trace':{pick:'h2'}},
     t:['PC 发送 TTL 为 2 的探测报文。R1 将 TTL 减为 1 后转发，R2 再减为 0 并丢弃，向 PC 回复超时报文，源地址为 10.2.2.2。PC 得到第 2 跳的地址。','The PC sends a probe with TTL 2. R1 decrements it to 1 and forwards it; R2 decrements it to 0, discards it and returns Time Exceeded from 10.2.2.2. The PC learns hop 2.'],
     pts:[['默认每一跳发送多个探测报文，结果中每跳显示多个时延；某跳不回复超时报文时显示 *。','By default several probes are sent per hop and several delays are shown; a hop that does not return Time Exceeded is shown as *.']]},
    {dev:'pc',hl:['srv','pc'],ops:[{clear:true},{add:['data',{body:V('0x00…','探测数据（示意）','probe data (example)')}]},{add:['udp',{sport:'49152',dport:V('33437','服务器上没有应用监听','no application listening on the server')}]},{add:['ipv4',{src:ip('pc','PC','PC'),dst:ip('srv','服务器','Server'),ttl:'3',proto:V('17','UDP','UDP')}]},
       {at:'pc'},{move:['pc','r1']},{set:['ipv4.ttl','2']},{move:['r1','r2']},{set:['ipv4.ttl','1']},{move:['r2','srv']},{clear:true},
       {add:['icmp',{type:V('3','目的不可达','Destination Unreachable'),code:V('3','端口不可达','port unreachable'),orig:V('IPv4 + UDP 8 B','探测报文的 IP 头和前 8 字节','IP header and first 8 bytes of the probe')}]},{add:['ipv4',{src:ip('srv','服务器','Server'),dst:ip('pc','PC','PC'),ttl:'64',proto:V('1','ICMP','ICMP')}]},
       {move:['srv','r2']},{move:['r2','r1']},{move:['r1','pc']},{row:['pc.trace','add','h3']}],
     tb:{'pc.trace':{pick:'h3'}},
     t:['TTL 为 3 的探测报文到达服务器。服务器上没有应用监听该 UDP 端口，回复 ICMP 端口不可达报文（类型 3，代码 3）。','The probe with TTL 3 reaches the server. No application listens on that UDP port, so the server replies with ICMP Port Unreachable (type 3, code 3).']},
    {dev:'pc',hl:['pc'],ops:[{at:'pc'}],
     tb:{'pc.trace':{match:['h1','h2','h3'],legend:['收到端口不可达，说明探测报文已到达目的主机，tracert 结束。','Port Unreachable means the probe reached the destination host, so tracert stops.']}},
     t:['PC 收到端口不可达报文，判断探测报文已到达目的地址，tracert 结束。结果依次列出路径上各跳的地址：10.1.1.1、10.2.2.2、172.16.1.5。','On receiving Port Unreachable, the PC concludes that the probe reached the destination and tracert ends. The result lists the address of each hop in order: 10.1.1.1, 10.2.2.2, 172.16.1.5.'],
     pts:[['路由器可能被配置为不回复 ICMP 差错报文，或限制其速率，此时对应的跳显示 *，但不影响业务转发。','Routers may be configured not to send ICMP errors, or to rate-limit them; such hops show *, without affecting forwarding.']]}]}]};
}
