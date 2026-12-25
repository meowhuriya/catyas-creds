// @ts-nocheck
/* Microscopic PN-junction simulation (canvas). A flat silicon lattice tilted towards the viewer:
   atoms with 4 bonds of 2 electrons, boron/phosphorus dopants, free electrons, holes as missing bond
   electrons that move only by neighbour hops, fixed ions, recombination, contacts and generation. */
export type PnMode = "pure" | "joined" | "none" | "fwd" | "rev";
export function createPnSim(cv: HTMLCanvasElement) {
  const ctx = cv.getContext("2d");
let seed=11;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
const NC=20,NR=6,J=(NC-1)/2,W0=3.0,WF=0.5,WR=7.4;
/* ---------- lattice ---------- */
const BL=[[0,2],[1,4],[2,1],[3,3],[4,5],[5,0],[6,3],[7,1],[8,4],[9,2]];
const DL=[[19,3],[18,1],[17,4],[16,2],[15,0],[14,5],[13,2],[12,4],[11,1],[10,3]];
const atoms=[];for(let r=0;r<NR;r++)for(let c=0;c<NC;c++)atoms.push({c,r,t:'Si',bonds:[]});
const A=(c,r)=>atoms[r*NC+c];BL.forEach(([c,r])=>A(c,r).t='B');DL.forEach(([c,r])=>A(c,r).t='P');
const bonds=[];
function addBond(a,b){const bd={id:bonds.length,a,b,u:(a.c+b.c)/2,v:(a.r+b.r)/2,nb:[]};bonds.push(bd);a.bonds.push(bd.id);b.bonds.push(bd.id)}
for(let r=0;r<NR;r++)for(let c=0;c<NC;c++){if(c<NC-1)addBond(A(c,r),A(c+1,r));if(r<NR-1)addBond(A(c,r),A(c,r+1))}
bonds.forEach(b=>{b.nb=[...new Set([...b.a.bonds,...b.b.bonds])].filter(x=>x!==b.id)});

/* ---------- state ---------- */
const S={bias:'none',formed:true,W:W0,speed:1,play:true,t:0};
let holes=new Map(),els=[],hops=[],flashes=[],moves=[],recCount=0,recTimes=[],qTimes=[],genT=2,nid=1,wdone=false;
let focus=null,trackE=null,trackH=null,trail=[];
const emitters=[];const emit=(type,x)=>emitters.forEach(f=>f(type,x));

const region=u=>u<J-S.W/2?'P':u>J+S.W/2?'N':'D';
function addHole(bid){holes.set(bid,{busy:false,next:0.3+rnd()*0.8})}
function addEl(u,v,o={}){const e={id:nid++,u,v,th:rnd()*6.28,st:'free',...o};els.push(e);return e}
function init(kind){
  S.pure=kind==='pure';holes=new Map();els=[];hops=[];flashes=[];moves=[];recCount=0;recTimes=[];qTimes=[];trail=[];trackE=trackH=null;focus=null;wdone=false;seed=11;genT=2;
  if(kind==='joined'){S.formed=false;S.W=0}else{S.formed=true;S.W=W0}
  if(S.pure){S.W=0;return}
  const band=kind==='joined'?0:W0;
  BL.forEach(([c,r])=>{if(Math.abs(c-J)<band/2)return;const opts=A(c,r).bonds.filter(id=>Math.abs(bonds[id].u-J)>band/2+0.3&&!holes.has(id));addHole(opts[Math.floor(rnd()*opts.length)])});
  DL.forEach(([c,r])=>{if(Math.abs(c-J)<band/2)return;addEl(c+0.4*(rnd()-.5),Math.min(NR-1,Math.max(0,r+0.45)))});
}

/* ---------- physics rules ---------- */
function eDrift(e){const rg=region(e.u),k=Math.max(0.2,S.W/W0);
  if(S.bias==='fwd')return rg==='P'?-0.25:-0.65;
  if(S.bias==='rev')return rg==='D'?2.6:rg==='N'?0.12:0.8;
  return rg==='D'?1.9*k:(rg==='P'&&S.formed?0.5:0)}
function hDrift(b){const rg=region(b.u);
  if(S.bias==='fwd')return 1.15;
  if(S.bias==='rev')return rg==='D'?-2.8:rg==='P'?-0.35:-1.6;
  return rg==='D'?-2.1*Math.max(0.2,S.W/W0):(rg==='N'&&S.formed?-1.2:0)}
function nearestHole(u,v,maxd){let best=null,bd=maxd;holes.forEach((h,id)=>{if(h.busy)return;const b=bonds[id],d=Math.hypot(b.u-u,b.v-v);if(d<bd){bd=d;best=id}});return best}
const countE=side=>els.filter(e=>e.st==='free'&&(side==='N'?e.u>J:e.u<=J)).length;
const countH=side=>{let n=0;holes.forEach((h,id)=>{if(side==='P'?bonds[id].u<J:bonds[id].u>=J)n++});return n};
const targetH=()=>BL.filter(([c])=>c<J-S.W/2).length,targetE=()=>DL.filter(([c])=>c>J+S.W/2).length;

let contactT=0;
function step(dt){
  S.t+=dt;
  // depletion width follows the bias
  const Wt=S.pure?0:S.bias==='fwd'?WF:S.bias==='rev'?WR:(S.formed?W0:W0*Math.min(1,recCount/3));
  if(!S.formed&&recCount>=3)S.formed=true;
  S.W+=(Wt-S.W)*Math.min(1,dt*1.1);
  if(S.bias==='rev'&&!wdone&&Math.abs(S.W-WR)<0.25){wdone=true;emit('wdone')}
  // electrons
  for(const e of els){
    if(e.st==='free'){
      e.th+=(rnd()-.5)*7*dt;
      let vx=eDrift(e)+0.75*Math.cos(e.th),vy=0.6*Math.sin(e.th);
      if(region(e.u)==='P'||(S.bias==='fwd'&&e.u<J+0.6)){const h=nearestHole(e.u,e.v,e===trackE?4:1.9);if(h!==null){const b=bonds[h],d=Math.hypot(b.u-e.u,b.v-e.v)||1,k=e===trackE?1.7:0.9;vx+=k*(b.u-e.u)/d;vy+=k*(b.v-e.v)/d}}
      const pu=e.u;e.u+=vx*dt;e.v+=vy*dt;
      if(e.v<-0.25){e.v=-0.25;e.th=-e.th}if(e.v>NR-0.75){e.v=NR-0.75;e.th=-e.th}
      if(e.u>NC-0.75){e.u=NC-0.75;e.th=Math.PI-e.th}
      if(e.u<-0.25){if(S.bias==='fwd'){e.st='gone';qTimes.push(S.t);continue}e.u=-0.25;e.th=Math.PI-e.th}
      if(e===trackE&&pu>J&&e.u<=J)emit('cross',e);
      const h=nearestHole(e.u,e.v,0.42);
      if(h!==null){e.st='rec';e.t=0;e.hole=h;e.su=e.u;e.sv=e.v;holes.get(h).busy=true}
    }else if(e.st==='rec'){
      e.t+=dt/0.45;const b=bonds[e.hole],k=Math.min(1,e.t),s=k*k*(3-2*k);e.u=e.su+(b.u-e.su)*s;e.v=e.sv+(b.v-e.sv)*s;
      if(e.t>=1){holes.delete(e.hole);e.st='gone';recCount++;recTimes.push(S.t);flashes.push({u:b.u,v:b.v,t:0,c:'#ffb347'});if(trackH===e.hole)trackH=null;emit('rec',e)}
    }else if(e.st==='exit'){
      e.u+=1.6*dt;e.v+=(e.ev-e.v)*dt*2;if(e.u>NC-0.5){e.st='gone';qTimes.push(S.t)}
    }
  }
  if(trackE&&trackE.st!=='gone'){trail.push([trackE.u,trackE.v]);if(trail.length>50)trail.shift()}
  els=els.filter(e=>e.st!=='gone');
  // holes: a neighbouring bond electron hops in, so the gap moves
  holes.forEach((h,id)=>{if(h.busy)return;h.next-=dt;if(h.next>0)return;
    const b=bonds[id],k=hDrift(b),rg=region(b.u);
    const cand=b.nb.filter(n=>!holes.has(n)&&!hops.some(x=>x.src===n||x.dst===n));
    if(!cand.length){h.next=0.3;return}
    let tot=0;const w=cand.map(n=>{const x=Math.exp(k*(bonds[n].u-b.u)*2)*(bonds[n].u===b.u?0.7:1);tot+=x;return x});
    let r=rnd()*tot,pick=cand[0];for(let i=0;i<cand.length;i++){r-=w[i];if(r<=0){pick=cand[i];break}}
    h.busy=true;hops.push({src:pick,dst:id,t:0});
  });
  for(const x of hops){x.t+=dt/0.38;if(x.t>=1){holes.delete(x.dst);const rg=region(bonds[x.src].u);holes.set(x.src,{busy:false,next:(rg==='D'?0.15:0.35)+rnd()*0.7});if(trackH===x.dst){trackH=x.src;emit('hop',x)}}}
  hops=hops.filter(x=>x.t<1);
  // the battery at the contacts
  contactT-=dt;
  if(contactT<=0&&S.bias!=='none'){contactT=0.22;
    const nE=countE('N'),nH=countH('P'),tE=targetE(),tH=targetH();
    if(S.bias==='fwd'){
      if(nE<tE){const v=rnd()*(NR-1);moves.push({kind:'in',v,t:0});qTimes.push(S.t)}
      if(nH<tH){const opts=[];for(let r=0;r<NR;r++){const id=A(0,r).bonds[0];if(!holes.has(id)&&!hops.some(x=>x.src===id||x.dst===id))opts.push(id)}
        if(opts.length){const id=opts[Math.floor(rnd()*opts.length)];addHole(id);holes.get(id).busy=true;moves.push({kind:'out',id,t:0});qTimes.push(S.t)}}
    }else{
      if(nE>tE){const c=els.filter(e=>e.st==='free').sort((a,b)=>b.u-a.u)[0];if(c&&c.u>J+S.W/2){c.st='exit';c.ev=c.v}}
      if(nH>tH){let best=null,bu=99;holes.forEach((h,id)=>{if(!h.busy&&bonds[id].u<bu){bu=bonds[id].u;best=id}});if(best!==null&&bu<J-S.W/2){holes.get(best).busy=true;moves.push({kind:'fill',id:best,t:0})}}
    }}
  for(const m of moves){m.t+=dt/0.5;if(m.t>=1){
    if(m.kind==='in')addEl(NC-0.8,m.v,{th:Math.PI});
    if(m.kind==='out'&&holes.has(m.id))holes.get(m.id).busy=false;
    if(m.kind==='fill'){holes.delete(m.id);qTimes.push(S.t);if(trackH===m.id)trackH=null}}}
  moves=moves.filter(m=>m.t<1);
  // heat makes an electron–hole pair inside the wall (reverse bias leakage)
  if(S.bias==='rev'&&wdone){genT-=dt;if(genT<=0){genT=2.5+rnd()*2;
    const opts=bonds.filter(b=>Math.abs(b.u-J)<S.W/2-0.6&&!holes.has(b.id)&&!hops.some(x=>x.src===b.id||x.dst===b.id));
    if(opts.length){const b=opts[Math.floor(rnd()*opts.length)];addHole(b.id);const e=addEl(b.u,b.v,{th:0,gen:true});flashes.push({u:b.u,v:b.v,t:0,c:'#ffe066'});emit('gen',{e,hole:b.id})}}}
  flashes.forEach(f=>f.t+=dt/0.8);flashes=flashes.filter(f=>f.t<1);
  recTimes=recTimes.filter(t=>S.t-t<4);qTimes=qTimes.filter(t=>S.t-t<4);
}

/* ---------- drawing ---------- */
const DX=46,DY=48,Y0=112,CX=500;
function P(u,v){const s=0.78+0.22*Math.min(1,Math.max(0,v/(NR-1)));return{x:CX+(u-J)*DX*s,y:Y0+v*DY,s}}
const LX=P(-1.05,NR-0.3).x,RX=P(NC-0.05+0.3,NR-0.3).x;
function poly(pts,fill,stroke){ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.stroke()}}
const down=(p,d)=>({x:p.x,y:p.y+d});
function sphere(x,y,r,c1,c2){const g=ctx.createRadialGradient(x-r*.35,y-r*.4,r*.1,x,y,r);g.addColorStop(0,c1);g.addColorStop(1,c2);ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill()}
function text(t,x,y,o={}){ctx.font=`${o.w||500} ${o.size||14}px Inter,system-ui,sans-serif`;ctx.textAlign=o.a||'left';ctx.fillStyle=o.c||'#c9d1d9';ctx.fillText(t,x,y)}
function bondDots(b){const pa=P(b.a.c,b.a.r),pb=P(b.b.c,b.b.r),m={x:(pa.x+pb.x)/2,y:(pa.y+pb.y)/2},dx=pb.x-pa.x,dy=pb.y-pa.y,L=Math.hypot(dx,dy),s=(pa.s+pb.s)/2,o=4.4*s;
  return{m,s,d1:{x:m.x-dy/L*o,y:m.y+dx/L*o},d2:{x:m.x+dy/L*o,y:m.y-dx/L*o}}}
