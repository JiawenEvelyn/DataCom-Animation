/* 课程：A2 以太网与 MAC（spec 003 第 4 节）
   流程 0 认识以太网与 MAC、1 单播帧、2 广播帧、3 FCS 校验失败。
   帧长 64～1518 字节来自华为百科「什么是 MTU」；MAC 地址结构、单播/组播位按 IEEE 802.3 / 802 地址规则。
   本课的 MAC 都是本地管理地址（第一个字节 02），属于示意；FCS 值也是示意。 */
{
const MAC={pc:'0200-0000-0010',pc2:'0200-0000-0020',r1a:'0200-0000-0101',r1b:'0200-0000-0102'};
const OWN={pc:['PC','PC'],pc2:['PC2','PC2'],r1a:['R1 GE1/0/0','R1 GE1/0/0'],r1b:['R1 GE1/0/1','R1 GE1/0/1']};
const V=(v,zh,en)=>({v,o:zh?[zh,en]:null});
const mac=k=>V(MAC[k],...OWN[k]);
const BCAST=V('FFFF-FFFF-FFFF','广播','broadcast');
const DATA={body:V('GET / HTTP/1.1','HTTP 请求','HTTP request')};
const TCP={sport:'50000',dport:V('80','HTTP','HTTP'),flags:'PSH, ACK'};
const IP={src:V('10.1.1.10','PC','PC'),dst:V('172.16.1.5','服务器','Server'),ttl:'64',proto:V('6','TCP','TCP')};
const FCS=(v,zh,en)=>({fcs:V(v,zh||'示意',en||'example')});
const UNI=[{add:['data',DATA]},{add:['tcp',TCP]},{add:['ipv4',IP]},{add:['eth',{dmac:mac('r1a'),smac:mac('pc'),type:V('0x0800','IPv4','IPv4')}]},{ins:['fcs',FCS('0x5A3C91E2'),'data']}];
const ARPREQ={op:V('1','请求','request'),smac:mac('pc'),sip:V('10.1.1.10','PC','PC'),tmac:V('0000-0000-0000','未知','unknown'),tip:V('10.1.1.20','PC2','PC2')};
const BC=[{add:['arp',ARPREQ]},{add:['eth',{dmac:BCAST,smac:mac('pc'),type:V('0x0806','ARP','ARP')}]},{ins:['fcs',FCS('0x7E21C04D'),'arp']}];
/* ---------- 帧结构舞台（2026-12-30：「认识」页和 FCS 流程以帧为中心，不用拓扑） ----------
   五个字段横排（手机竖排），帧头三个字段、载荷、帧尾各用一个虚线框圈起来。
   det：点字段后才显示的细节框（when），放在字段下方（手机放右侧）。 */
const FX={dmac:[175,150,110],smac:[331,150,190],type:[467,110,270],pay:[690,260,390],fcs:[913,110,510]};
const FKB={dmac:'eth-dmac',smac:'eth-smac',type:'eth-type',pay:'eth-pay',fcs:'eth-fcs'};
const FT={dmac:[['目的 MAC','Dest. MAC'],[['6 字节','6 bytes'],MAC.r1a]],smac:[['源 MAC','Source MAC'],[['6 字节','6 bytes'],MAC.pc]]
  ,type:[['类型','Type'],[['2 字节','2 bytes'],'0x0800']],pay:[['载荷','Payload'],[['46～1500 字节','46–1500 bytes'],['IPv4 报文','IPv4 packet']]],fcs:[['FCS','FCS'],[['4 字节','4 bytes'],'0x5A3C91E2']]};
function frameScene(y,vy0,det){
  const nodes=Object.keys(FX).map(k=>{const [x,w,vy]=FX[k];return {id:k,kb:FKB[k],x,y,w,h:70,vx:110,vy:vy+vy0,vw:170,vh:70,pk:'b',dn:['以太网帧','Ethernet frame'],t:FT[k][0],s:FT[k][1]}});
  const links=[];(det||[]).forEach(d=>{const [x,vy]=[FX[d.at][0],FX[d.at][2]];nodes.push({id:d.id,kb:FKB[d.at],x:d.x||x,y:y+170,w:d.w||220,h:84,vx:335,vy:vy+vy0,vw:230,vh:76,when:d.when,from:d.from,cls:'det',dn:['以太网帧','Ethernet frame'],t:d.t,s:d.s});
    (d.when||[d.at]).forEach(f=>links.push({a:f,b:d.id,pa:'',pb:'',ha:'',hb:'',net:'',when:d.when,from:d.from,cls:'det'}))});
  const areas=[{t:['帧头 14 字节','Header: 14 bytes'],kb:'ethmac',x:90,y:y-80,w:442,h:130,v:[15,vy0+40,190,275]},
    {t:['载荷','Payload'],kb:'eth-pay',x:550,y:y-80,w:280,h:130,v:[15,vy0+325,190,110]},
    {t:['帧尾','Trailer'],kb:'eth-fcs',x:848,y:y-80,w:130,h:130,v:[15,vy0+445,190,110]}];
  return {nodes,links,areas}}

LESSONS.eth={
  id:'eth',kb:'ethmac',t:['以太网与 MAC','Ethernet & MAC'],
  src:[[['华为百科：什么是 MTU','Huawei IP Encyclopedia: What is MTU'],'https://info.support.huawei.com/info-finder/encyclopedia/en/MTU.html'],
    ['RFC 9542 · IANA Considerations for IEEE 802 Parameters','https://www.rfc-editor.org/rfc/rfc9542']],
  scene:{pad:90,
    nodes:[
      {id:'pc',kb:'ethmac',x:120,y:200,vx:95,vy:60,vw:150,t:['PC','PC'],s:['10.1.1.10/24',MAC.pc]},
      {id:'pc2',kb:'ethmac',pk:'b',x:420,y:400,vx:300,vy:60,vw:150,t:['PC2','PC2'],s:['10.1.1.20/24',MAC.pc2]},
      {id:'sw',kb:'ethmac',x:420,y:200,vx:197,vy:200,w:200,vw:180,t:['接入交换机','Access switch'],s:[['二层转发（示意）','Layer 2 (illustrative)']]},
      {id:'r1',kb:'ethmac',x:720,y:200,vx:197,vy:340,t:['路由器 R1','Router R1'],s:['GE1/0/0 10.1.1.1',MAC.r1a]},
      {id:'srv',kb:'ipaddr',x:1000,y:200,vx:197,vy:480,t:['服务器','Server'],s:['172.16.1.5/24',['在另一个网段','on another subnet']]}],
    links:[
      {a:'pc',b:'sw',pa:'',pb:'',ha:'',hb:'',net:''},
      {a:'pc2',b:'sw',pa:'',pb:'',ha:'',hb:'',net:''},
      {a:'sw',b:'r1',pa:'',pb:'GE1/0/0',ha:'',hb:'',net:['广播域 10.1.1.0/24','Broadcast domain 10.1.1.0/24']},
      {a:'r1',b:'srv',pa:'GE1/0/1',pb:'eth0',ha:'.1',hb:'.5',net:'172.16.1.0/24'}]},
  tables:{
    pc:{types:{t:['MAC 地址类型','MAC address types'],cols:[['类型','Type'],['判断方法','Rule'],['示例','Example']],
      look:[['地址类型','Address type'],['地址类型','Address type']],legend:['「★」：本步涉及的地址类型。','"★": the address type used in this step.'],rows:[
      {id:'u',c:[['单播','Unicast'],['第一个字节最低位为 0','Lowest bit of the first byte is 0'],MAC.r1a]},
      {id:'m',c:[['组播','Multicast'],['第一个字节最低位为 1','Lowest bit of the first byte is 1'],'0100-5E00-0005']},
      {id:'b',c:[['广播','Broadcast'],['48 位全为 1','All 48 bits are 1'],'FFFF-FFFF-FFFF']}]}},
    r1:{ifmac:{t:['R1 接口 MAC 地址（示意）','R1 interface MAC addresses (illustrative)'],cols:['Interface','IP Address','MAC Address'],
      look:[['比较目的 MAC','Compare dest. MAC'],['比较目的 MAC','Compare dest. MAC']],legend:['「★」：与帧的目的 MAC 比较的接口地址。','"★": the interface address compared with the frame\'s destination MAC.'],rows:[
      {id:'g0',c:['GE1/0/0','10.1.1.1/24',MAC.r1a]},{id:'g1',c:['GE1/0/1','172.16.1.1/24',MAC.r1b]}]}}},
  flows:[
  /* ---------- 流程 0：认识以太网与 MAC（2026-12-30：一页讲完，舞台是帧结构图，点字段看细节和讲解） ---------- */
  {id:'intro',t:['认识以太网与 MAC','About Ethernet & MAC'],kb:['ethmac'],page:true,
   scene:(()=>{const f=frameScene(220,0,[
     {id:'macst',at:'dmac',x:253,w:300,when:['dmac','smac'],t:['MAC 地址：48 位','MAC address: 48 bits'],s:[['前 24 位 OUI（厂商标识）＋ 后 24 位','24-bit OUI (vendor) + 24 bits'],['第 1 字节最低位：0 单播，1 组播','Lowest bit of byte 1: 0 unicast, 1 multicast']]},
     {id:'types',at:'type',when:['type'],t:['常见类型值','Common values'],s:['0x0800 IPv4 · 0x0806 ARP','0x86DD IPv6 · 0x8100 VLAN']},
     {id:'paylen',at:'pay',when:['pay'],t:['46～1500 字节','46–1500 bytes'],s:[['不足 46 字节时填充','Padded if under 46 bytes'],['上限 1500 即默认 MTU','Max 1500 = default MTU']]},
     {id:'crc',at:'fcs',x:893,when:['fcs'],t:['CRC-32 校验值','CRC-32 value'],s:[['范围：目的 MAC～载荷','Covers dest. MAC to payload'],['接收端重算后比较','Receiver recomputes and compares']]}]);
     return {pad:40,areas:f.areas,nodes:f.nodes,links:f.links}})(),
   /* 点字段：右侧报文卡片显示一个示例帧（PC 发往网关 R1 的 HTTP 请求） */
   pick:{dmac:UNI,smac:UNI,type:UNI,pay:UNI,fcs:UNI},
   steps:[
    {dev:'dmac',hl:[],ops:[],
     t:['以太网（Ethernet）是 IEEE 802.3 定义的链路层技术，以帧为单位在一段链路上传送数据。帧由 14 字节的帧头（目的 MAC、源 MAC、类型）、46～1500 字节的载荷和 4 字节的帧尾（FCS）组成，总长 64～1518 字节（不含 VLAN 标签）。','Ethernet is the link-layer technology defined by IEEE 802.3; it carries data over one link in frames. A frame consists of a 14-byte header (destination MAC, source MAC, type), a 46–1500-byte payload and a 4-byte trailer (FCS), 64–1518 bytes in total (without a VLAN tag).'],
     tip:['点击帧中的某个字段，图中显示该字段的细节，右侧显示它的作用和工作原理。','Click a field of the frame to see its details in the diagram and how it works on the right.']}]},

  /* ---------- 流程 1：单播帧 ---------- */
  {id:'uni',t:['单播帧','Unicast frame'],kb:['ethmac'],start:'pc',tbls:['types','ifmac'],
   foot:['单播帧的目的 MAC 是某一个接口的地址。交换机只将其转发到目的 MAC 所在的端口，只有目的接口接收该帧。','A unicast frame is addressed to one interface. The switch forwards it only to the port where that MAC is located, and only the destination interface accepts it.'],
   steps:[
    {dev:'pc',hl:['pc'],ops:UNI,
     tb:{'pc.types':{pick:'u'}},
     t:['PC 向服务器发送 HTTP 请求。服务器在其他网段，PC 将帧的目的 MAC 设为网关 R1 GE1/0/0 的 MAC 地址，源 MAC 为本机 MAC 地址。','The PC sends an HTTP request to the server on another subnet. It sets the destination MAC to that of gateway R1 GE1/0/0 and the source MAC to its own.'],
     pts:[['目的 MAC 第一个字节为 0x02，最低位为 0，表示单播地址。','The first byte of the destination MAC is 0x02; its lowest bit is 0, so it is a unicast address.']]},
    {dev:'pc',hl:['pc','sw','r1'],ops:[{move:['pc','sw']},{move:['sw','r1']}],
     t:['交换机根据目的 MAC 查找 MAC 地址表，只从连接 R1 的端口转发该帧。PC2 不会收到这个帧。','The switch looks up the destination MAC in its MAC address table and forwards the frame only out of the port connected to R1. PC2 does not receive it.'],
     pts:[['交换机转发时不修改帧的内容，源 MAC 和目的 MAC 保持不变。','The switch does not modify the frame; the source and destination MACs stay the same.']]},
    {dev:'r1',hl:['r1'],ops:[{at:'r1'}],
     tb:{'r1.ifmac':{pick:'g0'}},
     t:['R1 的 GE1/0/0 校验 FCS 无误，比较目的 MAC 与本接口 MAC 一致，接收该帧并按类型字段 0x0800 交给 IPv4 处理。','R1 GE1/0/0 finds the FCS correct and the destination MAC equal to its own, so it accepts the frame and hands it to IPv4 according to type 0x0800.']}]},

  /* ---------- 流程 2：广播帧 ---------- */
  {id:'bcast',t:['广播帧','Broadcast frame'],kb:['ethmac'],start:'pc',tbls:['types','ifmac'],
   foot:['广播帧的目的 MAC 为全 F，同一广播域内的所有设备都会接收。路由器不转发广播帧，因此每个路由器接口所连的网段是一个独立的广播域。','A broadcast frame has an all-F destination MAC and is accepted by every device in the broadcast domain. Routers do not forward broadcasts, so each router interface bounds a separate broadcast domain.'],
   steps:[
    {dev:'pc',hl:['pc','sw'],ops:[...BC,{move:['pc','sw']}],
     tb:{'pc.types':{pick:'b'}},
     t:['PC 发送 ARP 请求，帧的目的 MAC 为 FFFF-FFFF-FFFF，即广播地址。','The PC sends an ARP request in a frame whose destination MAC is FFFF-FFFF-FFFF, the broadcast address.'],
     pts:[['需要通知本网段所有设备，或尚不知道对端 MAC 地址时，使用广播帧。','Broadcast frames are used to reach every device on the subnet, or when the peer\'s MAC address is not yet known.']]},
    {dev:'r1',hl:['sw','pc2','r1'],ops:[{moves:[['sw','pc2'],['sw','r1']]}],
     tb:{'r1.ifmac':{legend:['目的 MAC 为广播地址，所有接口都接收，无需与接口 MAC 比较。','The destination is the broadcast address, so every interface accepts it without comparing its own MAC.']}},
     t:['交换机将广播帧从除入端口外的所有端口转发，PC2 和 R1 GE1/0/0 均接收该帧，并交给上层协议处理。','The switch forwards the broadcast out of every port except the ingress port. PC2 and R1 GE1/0/0 both accept the frame and pass it to the upper-layer protocol.']},
    {dev:'r1',hl:['r1','srv'],ops:[{at:'r1'}],
     t:['R1 不将广播帧转发到 GE1/0/1。广播只在 GE1/0/0 所在的网段内传播，服务器不会收到。','R1 does not forward the broadcast to GE1/0/1. The broadcast stays within the GE1/0/0 subnet, and the server does not receive it.'],
     pts:[['广播域是广播帧能够到达的范围。路由器的每个三层接口隔离一个广播域。','A broadcast domain is the area a broadcast frame can reach. Each Layer 3 router interface bounds one broadcast domain.'],
          ['广播域过大时，广播帧会占用链路带宽和设备处理资源。','A large broadcast domain wastes link bandwidth and device processing on broadcast frames.']]}]},

  /* ---------- 流程 3：FCS 校验失败（2026-12-30：以帧为中心，PC—R1 缩成顶部一小条） ---------- */
  {id:'fcs',t:['FCS 校验失败','FCS check failure'],kb:['ethmac'],start:'pc',tbls:['ifmac'],
   scene:(()=>{const f=frameScene(330,150,[
     {id:'snd',at:'fcs',x:780,w:220,t:['发送端计算','Sender computed'],s:['CRC-32 = 0x5A3C91E2',['写入 FCS','written into the FCS']]},
     {id:'rcv',at:'fcs',x:1020,w:220,from:2,cls:'bad',t:['R1 重新计算','R1 recomputed'],s:['CRC-32 = 0x1B6F07A3',['与 FCS 不一致','does not match the FCS']]}]);
     f.nodes.forEach(n=>{if(n.id==='rcv'){n.vy=f.nodes.find(x=>x.id==='snd').vy+90}});
     return {pad:60,areas:f.areas,
       nodes:[{id:'pc',kb:'ethmac',x:330,y:70,w:150,h:46,vx:90,vy:40,vw:140,vh:44,pk:'b',t:['PC','PC']},{id:'r1',kb:'ethmac',x:850,y:70,w:180,h:46,vx:335,vy:40,vw:170,vh:44,pk:'b',dn:['R1 GE1/0/0','R1 GE1/0/0'],t:['R1 GE1/0/0','R1 GE1/0/0']},...f.nodes],
       links:[{a:'pc',b:'r1',pa:'',pb:'',ha:'',hb:'',net:'',vlab:false},...f.links]}})(),
   foot:['FCS 用于检测帧在传输中是否出错。校验失败的帧由接收接口直接丢弃，以太网不负责重传，丢失的数据由上层协议（如 TCP）处理。','The FCS detects transmission errors. A frame that fails the check is discarded by the receiving interface. Ethernet does not retransmit; lost data is recovered by upper-layer protocols such as TCP.'],
   steps:[
    {dev:'pc',hl:['dmac','smac','type','pay','snd'],ops:UNI,
     t:['PC 向 R1 发送单播帧。发送前，PC 对目的 MAC 到载荷末尾的全部内容做 CRC-32 计算，把结果 0x5A3C91E2 写入帧尾的 FCS。','The PC sends a unicast frame to R1. Before sending, it computes a CRC-32 over everything from the destination MAC to the end of the payload and writes the result, 0x5A3C91E2, into the FCS trailer.']},
    {dev:'r1',hl:['pay'],ops:[{move:['pc','r1']},{set:['data.body',V('GET / HTTP/1.1 ⚡','传输中出现比特错误','bit error in transit')]}],
     t:['帧在链路上传输时受到干扰，载荷中有比特发生错误。帧尾的 FCS 仍是发送端计算的原值。','Interference on the link corrupts some bits of the payload. The FCS trailer still holds the value computed by the sender.'],
     pts:[['链路干扰、线缆或光模块故障都可能造成比特错误。','Bit errors can be caused by interference or by faulty cables or optical modules.']]},
    {dev:'r1',hl:['dmac','smac','type','pay','rcv','fcs'],ops:[{set:['fcs.fcs',V('0x5A3C91E2','与计算值 0x1B6F07A3 不一致','does not match computed 0x1B6F07A3')]}],
     tb:{'r1.ifmac':{legend:['FCS 校验在比较目的 MAC 之前完成，校验失败的帧不再继续处理。','The FCS check comes before the destination MAC comparison; a failed frame is not processed further.']}},
     t:['R1 GE1/0/0 对收到的相同范围重新计算 CRC-32，得到 0x1B6F07A3，与帧尾 FCS 中的 0x5A3C91E2 不一致，说明帧在传输中出错。','R1 GE1/0/0 recomputes the CRC-32 over the same range and gets 0x1B6F07A3, which does not match 0x5A3C91E2 in the FCS, so the frame was corrupted in transit.']},
    {dev:'r1',hl:['r1'],ops:[{drop:true}],
     t:['R1 丢弃该帧，不通知发送方，并将接口的 CRC 错误计数加 1。丢失的数据由上层协议（如 TCP）重传。','R1 discards the frame without notifying the sender and increments the interface CRC error counter. The lost data is retransmitted by an upper-layer protocol such as TCP.'],
     pts:[['在华为设备上可通过 display interface 查看接口的错误统计，用于定位链路质量问题。','On Huawei devices, display interface shows the interface error counters, which help locate link-quality problems.']]}]}]};
}
