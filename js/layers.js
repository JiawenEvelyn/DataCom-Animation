/* ============ 协议字典 LAYERS ============
   所有课程共用的报文分层定义（ADR 0002、spec 001 第 4 节）。
   每层：中英文名、舞台报文块上的短名、颜色变量（css/style.css 里定义，各风格可重定义）、来源、字段（中英文名）。
   字段的值写在课程数据里；这里只定义「有哪些字段、叫什么」。 */
const LAYERS={
  eth:{zh:'以太网头',en:'Ethernet header',short:'ETH',c:'--l-eth',src:'IEEE 802.3',
    f:{dmac:['目的 MAC','Destination MAC'],smac:['源 MAC','Source MAC'],type:['类型','EtherType']}},
  dot1q:{zh:'802.1Q 标签',en:'802.1Q tag',short:'VLAN',c:'--l-tag',src:'IEEE 802.1Q',
    f:{vid:['VLAN ID','VLAN ID'],pri:['优先级','Priority (PCP)']}},
  ipv4:{zh:'IPv4 头',en:'IPv4 header',short:'IPv4',c:'--l-ip',src:'RFC 791',
    f:{src:['源 IP','Source IP'],dst:['目的 IP','Destination IP'],ttl:['TTL 生存时间','TTL'],proto:['协议','Protocol'],chk:['首部校验和','Header checksum']}},
  tcp:{zh:'TCP 头',en:'TCP header',short:'TCP',c:'--l-tcp',src:'RFC 9293',
    f:{sport:['源端口','Source port'],dport:['目的端口','Destination port'],flags:['标志','Flags']}},
  udp:{zh:'UDP 头',en:'UDP header',short:'UDP',c:'--l-tcp',src:'RFC 768',
    f:{sport:['源端口','Source port'],dport:['目的端口','Destination port']}},
  /* 设备内部的示意层（spec 002 第 4.3 节）：写通用原理，不代表某款设备的实现 */
  ihdr:{zh:'内部报文头（示意）',en:'Internal header (illustrative)',short:'INT',c:'--l-int',src:'',
    f:{inif:['入接口','Ingress interface'],outif:['出接口','Egress interface'],dslot:['目的槽位','Destination slot'],prio:['内部优先级','Internal priority']}},
  cell:{zh:'信元头（示意）',en:'Cell header (illustrative)',short:'CELL',c:'--l-cell',src:'',
    f:{dslot:['目的槽位','Destination slot'],seq:['序号','Sequence']}},
  data:{zh:'数据',en:'Payload',short:'DATA',c:'--l-data',src:'',
    f:{body:['内容','Content']}}
};
