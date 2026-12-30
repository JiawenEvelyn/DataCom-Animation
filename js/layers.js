/* ============ 协议字典 LAYERS ============
   所有课程共用的报文分层定义（ADR 0002、spec 001 第 4 节）。
   每层：中英文名、舞台报文块上的短名、颜色变量（css/style.css 里定义，各风格可重定义）、来源、字段（中英文名）。
   字段的值写在课程数据里；这里只定义「有哪些字段、叫什么」。 */
const LAYERS={
  eth:{zh:'以太网头',en:'Ethernet header',short:'ETH',c:'--l-eth',src:'IEEE 802.3',
    f:{dmac:['目的 MAC','Destination MAC'],smac:['源 MAC','Source MAC'],type:['类型','EtherType']}},
  dot1q:{zh:'802.1Q 标签',en:'802.1Q tag',short:'VLAN',c:'--l-tag',src:'IEEE 802.1Q',
    f:{tpid:['TPID 标签类型','TPID'],vid:['VLAN ID','VLAN ID'],pri:['优先级','Priority (PCP)']}},
  arp:{zh:'ARP 报文',en:'ARP packet',short:'ARP',c:'--l-arp',src:'RFC 826',
    f:{op:['操作码','Opcode'],smac:['发送方 MAC','Sender MAC'],sip:['发送方 IP','Sender IP'],tmac:['目标 MAC','Target MAC'],tip:['目标 IP','Target IP']}},
  /* 以太网帧尾：只有 FCS 一个字段，课程里用 ins 放在数据后面 */
  fcs:{zh:'帧尾 FCS',en:'Frame trailer (FCS)',short:'FCS',c:'--l-fcs',src:'IEEE 802.3',
    f:{fcs:['帧校验序列','Frame Check Sequence']}},
  ipv4:{zh:'IPv4 头',en:'IPv4 header',short:'IPv4',c:'--l-ip',src:'RFC 791',
    f:{src:['源 IP','Source IP'],dst:['目的 IP','Destination IP'],ttl:['TTL 生存时间','TTL'],proto:['协议','Protocol'],chk:['首部校验和','Header checksum']}},
  tcp:{zh:'TCP 头',en:'TCP header',short:'TCP',c:'--l-tcp',src:'RFC 9293',
    f:{sport:['源端口','Source port'],dport:['目的端口','Destination port'],seq:['序号','Sequence number'],ack:['确认号','Acknowledgment number'],flags:['标志','Flags'],win:['窗口','Window']}},
  udp:{zh:'UDP 头',en:'UDP header',short:'UDP',c:'--l-tcp',src:'RFC 768',
    f:{sport:['源端口','Source port'],dport:['目的端口','Destination port'],len:['长度','Length'],chk:['校验和','Checksum']}},
  /* ICMP（RFC 792）与 ICMPv6（RFC 4443、ND RFC 4861）；IPv6 基本头（RFC 8200） */
  icmp:{zh:'ICMP 报文',en:'ICMP message',short:'ICMP',c:'--l-icmp',src:'RFC 792',
    f:{type:['类型','Type'],code:['代码','Code'],id:['标识符','Identifier'],seq:['序号','Sequence number'],orig:['原始报文','Original datagram']}},
  ipv6:{zh:'IPv6 头',en:'IPv6 header',short:'IPv6',c:'--l-ip',src:'RFC 8200',
    f:{src:['源地址','Source address'],dst:['目的地址','Destination address'],nh:['下一个头','Next header'],hlim:['跳数限制','Hop limit']}},
  icmp6:{zh:'ICMPv6 报文',en:'ICMPv6 message',short:'ICMPv6',c:'--l-icmp',src:'RFC 4861',
    f:{type:['类型','Type'],flags:['标志','Flags'],target:['目标地址','Target address'],lla:['链路层地址选项','Link-layer address option']}},
  /* IPsec ESP（RFC 4303）：ESP 头、被加密的部分、ESP 尾与完整性校验值 */
  esp:{zh:'ESP 头',en:'ESP header',short:'ESP',c:'--l-esp',src:'RFC 4303',
    f:{spi:['SPI 安全参数索引','Security Parameters Index'],seq:['序列号','Sequence number']}},
  enc:{zh:'加密部分',en:'Encrypted part',short:'ENC',c:'--l-enc',src:'RFC 4303',
    f:{body:['内容','Content']}},
  esptr:{zh:'ESP 尾 + 完整性校验值',en:'ESP trailer + ICV',short:'ICV',c:'--l-esp',src:'RFC 4303',
    f:{next:['下一个头','Next header'],icv:['完整性校验值 ICV','Integrity Check Value']}},
  /* 设备内部的示意层（spec 002 第 4.3 节）：写通用原理，不代表某款设备的实现 */
  ihdr:{zh:'内部报文头（示意）',en:'Internal header (illustrative)',short:'INT',c:'--l-int',src:'',
    f:{inif:['入接口','Ingress interface'],outif:['出接口','Egress interface'],dslot:['目的槽位','Destination slot'],prio:['内部优先级','Internal priority']}},
  cell:{zh:'信元头（示意）',en:'Cell header (illustrative)',short:'CELL',c:'--l-cell',src:'',
    f:{dslot:['目的槽位','Destination slot'],seq:['序号','Sequence']}},
  data:{zh:'数据',en:'Payload',short:'DATA',c:'--l-data',src:'',
    f:{body:['内容','Content']}}
};
