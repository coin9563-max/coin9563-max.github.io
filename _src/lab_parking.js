// LAB 05 — 주차 배치 (도로 출입 · 램프 · 법정 치수 · 회전 · 코어)
// 1) 도로로 지정한 변에서 출입구(지상) 또는 램프(지하 · 상층)를 낸다. 모퉁이에서 5m 이상 띄운다.
// 2) 직각주차 모듈(구획 + 차로 + 구획)을 여러 각도 · 오프셋으로 깔고, 세로 연결 차로를 1~2개 둔다.
// 3) 램프가 닿는 차로에서 출발해 이어진 차로만 남긴다 (끊긴 차로의 구획은 셈에서 뺀다).
// 4) 차로가 만나는 곳마다 회전 외측반경으로 돌 수 있는지 확인하고, 걸리는 구획을 뺀다.
// 5) 코어는 차로 · 램프를 건드리지 않는 주차 띠 안에서 구획을 가장 적게 잃는 자리에 둔다.
(function(){
  const root=document.getElementById('lab-parking'); if(!root) return;
  const USE=[{n:'업무시설',a:150},{n:'근린생활시설',a:134},{n:'판매시설',a:150},{n:'숙박시설',a:200}];
  const MODES=['지상 · 평면 진입','지하 1층 · 내려가는 램프','상층 · 올라가는 램프'];
  const P={mode:1,H:3.6,slope:17,sw:2.5,sl:5.0,aw:6.0,sb:0.5,exp:30,ro:6.0,cores:1,cw:6,cd:8,cman:0,use:0,gfa:6000};
  let poly=[[2,4],[62,2],[64,44],[4,46]], roads=[2], cman=[];
  let best=null, curTh=null, R=null;
  const app=root.querySelector('.app');
  app.innerHTML=`<div class="lctl"></div>
  <div class="nlv"><div class="cv sheet"><canvas class="top"></canvas><p class="hint">꼭짓점 드래그 · 변 클릭 = 도로 지정/해제 · 코어 드래그 = 수동 배치 · 변 더블클릭 = 점 추가</p></div>
  <div class="cv sheet"><canvas class="gr"></canvas><p class="hint">위: 각도별 최대 대수 (막대를 누르면 그 각도로) · 아래: 램프 종단</p></div></div><div class="nls"></div>`;
  const cT=app.querySelector('.top'), cG=app.querySelector('.gr'), out=app.querySelector('.nls');
  const refresh=LabUI(app.querySelector('.lctl'),[
    {g:'출입',k:'방식',opts:MODES,get:()=>P.mode,set:v=>P.mode=v},
    {g:'출입',k:'층고 m',min:3.0,max:5.0,step:.1,get:()=>P.H,set:v=>P.H=v},
    {g:'출입',k:'램프 경사 %',min:10,max:20,step:.5,get:()=>P.slope,set:v=>P.slope=v},
    {g:'주차',k:'구획 폭 m',min:2.3,max:2.8,step:.1,get:()=>P.sw,set:v=>P.sw=v},
    {g:'주차',k:'구획 길이 m',min:4.8,max:5.4,step:.1,get:()=>P.sl,set:v=>P.sl=v},
    {g:'주차',k:'차로 폭 m',min:5,max:7,step:.5,get:()=>P.aw,set:v=>P.aw=v},
    {g:'주차',k:'확장형 %',min:0,max:50,step:5,get:()=>P.exp,set:v=>P.exp=v},
    {g:'주차',k:'벽 이격 m',min:0,max:3,step:.5,get:()=>P.sb,set:v=>P.sb=v},
    {g:'회전',k:'외측반경 m',min:5,max:8,step:.5,get:()=>P.ro,set:v=>P.ro=v},
    {g:'코어',k:'개수',min:0,max:2,step:1,get:()=>P.cores,set:v=>{P.cores=v;if(P.cman)P.cman=0;}},
    {g:'코어',k:'폭 m',min:4,max:10,step:.5,get:()=>P.cw,set:v=>{P.cw=v;cman.forEach(c=>c.w=v);}},
    {g:'코어',k:'깊이 m',min:4,max:12,step:.5,get:()=>P.cd,set:v=>{P.cd=v;cman.forEach(c=>c.h=v);}},
    {g:'코어',k:'배치',opts:['자동 · 차로 피함','수동 · 드래그'],get:()=>P.cman,set:v=>{P.cman=v;if(v&&R)cman=R.coresW.map(c=>({...c.spec}));}},
    {g:'법정 대수',k:'용도',opts:USE.map(u=>u.n),get:()=>P.use,set:v=>P.use=v},
    {g:'법정 대수',k:'시설면적 ㎡',min:500,max:20000,step:100,get:()=>P.gfa,set:v=>P.gfa=v},
  ],()=>{search();draw();});

  // ---------- 기하
  const area=p=>Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1];},0))/2;
  function inside(x,y,p){let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[d,e]=p[j];if((b>y)!==(e>y)&&x<(d-a)*(y-b)/(e-b)+a)c=!c;}return c;}
  const segD=(x,y,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);};
  const edgeD=(x,y,p)=>{let m=1e9;for(let i=0;i<p.length;i++)m=Math.min(m,segD(x,y,p[i],p[(i+1)%p.length]));return m;};
  const rectP=r=>[[r[0],r[1]],[r[0]+r[2],r[1]],[r[0]+r[2],r[1]+r[3]],[r[0],r[1]+r[3]]];
  const rOver=(a,b)=>a[0]<b[0]+b[2]-.01&&b[0]<a[0]+a[2]-.01&&a[1]<b[1]+b[3]-.01&&b[1]<a[1]+a[3]-.01;
  const inR=(u,v,r)=>u>=r[0]-1e-6&&u<=r[0]+r[2]+1e-6&&v>=r[1]-1e-6&&v<=r[1]+r[3]+1e-6;
  function sat(A,B){ // 볼록 다각형 겹침
    for(const Q of [A,B]) for(let i=0;i<Q.length;i++){const a=Q[i],b=Q[(i+1)%Q.length],nx=a[1]-b[1],ny=b[0]-a[0];
      let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9;A.forEach(p=>{const d=p[0]*nx+p[1]*ny;a0=Math.min(a0,d);a1=Math.max(a1,d);});
      B.forEach(p=>{const d=p[0]*nx+p[1]*ny;b0=Math.min(b0,d);b1=Math.max(b1,d);}); const L=Math.hypot(nx,ny)||1;
      if(a1<=b0+.01*L||b1<=a0+.01*L) return false;} return true;}
  const SD=()=>P.exp>0?Math.max(P.sl,5.2):P.sl; // 확장형(2.6×5.2)을 섞으면 줄 깊이 5.2
  function edges(){ // 변마다 안쪽 법선 · 도로 여부
    return poly.map((a,i)=>{const b=poly[(i+1)%poly.length],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1;let nx=-dy/L,ny=dx/L;
      const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2; if(!inside(mx+nx*.2,my+ny*.2,poly)){nx=-nx;ny=-ny;}
      return {i,a,b,L,dx:dx/L,dy:dy/L,nx,ny,road:roads.includes(i)};});
  }
  // 코어 (월드 좌표, 회전된 직사각형)
  const coreW=c=>{const co=Math.cos(c.th),si=Math.sin(c.th),hw=c.w/2,hh=c.h/2;return [[-hw,-hh],[hw,-hh],[hw,hh],[-hw,hh]].map(([u,v])=>[c.x+u*co-v*si,c.y+u*si+v*co]);};

  // ---------- 각도 하나의 틀
  function frame(th,obst){
    const c=Math.cos(th),s=Math.sin(th), L=p=>[p[0]*c+p[1]*s,-p[0]*s+p[1]*c], W=(u,v)=>[u*c-v*s,u*s+v*c];
    const lp=poly.map(L), xs=lp.map(p=>p[0]),ys=lp.map(p=>p[1]);
    const ob=obst.map(q=>q.map(L));
    const okS=(u,v)=>inside(u,v,lp)&&edgeD(u,v,lp)>=P.sb-1e-9&&!ob.some(q=>inside(u,v,q));
    const rok=(r,st)=>{const nu=Math.max(1,Math.ceil(r[2]/st)),nv=Math.max(1,Math.ceil(r[3]/st));
      for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++)if(!okS(r[0]+r[2]*i/nu,r[1]+r[3]*j/nv))return false;return true;};
    return {th,c,s,L,W,lp,ob,okS,rok,x0:Math.min(...xs),x1:Math.max(...xs),y0:Math.min(...ys),y1:Math.max(...ys)};
  }
  // 차로 띠: 오프셋 oy마다
  function bands(F,oy){
    const sd=SD(),M=2*sd+P.aw, A=[]; let bi=0;
    for(let v=F.y0+oy-M;v<F.y1;v+=M,bi++){const ay=v+sd; let cur=null; const segs=[];
      for(let u=Math.floor(F.x0);u<=F.x1;u+=1){const g=F.rok([u,ay,1,P.aw],1);if(g){if(!cur)cur=[u,u+1];else cur[1]=u+1;}else if(cur){segs.push(cur);cur=null;}}
      if(cur)segs.push(cur);
      segs.filter(q=>q[1]-q[0]>=P.sw*3).forEach(q=>A.push({u0:q[0],u1:q[1],v0:ay,v1:ay+P.aw,b:bi,r:[q[0],ay,q[1]-q[0],P.aw]}));}
    return A;
  }
  // 구획 줄 (빈 구간 목록에 차곡차곡)
  function packRow(F,iv,rv,sd,wfn,out,ai,side){
    iv.forEach(([a,b])=>{let u=a;while(true){const w=wfn(out.length);if(u+w>b+1e-9)break;const r=[u,rv,w,sd];
      if(F.rok(r,Math.min(w,2.6)))out.push({r,a:ai,side,w});u+=w;}});
  }
  const subIv=(iv,a,b)=>{const o=[];iv.forEach(([p,q])=>{if(b<=p||a>=q)o.push([p,q]);else{if(a>p)o.push([p,a]);if(b<q)o.push([b,q]);}});return o;};
  // 연결 차로
  function connectors(A,cxs){
    const C=[];
    cxs.forEach(cx=>{const byB={};A.forEach((a,i)=>{if(a.u0<=cx+1e-9&&a.u1>=cx+P.aw-1e-9)(byB[a.b]=byB[a.b]||[]).push(i);});
      const bs=Object.keys(byB).map(Number).sort((p,q)=>p-q);
      for(let k=0;k+1<bs.length;k++){if(bs[k+1]!==bs[k]+1)continue;const ia=byB[bs[k]][0],ib=byB[bs[k+1]][0],a=A[ia],b=A[ib];
        C.push({ia,ib,cx,r:[cx,a.v0,P.aw,b.v1-a.v0],mid:[cx,a.v1,P.aw,b.v0-a.v1]});}});
    return C;
  }
  // 출입구 · 램프 후보 (도로 변을 따라)
  function rampSpec(nEst){
    const wide=nEst>=50;
    if(P.mode===0) return {lane:wide?5.5:3.5,foot:wide?5.5:3.5,dmin:0,ext:14,run:0,flat:0,wide};
    const lane=wide?6.0:3.3, run=P.H/(P.slope/100); // 직선 경사로 1차로 3.3 / 2차로 6.0 (+ 양측 연석 0.3)
    return {lane,foot:lane+.6,dmin:2+run,ext:10,run,flat:2,wide};
  }
  function entrances(F,A,rs){
    const E=edges(), outE=[];
    E.forEach(e=>{if(!e.road)return; const prv=E[(e.i-1+E.length)%E.length].road, nxt=E[(e.i+1)%E.length].road;
      const m0=rs.foot/2+(prv?5:.5), m1=rs.foot/2+(nxt?5:.5); // 모퉁이(도로 교차) 5m
      for(let t=m0;t<=e.L-m1+1e-9;t+=1.5){
        const sx=e.a[0]+e.dx*t, sy=e.a[1]+e.dy*t;
        const axisL=F.L([e.nx,e.ny]), sL=F.L([sx,sy]);
        let land=-1,d=0;
        for(d=rs.dmin;d<=rs.dmin+rs.ext;d+=.5){const q=[sL[0]+axisL[0]*(d+.5),sL[1]+axisL[1]*(d+.5)];
          land=A.findIndex(a=>inR(q[0],q[1],a.r)); if(land>=0)break;}
        if(land<0)continue;
        const hw=rs.foot/2, px=-e.ny,py=e.nx; // 변 방향
        const wp=[[sx-px*hw,sy-py*hw],[sx+px*hw,sy+py*hw],[sx+px*hw+e.nx*d,sy+py*hw+e.ny*d],[sx-px*hw+e.nx*d,sy-py*hw+e.ny*d]];
        const lpq=wp.map(F.L);
        // 램프는 대지 안, 코어 · 다른 차로와 겹치지 않음
        let ok=true; for(let k=0;k<=8&&ok;k++)for(const f of [.02,.5,.98]){const dd=d*Math.max(.01,k/8),qq=[sx+(f-.5)*2*hw*px+e.nx*dd,sy+(f-.5)*2*hw*py+e.ny*dd],ql=F.L(qq);
          if(!inside(ql[0],ql[1],F.lp)||F.ob.some(o=>inside(ql[0],ql[1],o))){ok=false;break;}}
        if(!ok)continue;
        if(A.some((a,i)=>i!==land&&sat(lpq,rectP(a.r))))continue;
        outE.push({e:e.i,t,d,land,wp,lp:lpq,sL,axisL,extra:d-rs.dmin});
      }});
    return outE;
  }
  // 한 각도 · 오프셋에서의 탐색 (연결 차로 위치 · 출입구 조합)
  function evalCtx(F,oy,rs){
    const A=bands(F,oy); if(!A.length) return null;
    const sd=SD(), base=[];
    A.forEach((a,i)=>{packRow(F,[[a.u0,a.u1]],a.v0-sd,sd,()=>P.sw,base,i,0);packRow(F,[[a.u0,a.u1]],a.v1,sd,()=>P.sw,base,i,1);});
    const ents=entrances(F,A,rs); if(!ents.length) return null;
    ents.forEach(en=>{const bb=[Math.min(...en.lp.map(p=>p[0])),Math.min(...en.lp.map(p=>p[1]))];const bx=[Math.max(...en.lp.map(p=>p[0])),Math.max(...en.lp.map(p=>p[1]))];
      en.hit=new Set();base.forEach((st,k)=>{const r=st.r;if(r[0]>bx[0]||r[0]+r[2]<bb[0]||r[1]>bx[1]||r[1]+r[3]<bb[1])return;if(sat(en.lp,rectP(r)))en.hit.add(k);});});
    const us=A.map(a=>a.u0),ue=A.map(a=>a.u1),U0=Math.min(...us),U1=Math.max(...ue), cfgs=[[]];
    for(let x=U0;x+P.aw<=U1;x+=3)cfgs.push([x]);
    for(let x=U0;x+P.aw<=U1;x+=6)for(let y=x+15;y+P.aw<=U1;y+=6)cfgs.push([x,y]);
    let top=null;
    cfgs.forEach(cxs=>{
      const C=connectors(A,cxs); if(cxs.length&&!C.length)return;
      const par=A.map((_,i)=>i),f=i=>par[i]===i?i:(par[i]=f(par[i]));C.forEach(c=>{par[f(c.ia)]=f(c.ib);});
      const dead=new Uint8Array(base.length); base.forEach((st,k)=>{if(C.some(c=>rOver(st.r,c.mid)))dead[k]=1;});
      const cnt={}; base.forEach((st,k)=>{if(!dead[k]){const r=f(st.a);cnt[r]=(cnt[r]||0)+1;}});
      ents.forEach(en=>{if(C.some(c=>sat(en.lp,rectP(c.mid))))return; const r=f(en.land);let n=cnt[r]||0;
        en.hit.forEach(k=>{if(!dead[k]&&f(base[k].a)===r)n--;});
        const sc=n-en.extra*.01; if(!top||sc>top.sc)top={sc,n,oy,cxs,en:{e:en.e,t:en.t}};});
    });
    return top;
  }
  function angles(){
    const set=[]; const add=a=>{a=((a%Math.PI)+Math.PI)%Math.PI;if(!set.some(b=>Math.min(Math.abs(a-b),Math.PI-Math.abs(a-b))<.02))set.push(a);};
    edges().forEach(e=>{const a=Math.atan2(e.dy,e.dx);if(e.road){add(a);add(a+Math.PI/2);}});
    edges().forEach(e=>{const a=Math.atan2(e.dy,e.dx);add(a);add(a+Math.PI/2);});
    for(let d=0;d<180;d+=15)add(d*Math.PI/180);
    return set.sort((a,b)=>a-b);
  }
  const obstacles=()=>P.cman?cman.map(coreW):[];
  function searchAt(th,rs){const F=frame(th,obstacles());let bt=null;for(let oy=0;oy<2*SD()+P.aw;oy+=1.5){const r=evalCtx(F,oy,rs);if(r&&(!bt||r.sc>bt.sc))bt=r;}return bt?{...bt,th}:{th,n:0,sc:-1};}
  function search(){
    let rs=rampSpec(0), res=angles().map(th=>searchAt(th,rs)), top=res.reduce((a,b)=>b.sc>a.sc?b:a);
    if(top.n>=50){rs=rampSpec(top.n);res=angles().map(th=>searchAt(th,rs));top=res.reduce((a,b)=>b.sc>a.sc?b:a);}
    best={res,top,rs}; curTh=top.th; R=finalize(top,rs);
  }

  // ---------- 확정 배치 (빈 구간 재배치 · 확장형 · 장애인 · 회전 · 코어)
  function finalize(cand,rs){
    if(!cand||cand.sc<0) return {n:0,empty:true,th:cand?cand.th:0,coresW:[],arcs:[],stalls:[],aisles:[],C:[],rs};
    const th=cand.th, F=frame(th,obstacles()), A=bands(F,cand.oy), sd=SD();
    const ents=entrances(F,A,rs), en=ents.find(q=>q.e===cand.en.e&&Math.abs(q.t-cand.en.t)<1e-6)||ents[0];
    if(!en) return {n:0,empty:true,th,coresW:[],arcs:[],stalls:[],aisles:[],C:[],rs};
    const C0=connectors(A,cand.cxs).filter(c=>!sat(en.lp,rectP(c.mid)));
    const par=A.map((_,i)=>i),f=i=>par[i]===i?i:(par[i]=f(par[i]));C0.forEach(c=>{par[f(c.ia)]=f(c.ib);});
    const root=f(en.land), keep=A.map((_,i)=>f(i)===root), C=C0.filter(c=>keep[c.ia]);
    const lost=A.filter((a,i)=>!keep[i]).length;
    const rampU=[Math.min(...en.lp.map(p=>p[0])),Math.max(...en.lp.map(p=>p[0]))];
    function place(coresL,acc,exp){
      const out=[]; let na=0,ne=0;
      const tgt=coresL.length?coresL.map(q=>[q.reduce((s,p)=>s+p[0],0)/4,q.reduce((s,p)=>s+p[1],0)/4]):[en.sL];
      const rows=[];
      A.forEach((a,i)=>{if(!keep[i])return; for(const side of [0,1]){const rv=side?a.v1:a.v0-sd, strip=[a.u0,rv,a.u1-a.u0,sd];
        let iv=[[a.u0,a.u1]];
        C.forEach(c=>{if((side===1&&c.ia===i)||(side===0&&c.ib===i))iv=subIv(iv,c.cx,c.cx+P.aw);});
        if(sat(en.lp,rectP(strip)))iv=subIv(iv,rampU[0],rampU[1]);
        coresL.forEach(q=>{if(sat(q,rectP(strip))){const us=q.map(p=>p[0]);iv=subIv(iv,Math.min(...us),Math.max(...us));}});
        const cy=rv+sd/2, dd=Math.min(...tgt.map(t=>Math.hypot(t[0]-(a.u0+a.u1)/2,t[1]-cy)));
        const near=tgt.reduce((b,t)=>Math.abs(t[1]-cy)<Math.abs(b[1]-cy)?t:b,tgt[0]);
        rows.push({i,side,rv,iv,dd,rev:Math.abs(near[0]-a.u1)<Math.abs(near[0]-a.u0)});}});
      rows.sort((p,q)=>p.dd-q.dd);
      rows.forEach(rw=>{const iv=rw.rev?rw.iv.slice().reverse():rw.iv;
        iv.forEach(([a,b])=>{ if(!rw.rev){let u=a;while(true){const w=na<acc?3.3:ne<exp?2.6:P.sw;if(u+w>b+1e-9)break;const r=[u,rw.rv,w,sd];
              if(F.rok(r,Math.min(w,2.6))){out.push({r,a:rw.i,side:rw.side,k:w===3.3&&na<acc?'acc':w===2.6&&ne<exp?'exp':'std'});if(w===3.3&&na<acc)na++;else if(w===2.6&&ne<exp)ne++;}u+=w;}}
          else{let u=b;while(true){const w=na<acc?3.3:ne<exp?2.6:P.sw;if(u-w<a-1e-9)break;const r=[u-w,rw.rv,w,sd];
              if(F.rok(r,Math.min(w,2.6))){out.push({r,a:rw.i,side:rw.side,k:w===3.3&&na<acc?'acc':w===2.6&&ne<exp?'exp':'std'});if(w===3.3&&na<acc)na++;else if(w===2.6&&ne<exp)ne++;}u-=w;}} });});
      return out;
    }
    // 회전 검토: 차로가 만나는 곳마다 외측반경 Ro로 바깥 벽에 붙어 도는 궤적(폭 2.8m)을 그려 본다
    function turns(stalls){
      const Ro=P.ro, Ri=Math.max(1,Ro-2.8), arcs=[], kill=new Set(); let blocked=0;
      const free=(u,v)=>A.some((a,i)=>keep[i]&&inR(u,v,a.r))||C.some(c=>inR(u,v,c.r))||inside(u,v,en.lp);
      const J=[]; // [arm u0,u1, band 인덱스, 'up'|'down']
      C.forEach(c=>{J.push([c.cx,c.cx+P.aw,c.ia,'down']);J.push([c.cx,c.cx+P.aw,c.ib,'up']);});
      const ax=en.axisL; if(Math.abs(ax[0])<.02){J.push([rampU[0],rampU[1],en.land,ax[1]>0?'up':'down']);}
      J.forEach(([a0,a1,bi,arm])=>{const b=A[bi],y0=b.v0,y1=b.v1;
        const need=[]; if(b.u1-a1>=P.sw)need.push('R'); if(a0-b.u0>=P.sw)need.push('L');
        need.forEach(dir=>{let cx,cy,f0;
          if(arm==='up'){cy=y1-Ro; if(dir==='R'){cx=a0+Ro;f0=Math.PI/2;}else{cx=a1-Ro;f0=0;}}
          else{cy=y0+Ro; if(dir==='R'){cx=a0+Ro;f0=Math.PI;}else{cx=a1-Ro;f0=1.5*Math.PI;}}
          let bad=false;
          for(let r=Ri;r<=Ro+1e-9;r+=.4)for(let k=0;k<=12;k++){const fi=f0+Math.PI/2*k/12,u=cx+r*Math.cos(fi),v=cy+r*Math.sin(fi);
            if(free(u,v))continue; const si=stalls.findIndex(st=>inR(u,v,st.r)); if(si>=0&&F.okS(u,v)){kill.add(si);continue;} bad=true;}
          if(bad)blocked++; arcs.push({cx,cy,f0,bad});});});
      return {arcs,kill,blocked};
    }
    // 1차 배치 (코어 없이) → 코어 자리 → 2차 배치
    const est=place([],0,0).length, acc=est>=10?Math.max(1,Math.ceil(est*.03)):0, exp=Math.ceil(est*P.exp/100);
    let coresL=[], coresW=[];
    if(P.cman){coresW=cman.map(c=>({poly:coreW(c),spec:c}));}
    else if(P.cores>0){
      const pre=place([],0,0), occ=A.filter((a,i)=>keep[i]).map(a=>rectP(a.r)).concat(C.map(c=>rectP(c.r)),[en.lp]);
      const cen=F.L([poly.reduce((s,p)=>s+p[0],0)/poly.length,poly.reduce((s,p)=>s+p[1],0)/poly.length]), span=Math.max(F.x1-F.x0,F.y1-F.y0);
      const picks=[];
      for(let n=0;n<P.cores;n++){let bt=null;
        for(const [w,h] of [[P.cw,P.cd],[P.cd,P.cw]])for(let u=Math.floor(F.x0);u+w<=F.x1;u+=1)for(let v=Math.floor(F.y0);v+h<=F.y1;v+=1){
          const r=[u,v,w,h],q=rectP(r); if(!F.rok(r,2))continue; if(occ.some(o=>sat(o,q)))continue; if(picks.some(p=>sat(p.q,q)))continue;
          const cc=[u+w/2,v+h/2]; if(picks.some(p=>Math.hypot(p.c[0]-cc[0],p.c[1]-cc[1])<span*.4))continue;
          const loss=pre.filter(st=>rOver(st.r,r)).length, sc=loss+Math.hypot(cc[0]-cen[0],cc[1]-cen[1])*.02;
          if(!bt||sc<bt.sc)bt={sc,loss,q,c:cc,w,h};}
        if(!bt)break; picks.push(bt);}
      coresL=picks.map(p=>p.q);
      coresW=picks.map(p=>{const w=F.W(p.c[0],p.c[1]);return {poly:p.q.map(q=>F.W(q[0],q[1])),spec:{x:w[0],y:w[1],w:p.w,h:p.h,th},loss:p.loss};});
    }
    if(P.cman) coresL=[]; // 수동 코어는 이미 장애물로 들어가 있다
    let stalls=place(coresL.length?coresL:(P.cman?cman.map(coreW).map(q=>q.map(F.L)):[]),acc,exp);
    const T=turns(stalls); const nTurnLost=T.kill.size; stalls=stalls.filter((_,i)=>!T.kill.has(i));
    const cnt={acc:0,exp:0,std:0}; stalls.forEach(s=>cnt[s.k]++);
    const n=stalls.length, coreLoss=Math.max(0,est-place([],0,0).length);
    return {th,F,A,keep,C,en,stalls,n,cnt,acc,exp,arcs:T.arcs,blocked:T.blocked,nTurnLost,coresW,coreLoss:coresW.reduce((s,c)=>s+(c.loss||0),0),lost,rs,est};
  }

  // ---------- 그리기
  let TT=null;
  function drawTop(){
    const [g,W,H]=LD.fit(cT); if(!R) return;
    const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]),x0=Math.min(...xs)-8,y0=Math.min(...ys)-8,w=Math.max(...xs)-x0+8,h=Math.max(...ys)-y0+8;
    const k=Math.min(W/w,(H-34)/h); TT={k,ox:(W-w*k)/2-x0*k,oy:(H-34-h*k)/2-y0*k+6};
    const M=p=>[TT.ox+p[0]*k,TT.oy+p[1]*k];
    const E=edges();
    // 도로 띠
    E.forEach(e=>{if(!e.road)return;const q=[e.a,e.b,[e.b[0]-e.nx*6,e.b[1]-e.ny*6],[e.a[0]-e.nx*6,e.a[1]-e.ny*6]];
      LD.path(g,q.map(M));g.fillStyle='rgba(255,255,255,.05)';g.fill();
      g.setLineDash([8,6]);g.strokeStyle='#55554e';g.lineWidth=.8;LD.path(g,[[e.a[0]-e.nx*3,e.a[1]-e.ny*3],[e.b[0]-e.nx*3,e.b[1]-e.ny*3]].map(M),false);g.stroke();g.setLineDash([]);
      const m=M([(e.a[0]+e.b[0])/2-e.nx*4.6,(e.a[1]+e.b[1])/2-e.ny*4.6]);LD.text(g,'도로',m[0],m[1]+3,{a:'center'});});
    LD.path(g,poly.map(M));g.fillStyle='rgba(255,255,255,.025)';g.fill();
    if(R.empty){LD.text(g,'배치 불가 — 도로 변을 지정하거나 대지를 키워 보세요',12,18,{c:LD.RED,size:11});}
    else{
      const F=R.F, G=(u,v)=>M(F.W(u,v)), RP=r=>rectP(r).map(p=>G(p[0],p[1]));
      // 차로 · 연결 차로
      g.fillStyle='rgba(224,161,90,.10)';
      R.A.forEach((a,i)=>{if(!R.keep[i])return;LD.path(g,RP(a.r));g.fill();}); R.C.forEach(c=>{LD.path(g,RP(c.r));g.fill();});
      // 끊긴 차로
      R.A.forEach((a,i)=>{if(R.keep[i])return;LD.path(g,RP(a.r));g.strokeStyle='rgba(255,107,74,.5)';g.setLineDash([3,3]);g.lineWidth=.8;g.stroke();g.setLineDash([]);});
      g.strokeStyle='rgba(224,161,90,.75)';g.setLineDash([6,4]);g.lineWidth=.8;
      R.A.forEach((a,i)=>{if(!R.keep[i])return;LD.path(g,[G(a.u0,(a.v0+a.v1)/2),G(a.u1,(a.v0+a.v1)/2)],false);g.stroke();});
      R.C.forEach(c=>{LD.path(g,[G(c.cx+P.aw/2,c.r[1]+P.aw/2),G(c.cx+P.aw/2,c.r[1]+c.r[3]-P.aw/2)],false);g.stroke();}); g.setLineDash([]);
      // 회전 궤적
      R.arcs.forEach(a=>{g.strokeStyle=a.bad?LD.RED:'rgba(77,163,255,.55)';g.lineWidth=a.bad?1.2:.7;g.beginPath();
        for(let i=0;i<=16;i++){const fi=a.f0+Math.PI/2*i/16,p=G(a.cx+P.ro*Math.cos(fi),a.cy+P.ro*Math.sin(fi));i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]);}g.stroke();});
      // 구획
      R.stalls.forEach(st=>{LD.path(g,RP(st.r));
        if(st.k==='acc'){g.fillStyle='rgba(77,163,255,.28)';g.fill();g.strokeStyle=LD.BLUE;}
        else if(st.k==='exp'){g.fillStyle='rgba(159,211,107,.10)';g.fill();g.strokeStyle='#b9c9a3';}
        else g.strokeStyle=LD.INK; g.lineWidth=.7;g.stroke();});
      // 램프 · 출입구
      const en=R.en, wp=en.wp.map(M);
      LD.path(g,wp);g.fillStyle='rgba(224,161,90,.22)';g.fill();g.strokeStyle='#e0a15a';g.lineWidth=1.2;g.stroke();
      if(P.mode>0){const e=E[en.e];const n=Math.max(2,Math.round(en.d/1.2));g.strokeStyle='rgba(224,161,90,.55)';g.lineWidth=.6;
        for(let i=1;i<n;i++){const t=i/n,a=[en.wp[0][0]+(en.wp[3][0]-en.wp[0][0])*t,en.wp[0][1]+(en.wp[3][1]-en.wp[0][1])*t],b=[en.wp[1][0]+(en.wp[2][0]-en.wp[1][0])*t,en.wp[1][1]+(en.wp[2][1]-en.wp[1][1])*t];LD.path(g,[M(a),M(b)],false);g.stroke();}}
      const s0=M([(en.wp[0][0]+en.wp[1][0])/2,(en.wp[0][1]+en.wp[1][1])/2]), s1=M([(en.wp[2][0]+en.wp[3][0])/2,(en.wp[2][1]+en.wp[3][1])/2]);
      g.strokeStyle='#e0a15a';g.lineWidth=1.4;g.beginPath();g.moveTo(s0[0],s0[1]);g.lineTo(s1[0],s1[1]);g.stroke();
      const an=Math.atan2(s1[1]-s0[1],s1[0]-s0[0]);g.beginPath();g.moveTo(s1[0],s1[1]);g.lineTo(s1[0]-8*Math.cos(an-.4),s1[1]-8*Math.sin(an-.4));g.lineTo(s1[0]-8*Math.cos(an+.4),s1[1]-8*Math.sin(an+.4));g.closePath();g.fillStyle='#e0a15a';g.fill();
      LD.text(g,P.mode===0?'IN':P.mode===1?'DN':'UP',s0[0]+(s1[0]-s0[0])*.5+8,s0[1]+(s1[1]-s0[1])*.5,{c:'#e0a15a',w:600});
      // 코어
      R.coresW.forEach(cw=>{const q=cw.poly.map(M);LD.path(g,q);g.fillStyle='rgba(255,107,74,.16)';g.fill();g.strokeStyle=LD.RED;g.lineWidth=1.2;g.stroke();
        g.save();LD.path(g,q);g.clip();g.strokeStyle='rgba(255,107,74,.45)';g.lineWidth=.6;const xs2=q.map(p=>p[0]),ys2=q.map(p=>p[1]);
        for(let x=Math.min(...xs2)-80;x<Math.max(...xs2)+80;x+=6){g.beginPath();g.moveTo(x,Math.min(...ys2));g.lineTo(x+80,Math.min(...ys2)+80);g.stroke();}g.restore();
        const c=[xs2.reduce((s,v)=>s+v,0)/4,ys2.reduce((s,v)=>s+v,0)/4];LD.text(g,'CORE',c[0],c[1]+3,{c:LD.RED,a:'center',w:600});});
    }
    LD.path(g,poly.map(M));g.strokeStyle=LD.INK;g.lineWidth=1.6;g.stroke();
    E.forEach(e=>{if(e.road){LD.path(g,[M(e.a),M(e.b)],false);g.strokeStyle='#e0a15a';g.lineWidth=2.4;g.stroke();}});
    poly.forEach((a,i)=>{const b=poly[(i+1)%poly.length],e=E[i];const m=M([(a[0]+b[0])/2-e.nx*1.8,(a[1]+b[1])/2-e.ny*1.8]);LD.text(g,e.L.toFixed(1)+'m',m[0],m[1]+3,{a:'center'});});
    poly.forEach(p=>{g.beginPath();g.arc(TT.ox+p[0]*k,TT.oy+p[1]*k,5,0,7);g.fillStyle=LD.BG;g.fill();g.strokeStyle=LD.BLUE;g.lineWidth=2;g.stroke();});
    if(!R.empty)LD.text(g,`${R.n}대 (장애인 ${R.cnt.acc} · 확장형 ${R.cnt.exp} · 일반 ${R.cnt.std}) · ${MODES[P.mode]} · ${Math.round(R.th*180/Math.PI)}°`,12,18,{c:LD.INK,size:11});
    LD.text(g,'□ 일반  ▥ 확장형  ■ 장애인  ━ 도로 변  ◠ 회전 궤적',12,H-8);
  }
  let GB=null;
  function drawGraph(){
    const [g,W,H]=LD.fit(cG); if(!best) return;
    const res=best.res, mx=Math.max(1,...res.map(r=>r.n||0)), gh=H*.5;
    const l=40,r=14,t=34,b=26, bw=(W-l-r)/res.length; GB={l,bw,t,gh};
    g.strokeStyle=LD.FAINT;g.lineWidth=.6;for(let i=0;i<=3;i++){const y=t+(gh-t-b)*i/3;g.beginPath();g.moveTo(l,y);g.lineTo(W-r,y);g.stroke();LD.text(g,Math.round(mx*(1-i/3)),l-6,y+3,{a:'right'});}
    res.forEach((q,i)=>{const h=(gh-t-b)*(q.n||0)/mx,on=Math.abs(q.th-curTh)<1e-6,top=q===best.top;
      g.fillStyle=on?LD.RED:top?LD.GREEN:'#4a4a44';g.fillRect(l+i*bw+1,gh-b-h,Math.max(1,bw-2),h);
      if(res.length<=14||i%2===0)LD.text(g,Math.round(q.th*180/Math.PI)+'°',l+i*bw+bw/2,gh-b+12,{a:'center'});});
    LD.text(g,`최대 ${best.top.n||0}대 @ ${Math.round(best.top.th*180/Math.PI)}° · 도로 · 대지 변 방향 + 15° 간격 ${res.length}개 각도`,12,18,{c:LD.INK,size:11});
    // 램프 종단
    const y0=gh+18; LD.text(g,P.mode===0?'출입구 종단 — 평면 진입':`램프 종단 — ${P.mode===1?'지하 1층으로 내려감':'상층으로 올라감'}`,12,y0+4,{c:LD.INK,size:11});
    if(!R||R.empty) return;
    const rs=R.rs, d=R.en.d, sgn=P.mode===2?-1:1, Ltot=Math.max(6,d+4)+6;
    const k=Math.min((W-60)/Ltot,(H-y0-60)/(P.H*2.2)), gx=30, gy=y0+22+(P.mode===2?P.H*k+10:10);
    const X=v=>gx+(v+6)*k, Y=z=>gy-z*k;
    g.strokeStyle=LD.DIM;g.lineWidth=1;g.beginPath();g.moveTo(X(-6),Y(0));g.lineTo(X(0),Y(0));g.stroke(); LD.text(g,'도로',X(-3),Y(0)-5,{a:'center'});
    g.strokeStyle=LD.INK;g.lineWidth=.6;g.setLineDash([3,3]);g.beginPath();g.moveTo(X(0),Y(0)-14);g.lineTo(X(0),Y(0)+14);g.stroke();g.setLineDash([]);LD.text(g,'대지 경계',X(0)-3,Y(0)+(P.mode===2?-18:24),{a:'right'});
    if(P.mode===0){g.strokeStyle='#e0a15a';g.lineWidth=2;g.beginPath();g.moveTo(X(0),Y(0));g.lineTo(X(d),Y(0));g.stroke();LD.dim(g,X(0),Y(0),X(d),Y(0),`진입로 ${d.toFixed(1)}m · 폭 ${rs.lane}m`,16,LD.BLUE);return;}
    const z=-sgn*P.H, pts=[[0,0],[rs.flat,0],[rs.flat+rs.run,z],[d,z]];
    g.strokeStyle='#e0a15a';g.lineWidth=2;LD.path(g,pts.map(p=>[X(p[0]),Y(p[1])]),false);g.stroke();
    g.strokeStyle=LD.DIM;g.lineWidth=1;g.beginPath();g.moveTo(X(d),Y(z));g.lineTo(X(d+4),Y(z));g.stroke();LD.text(g,P.mode===1?'B1 차로':'2F 차로',X(d+2),Y(z)+(sgn>0?14:-6),{a:'center'});
    LD.dim(g,X(0),Y(0),X(rs.flat),Y(0),'2.0',sgn>0?-12:12,LD.DIM);
    LD.dim(g,X(rs.flat),Y(0),X(rs.flat+rs.run),Y(0),`${rs.run.toFixed(1)}m @ ${P.slope}%`,sgn>0?-12:12,P.slope>17?LD.RED:LD.BLUE);
    if(d-rs.flat-rs.run>.2)LD.dim(g,X(rs.flat+rs.run),Y(z),X(d),Y(z),(d-rs.flat-rs.run).toFixed(1),sgn>0?12:-12,LD.DIM);
    LD.dim(g,X(d+4.6),Y(0),X(d+4.6),Y(z),P.H.toFixed(1)+'m',-10,LD.DIM);
  }
  function stats(){
    if(!R||R.empty){LD.stats(out,[['배치 대수','0대'],['상태','도로 변 · 대지 크기 확인','ng']],[],'');return;}
    const U=USE[P.use], need=Math.ceil(P.gfa/U.a), site=area(poly), rs=R.rs;
    const awOK=P.aw>=6, stOK=P.sw>=2.5&&P.sl>=5, slOK=P.slope<=17, expOK=R.n?R.cnt.exp/R.n>=P.exp/100-1e-9:true;
    LD.stats(out,[
      ['배치 대수',`${R.n}대`],['법정 대수',`${need}대 · ${R.n>=need?'충족':'부족 '+(need-R.n)+'대'}`,R.n>=need?'':'ng'],
      ['장애인 · 확장형',`${R.cnt.acc}대 (3%) · ${R.cnt.exp}대 (${R.n?Math.round(R.cnt.exp/R.n*100):0}%)`,expOK?'':'ng'],['대당 면적',(R.n?site/R.n:0).toFixed(1)+' ㎡'],
      ['차로 폭 (직각)',`${P.aw}m ${awOK?'≥ 6.0 OK':'< 6.0 NG'}`,awOK?'':'ng'],['구획',`${P.sw}×${SD()}m ${stOK?'OK':'< 2.5×5.0 NG'}`,stOK?'':'ng'],
      [P.mode?'램프':'출입구',P.mode?`${rs.lane}m ${rs.wide?'2차로':'1차로'} · ${P.slope}% ${slOK?'OK':'> 17% NG'} · 길이 ${R.en.d.toFixed(1)}m`:`${rs.lane}m ${rs.wide?'(50대↑)':''}`,slOK?'':'ng'],
      ['회전 (외측 '+P.ro+'m)',R.blocked?`막힘 ${R.blocked}곳`:`OK · 궤적에 걸려 뺀 구획 ${R.nTurnLost}`,R.blocked?'ng':''],
      ['코어',R.coresW.length?`${R.coresW.length}개 · ${P.cman?'수동':'잃은 구획 '+R.coreLoss+'대'}`:'없음'],['끊긴 차로',R.lost?R.lost+'개 (셈에서 뺌)':'없음',R.lost?'ng':''],
    ],[0,2],'도로로 지정한 변에서만 출입구를 내고 도로 모퉁이에서 5m를 띄운다(주차장법 시행규칙 제5조). 직각주차 차로 6.0m, 일반형 2.5×5.0 · 확장형 2.6×5.2 · 장애인 3.3×5.0(제3조 · 제6조). 램프는 직선 17% 이하, 1차로 3.3m · 50대 이상이면 2차로 6.0m에 양측 연석 0.3m, 도로 쪽 2m는 평탄부로 두었다. 램프가 닿는 차로에서 이어진 차로만 남기고, 차로가 만나는 곳마다 외측반경으로 바깥 벽에 붙어 도는 궤적(폭 2.8m)을 그려 걸리는 구획을 뺀다. 코어는 차로 · 램프를 피해 구획을 가장 적게 잃는 자리에 둔다. 법정 대수와 장애인 비율은 조례마다 다르며 곡선 램프 · 기계식은 넣지 않았다.');
  }
  function draw(){drawTop();drawGraph();stats();}

  // ---------- 조작
  const W2=e=>{const r=cT.getBoundingClientRect();return [(e.clientX-r.left-TT.ox)/TT.k,(e.clientY-r.top-TT.oy)/TT.k];};
  let drag=null, moved=false;
  cT.addEventListener('pointerdown',e=>{const [x,y]=W2(e);moved=false;
    const vi=poly.findIndex(p=>Math.hypot(p[0]-x,p[1]-y)*TT.k<12);
    if(vi>=0){drag={t:'v',i:vi};}
    else{const ci=R?R.coresW.findIndex(c=>inside(x,y,c.poly)):-1;
      if(ci>=0){if(!P.cman){P.cman=1;cman=R.coresW.map(c=>({...c.spec}));refresh();}drag={t:'c',i:ci,dx:x-cman[ci].x,dy:y-cman[ci].y};}
      else{let bi=-1,bd=1e9;poly.forEach((a,i)=>{const d=segD(x,y,a,poly[(i+1)%poly.length]);if(d<bd){bd=d;bi=i;}});if(bd*TT.k<12)drag={t:'e',i:bi};}}
    if(drag)cT.setPointerCapture(e.pointerId);});
  cT.addEventListener('pointermove',e=>{if(!drag||drag.t==='e')return;moved=true;const [x,y]=W2(e);
    if(drag.t==='v')poly[drag.i]=[Math.round(x*2)/2,Math.round(y*2)/2]; else {cman[drag.i].x=Math.round((x-drag.dx)*2)/2;cman[drag.i].y=Math.round((y-drag.dy)*2)/2;}
    // 드래그 중에는 지금 각도만
    const bt=searchAt(curTh,best.rs);R=finalize(bt,best.rs);drawTop();stats();});
  cT.addEventListener('pointerup',()=>{if(!drag)return;const d=drag;drag=null;
    if(d.t==='e'&&!moved){const j=roads.indexOf(d.i);if(j>=0){if(roads.length>1)roads.splice(j,1);}else roads.push(d.i);}
    search();draw();});
  cT.addEventListener('dblclick',e=>{const [x,y]=W2(e);const vi=poly.findIndex(p=>Math.hypot(p[0]-x,p[1]-y)*TT.k<12);
    if(vi>=0){if(poly.length>3){poly.splice(vi,1);roads=roads.filter(r=>r!==vi).map(r=>r>vi?r-1:r);if(!roads.length)roads=[0];}}
    else{let bi=-1,bd=1e9;poly.forEach((a,i)=>{const d=segD(x,y,a,poly[(i+1)%poly.length]);if(d<bd){bd=d;bi=i;}});
      if(bd*TT.k<14){poly.splice(bi+1,0,[Math.round(x*2)/2,Math.round(y*2)/2]);roads=roads.flatMap(r=>r===bi?[r,r+1]:[r>bi?r+1:r]);}}
    search();draw();});
  cG.addEventListener('click',e=>{if(!GB)return;const r=cG.getBoundingClientRect(),y=e.clientY-r.top;if(y>GB.gh)return;const i=Math.floor((e.clientX-r.left-GB.l)/GB.bw);
    if(i>=0&&i<best.res.length){curTh=best.res[i].th;R=finalize(best.res[i],best.rs);draw();}});
  // 자동 시연
  let dk='',dc={};app.demo={step:t=>{const k=Math.floor(t/2.6),m=[1,1,0,2,1,1][k%6],aw=[6,6,6,6,5.5,6.5][k%6],c=[1,2,1,1,0,1][k%6],ro=[6,6,6,6.5,6,7][k%6];
    const key=[m,aw,c,ro].join('/');if(key===dk)return;dk=key;P.mode=m;P.aw=aw;P.cores=c;P.ro=ro;P.cman=0;
    const ck=key+JSON.stringify([poly,roads,P]);if(dc[ck]){({best,R,curTh}=dc[ck]);}else{search();dc[ck]={best,R,curTh};}draw();},stop:()=>refresh()};
  LabIO(app,{name:'parking',poly:{get:()=>poly,set:v=>{poly=v;roads=roads.filter(r=>r<v.length);if(!roads.length)roads=[0];cman=[];P.cman=0;}},
    state:()=>({P,poly,roads,cman}),load:o=>{Object.assign(P,o.P||{});if(o.poly)poly=o.poly;if(o.roads)roads=o.roads;if(o.cman)cman=o.cman;refresh();},redraw:()=>{search();draw();},
    dxf:()=>{const E=[{layer:'SITE',pts:poly}]; if(!R||R.empty)return E; const F=R.F,G=p=>F.W(p[0],p[1]);
      R.stalls.forEach(q=>E.push({layer:q.k==='acc'?'STALL_ACC':q.k==='exp'?'STALL_EXP':'STALL',pts:rectP(q.r).map(G)}));
      R.A.forEach((a,i)=>{if(R.keep[i])E.push({layer:'AISLE',closed:false,pts:[G([a.u0,(a.v0+a.v1)/2]),G([a.u1,(a.v0+a.v1)/2])]});});
      R.C.forEach(c=>E.push({layer:'AISLE',closed:false,pts:[G([c.cx+P.aw/2,c.r[1]]),G([c.cx+P.aw/2,c.r[1]+c.r[3]])]}));
      E.push({layer:'RAMP',pts:R.en.wp}); R.coresW.forEach(c=>E.push({layer:'CORE',pts:c.poly}));
      roads.forEach(i=>E.push({layer:'ROAD_EDGE',closed:false,pts:[poly[i],poly[(i+1)%poly.length]]}));return E;}});
  addEventListener('resize',draw); search(); draw();
})();