function dot(p,s){ctx.fillStyle='#2b3442';ctx.beginPath();ctx.arc(p.x,p.y,3*s,0,7);ctx.fill();ctx.strokeStyle='#6b7684';ctx.lineWidth=1;ctx.stroke()}
function ring(p,s,a=1){ctx.globalAlpha=a;ctx.strokeStyle='#e64980';ctx.lineWidth=2.2;ctx.fillStyle='rgba(230,73,128,.18)';ctx.beginPath();ctx.arc(p.x,p.y,6*s,0,7);ctx.fill();ctx.stroke();ctx.globalAlpha=1}
function freeEl(x,y,s,tracked){const g=ctx.createRadialGradient(x,y,0,x,y,13*s);g.addColorStop(0,'rgba(59,130,246,.55)');g.addColorStop(1,'rgba(59,130,246,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,13*s,0,7);ctx.fill();
  sphere(x,y,6*s,'#9cc3ff','#1d5fd6');if(tracked){ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,10*s+2*Math.sin(S.t*6),0,7);ctx.stroke()}}
function wirePts(){const lc=down(P(-0.9,NR-0.3),30),rc=down(P(NC-0.05+0.15,NR-0.3),30);return{lc,rc,yb:506}}

function draw(){
  const w=cv.width,h=cv.height,sc=w/1000;ctx.setTransform(sc,0,0,sc,0,0);
  ctx.fillStyle='#0d1117';ctx.fillRect(0,0,1000,560);
  const T=P(-0.7,-0.7),Tr=P(NC-0.3,-0.7),Br=P(NC-0.3,NR-0.3),Bl=P(-0.7,NR-0.3),Tj=P(J,-0.7),Bj=P(J,NR-0.3);
  // slab faces
  poly([T,Tj,Bj,Bl],S.pure?'#20252d':'#2a1e26');poly([Tj,Tr,Br,Bj],S.pure?'#20252d':'#1c2536');
  poly([Bl,Bj,down(Bj,30),down(Bl,30)],'#3a2733');poly([Bj,Br,down(Br,30),down(Bj,30)],'#24324a');
  // depletion band
  const a=J-S.W/2,b=J+S.W/2;
  if(S.W>0.05){poly([P(a,-0.7),P(b,-0.7),P(b,NR-0.3),P(a,NR-0.3)],'rgba(242,182,49,.20)','rgba(242,182,49,.55)');poly([P(a,NR-0.3),P(b,NR-0.3),down(P(b,NR-0.3),30),down(P(a,NR-0.3),30)],'rgba(242,182,49,.28)')}
  // contacts
  [[-1.05,-0.75],[NC-0.25,NC+0.05]].forEach(([u1,u2])=>{const p=[P(u1,-0.7),P(u2,-0.7),P(u2,NR-0.3),P(u1,NR-0.3)];poly(p,'#8a929c');poly([p[3],p[2],down(p[2],30),down(p[3],30)],'#5f6670')});
  if(S.pure){text('Pure silicon: no doping',CX,T.y-26,{size:16,w:700,c:'#d5dae1',a:'center'})}else{text('P-type silicon',T.x,T.y-36,{size:16,w:700,c:'#f3c4d0'});text('boron added: holes',T.x,T.y-18,{size:13,c:'#b6a3ab'});
  text('N-type silicon',Tr.x,Tr.y-36,{size:16,w:700,c:'#bcd3ff',a:'right'});text('phosphorus added: free electrons',Tr.x,Tr.y-18,{size:13,c:'#a3acbb',a:'right'})}
  if(S.W>0.3){const p=P(J,-0.7);text('depletion region',p.x,p.y-14,{size:13,w:600,c:'#f2b631',a:'center'})}
  // bonds and bond electrons
  const hopSrc=new Set(hops.map(x=>x.src)),hopDst=new Set(hops.map(x=>x.dst)),outIds=new Set(moves.filter(m=>m.kind==='out').map(m=>m.id));
  for(const bd of bonds){const pa=P(bd.a.c,bd.a.r),pb=P(bd.b.c,bd.b.r);ctx.strokeStyle='rgba(154,163,173,.45)';ctx.lineWidth=2.2*(pa.s+pb.s)/2;ctx.beginPath();ctx.moveTo(pa.x,pa.y);ctx.lineTo(pb.x,pb.y);ctx.stroke()}
  for(const bd of bonds){const q=bondDots(bd);
    if(holes.has(bd.id)||hopDst.has(bd.id)){dot(q.d1,q.s);if(!outIds.has(bd.id))ring(q.d2,q.s,bd.id===trackH?1:0.95);if(bd.id===trackH){ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(q.d2.x,q.d2.y,10*q.s+2*Math.sin(S.t*6),0,7);ctx.stroke()}}
    else if(hopSrc.has(bd.id)){dot(q.d1,q.s)}
    else{dot(q.d1,q.s);dot(q.d2,q.s)}}
  // hopping bond electrons
  for(const x of hops){const s1=bondDots(bonds[x.src]).d2,s2=bondDots(bonds[x.dst]).d2,k=x.t*x.t*(3-2*x.t);const p={x:s1.x+(s2.x-s1.x)*k,y:s1.y+(s2.y-s1.y)*k};ctx.strokeStyle='rgba(255,255,255,.35)';ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(s1.x,s1.y);ctx.lineTo(s2.x,s2.y);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#cdd6e0';ctx.beginPath();ctx.arc(p.x,p.y,3.2,0,7);ctx.fill()}
  // atoms
  for(const at of atoms){const p=P(at.c,at.r),r=10*p.s;
    if(at.t==='Si'||S.pure)sphere(p.x,p.y,r,'#d5dae1','#5d6672');
    else if(at.t==='B')sphere(p.x,p.y,r,'#ffd59a','#b06a12');
    else sphere(p.x,p.y,r,'#e2ccff','#6c42b8');
    if(at.t!=='Si'&&!S.pure){text(at.t,p.x,p.y+4*p.s,{size:10*p.s,w:700,c:'#1a1a1a',a:'center'});
      const ion=at.t==='P'||!at.bonds.some(id=>holes.has(id)),inBand=Math.abs(at.c-J)<S.W/2;
      if(ion){const bx=p.x+8*p.s,by=p.y-8*p.s,rr=(inBand?7.6:6)*p.s;ctx.globalAlpha=inBand?1:0.7;ctx.fillStyle=at.t==='B'?'#8b5cf6':'#f76707';ctx.beginPath();ctx.arc(bx,by,rr,0,7);ctx.fill();text(at.t==='B'?'−':'+',bx,by+4.2*p.s,{size:(inBand?13:11)*p.s,w:700,c:'#fff',a:'center'});ctx.globalAlpha=1}}}
  // tracked trail
  if(trail.length>1){ctx.strokeStyle='rgba(156,195,255,.6)';ctx.lineWidth=2;ctx.beginPath();trail.forEach(([u,v],i)=>{const p=P(u,v);i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)});ctx.stroke()}
  // free electrons
  for(const e of els){const p=P(e.u,e.v);freeEl(p.x,p.y,p.s,e===trackE)}
  // contact moves: electrons entering from the wire / leaving bonds
  for(const m of moves){
    if(m.kind==='in'){const q=P(NC+0.05-0.85*m.t,m.v);freeEl(q.x,q.y,q.s,false)}
    if(m.kind==='out'){const s1=bondDots(bonds[m.id]).d2,q=P(-0.9,bonds[m.id].v),k=m.t;ctx.fillStyle='#cdd6e0';ctx.beginPath();ctx.arc(s1.x+(q.x-s1.x)*k,s1.y+(q.y-s1.y)*k,3.2,0,7);ctx.fill()}
    if(m.kind==='fill'){const s2=bondDots(bonds[m.id]).d2,q=P(-0.9,bonds[m.id].v),k=m.t;ctx.fillStyle='#cdd6e0';ctx.beginPath();ctx.arc(q.x+(s2.x-q.x)*k,q.y+(s2.y-q.y)*k,3.2,0,7);ctx.fill()}}
  // flashes
  for(const f of flashes){const p=P(f.u,f.v);ctx.globalAlpha=1-f.t;ctx.strokeStyle=f.c;ctx.lineWidth=3;ctx.beginPath();ctx.arc(p.x,p.y,6+26*f.t,0,7);ctx.stroke();ctx.globalAlpha=1}
  // focus callout
  if(focus){let p=null,lab=focus.label;
    if(focus.type==='atom'){const at=A(focus.c,focus.r);p=P(at.c,at.r);ctx.strokeStyle='#fff';ctx.lineWidth=2;at.bonds.forEach(id=>{const q=bondDots(bonds[id]);ctx.beginPath();ctx.arc(q.m.x,q.m.y,9*q.s,0,7);ctx.stroke()})}
    if(focus.type==='hole'&&trackH!==null)p=bondDots(bonds[trackH]).d2;
    if(focus.type==='el'&&trackE&&trackE.st!=='gone')p=P(trackE.u,trackE.v);
    if(focus.type==='band')p=P(J,NR-0.3);
    if(p){ctx.strokeStyle='#fff';ctx.lineWidth=2.4;ctx.beginPath();ctx.arc(p.x,p.y,(focus.type==='band'?4:16)+3*Math.sin(S.t*5),0,7);ctx.stroke();
      const lx=Math.min(860,Math.max(140,p.x)),ly=focus.type==='band'?p.y+62:(p.y>300?p.y+46:p.y-30);ctx.font='600 14px Inter,system-ui';const tw=ctx.measureText(lab).width+16;
      ctx.fillStyle='rgba(255,255,255,.95)';ctx.beginPath();ctx.roundRect(lx-tw/2,ly-16,tw,24,6);ctx.fill();text(lab,lx,ly+1,{size:14,w:600,c:'#111',a:'center'})}}
  // battery and wires
  const {lc,rc,yb}=wirePts();ctx.lineWidth=3;ctx.strokeStyle='#8a929c';
  if(S.bias==='none'){text('No battery: the two ends are not connected',500,yb+4,{size:14,c:'#8b949e',a:'center'})}
  else{const fwd=S.bias==='fwd';ctx.beginPath();ctx.moveTo(lc.x,lc.y);ctx.lineTo(lc.x,yb);ctx.lineTo(486,yb);ctx.moveTo(514,yb);ctx.lineTo(rc.x,yb);ctx.lineTo(rc.x,rc.y);ctx.stroke();
    const longX=fwd?488:512,shortX=fwd?512:488;ctx.strokeStyle='#e6edf3';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(longX,yb-20);ctx.lineTo(longX,yb+20);ctx.stroke();ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(shortX,yb-10);ctx.lineTo(shortX,yb+10);ctx.stroke();
    text('+',longX,yb-26,{size:18,w:700,c:'#ff8a8a',a:'center'});text('−',shortX,yb-18,{size:20,w:700,c:'#8ab4ff',a:'center'});
    text(fwd?'Forward bias: + to P, − to N':'Reverse bias: + to N, − to P',500,yb+42,{size:14,w:600,c:'#c9d1d9',a:'center'});
    // electrons in the wire (they flow out of the − terminal)
    const I=qTimes.filter(t=>S.t-t<1.5).length/3,spd=Math.min(1,I/3);
    if(spd>0.02){const path=fwd?[[514,yb],[rc.x,yb],[rc.x,rc.y]]:[[lc.x,lc.y],[lc.x,yb],[486,yb]],path2=fwd?[[lc.x,lc.y],[lc.x,yb],[486,yb]]:[[514,yb],[rc.x,yb],[rc.x,rc.y]];
      [path,path2].forEach(pp=>{let L=0;const seg=[];for(let i=1;i<pp.length;i++){const l=Math.hypot(pp[i][0]-pp[i-1][0],pp[i][1]-pp[i-1][1]);seg.push(l);L+=l}
        for(let k=0;k<L;k+=34){let d=(k+S.t*60*spd)%L,i=0;while(d>seg[i]){d-=seg[i];i++}const f=d/seg[i];ctx.fillStyle='#3b82f6';ctx.beginPath();ctx.arc(pp[i][0]+(pp[i+1][0]-pp[i][0])*f,pp[i][1]+(pp[i+1][1]-pp[i][1])*f,3,0,7);ctx.fill()}})}}
}


  /* ---------- public API ---------- */
  let tickT=0,last=0,raf=0,alive=true,lastEv=null;
  emitters.push((type)=>{lastEv={type,at:performance.now()}});
  function setMode(m){
    if(m==='pure'){init('pure');S.bias='none'}
    else if(m==='joined'){init('joined');S.bias='none'}
    else if(m==='none'){if(S.pure||!S.formed||S.bias!=='none')init('eq');S.bias='none'}
    else{if(S.pure||!S.formed)init('eq');S.bias=m;wdone=false;contactT=0}
    focus=null;trackE=null;trackH=null;trail=[];
  }
  const mode=()=>S.pure?'pure':S.bias==='none'?(S.formed?'none':'joined'):S.bias;
  function frame(t){if(!alive)return;const raw=Math.min(0.05,((t-(last||t))/1000));last=t;
    if(S.play){const dt=raw*S.speed,n=Math.ceil(dt/0.02);for(let i=0;i<n;i++)step(dt/n)}draw();raf=requestAnimationFrame(frame)}
  init('eq');raf=requestAnimationFrame(frame);
  return {
    setMode, mode,
    play(p){S.play=p}, playing:()=>S.play,
    speed(x){S.speed=x}, getSpeed:()=>S.speed,
    stepOnce(){S.play=false;for(let i=0;i<6;i++)step(1/30)},
    reset(){setMode(mode())},
    stats:()=>({eN:countE('N'),eP:countE('P'),hP:countH('P'),hN:countH('N'),W:S.W,WR,W0,pure:S.pure,bias:S.bias,formed:S.formed,wdone,rec:recTimes.length/4,flow:qTimes.filter(t=>S.t-t<2).length}),
    lastEvent:()=>lastEv,
    destroy(){alive=false;cancelAnimationFrame(raf)},
  };
}
