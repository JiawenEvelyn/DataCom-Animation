/* 课程：防火墙的原理演示（安全策略与源 NAT、NAT Server、IPsec VPN）
   spec 002 第 6 节迁移批次 3。只搬迁旧播放器的内容，不扩展；报文按分层数据显示（ADR 0002）。
   防火墙是确定范围前做的参考设备（CLAUDE.md 第 1 节），不再扩展。地址、端口、SPI、校验值都是示意。 */
{
const V=(v,zh,en)=>({v,o:zh?[zh,en]:null});
const SRC=[[['HiSecEngine USG12000 产品页（华为官网）','HiSecEngine USG12000 product page (Huawei)'],'https://e.huawei.com/en/products/security/usg12000'],
  [['华为百科：什么是 NAT','Huawei Info-Finder: What is NAT'],'https://info.support.huawei.com/info-finder/encyclopedia/en/NAT.html'],
  [['华为百科：什么是 IPsec','Huawei Info-Finder: What is IPsec'],'https://info.support.huawei.com/info-finder/encyclopedia/en/IPsec.html'],
  ['RFC 4303 · IP Encapsulating Security Payload (ESP)','https://www.rfc-editor.org/rfc/rfc4303'],['RFC 7296 · IKEv2','https://www.rfc-editor.org/rfc/rfc7296']];
const IP=(src,dst,proto='6')=>({src,dst,ttl:'64',proto:proto==='6'?V('6','TCP','TCP'):proto==='50'?V('50','ESP','ESP'):proto});
const TCP=(sport,dport,flags)=>({sport,dport,flags});
const SESS_COLS=[['协议','Proto'],['源 → 目的（方括号内是 NAT 后地址）','Source → destination (post-NAT in brackets)'],['区域','Zones'],['策略','Policy']];
const SESS_LOOK=[['查会话表','Session lookup'],['新建会话','Session created']];
const POL_LOOK=[['查安全策略','Policy lookup'],['新增策略','Policy added']];
const FW={id:'fw',kb:'fwChassis',x:500,y:220,w:220,vy:260,t:['防火墙 USG12000','Firewall USG12000'],s:[['安全策略 · NAT · 会话表','Policy · NAT · sessions']]};

/* ---------- 安全策略与源 NAT：Trust / Untrust / DMZ ---------- */
const PC=V('10.1.1.10','内网 PC','internal PC'),WEB=V('203.0.113.10','互联网服务器','Internet server'),PUB=V('198.51.100.1','NAT 后的公网地址','public address after NAT');
LESSONS.fwpolicy={
  id:'fwpolicy',kb:'zone',t:['安全策略与源 NAT','Policy & source NAT'],src:SRC,
  scene:{
    areas:[{kb:'zone',t:['Trust · 85','Trust · 85'],x:20,y:60,w:300,h:260,v:[25,0,190,130]},{kb:'zone',t:['Untrust · 5','Untrust · 5'],x:680,y:60,w:300,h:260,v:[25,360,190,130]},
      {kb:'zone',t:['DMZ · 50','DMZ · 50'],x:330,y:340,w:340,h:150,v:[-185,180,150,130]}],
    nodes:[{id:'pc',kb:'zone',x:170,y:220,vy:80,t:['内网 PC','Internal PC'],s:['10.1.1.10']},FW,
      {id:'web',kb:'zone',x:830,y:220,vy:440,t:['互联网服务器','Internet server'],s:['203.0.113.10']},
      {id:'dmz',kb:'zone',x:500,y:420,vx:-110,vy:260,vw:130,t:['DMZ 服务器','DMZ server'],s:['172.16.1.10']}],
    links:[{a:'pc',b:'fw',pa:'',pb:'',ha:'',hb:'',net:''},{a:'fw',b:'web',pa:'',pb:'',ha:'',hb:'',net:''},{a:'fw',b:'dmz',pa:'',pb:'',ha:'',hb:'',net:''}]},
  tables:{fw:{
    pol:{t:['安全策略（从上往下匹配）','Security policies (matched top-down)'],cols:[['规则','Rule'],['区域','Zones'],['动作','Action']],look:POL_LOOK,
      rows:[{id:'p1',c:['trust_to_internet','trust → untrust','permit']},{id:'def',c:['default','any → any','deny']}]},
    sess:{t:['会话表','Session table'],cols:SESS_COLS,look:SESS_LOOK,rows:[{id:'s1',c:['tcp','10.1.1.10:51000[198.51.100.1:2048] → 203.0.113.10:443','trust→untrust','trust_to_internet']}]}}},
  flows:[
  {id:'first',t:['首包查策略，后续包查会话','First packet checks policy, later packets hit the session'],kb:['zone','secpolicy','session','nat'],start:'pc',
   init:[{row:['fw.sess','del','s1']}],
   foot:['安全策略只管首包；状态检测让回程流量自动放行。','Security policy only checks the first packet; stateful inspection lets return traffic through automatically.'],
   steps:[
    {dev:'fw',hl:['pc'],ops:[{add:['tcp',TCP('51000',V('443','HTTPS','HTTPS'),'SYN')]},{add:['ipv4',IP(PC,WEB)]},{move:['pc','fw']}],
     t:['内网 PC 访问互联网网站，首包（TCP SYN）从 Trust 区域的接口进入防火墙','The internal PC opens a website; the first packet (TCP SYN) enters through the Trust-zone interface']},
    {dev:'fw',hl:['fw'],tb:{'fw.pol':{match:['p1','def'],pick:'p1',legend:['从上往下匹配：第一条命中的 trust_to_internet 生效，动作 permit。','Matched top-down: the first hit, trust_to_internet, applies, action permit.']}},ops:[],
     t:['查会话表：没有这条连接。按顺序匹配安全策略，命中 trust_to_internet，动作 permit','Session table: no match. Policies are checked in order; trust_to_internet matches, action permit']},
    {dev:'fw',hl:['fw'],ops:[{set:['ipv4.src',PUB]},{set:['tcp.sport',V('2048','NAT 后端口','port after NAT')]},{row:['fw.sess','add','s1']}],
     t:['做源 NAT：10.1.1.10 换成公网地址 198.51.100.1；建立会话，记下区域、策略和地址转换关系','Source NAT: 10.1.1.10 becomes the public address 198.51.100.1; a session is created recording zones, policy and the translation']},
    {dev:'web',hl:['web'],ops:[{move:['fw','web']}],
     t:['报文从 Untrust 区域的接口发往服务器','The packet leaves through the Untrust-zone interface toward the server']},
    {dev:'fw',hl:['fw'],ops:[{clear:true},{at:'web'},{add:['tcp',TCP(V('443','HTTPS','HTTPS'),'2048','SYN, ACK')]},{add:['ipv4',IP(WEB,PUB)]},{move:['web','fw']}],
     t:['服务器回包进入防火墙。注意：并没有 Untrust → Trust 的放行策略','The server\'s reply enters the firewall. Note: there is no policy permitting Untrust → Trust']},
    {dev:'fw',hl:['pc','fw'],tb:{'fw.sess':{pick:'s1',legend:['「★ 选中」：回包命中这条会话，按记下的转换关系把目的地址换回去。','"★ chosen": the reply hits this session, and the recorded translation is reversed.']}},
     ops:[{set:['ipv4.dst',PC]},{set:['tcp.dport','51000']},{move:['fw','pc']}],
     t:['回包命中会话表，直接放行，并把目的地址换回 10.1.1.10。后续报文也都查会话表，不再逐条匹配策略','The reply hits the session and is let through, with the destination translated back to 10.1.1.10. Later packets also just hit the session']}]},

  {id:'deny',t:['没被放行的流量会被拦截','Traffic that is not permitted is blocked'],kb:['secpolicy'],start:'web',
   init:[{row:['fw.sess','del','s1']}],
   foot:['默认拒绝：没被明确允许的流量过不去。','Default deny: anything not explicitly permitted is dropped.'],
   steps:[
    {dev:'fw',hl:['web'],ops:[{add:['tcp',TCP('40000',V('22','示意','example'),'SYN')]},{add:['ipv4',IP(WEB,V('198.51.100.1','防火墙公网地址','firewall public address'))]},{move:['web','fw']}],
     t:['互联网上的主机主动访问内网 PC，报文从 Untrust 接口进入','A host on the Internet tries to reach the internal PC; the packet arrives on the Untrust interface']},
    {dev:'fw',hl:['fw'],tb:{'fw.pol':{match:['def'],pick:'def',legend:['没有 Untrust → Trust 的放行规则，只命中最后的默认规则 deny。','No rule permits Untrust → Trust, so only the final default deny rule matches.']}},ops:[{drop:true}],
     t:['没有匹配的会话；安全策略里没有 Untrust → Trust 的放行规则，命中默认规则 deny，报文被丢弃','No matching session, and no policy permits Untrust → Trust, so the default deny rule drops the packet']}]}]};

/* ---------- NAT Server：外部用户访问 DMZ 服务器 ---------- */
const NPUB=V('198.51.100.10','NAT Server 公网地址','NAT Server public address'),NPRI=V('172.16.1.10','DMZ 服务器','DMZ server'),USR=V('203.0.113.50','互联网用户','Internet user');
LESSONS.fwnatsrv={
  id:'fwnatsrv',kb:'natserver',t:['NAT Server','NAT Server'],src:SRC,
  scene:{
    areas:[{kb:'zone',t:['DMZ · 50','DMZ · 50'],x:20,y:60,w:300,h:260,v:[25,0,190,130]},{kb:'zone',t:['Untrust · 5','Untrust · 5'],x:680,y:60,w:300,h:260,v:[25,360,190,130]}],
    nodes:[{id:'web',kb:'natserver',x:170,y:220,vy:80,t:['DMZ Web 服务器','DMZ web server'],s:['172.16.1.10:80']},{...FW,kb:'natserver',s:['NAT Server','198.51.100.10 → 172.16.1.10']},
      {id:'user',kb:'zone',x:830,y:220,vy:440,t:['互联网用户','Internet user'],s:['203.0.113.50']}],
    links:[{a:'web',b:'fw',pa:'',pb:'',ha:'',hb:'',net:''},{a:'fw',b:'user',pa:'',pb:'',ha:'',hb:'',net:''}]},
  tables:{fw:{
    smap:{t:['Server-map（NAT Server 生成）','Server-map (from NAT Server)'],cols:[['类型','Type'],['公网地址:端口','Public IP:port'],['私网地址:端口','Private IP:port']],look:[['查 Server-map','Server-map lookup'],['生成 Server-map','Server-map created']],
      rows:[{id:'m1',c:['NAT Server','198.51.100.10:80','172.16.1.10:80']}]},
    pol:{t:['安全策略','Security policy'],cols:[['规则','Rule'],['区域','Zones'],['目的','Dest'],['动作','Action']],look:POL_LOOK,
      rows:[{id:'p1',c:['untrust_to_web','untrust → dmz','172.16.1.10:80','permit']}]},
    sess:{t:['会话表','Session table'],cols:SESS_COLS.slice(0,2),look:SESS_LOOK,rows:[{id:'s1',c:['tcp','203.0.113.50:40000 → 198.51.100.10:80[172.16.1.10:80]']}]}}},
  flows:[
  {id:'in',t:['外部用户访问 DMZ 服务器','An outside user reaches the DMZ server'],kb:['natserver','session'],start:'user',
   init:[{row:['fw.smap','del','m1']},{row:['fw.sess','del','s1']}],
   foot:['Server-map 让外部主动发起的访问能找到内部服务器；之后的报文都查会话表。','The server-map lets connections started from outside find the internal server; later packets just hit the session.'],
   steps:[
    {dev:'fw',hl:['fw'],ops:[{row:['fw.smap','add','m1']}],
     t:['管理员配置 NAT Server：公网 198.51.100.10:80 对应 DMZ 服务器 172.16.1.10:80。设备据此生成一条 Server-map 表项，配置不删就一直在','The admin configures NAT Server: public 198.51.100.10:80 maps to DMZ server 172.16.1.10:80. The device creates a server-map entry that stays until the configuration is removed']},
    {dev:'fw',hl:['user'],ops:[{add:['tcp',TCP('40000',V('80','HTTP','HTTP'),'SYN')]},{add:['ipv4',IP(USR,NPUB)]},{move:['user','fw']}],
     t:['互联网用户访问 198.51.100.10:80，首包从 Untrust 接口进入防火墙','An Internet user connects to 198.51.100.10:80; the first packet enters on the Untrust interface']},
    {dev:'fw',hl:['fw'],tb:{'fw.smap':{pick:'m1',legend:['「★ 选中」：首包的目的地址、端口命中这条 Server-map。','"★ chosen": the first packet\'s destination address and port hit this server-map entry.']},'fw.pol':{pick:'p1',legend:['「★ 选中」：转换后的目的 172.16.1.10:80 被这条策略放行。','"★ chosen": the translated destination 172.16.1.10:80 is permitted by this policy.']}},
     ops:[{set:['ipv4.dst',NPRI]},{row:['fw.sess','add','s1']}],
     t:['首包匹配 Server-map，目的地址改成 172.16.1.10:80；安全策略 untrust_to_web 放行。防火墙建立会话，记下转换前后的地址','The first packet matches the server-map and its destination becomes 172.16.1.10:80; policy untrust_to_web permits it. A session records the address before and after translation']},
    {dev:'web',hl:['web'],ops:[{move:['fw','web']}],
     t:['报文转发给 DMZ 里的服务器','The packet is forwarded to the server in the DMZ']},
    {dev:'fw',hl:['user','fw'],tb:{'fw.sess':{pick:'s1',legend:['「★ 选中」：回包命中这条会话，源地址按记录换回公网地址。','"★ chosen": the reply hits this session, and its source is translated back to the public address.']}},
     ops:[{clear:true},{at:'web'},{add:['tcp',TCP(V('80','HTTP','HTTP'),'40000','SYN, ACK')]},{add:['ipv4',IP(NPRI,USR)]},{move:['web','fw']},{set:['ipv4.src',NPUB]},{move:['fw','user']}],
     t:['服务器回包，防火墙按会话把源地址换回 198.51.100.10 再发出。外部用户始终只看到公网地址','The server replies; using the session, the firewall rewrites the source back to 198.51.100.10. The outside user only ever sees the public address']}]}]};

/* ---------- IPsec VPN：分支 A 与总部 B ---------- */
const OIP={src:V('10.1.1.10','分支 PC','branch PC'),dst:V('10.2.2.20','总部服务器','HQ server'),ttl:'64',proto:V('6','TCP','TCP')};
const ODATA={body:V('…','TCP 段与应用数据（示意）','TCP segment and application data (example)')};
const SA_COLS=['SA','Peer','Protected flow'];
const SA_LOOK=[['查 IPsec SA','IPsec SA lookup'],['建立 SA','SA established']];
const sa=(peer,flow)=>({t:['安全联盟 SA（示意）','Security associations (example)'],cols:SA_COLS,look:SA_LOOK,rows:[{id:'ike',c:['IKE SA',peer,'—']},{id:'ips',c:['IPsec SA (ESP)',peer,flow]}]});
LESSONS.fwipsec={
  id:'fwipsec',kb:'ipsec',t:['IPsec VPN','IPsec VPN'],src:SRC,
  scene:{
    areas:[{kb:'ipsec',t:['分支 A · 10.1.1.0/24','Branch A · 10.1.1.0/24'],x:20,y:30,w:420,h:290,v:[25,0,190,300]},
      {kb:'ipsec',t:['总部 B · 10.2.2.0/24','HQ B · 10.2.2.0/24'],x:620,y:30,w:430,h:290,v:[25,490,190,290]}],
    nodes:[{id:'pc',kb:'ipsec',x:100,y:230,w:140,vy:80,t:['PC','PC'],s:['10.1.1.10']},
      {id:'fwa',kb:'ipsec',x:320,y:230,vy:240,t:['FW_A','FW_A'],s:[['公网 198.51.100.1','public 198.51.100.1']]},
      {id:'net',kb:'ipsec',x:530,y:230,w:150,vy:400,t:['互联网','Internet']},
      {id:'fwb',kb:'ipsec',x:740,y:230,vy:560,t:['FW_B','FW_B'],s:[['公网 203.0.113.1','public 203.0.113.1']]},
      {id:'srv',kb:'ipsec',x:960,y:230,w:140,vy:720,t:['服务器','Server'],s:['10.2.2.20']}],
    links:[{a:'pc',b:'fwa',pa:'',pb:'',ha:'',hb:'',net:''},{a:'fwa',b:'net',pa:'',pb:'',ha:'',hb:'',net:''},{a:'net',b:'fwb',pa:'',pb:'',ha:'',hb:'',net:''},{a:'fwb',b:'srv',pa:'',pb:'',ha:'',hb:'',net:''}]},
  tables:{
    fwa:{acl:{t:['ACL：要保护的感兴趣流','ACL: interesting traffic to protect'],cols:['Rule','Source','Destination'],look:[['匹配感兴趣流','Interesting traffic'],['新增规则','Rule added']],
          rows:[{id:'r5',c:['rule 5 permit ip','10.1.1.0 0.0.0.255','10.2.2.0 0.0.0.255']}]},
         sa:sa('203.0.113.1','10.1.1.0/24 ↔ 10.2.2.0/24')},
    fwb:{sa:sa('198.51.100.1','10.2.2.0/24 ↔ 10.1.1.0/24')}},
  flows:[
  {id:'tunnel',t:['分支和总部之间建 IPsec 隧道','Building an IPsec tunnel between branch and HQ'],kb:['ipsec','ike'],start:'pc',
   init:[{row:['fwa.sa','del','ike']},{row:['fwa.sa','del','ips']},{row:['fwb.sa','del','ike']},{row:['fwb.sa','del','ips']}],
   foot:['隧道空闲一段时间会自动拆除；下次再有感兴趣流时重新协商。','An idle tunnel is torn down automatically; new interesting traffic triggers a fresh negotiation.'],
   steps:[
    {dev:'fwa',hl:['pc'],ops:[{add:['data',ODATA]},{add:['ipv4',OIP]},{move:['pc','fwa']}],
     t:['分支的 PC（10.1.1.10）要访问总部服务器 10.2.2.20。这是私网地址，不能直接在互联网上传，报文先到分支防火墙 FW_A','The branch PC (10.1.1.10) wants HQ server 10.2.2.20. Private addresses can\'t travel the Internet as-is, so the packet goes to the branch firewall FW_A first']},
    {dev:'fwa',hl:['fwa'],tbls:['acl'],tb:{'fwa.acl':{pick:'r5',legend:['「★ 选中」：源、目的都落在这条规则里，是要保护的感兴趣流。','"★ chosen": source and destination both fall in this rule, so it is interesting traffic.']}},ops:[],
     t:['FW_A 用 ACL 检查：10.1.1.0/24 → 10.2.2.0/24 的流量是需要保护的"感兴趣流"','FW_A checks its ACL: traffic from 10.1.1.0/24 to 10.2.2.0/24 is "interesting traffic" that must be protected']},
    {dev:'fwa',hl:['fwa','fwb'],tbls:['sa'],ops:[{row:['fwa.sa','add','ike']},{row:['fwb.sa','add','ike']},{row:['fwa.sa','add','ips']},{row:['fwb.sa','add','ips']},
      {fly:['fwa.sa','ike','mid:net']},{fly:['fwb.sa','ike','mid:net']},{fly:['fwa.sa','ips','mid:net']},{fly:['fwb.sa','ips','mid:net']}],
     t:['还没有隧道，两端先用 IKE 协商：先建 IKE SA（认证身份、交换密钥），再建 IPsec SA（约定加密算法和密钥）','No tunnel yet, so both ends negotiate with IKE: first an IKE SA (authenticate, exchange keys), then an IPsec SA (agree on encryption algorithms and keys)']},
    {dev:'fwa',hl:['fwa'],tbls:['sa'],tb:{'fwa.sa':{pick:'ips',legend:['「★ 选中」：用这条 IPsec SA 的算法和密钥加密，SPI 写进 ESP 头。','"★ chosen": this IPsec SA\'s algorithm and keys are used, and its SPI goes into the ESP header.']}},
     ops:[{del:'ipv4'},{del:'data'},{add:['esptr',{next:V('4','IPv4（被封装的原报文）','IPv4 (the inner packet)'),icv:V('…','完整性校验值（示意）','integrity check value (example)')}]},
      {add:['enc',{body:V('••••••','密文：原 IP 头 + 数据，加密后看不到内容','ciphertext: original IP header + data, unreadable once encrypted')}]},{add:['esp',{spi:V('0x0000a1b2','示意','example'),seq:'1'}]},
      {add:['ipv4',{src:V('198.51.100.1','FW_A 公网','FW_A public'),dst:V('203.0.113.1','FW_B 公网','FW_B public'),ttl:'64',proto:V('50','ESP','ESP')}]}],
     t:['加密封装（ESP 隧道模式）：整个原始报文被加密，前面加上 ESP 头和新的公网 IP 头 198.51.100.1 → 203.0.113.1，后面附上用来校验完整性的认证数据','Encrypt and encapsulate (ESP tunnel mode): the whole original packet is encrypted, an ESP header and a new public IP header 198.51.100.1 → 203.0.113.1 go in front, and integrity-check data goes at the end'],
     pts:[['报文卡片里：外层是新的公网 IP 头（协议号 50 = ESP），中间的加密部分里装着原来的 IP 头和数据。','In the packet card the outer layer is the new public IP header (protocol 50 = ESP); the encrypted part holds the original IP header and data.']]},
    {dev:'net',hl:['net'],ops:[{move:['fwa','net']},{move:['net','fwb']}],
     t:['报文穿过互联网，沿途设备只能看到两个公网地址和一段密文','The packet crosses the Internet; devices along the way see only two public addresses and ciphertext']},
    {dev:'fwb',hl:['fwb','srv'],tb:{'fwb.sa':{pick:'ips',legend:['「★ 选中」：按 ESP 头里的 SPI 找到这条 IPsec SA，用它校验和解密。','"★ chosen": the SPI in the ESP header finds this IPsec SA, used to verify and decrypt.']}},
     ops:[{del:'ipv4'},{del:'esp'},{del:'enc'},{del:'esptr'},{add:['data',ODATA]},{add:['ipv4',OIP]},{move:['fwb','srv']}],
     t:['FW_B 先校验认证数据，一致才解密（不一致就丢弃），去掉外层头，还原出原始报文发给服务器','FW_B checks the integrity data first and decrypts only if it matches (otherwise drops it), strips the outer header, and delivers the original packet to the server']}]}]};

/* ---------- 交换机 / 防火墙机框里的报文（通用原理示意，在 app.js 画好的机框图上播放） ---------- */
LESSONS.dchassis=dev=>{
  const s=n=>SX(n)+26,Dn=D+6,z=200,BP=40,IN=D-60;
  const P2={};[1,2,3].forEach(n=>{P2['in'+n]=[s(n),D+110,z];P2['p'+n]=[s(n),Dn,z];P2['c'+n]=[s(n),IN,z];P2['bp'+n]=[s(n),BP,z];P2['out'+n]=[s(n),D+120,z]});P2.sfu=[s(7),BP,z];
  const via=(a,b)=>['c'+a,'bp'+a,'sfu','bp'+b,'c'+b];
  const paths={'in1>c1':['in1','p1','c1'],'c1>c3':via(1,3),'c3>c2':via(3,2),'c3>out3':['c3','p3','out3'],'c2>out2':['c2','p2','out2']};
  const nodes=[{id:'slot:1',t:['1 号槽接口板','Line card in slot 1']},{id:'slot:2',t:['2 号槽接口板','Line card in slot 2']},{id:'slot:7',t:['7 号槽交换网板 SFU','Switch fabric (SFU) in slot 7']},
    {id:'slot:3',t:dev==='fw'?['3 号槽业务板 SPU','Service board (SPU) in slot 3']:['3 号槽接口板','Line card in slot 3']}];
  const SRC2=[[['产品规划书：设备结构采用通用简化画法，不对应真机布局','Product plan: the device uses a generic simplified layout, not a real chassis layout'],'https://github.com/JiawenEvelyn/DataCom-Animation/blob/main/docs/product-plan.md']];
  const frame=[{add:['data',{body:V('…','上层数据','upper-layer data')}]},{add:['ipv4',{src:V('10.1.1.10','示意','example'),dst:V('203.0.113.10','示意','example'),ttl:'64',proto:V('6','TCP','TCP')}]},
    {add:['eth',{dmac:V('0200-0000-0b02','示意','example'),smac:V('0200-0000-0a01','示意','example'),type:V('0x0800','IPv4','IPv4')}]}];
  if(dev==='switch')return {id:'dchassis',kb:'swChassis',t:['交换机内部：机框','Inside the switch: chassis'],src:SRC2,ext:{pts:P2,paths},scene:{nodes,links:[]},
    flows:[{id:'l2',t:['跨板二层转发','Layer-2 forwarding across cards'],kb:['swChassis'],start:'in1',
      foot:['板内端口之间可以直接转发，跨板才经过交换网板。（通用原理示意）','Ports on the same card can forward on-card; only cross-card traffic uses the fabric. (generic principle)'],
      steps:[
        {dev:'slot:1',hl:['slot:1'],ops:[...frame,{move:['in1','c1']}],t:['以太网帧从 1 号槽接口板进入','An Ethernet frame enters on the slot 1 interface card']},
        {dev:'slot:1',hl:['slot:1'],ops:[],t:['转发芯片查 MAC 地址表：目的 MAC 在 3 号槽的某个端口','The forwarding chip looks up the MAC table: the destination MAC is on a port in slot 3']},
        {dev:'slot:7',hl:['slot:7','backplane'],ops:[{move:['c1','c3']}],t:['经背板和交换网板送到 3 号槽','It travels over the backplane and switch fabric to slot 3']},
        {dev:'slot:3',hl:['slot:3'],ops:[{move:['c3','out3']}],t:['从 3 号槽对应的端口发出','It leaves through the matching port in slot 3']}]}]};
  return {id:'dchassis',kb:'fwChassis',t:['防火墙内部：机框','Inside the firewall: chassis'],src:SRC2,ext:{pts:P2,paths},scene:{nodes,links:[]},
    flows:[{id:'fw',t:['流量穿过防火墙','Traffic through the firewall'],kb:['fwChassis'],start:'in1',
      foot:['接口板负责收发，业务板负责安全处理。（通用原理示意）','Line cards send and receive; service boards do the security work. (generic principle)'],
      steps:[
        {dev:'slot:1',hl:['slot:1'],ops:[...frame,{move:['in1','c1']}],t:['流量从 1 号槽接口板进入','Traffic enters on the slot 1 line card']},
        {dev:'slot:3',hl:['slot:7','slot:3'],ops:[{move:['c1','c3']}],t:['接口板把它经交换网板送到 3 号槽的业务处理板','The line card sends it through the switch fabric to the service board in slot 3']},
        {dev:'slot:3',hl:['slot:3'],ops:[],t:['业务板检查会话表和安全策略，必要时做 NAT 和内容检测','The service board checks the session table and security policy, and applies NAT and content inspection if needed']},
        {dev:'slot:2',hl:['slot:2'],ops:[{move:['c3','c2']}],t:['处理后的流量经交换网板回到 2 号槽接口板','The processed traffic goes back through the fabric to the slot 2 line card']},
        {dev:'slot:2',hl:['slot:2'],ops:[{move:['c2','out2']}],t:['从出接口发出','It leaves through the outgoing interface']}]}]};
};
}
