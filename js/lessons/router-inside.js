/* 课程：路由器内部的报文处理（路由器「结构」模式里的 4 个流程）
   spec 002 第 6 节迁移批次 2。在 app.js 画好的机框图、单板图上播放（lesson.ext，见 engine.js）。
   坐标沿用旧播放器的点位；内部报文头、信元是示意层（spec 002 第 4.3 节），讲的是通用原理，不代表某款设备的实现。
   地址、MAC、转发表内容都是示意。课程是函数：等 app.js 的 SX、D、GE_Z 等全局量都准备好、挂载时才生成。 */
{
const V=(v,zh,en)=>({v,o:zh?[zh,en]:null});
const SRCS=[['RFC 791 · Internet Protocol','https://www.rfc-editor.org/rfc/rfc791'],['RFC 2328 · OSPF Version 2','https://www.rfc-editor.org/rfc/rfc2328'],
  [['产品规划书：设备结构采用通用简化画法（主控 MPU、交换网 SFU、接口板 LPU），不对应真机布局','Product plan: the device uses a generic simplified layout (MPU, SFU, LPU), not a real chassis layout'],'https://github.com/JiawenEvelyn/DataCom-Animation/blob/main/docs/product-plan.md']];
const FIB_COLS=['Destination/Mask','OutInterface'];
const ETH_IN={dmac:V('0200-0000-1100','本机 GE1/0/0（示意）','this router GE1/0/0 (example)'),smac:V('0200-0000-0a01','上游设备（示意）','upstream device (example)'),type:V('0x0800','IPv4','IPv4')};
const IP_DATA={src:V('10.0.1.10','示意','example'),dst:V('10.0.13.2','示意','example'),ttl:'64',proto:V('6','TCP','TCP'),chk:V('0x6b2e','示意','example')};
const DATA_L={body:V('…','TCP 段与应用数据（示意）','TCP segment and application data (example)')};
const IHDR={inif:'GigabitEthernet1/0/0',outif:'100GE3/1/0',dslot:V('3','3 号槽','slot 3'),prio:V('0','普通数据','normal data')};

/* ---------- 机框：数据报文穿越路由器；协议报文上送 + 转发表下发 ---------- */
LESSONS.rchassis=()=>{
  const s=n=>SX(n)+26,Dn=D+6,ge=GE_Z(0),hg=HG_Z(0),BP=40,IN=D-60;
  const pts={out1:[s(1),D+110,ge],p1:[s(1),Dn,ge],np1:[s(1),IN,ge],bp1:[s(1),BP,ge],sfu:[s(7),BP,ge],bp3:[s(3),BP,ge],np3:[s(3),IN,hg],p3:[s(3),Dn,hg],out3:[s(3),D+120,hg],
    bp5:[s(5),BP,300],mpu:[s(5),IN,300],bp6:[s(6),BP,300],mpu6:[s(6),IN,300]};
  LPUS.forEach(n=>{pts['lbp'+n]=[s(n),BP,300];pts['lpu'+n]=[s(n),IN,300]});
  const paths={'out1>p1':['out1','p1'],'np1>sfu':['np1','bp1','sfu'],'sfu>bp3':['sfu','bp3'],'bp3>np3':['bp3','np3'],'np3>out3':['np3','p3','out3'],
    'np1>mpu':['np1','bp1','bp5','mpu'],'mpu>mpu6':['mpu','bp5','bp6','mpu6']};
  LPUS.forEach(n=>{paths['mpu>lpu'+n]=['mpu','bp5','lbp'+n,'lpu'+n]});
  const fib=()=>({t:['接口板转发表 FIB（示意）','Line card FIB (example)'],cols:FIB_COLS,look:[['查转发表 FIB','FIB lookup'],['写入转发表','FIB entry added']],
    rows:[{id:'f0',c:['0.0.0.0/0','GigabitEthernet1/0/1']},{id:'f2',c:['10.0.1.0/24','GigabitEthernet1/0/0']},{id:'f1',c:['10.0.13.0/24','100GE3/1/0']}]});
  return {id:'rchassis',kb:'chassis',t:['路由器内部：机框','Inside the router: chassis'],src:SRCS,
  ext:{pts,paths},
  scene:{nodes:[{id:'slot:1',t:['1 号槽接口板 LPU','Line card (LPU) in slot 1']},{id:'slot:3',t:['3 号槽接口板 LPU','Line card (LPU) in slot 3']},
    {id:'slot:5',t:['5 号槽主用主控板 MPU','Active MPU in slot 5']},{id:'slot:6',t:['6 号槽备用主控板 MPU','Standby MPU in slot 6']},{id:'slot:7',t:['7 号槽交换网板 SFU','Switch fabric (SFU) in slot 7']},
    {id:'p:GigabitEthernet1/0/0',t:['接口 GigabitEthernet1/0/0','Interface GigabitEthernet1/0/0']},{id:'p:100GE3/1/0',t:['接口 100GE3/1/0','Interface 100GE3/1/0']}],links:[]},
  tables:{'slot:1':{fib:fib()},'slot:5':{rib:{t:['主控板路由表 RIB（示意）','MPU routing table RIB (example)'],cols:['Destination/Mask','Proto','Pre','OutInterface'],look:[['查路由表','Route lookup'],['写入路由表','Route added']],
    rows:[{id:'r0',c:['0.0.0.0/0','Static','60','GigabitEthernet1/0/1']},{id:'r2',c:['10.0.1.0/24','Direct','0','GigabitEthernet1/0/0']},{id:'r1',c:['10.0.13.0/24','OSPF','10','100GE3/1/0']}]}}},
  flows:[
  {id:'cross',t:['数据报文穿越路由器','A data packet crosses the router'],start:'out1',
   foot:['全程没有经过主控板 MPU，这就是"分布式转发"。','It never touched the MPU — that is "distributed forwarding".'],
   steps:[
    {dev:'p:GigabitEthernet1/0/0',hl:['p:GigabitEthernet1/0/0'],ops:[{add:['data',DATA_L]},{add:['ipv4',IP_DATA]},{add:['eth',ETH_IN]},{move:['out1','p1']}],
     t:['报文从 1 号槽接口板的 GigabitEthernet1/0/0 进入路由器','The packet enters the router on GigabitEthernet1/0/0 of the line card in slot 1']},
    {dev:'slot:1',hl:['slot:1'],ops:[{del:'eth'},{set:['ipv4.ttl','63']},{set:['ipv4.chk',V('0x6c2e','示意','example')]},{add:['ihdr',IHDR]},{move:['p1','np1']}],tb:{'slot:1.fib':{match:['f0','f1'],pick:'f1'}},
     t:['1 号槽 LPU 的 NP 查 FIB：目的地址 10.0.13.2 的出接口是 100GE3/1/0，在 3 号槽','The NP on the slot 1 LPU looks up the FIB: destination 10.0.13.2 leaves via 100GE3/1/0, in slot 3'],
     pts:[['入方向的以太网头到这里就用完了，被剥掉；TTL 减 1、重算首部校验和（RFC 791）。','The incoming Ethernet header has done its job and is stripped; TTL drops by 1 and the header checksum is recomputed (RFC 791).'],
          ['查表结果写进一个内部报文头（示意）：出接口、目的槽位、优先级。它只在设备内部用，出设备前会去掉。','The lookup result goes into an internal header (illustrative): egress interface, destination slot, priority. It only lives inside the device and is removed before the packet leaves.'],
          ['FIB 按最长匹配：10.0.13.0/24 比默认路由 0.0.0.0/0 更精确。','The FIB uses longest match: 10.0.13.0/24 is more specific than the default route 0.0.0.0/0.']]},
    {dev:'slot:7',hl:['slot:7','backplane'],ops:[{add:['cell',{dslot:V('3','3 号槽','slot 3'),seq:V('1 … n','切成多个定长信元','split into fixed-size cells')}]},{move:['np1','sfu']}],
     t:['报文被切成信元，经背板送到交换网板 SFU','The packet is sliced into cells and sent over the backplane to the switch fabric (SFU)'],
     pts:[['信元是定长的小块，交换网按信元头里的目的槽位交换。报文卡片里把一组信元画成一层（示意）。','Cells are small fixed-size pieces; the fabric switches them by the destination slot in the cell header. The packet card shows the group of cells as one layer (illustrative).']]},
    {dev:'slot:7',hl:['slot:7'],ops:[{move:['sfu','bp3']}],
     t:['SFU 把信元交换到目的槽位：3 号槽','The SFU switches the cells to the destination slot: slot 3']},
    {dev:'slot:3',hl:['slot:3'],ops:[{del:'cell'},{del:'ihdr'},{add:['eth',{dmac:V('0200-0000-0d02','下一跳（示意）','next hop (example)'),smac:V('0200-0000-3100','本机 100GE3/1/0（示意）','this router 100GE3/1/0 (example)'),type:V('0x0800','IPv4','IPv4')}]},{move:['bp3','np3']}],
     t:['3 号槽 LPU 把信元重组成报文，TM 在出方向排队调度','The slot 3 LPU reassembles the cells into a packet; the TM queues and schedules it on the way out'],
     pts:[['出方向去掉内部报文头，按下一跳封装新的以太网头。','On the way out the internal header is removed and a new Ethernet header is written for the next hop.']]},
    {dev:'p:100GE3/1/0',hl:['p:100GE3/1/0'],ops:[{move:['np3','out3']}],
     t:['报文从 100GE3/1/0 发出，前往下一跳','The packet leaves on 100GE3/1/0 toward the next hop']}]},

  {id:'ctrl',t:['协议报文上送 + 转发表下发','Protocol packet up, forwarding table down'],start:'out1',
   init:[{row:['slot:5.rib','del','r1']},{row:['slot:1.fib','del','f1']}],
   foot:['控制平面（MPU）负责"算"，转发平面（LPU）负责"转"。','The control plane (MPU) computes; the forwarding plane (LPU) forwards.'],
   steps:[
    {dev:'p:GigabitEthernet1/0/0',hl:['p:GigabitEthernet1/0/0'],ops:[{add:['data',{body:V('OSPF Hello','RFC 2328','RFC 2328')}]},{add:['ipv4',{src:V('10.0.1.1','邻居（示意）','neighbor (example)'),dst:V('224.0.0.5','AllSPFRouters','AllSPFRouters'),ttl:'1',proto:V('89','OSPF','OSPF')}]},{add:['eth',{dmac:V('0100-5e00-0005','组播 MAC','multicast MAC'),smac:V('0200-0000-0a01','邻居（示意）','neighbor (example)'),type:V('0x0800','IPv4','IPv4')}]},{move:['out1','p1']}],
     t:['邻居发来一个 OSPF Hello 报文，从 GigabitEthernet1/0/0 进入','A neighbor sends an OSPF Hello, which arrives on GigabitEthernet1/0/0'],
     pts:[['OSPF 报文直接封装在 IP 里，协议号 89；发往组播地址 224.0.0.5 的报文 TTL 为 1，不会被转发出去（RFC 2328）。','OSPF runs directly over IP with protocol number 89; packets to multicast 224.0.0.5 have TTL 1 and are never forwarded (RFC 2328).']]},
    {dev:'slot:1',hl:['slot:1'],ops:[{del:'eth'},{add:['ihdr',{inif:'GigabitEthernet1/0/0',outif:V('CPU','上送主控','to the control plane'),dslot:V('5','主用 MPU','active MPU'),prio:V('7','最高，协议报文优先','highest: protocol traffic first')}]},{move:['p1','np1']}],
     t:['NP 发现它是发给本机的协议报文（目的地址 224.0.0.5），不转发，走上送通道','The NP sees a protocol packet for this device (destination 224.0.0.5): no forwarding, it goes up to the control plane']},
    {dev:'slot:5',hl:['slot:5','backplane'],ops:[{move:['np1','mpu']}],
     t:['报文经背板的管理通道上送到主用主控板 MPU（5 号槽）','It travels over the backplane management channel to the active MPU (slot 5)']},
    {dev:'slot:5',hl:['slot:5'],ops:[{clear:1},{row:['slot:5.rib','add','r1']}],
     t:['MPU 运行 OSPF：维护邻居、同步链路状态数据库、计算最短路径，生成路由表 RIB，选优后得到转发表 FIB','The MPU runs OSPF: keeps neighbors, syncs the link-state database, computes shortest paths, builds the RIB and picks the best routes into the FIB'],
     pts:[['一个 Hello 只负责发现和维持邻居；路由来自之后交换的链路状态信息。这里把这些过程压缩成一步。','A single Hello only discovers and keeps the neighbor; routes come from link-state information exchanged afterwards. This step compresses all of that.']]},
    {dev:'slot:1',hl:LPUS.map(n=>'slot:'+n),ops:[{fly:{paths:LPUS.map(n=>['mpu','lpu'+n]),t:['FIB 表项','FIB entries']}},{row:['slot:1.fib','add','f1']}],
     t:['MPU 把 FIB 下发到每一块接口板，写进各自 NP 的转发表','The MPU pushes the FIB to every line card, into each NP\'s forwarding table'],
     pts:[['右边只列出 1 号槽接口板的转发表，其他接口板同样收到这条表项。','Only the slot 1 line card FIB is listed; the other line cards receive the same entry.']]},
    {dev:'slot:6',hl:['slot:6'],ops:[{fly:{path:['mpu','mpu6'],t:['状态同步','state sync']}}],
     t:['主用 MPU 同时把状态同步给备用 MPU（6 号槽），主控倒换时业务不中断','The active MPU also syncs its state to the standby MPU (slot 6), so a switchover doesn\'t interrupt services']}]}]}};

/* ---------- 单板：报文在接口板内的处理；转发表下发到接口板 ---------- */
LESSONS.rboard=n=>{
  const Y=412,port=portIf(n,0,0);
  const pts={light:[55,Y+120,35],port:[55,Y,35],mac:[155,300,36],np:[210,120,44],tm:[345,125,20],bp:[345,-100,48],fab:[470,-100,48],conn:[470,20,48],lcpu:[475,90,16],tcam:[475,160,14],np2:[270,120,30]};
  const paths={'port>mac':['port',[55,380,36],'mac'],'mac>np':['mac',[155,175,10],'np'],'tm>bp':['tm',[345,20,48],'bp']};
  return {id:'rboard',kb:'lpu',t:[`路由器内部：${n} 号槽接口板`,`Inside the router: line card in slot ${n}`],src:SRCS,
  ext:{pts,paths},
  scene:{nodes:[{id:'p:'+port,t:['接口 '+port,'Interface '+port]},{id:'c:pic0',t:['子卡 0（PHY/MAC）','Subcard 0 (PHY/MAC)']},{id:'c:np',t:['网络处理器 NP','Network processor (NP)']},
    {id:'c:tcam',t:['TCAM 表项存储','TCAM']},{id:'c:tm',t:['流量管理 TM','Traffic manager (TM)']},{id:'c:conn',t:['背板连接器','Backplane connector']},{id:'c:lcpu',t:['接口板 CPU','Line card CPU']}],links:[]},
  tables:{'c:np':{fib:{t:['转发表 FIB（示意）','FIB (example)'],cols:FIB_COLS,look:[['查转发表 FIB','FIB lookup'],['写入转发表','FIB entry added']],
      rows:[{id:'f0',c:['0.0.0.0/0','GigabitEthernet1/0/1']},{id:'f1',c:['10.0.13.0/24','100GE3/1/0']}]}},
    'c:tcam':{fib:{t:['TCAM 里的转发表 FIB（示意）','FIB in the TCAM (example)'],cols:FIB_COLS,look:[['查转发表 FIB','FIB lookup'],['写入转发表','FIB entry added']],
      rows:[{id:'f0',c:['0.0.0.0/0','GigabitEthernet1/0/1']},{id:'f1',c:['10.0.13.0/24','100GE3/1/0']}]}}},
  flows:[
  {id:'lpu',t:['报文在接口板内的处理','Inside the line card'],start:'light',
   foot:['这几步在硬件里只需要几微秒。','In hardware, all of this takes only a few microseconds.'],
   steps:[
    {dev:'p:'+port,hl:['p:'+port],ops:[{add:['data',DATA_L]},{add:['ipv4',IP_DATA]},{add:['eth',ETH_IN]},{move:['light','port']}],
     t:[`光纤里的光信号进入 GigabitEthernet${n}/0/0 的光模块，被转换成电信号`,`Light from the fiber enters the optical module of GigabitEthernet${n}/0/0 and becomes an electrical signal`]},
    {dev:'c:pic0',hl:['c:pic0'],ops:[{move:['port','mac']}],
     t:['子卡上的 PHY/MAC 把比特流组装成以太网帧，检查 FCS 校验，坏帧直接丢弃','The PHY/MAC on the subcard assembles bits into an Ethernet frame and checks the FCS; bad frames are dropped']},
    {dev:'c:np',hl:['c:np','c:tcam'],ops:[{del:'eth'},{set:['ipv4.ttl','63']},{set:['ipv4.chk',V('0x6c2e','示意','example')]},{add:['ihdr',{...IHDR,inif:port}]},{move:['mac','np']}],tb:{'c:np.fib':{match:['f0','f1'],pick:'f1'}},
     t:['NP 解析报文头，到 TCAM 查 FIB 得到出接口和下一跳；TTL 减 1，重写二层头','The NP parses the headers and looks up the FIB in the TCAM for the outgoing interface and next hop; TTL minus 1, new L2 header'],
     pts:[['本演示把「重写二层头」画成两半：这里剥掉入方向的以太网头、换上内部报文头（示意）；新的以太网头在出方向的接口板上封装。','This demo splits "new L2 header" in two: here the incoming Ethernet header is stripped and an internal header (illustrative) is added; the new Ethernet header is written on the egress line card.']]},
    {dev:'c:tm',hl:['c:tm'],ops:[{move:['np','tm']}],
     t:['TM 按优先级把报文放入队列，带宽不够时按策略调度或丢弃，QoS 就在这里执行','The TM queues the packet by priority and schedules or drops by policy when bandwidth is short — this is where QoS happens'],
     pts:[['TM 看的是内部报文头里的优先级。','The TM uses the priority in the internal header.']]},
    {dev:'c:conn',hl:['c:conn'],ops:[{add:['cell',{dslot:V('3','3 号槽','slot 3'),seq:V('1 … n','切成多个定长信元','split into fixed-size cells')}]},{move:['tm','bp']}],
     t:['报文被切成信元，从背板连接器送往交换网板 SFU','The packet is sliced into cells and sent through the backplane connector to the SFU']}]},

  {id:'fibdown',t:['转发表下发到接口板','Forwarding table down to the line card'],
   init:[{row:['c:tcam.fib','del','f1']}],
   foot:['接口板 CPU 只管"写表"，逐包转发由 NP 完成。','The line card CPU only writes tables; per-packet forwarding is done by the NP.'],
   steps:[
    {dev:'c:conn',hl:['c:conn'],ops:[{fly:{path:['fab','conn'],t:['FIB 表项','FIB entries']}}],
     t:['主控板算好的 FIB 经背板管理通道送到本板','The FIB computed by the MPU arrives over the backplane management channel']},
    {dev:'c:lcpu',hl:['c:lcpu'],ops:[{fly:{path:['conn','lcpu'],t:['FIB 表项','FIB entries']}}],
     t:['接口板 CPU 收到表项','The line card CPU receives the entries']},
    {dev:'c:tcam',hl:['c:tcam'],ops:[{fly:{path:['lcpu','tcam'],t:['10.0.13.0/24','10.0.13.0/24']}},{row:['c:tcam.fib','add','f1']}],
     t:['CPU 把表项写进 TCAM 表项存储','The CPU writes them into the TCAM']},
    {dev:'c:tcam',hl:['c:np'],ops:[],tb:{'c:tcam.fib':{pick:'f1',legend:['「★ 选中」：之后去 10.0.13.0/24 的报文，NP 查到的就是这一条（示意）。','"★ chosen": from now on, packets to 10.0.13.0/24 hit this entry in the NP lookup (example).']}},
     t:['之后 NP 转发每个报文时直接查这些表项','From now on the NP looks these entries up for every packet']}]}]}};
}
