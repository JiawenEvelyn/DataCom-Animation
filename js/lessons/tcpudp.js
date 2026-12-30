/* 课程：A6 TCP 与 UDP（spec 003 第 4 节）
   流程 0 认识 TCP 与 UDP（两种头部并排的结构图）、1 三次握手、2 数据与确认、3 UDP 直接发送。
   流程 1～3 用两端时序图（2026-12-30）：PC 和服务器各一条竖线，状态框沿竖线向下排，报文沿斜线从一端到另一端。
   字段按 RFC 9293（TCP）、RFC 768（UDP）；初始序号 1000 / 5000、窗口、校验和都是示意。 */
{
const V=(v,zh,en)=>({v,o:zh?[zh,en]:null});
const IPC={src:V('10.1.1.10','PC','PC'),dst:V('172.16.1.5','服务器','Server'),ttl:'64',proto:V('6','TCP','TCP')};
const IPS={src:V('172.16.1.5','服务器','Server'),dst:V('10.1.1.10','PC','PC'),ttl:'64',proto:V('6','TCP','TCP')};
const P=(o)=>({sport:'50000',dport:V('80','HTTP','HTTP'),...o});
const S=(o)=>({sport:V('80','HTTP','HTTP'),dport:'50000',...o});
const D=['TCP / UDP 头','TCP / UDP headers'];
/* ---------- 流程 0：TCP 头和 UDP 头并排 ---------- */
function headScene(){const B=n=>[n+' 位',n+' bits'];
  const tcp=DG.grid({x0:60,y0:150,W:520,dn:D,vy0:120,vx:100,vw:180,rows:[
    [{id:'tsp',kb:'l4-port',bits:16,t:['源端口','Source port'],s:[B(16),'50000']},{id:'tdp',kb:'l4-port',bits:16,t:['目的端口','Dest. port'],s:[B(16),['80（HTTP）','80 (HTTP)']]}],
    [{id:'tseq',kb:'tcp-seq',bits:32,t:['序号','Sequence number'],s:[B(32),'1001']}],
    [{id:'tack',kb:'tcp-ack',bits:32,t:['确认号','Acknowledgment number'],s:[B(32),'5001']}],
    [{id:'tfl',kb:'tcp-flags',bits:16,t:['首部长度 · 标志','Header length · flags'],s:[['4 + 4 + 8 位','4 + 4 + 8 bits'],'ACK, PSH']},{id:'twin',kb:'tcp-win',bits:16,t:['窗口','Window'],s:[B(16),['64240（示意）','64240 (example)']]}],
    [{id:'tchk',kb:'l4-chk',bits:16,t:['校验和','Checksum'],s:[B(16),['示意','example']]},{id:'turg',kb:'l4-chk',bits:16,t:['紧急指针','Urgent pointer'],s:[B(16),'0']}]]});
  const udp=DG.grid({x0:640,y0:150,W:520,dn:D,vy0:740,vx:100,vw:180,rows:[
    [{id:'usp',kb:'l4-port',bits:16,t:['源端口','Source port'],s:[B(16),'50001']},{id:'udp_',kb:'l4-port',bits:16,t:['目的端口','Dest. port'],s:[B(16),['514（syslog）','514 (syslog)']]}],
    [{id:'ulen',kb:'udp-len',bits:16,t:['长度','Length'],s:[B(16),'108']},{id:'uchk',kb:'l4-chk',bits:16,t:['校验和','Checksum'],s:[B(16),['示意','example']]}]]});
  const vyOf=id=>[...tcp,...udp].find(n=>n.id===id).vy;
  const det=(id,kb,when,t,s)=>DG.det(id,kb,[900,420],[335,vyOf(when[0])],when,t,s,{dn:D,w:380,vw:240});
  const dets=[det('dP','l4-port',['tsp','tdp','usp','udp_'],['端口号：0～65535','Port numbers: 0–65535'],[['标识主机上的应用进程','identify application processes'],['知名端口 0～1023，如 80 HTTP、22 SSH','well-known 0–1023, e.g. 80 HTTP, 22 SSH']]),
    det('dS','tcp-seq',['tseq'],['序号：本段第一个字节的编号','Seq: number of the first byte'],[['初始序号在建立连接时随机选取','initial value chosen at connection setup'],['按字节计数，不按报文计数','counts bytes, not segments']]),
    det('dA','tcp-ack',['tack'],['确认号：期望收到的下一个字节','Ack: next byte expected'],[['确认号 N 表示 N 之前的字节都已收到','Ack N: all bytes before N received'],['ACK 标志为 1 时有效','valid when the ACK flag is set']]),
    det('dF','tcp-flags',['tfl'],['常用标志','Common flags'],[['SYN 建立连接 · ACK 确认 · FIN 关闭','SYN open · ACK acknowledge · FIN close'],['RST 复位 · PSH 尽快交给应用','RST reset · PSH push to the application']]),
    det('dW','tcp-win',['twin'],['窗口：接收方还能接收的字节数','Window: bytes the receiver can accept'],[['用于流量控制','used for flow control'],['窗口为 0 时发送方暂停发送','window 0: sender pauses']]),
    det('dC','l4-chk',['tchk','turg','uchk'],['校验和：覆盖伪首部、头部和数据','Checksum: pseudo-header, header and data'],[['出错的报文被丢弃','errored segments are discarded'],['紧急指针很少使用','the urgent pointer is rarely used']]),
    det('dL','udp-len',['ulen'],['长度 = UDP 头 8 字节 + 数据','Length = 8-byte header + data'],[['本例数据 100 字节，长度为 108','here 100 bytes of data, length 108'],['UDP 头只有 4 个字段','the UDP header has only 4 fields']])];
  const areas=[{t:['TCP 头（最短 20 字节）','TCP header (at least 20 bytes)'],kb:'tcpudp',x:45,y:95,w:550,h:430,v:[0,58,220,577]},
    {t:['UDP 头（固定 8 字节）','UDP header (fixed 8 bytes)'],kb:'tcpudp',x:625,y:95,w:550,h:190,v:[0,678,220,317]}];
  return {pad:40,areas,nodes:[...tcp,...udp,...dets],links:[]}}
/* ---------- 流程 1～3：两端时序图 ----------
   st = [[id, 侧 'p'|'s', y, 中文, English, from]...]，msg = [[a, b, from]...]；lost = 中途丢失的位置 */
function seqScene(st,msg,extra){const H={p:[250,88],s:[850,302]};
  const nodes=[{id:'pc',kb:'tcpudp',x:250,y:60,w:200,h:56,vx:80,vy:40,vw:150,vh:52,t:['PC','PC'],s:['10.1.1.10:50000']},
    {id:'srv',kb:'tcpudp',x:850,y:60,w:200,h:56,vx:310,vy:40,vw:150,vh:52,t:['服务器','Server'],s:['172.16.1.5']}];
  const links=[],last={p:'pc',s:'srv'};
  st.forEach(([id,side,y,zh,en,from,kb])=>{nodes.push({id,kb:kb||'tcpudp',x:H[side][0],y,w:230,h:44,vx:H[side][1],vy:y*0.82,vw:165,vh:42,from,dn:side==='p'?['PC','PC']:['服务器','Server'],pk:side==='s'?'r':undefined,t:[zh,en]});
    links.push({a:last[side],b:id,pa:'',pb:'',ha:'',hb:'',net:'',cls:'life',from,dir:'v'});last[side]=id});
  (extra||[]).forEach(n=>nodes.push(n));
  msg.forEach(([a,b,from])=>links.push({a,b,pa:'',pb:'',ha:'',hb:'',net:'',from,dir:'h',vlab:false}));
  return {pad:60,rpad:200,vpad:120,nodes,links}}

LESSONS.tcpudp={
  id:'tcpudp',kb:'tcpudp',t:['TCP 与 UDP','TCP & UDP'],
  src:[['RFC 9293 · TCP','https://www.rfc-editor.org/rfc/rfc9293'],['RFC 768 · UDP','https://www.rfc-editor.org/rfc/rfc768']],
  scene:seqScene([],[]),
  tables:{},
  flows:[
  /* ---------- 流程 0：认识 TCP 与 UDP（一页） ---------- */
  {id:'intro',t:['认识 TCP 与 UDP','About TCP & UDP'],kb:['tcpudp'],page:true,scene:headScene(),
   pick:Object.fromEntries(['tsp','tdp','tseq','tack','tfl','twin','tchk','turg'].map(k=>[k,[{add:['data',{body:V('GET / HTTP/1.1','HTTP 请求','HTTP request')}]},{add:['tcp',P({seq:'1001',ack:'5001',flags:'ACK, PSH',win:V('64240','示意','example')})]},{add:['ipv4',IPC]}]])
     .concat(['usp','udp_','ulen','uchk'].map(k=>[k,[{add:['data',{body:V('<14>…','syslog 日志（示意）','syslog message (example)')}]},{add:['udp',{sport:'50001',dport:V('514','syslog','syslog'),len:'108',chk:V('0x7c2e','示意','example')}]},{add:['ipv4',{...IPC,proto:V('17','UDP','UDP')}]}]]))),
   steps:[
    {dev:'tsp',hl:[],ops:[],
     t:['传输层在两台主机的应用进程之间传送数据，用端口号区分同一主机上的不同应用。TCP（RFC 9293）面向连接：先建立连接，按字节编号，接收方确认，丢失的数据重传，因此可靠、按序。UDP（RFC 768）无连接：头部只有 8 字节，不确认、不重传，开销小、时延低。','The transport layer carries data between application processes on two hosts and uses port numbers to tell applications on the same host apart. TCP (RFC 9293) is connection-oriented: it sets up a connection, numbers bytes, has the receiver acknowledge them and retransmits lost data, so delivery is reliable and in order. UDP (RFC 768) is connectionless: its header is only 8 bytes, with no acknowledgment or retransmission, so overhead and delay are low.'],
     tip:['点击 TCP 头或 UDP 头中的某个字段，图中显示该字段的细节，右侧显示它的作用和工作原理。','Click a field of the TCP or UDP header to see its details in the diagram and how it works on the right.']}]},

  /* ---------- 流程 1：三次握手 ---------- */
  {id:'hs',t:['三次握手','Three-way handshake'],kb:['tcpudp','tcp-flags'],start:'p1',
   scene:seqScene([['p0','p',160,'CLOSED','CLOSED'],['s0','s',160,'LISTEN','LISTEN'],['p1','p',270,'SYN_SENT','SYN_SENT',null,'tcp-flags'],['s1','s',380,'SYN_RCVD','SYN_RCVD',0,'tcp-flags'],['p2','p',490,'ESTABLISHED','ESTABLISHED',1],['s2','s',600,'ESTABLISHED','ESTABLISHED',2]],
     [['p1','s1',0],['s1','p2',1],['p2','s2',2]]),
   foot:['三次握手使双方确认对方能够收发数据，并交换各自的初始序号。之后双方都进入 ESTABLISHED 状态，可以传送数据。','The three-way handshake lets both sides confirm that the other can send and receive, and exchanges their initial sequence numbers. Both then enter ESTABLISHED and can transfer data.'],
   steps:[
    {dev:'p1',hl:['p1','s1'],ops:[{add:['tcp',P({seq:V('1000','初始序号（示意）','initial sequence number (example)'),flags:'SYN',win:V('64240','示意','example')})]},{add:['ipv4',IPC]},{move:['p1','s1']}],
     t:['PC 发送 SYN 报文请求建立连接：SYN 标志为 1，序号为 PC 选取的初始序号 1000。PC 进入 SYN_SENT 状态；服务器收到后进入 SYN_RCVD 状态。','The PC sends a SYN to open a connection: the SYN flag is 1 and the sequence number is the PC\'s initial sequence number, 1000. The PC enters SYN_SENT; on receipt the server enters SYN_RCVD.'],
     pts:[['SYN 报文不携带数据，但占用一个序号。','A SYN carries no data but consumes one sequence number.']]},
    {dev:'s1',hl:['s1','p2'],ops:[{clear:true},{add:['tcp',S({seq:V('5000','服务器的初始序号（示意）','server initial sequence number (example)'),ack:V('1001','1000 + 1','1000 + 1'),flags:'SYN, ACK',win:V('65160','示意','example')})]},{add:['ipv4',IPS]},{at:'s1'},{move:['s1','p2']}],
     t:['服务器回复 SYN+ACK 报文：序号为服务器的初始序号 5000，确认号为 1001，表示已收到序号 1000 的 SYN，期望下一个字节的编号为 1001。PC 收到后进入 ESTABLISHED 状态。','The server replies with SYN+ACK: the sequence number is the server\'s initial sequence number, 5000, and the acknowledgment number is 1001, meaning the SYN numbered 1000 was received and byte 1001 is expected next. The PC then enters ESTABLISHED.']},
    {dev:'p2',hl:['p2','s2'],ops:[{clear:true},{add:['tcp',P({seq:'1001',ack:V('5001','5000 + 1','5000 + 1'),flags:'ACK',win:V('64240','示意','example')})]},{add:['ipv4',IPC]},{at:'p2'},{move:['p2','s2']}],
     t:['PC 发送 ACK 报文，确认号为 5001，确认已收到服务器的 SYN。服务器收到后进入 ESTABLISHED 状态，连接建立完成。','The PC sends an ACK with acknowledgment number 5001, confirming the server\'s SYN. On receipt the server enters ESTABLISHED and the connection is open.'],
     pts:[['关闭连接时双方各发送一次 FIN 并各自确认，共四个报文，称为四次挥手。','To close, each side sends a FIN and the other acknowledges it, four segments in total (the four-way close).'],
          ['服务器的某个端口没有应用监听时，收到 SYN 会回复 RST，连接建立失败。','If no application listens on the server port, a SYN is answered with RST and the connection fails.']]}]},

  /* ---------- 流程 2：数据与确认 ---------- */
  {id:'data',t:['数据与确认','Data and acknowledgment'],kb:['tcp-seq','tcp-ack'],start:'p1',
   scene:seqScene([['p0','p',160,'ESTABLISHED','ESTABLISHED'],['s0','s',160,'ESTABLISHED','ESTABLISHED'],['p1','p',270,'发送 1001～1100','Send 1001–1100',null,'tcp-seq'],['s1','s',380,'收到 1001～1100','Got 1001–1100',0,'tcp-ack'],
       ['p2','p',490,'发送 1101～1200','Send 1101–1200',1,'tcp-seq'],['p3','p',640,'超时重传 1101～1200','Timeout: resend 1101–1200',3,'tcp-seq'],['s3','s',750,'收到 1101～1200','Got 1101–1200',3,'tcp-ack'],['p4','p',860,'收到确认 1201','Ack 1201 received',3,'tcp-ack']],
     [['p1','s1',0],['s1','p2',1],['p2','lost',2],['p3','s3',3],['s3','p4',3]],
     [{id:'lost',kb:'tcp-seq',x:560,y:560,w:120,h:40,vx:195,vy:470,vw:100,vh:38,from:2,cls:'bad',t:['丢失','Lost']}]),
   foot:['TCP 按字节编号，接收方用确认号告诉发送方下一个期望收到的字节。发送方在超时时间内没有收到确认，就重传这部分数据，从而保证可靠传输。','TCP numbers bytes, and the receiver uses the acknowledgment number to tell the sender the next byte it expects. If no acknowledgment arrives within the timeout, the sender retransmits the data, which makes delivery reliable.'],
   steps:[
    {dev:'p1',hl:['p1','s1'],ops:[{add:['data',{body:V('100 B','HTTP 请求，100 字节（示意）','HTTP request, 100 bytes (example)')}]},{add:['tcp',P({seq:'1001',ack:'5001',flags:'ACK, PSH'})]},{add:['ipv4',IPC]},{move:['p1','s1']}],
     t:['PC 发送 100 字节数据，序号为 1001，即这 100 字节的编号为 1001～1100。','The PC sends 100 bytes of data with sequence number 1001, so the bytes are numbered 1001 to 1100.']},
    {dev:'s1',hl:['s1','p2'],ops:[{clear:true},{add:['tcp',S({seq:'5001',ack:V('1101','1001 + 100','1001 + 100'),flags:'ACK'})]},{add:['ipv4',IPS]},{at:'s1'},{move:['s1','p2']}],
     t:['服务器回复 ACK，确认号为 1101，表示 1100 及之前的字节都已收到，期望下一个字节为 1101。','The server replies with an ACK whose acknowledgment number is 1101: everything up to byte 1100 has arrived and byte 1101 is expected next.'],
     pts:[['确认是累积的：一个确认号确认它之前的全部字节，接收方不必逐个报文确认。','Acknowledgments are cumulative: one number acknowledges all bytes before it, so not every segment needs its own ACK.']]},
    {dev:'p2',hl:['p2','lost'],ops:[{clear:true},{add:['data',{body:V('100 B','后续 100 字节（示意）','next 100 bytes (example)')}]},{add:['tcp',P({seq:'1101',ack:'5001',flags:'ACK, PSH'})]},{add:['ipv4',IPC]},{at:'p2'},{move:['p2','lost']},{drop:true}],
     t:['PC 继续发送序号为 1101 的 100 字节数据，该报文在网络中丢失，服务器没有收到。','The PC sends the next 100 bytes with sequence number 1101. The segment is lost in the network and never reaches the server.'],
     pts:[['报文可能因链路错误、设备拥塞丢弃等原因丢失；IP 层不负责恢复。','Segments can be lost to link errors or congestion drops; the IP layer does not recover them.']]},
    {dev:'p3',hl:['p3','s3','p4'],ops:[{clear:true},{add:['data',{body:V('100 B','重传的 100 字节','retransmitted 100 bytes')}]},{add:['tcp',P({seq:'1101',ack:'5001',flags:'ACK, PSH'})]},{add:['ipv4',IPC]},{at:'p3'},{move:['p3','s3']},
       {clear:true},{add:['tcp',S({seq:'5001',ack:V('1201','1101 + 100','1101 + 100'),flags:'ACK'})]},{add:['ipv4',IPS]},{move:['s3','p4']}],
     t:['PC 在重传超时时间内没有收到对 1101～1200 的确认，重传这部分数据。服务器收到后回复确认号 1201。','The PC gets no acknowledgment for bytes 1101–1200 within the retransmission timeout and resends them. The server receives them and replies with acknowledgment number 1201.'],
     pts:[['重传超时时间根据测得的往返时间动态计算。','The retransmission timeout is computed dynamically from measured round-trip times.'],
          ['TCP 还会根据丢包情况调整发送速率（拥塞控制），本课不展开。','TCP also adjusts its sending rate according to loss (congestion control), which this lesson does not cover.']]}]},

  /* ---------- 流程 3：UDP 直接发送 ---------- */
  {id:'udp',t:['UDP 直接发送','UDP: just send'],kb:['tcpudp','udp-len'],start:'p1',
   scene:seqScene([['p1','p',180,'发送日志','Send log message',null,'udp-len'],['s1','s',290,'交给 syslog 应用','Deliver to syslog',0,'l4-port'],['pn','p',400,'不等待确认','No ACK awaited',1]],[['p1','s1',0]]),
   foot:['UDP 不建立连接，也不确认和重传。报文丢失时由应用自行处理，适合查询、实时音视频、日志等能容忍少量丢失或自己处理重传的业务。','UDP sets up no connection and neither acknowledges nor retransmits. Applications handle loss themselves, which suits queries, real-time media, logging and other traffic that tolerates some loss or handles retries on its own.'],
   steps:[
    {dev:'p1',hl:['p1','s1'],ops:[{add:['data',{body:V('<14>…','syslog 日志，100 字节（示意）','syslog message, 100 bytes (example)')}]},{add:['udp',{sport:'50001',dport:V('514','syslog','syslog'),len:V('108','8 + 100','8 + 100'),chk:V('0x7c2e','示意','example')}]},{add:['ipv4',{...IPC,proto:V('17','UDP','UDP')}]},{move:['p1','s1']}],
     t:['PC 直接向服务器的 UDP 514 端口（syslog）发送一条日志，发送前不建立连接。UDP 头只有源端口、目的端口、长度和校验和四个字段，长度 108 = 8 字节头部 + 100 字节数据。','The PC sends a log message straight to UDP port 514 (syslog) on the server, without setting up a connection. The UDP header has only four fields: source port, destination port, length and checksum; the length 108 = 8-byte header + 100 bytes of data.']},
    {dev:'s1',hl:['s1','pn'],ops:[{at:'s1'}],
     t:['服务器按目的端口 514 把数据交给 syslog 应用，不回复确认。如果报文在途中丢失，PC 不会得知，也不会重传。','The server hands the data to the syslog application by destination port 514 and sends no acknowledgment. If the datagram is lost on the way, the PC never learns of it and does not retransmit.'],
     pts:[['DNS 查询使用 UDP 53：没有收到应答时，由客户端的应用自己重发查询。','DNS queries use UDP 53: if no answer arrives, the client application resends the query itself.'],
          ['UDP 保留了报文边界：发送方的每次发送对应接收方的一次接收。','UDP preserves message boundaries: each send by the sender is one receive at the receiver.']]}]}]};
}
