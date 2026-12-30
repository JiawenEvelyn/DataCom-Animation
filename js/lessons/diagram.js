/* 课程共用的「报文结构图」画法（M2 第 2 批起，2026-12-30）。
   什么时候用：「认识 X」概念页要把某个报文头按 32 位一行画出来、点字段看细节时。
   DG.grid 把字段按位数排成行（宽屏按位宽比例；手机每个字段一行），DG.det 生成点了字段才出现的细节框（when）。
   只生成场景数据（nodes / links / areas），由 Engine 照常绘制，不画图。 */
const DG={
  /* o = {x0,y0,W,rowH,rows:[[字段…]…],dn,vy0,vgap}；字段 = {id,kb,bits,t,s} */
  grid(o){const nodes=[];const W=o.W||760,RH=o.rowH||80,vg=o.vgap||66;let vy=o.vy0||100;
    o.rows.forEach((row,ri)=>{const total=row.reduce((a,f)=>a+f.bits,0);let x=o.x0;
      row.forEach(f=>{const w=W*f.bits/total;nodes.push({id:f.id,kb:f.kb,x:x+w/2,y:o.y0+ri*RH,w:w-6,h:RH-12,vx:o.vx||110,vy,vw:o.vw||200,vh:vg-8,dn:o.dn,t:f.t,s:f.s,from:f.from,cls:f.cls});x+=w;vy+=vg})});
    return nodes},
  /* 细节框：at = 宽屏的 [x,y]，vat = 手机的 [vx,vy]，when = 点了哪些节点才显示 */
  det(id,kb,at,vat,when,t,s,o){o=o||{};return {id,kb,x:at[0],y:at[1],w:o.w||300,h:84,vx:vat[0],vy:vat[1],vw:o.vw||210,vh:76,cls:'det',dn:o.dn,when,t,s}},
  link(a,b,when){return {a,b,when,pa:'',pb:'',ha:'',hb:'',net:'',cls:'det'}},
  B(n){return [n+' 位',n+' bits']}};
