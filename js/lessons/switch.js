/* 课程：交换机的原理演示（MAC 表与 VLAN、Trunk 口）和交换机机框里的跨板转发
   spec 002 第 6 节迁移批次 3。只搬迁旧播放器的内容，不扩展；报文按分层数据显示（ADR 0002）。
   交换机是确定范围前做的参考设备（CLAUDE.md 第 1 节），不再扩展。地址、MAC 用「MAC-A」这类简写，都是示意。 */
{
const V=(v,zh,en)=>({v,o:zh?[zh,en]:null});
const SRC=[[['华为百科：什么是 VLAN','Huawei Info-Finder: What is VLAN'],'https://info.support.huawei.com/info-finder/encyclopedia/en/VLAN.html'],
  [['CloudEngine S12700E 产品页（华为官网）','CloudEngine S12700E product page (Huawei)'],'https://e.huawei.com/en/products/switches/campus-switches/s12700e'],['RFC 791 · Internet Protocol','https://www.rfc-editor.org/rfc/rfc791']];
const MAC=h=>V('MAC-'+h,'主机 '+h,'Host '+h);
const SWMAC=(zh,en)=>V('MAC-SW',zh,en);
const ETH=(d,s)=>({dmac:d,smac:s,type:V('0x0800','IPv4','IPv4')});
const IP=(src,dst)=>({src,dst,ttl:'64',proto:V('1','ICMP','ICMP')});
const PING={body:V('ICMP Echo','ping','ping')};
const HOSTS={a:['A','10','192.168.10.10'],b:['B','10','192.168.10.20'],c:['C','20','192.168.20.30'],d:['D','10','192.168.10.40']};
const hip=k=>V(HOSTS[k][2],'主机 '+HOSTS[k][0],'Host '+HOSTS[k][0]);

/* ---------- MAC 表与 VLAN：A、B、D 在 VLAN 10，C 在 VLAN 20 ---------- */
LESSONS.swmac={
  id:'swmac',kb:'mactable',t:['MAC 表与 VLAN','MAC table & VLAN'],src:SRC,
  scene:{
    nodes:[
      {id:'gw',kb:'vlanif',x:530,y:60,w:340,vx:260,vy:50,vw:300,t:['VLANIF10 · VLANIF20','VLANIF10 · VLANIF20'],s:[['三层网关 192.168.10.1 / 20.1','L3 gateways 192.168.10.1 / 20.1']]},
      {id:'sw',kb:'swChassis',x:530,y:230,w:760,vx:260,vy:190,vw:500,t:['核心交换机 S12700E','Core switch S12700E'],s:[['二层转发：查 MAC 表','Layer 2: MAC table lookup']]},
      ...Object.entries(HOSTS).map(([k,[h,v,ip]],i)=>({id:k,kb:'vlan',cls:'v'+v,pk:'b',x:220+i*210,y:410,w:170,vx:70+i*127,vy:340,vw:118,
        t:['主机 '+h,'Host '+h],s:[ip,'MAC-'+h+' · VLAN '+v]}))],
    links:[{a:'gw',b:'sw',dir:'v',pa:'',pb:'',ha:'',hb:'',net:''},
      ...Object.entries(HOSTS).map(([k,[h,v]],i)=>({a:'sw',b:k,cls:'v'+v,dir:'v',oa:-310+i*210,voa:-190+i*127,pa:'GE1/0/'+(i+1),pb:'',ha:'',hb:'',net:'VLAN '+v}))]},
  tables:{
    sw:{mac:{t:['MAC 地址表（display mac-address，节选）','MAC address table (display mac-address, excerpt)'],cols:['MAC Address','VLAN','Learned-From','Type'],look:[['查 MAC 表','MAC lookup'],['学到 MAC','MAC learned']],
      rows:[{id:'a',c:['MAC-A','10','GE1/0/1','dynamic']},{id:'b',c:['MAC-B','10','GE1/0/2','dynamic']}]}},
    gw:{rt:{t:['交换机路由表（节选）','Switch routing table (excerpt)'],cols:['Destination/Mask','Proto','NextHop','Interface'],
      rows:[{id:'r10',c:['192.168.10.0/24','Direct','192.168.10.1','Vlanif10']},{id:'r20',c:['192.168.20.0/24','Direct','192.168.20.1','Vlanif20']}]}}},
  flows:[
  {id:'learn',t:['MAC 地址学习与转发','MAC learning and forwarding'],kb:['mactable','vlan','swport'],start:'a',
   init:[{row:['sw.mac','del','a']},{row:['sw.mac','del','b']}],
   foot:['学习看源 MAC，转发看目的 MAC；查不到就在本 VLAN 内泛洪。','Learn from the source MAC, forward by the destination MAC; unknown destinations are flooded within the VLAN.'],
   steps:[
    {dev:'sw',hl:['a'],ops:[{add:['data',PING]},{add:['ipv4',IP(hip('a'),hip('b'))]},{add:['eth',ETH(MAC('B'),MAC('A'))]},{move:['a','sw']}],
     t:['主机 A 给 B 发一个帧：源 MAC-A，目的 MAC-B，从 GE1/0/1 进入交换机','Host A sends a frame to B: source MAC-A, destination MAC-B, entering on GE1/0/1']},
    {dev:'sw',hl:['sw'],ops:[{row:['sw.mac','add','a']}],
     t:['学习：交换机记下"MAC-A 在 GE1/0/1、VLAN 10"','Learn: the switch records "MAC-A is on GE1/0/1, VLAN 10"']},
    {dev:'sw',hl:['b','d'],ops:[{moves:[['sw','b'],['sw','d']]}],
     t:['查表找不到 MAC-B，于是在 VLAN 10 的其他端口泛洪：B 和 D 都收到，VLAN 20 的 C 收不到','MAC-B is not in the table, so the frame is flooded to the other VLAN 10 ports: B and D get it, C in VLAN 20 does not']},
    {dev:'d',hl:['d'],ops:[{at:'d'},{drop:true}],
     t:['D 发现目的 MAC 不是自己，直接丢弃','D sees the frame is not for it and drops it']},
    {dev:'sw',hl:['b'],ops:[{at:'b'},{add:['data',PING]},{add:['ipv4',IP(hip('b'),hip('a'))]},{add:['eth',ETH(MAC('A'),MAC('B'))]},{move:['b','sw']}],
     t:['B 收下后回复 A：源 MAC-B，目的 MAC-A','B accepts it and replies to A: source MAC-B, destination MAC-A']},
    {dev:'sw',hl:['sw'],ops:[{row:['sw.mac','add','b']}],
     t:['学习：交换机又记下"MAC-B 在 GE1/0/2、VLAN 10"','Learn: the switch now records "MAC-B is on GE1/0/2, VLAN 10"']},
    {dev:'sw',hl:['a'],tb:{'sw.mac':{pick:'a',legend:['「★ 选中」：目的 MAC-A 查到的表项，帧只从 GE1/0/1 发出。','"★ chosen": the entry for destination MAC-A, so the frame leaves only on GE1/0/1.']}},ops:[{move:['sw','a']}],
     t:['这次查得到 MAC-A 在 GE1/0/1，只从这一个口发出，不再泛洪','This time MAC-A is found on GE1/0/1, so the frame goes out that one port only — no flooding']}]},

  {id:'vlanif',t:['跨 VLAN 通信：VLANIF 做三层转发','Between VLANs: VLANIF routes at Layer 3'],kb:['vlanif'],start:'a',
   foot:['同一 VLAN 内走二层，跨 VLAN 必须经过三层网关。','Within a VLAN, Layer 2 is enough; between VLANs, traffic must go through a Layer-3 gateway.'],
   steps:[
    {dev:'gw',hl:['a','gw'],ops:[{add:['data',PING]},{add:['ipv4',IP(hip('a'),hip('c'))]},{add:['eth',ETH(SWMAC('VLANIF10（网关）','VLANIF10 (gateway)'),MAC('A'))]},{move:['a','sw']},{move:['sw','gw']}],
     t:['A（192.168.10.10）要访问 C（192.168.20.30）。不在同一网段，A 把报文发给网关 192.168.10.1，目的 MAC 是 VLANIF10 的 MAC','A (192.168.10.10) wants to reach C (192.168.20.30). Different subnet, so A sends to its gateway 192.168.10.1, using VLANIF10\'s MAC as the destination']},
    {dev:'gw',hl:['gw'],tb:{'gw.rt':{match:['r20'],pick:'r20',legend:['「★ 选中」：目的 192.168.20.30 落在 VLANIF20 的直连网段里。','"★ chosen": destination 192.168.20.30 is in VLANIF20\'s directly connected subnet.']}},ops:[{del:'eth'},{set:['ipv4.ttl','63']}],
     t:['目的 MAC 是交换机自己，交给三层处理：查 FIB，192.168.20.0/24 是 VLANIF20 的直连网段','The destination MAC is the switch\'s own, so Layer 3 takes over: the FIB says 192.168.20.0/24 is directly connected on VLANIF20']},
    {dev:'sw',hl:['c'],ops:[{add:['eth',ETH(MAC('C'),SWMAC('VLANIF20','VLANIF20'))]},{move:['gw','sw']},{move:['sw','c']}],
     t:['重写二层头（源 MAC 换成 VLANIF20 的 MAC），在 VLAN 20 里发给 C','The L2 header is rewritten (source MAC becomes VLANIF20\'s) and the packet is sent to C in VLAN 20']}]}]};

/* ---------- Trunk 口：SW1 接 A、C、E，SW2 接 B、D ---------- */
const TH={a:['A','sw1','10',-120,-80],c:['C','sw1','20',0,0],e:['E','sw1','30',120,80],b:['B','sw2','10',-70,-50],d:['D','sw2','20',70,50]};
const TX={a:150,c:270,e:390,b:710,d:850},TVX={a:50,c:130,e:210,b:350,d:450};
const TAG=vid=>({tpid:V('0x8100','802.1Q','802.1Q'),vid:V(vid,'VLAN '+vid,'VLAN '+vid),pri:'0'});
const FR=(d,s)=>[{add:['data',{body:V('…','上层数据','upper-layer data')}]},{add:['eth',{dmac:d,smac:s,type:V('0x0800','IPv4','IPv4')}]}];
LESSONS.swtrunk={
  id:'swtrunk',kb:'trunkport',t:['Trunk 口','Trunk ports'],src:SRC,
  scene:{
    nodes:[
      {id:'sw1',kb:'swChassis',x:270,y:200,w:340,vx:130,vy:60,vw:240,t:['交换机 SW1','Switch SW1'],s:['GE1/0/24: Trunk','allow-pass vlan 10 20']},
      {id:'sw2',kb:'swChassis',x:780,y:200,w:280,vx:400,vy:60,vw:200,t:['交换机 SW2','Switch SW2'],s:['GE1/0/24: Trunk','allow-pass vlan 10 20']},
      ...Object.entries(TH).map(([k,[h,,v]])=>({id:k,kb:'vlan',cls:'v'+v,pk:'b',x:TX[k],y:390,w:106,vx:TVX[k],vy:230,vw:76,t:['主机 '+h,'Host '+h],s:['VLAN '+v]}))],
    links:[{a:'sw1',b:'sw2',cls:'trunk',pa:'GE1/0/24',pb:'GE1/0/24',ha:'',hb:'',net:'Trunk'},
      ...Object.entries(TH).map(([k,[,sw,v,o,vo]])=>({a:sw,b:k,cls:'v'+v,dir:'v',oa:o,voa:vo,pa:'GE1/0/'+({a:1,c:2,e:3,b:1,d:2}[k]),pb:'',ha:'',hb:'',net:'PVID '+v}))]},
  flows:[
  {id:'v10',t:['VLAN 10 的帧穿过 Trunk','A VLAN 10 frame crosses the trunk'],kb:['trunkport','dot1q','swport'],start:'a',
   foot:['一条 Trunk 链路就能承载多个 VLAN，交换机之间不用每个 VLAN 拉一根线。','One trunk link carries many VLANs, so switches don\'t need a separate cable per VLAN.'],
   steps:[
    {dev:'sw1',hl:['a','sw1'],ops:[...FR(MAC('B'),MAC('A')),{move:['a','sw1']}],
     t:['A 发出普通以太网帧（不带 VLAN 标签），从 SW1 的 GE1/0/1 进入。这个口是 Access 口，PVID 是 10','A sends an ordinary Ethernet frame (no VLAN tag) into SW1 on GE1/0/1, an access port with PVID 10']},
    {dev:'sw1',hl:['sw1'],ops:[],
     t:['Access 口收到不带标签的帧，按 PVID 把它归入 VLAN 10','The access port puts the untagged frame into its PVID, VLAN 10']},
    {dev:'sw2',hl:['sw1','sw2'],ops:[{ins:['dot1q',TAG('10'),'eth']},{move:['sw1','sw2']}],
     t:['目的 MAC 在 SW2 那边，出口是 GE1/0/24。这是 Trunk 口，放行了 VLAN 10，所以帧带着 802.1Q 标签（VID=10）发出去','The destination MAC is behind SW2, so the frame leaves on GE1/0/24. It is a trunk that allows VLAN 10, so the frame goes out with an 802.1Q tag (VID=10)']},
    {dev:'sw2',hl:['sw2'],ops:[],
     t:['SW2 从 Trunk 口收到帧，读标签知道它属于 VLAN 10，只会往 VLAN 10 的端口转发，不会跑到 VLAN 20','SW2 receives the frame on its trunk, reads the tag, and knows it is VLAN 10 — it will only go to VLAN 10 ports, never VLAN 20']},
    {dev:'b',hl:['b'],ops:[{del:'dot1q'},{move:['sw2','b']}],
     t:['从 Access 口 GE1/0/1 发给 B 之前去掉标签，B 收到的是普通以太网帧，感觉不到 VLAN 的存在','Before leaving access port GE1/0/1 toward B, the tag is removed; B gets an ordinary frame and never sees the VLAN']}]},

  {id:'v20',t:['VLAN 20 共用同一条 Trunk','VLAN 20 shares the same trunk'],kb:['trunkport','dot1q'],start:'c',
   foot:['标签不同，同一根线上的帧就分得清属于哪个 VLAN。','Different tags keep frames on the same cable apart by VLAN.'],
   steps:[
    {dev:'sw1',hl:['c','sw1'],ops:[...FR(MAC('D'),MAC('C')),{move:['c','sw1']}],
     t:['C（VLAN 20）发帧给 D，从 SW1 的 GE1/0/2 进入，被归入 VLAN 20','C (VLAN 20) sends a frame to D; it enters SW1 on GE1/0/2 and is put into VLAN 20']},
    {dev:'sw2',hl:['sw1','sw2'],ops:[{ins:['dot1q',TAG('20'),'eth']},{move:['sw1','sw2']}],
     t:['走的还是这条 Trunk，这次标签是 VID=20','Same trunk, but this time the tag is VID=20']},
    {dev:'d',hl:['d'],ops:[{del:'dot1q'},{move:['sw2','d']}],
     t:['SW2 按标签把帧放进 VLAN 20，去掉标签后交给 D','SW2 puts the frame into VLAN 20 by its tag, removes the tag and delivers it to D']}]},

  {id:'v30',t:['Trunk 没放行的 VLAN 过不去','VLANs not allowed on the trunk are blocked'],kb:['trunkport'],start:'e',
   foot:['allow-pass 决定 Trunk 上能走哪些 VLAN，两端交换机的放行列表要一致。','allow-pass decides which VLANs may use the trunk; keep the lists consistent on both switches.'],
   steps:[
    {dev:'sw1',hl:['e','sw1'],ops:[...FR(V('FFFF-FFFF-FFFF','广播','broadcast'),MAC('E')),{move:['e','sw1']}],
     t:['E 属于 VLAN 30，发出一个广播帧，SW1 把它归入 VLAN 30','E is in VLAN 30 and sends a broadcast; SW1 puts it into VLAN 30']},
    {dev:'sw1',hl:['sw1'],ops:[{drop:true}],
     t:['广播帧本该从 Trunk 发往 SW2，但 Trunk 只放行 VLAN 10 和 20（port trunk allow-pass vlan 10 20），VLAN 30 的帧不能从这个口发出','The broadcast would go out the trunk to SW2, but the trunk only allows VLANs 10 and 20 (port trunk allow-pass vlan 10 20), so VLAN 30 frames can\'t leave on it']}]}]};
}
