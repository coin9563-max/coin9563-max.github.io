// LAB 10 — 피난 · 직통계단
// 층 바닥판과 계단 · 코어를 놓으면, 0.5m 격자에서 가장 가까운 직통계단까지의 보행거리를 구한다(16방향 이웃, 장애물 우회).
//   보행거리 한도(건축법 시행령 제34조): 30m / 주요구조부 내화 · 불연 50m / 16층 이상 공동주택 40m
//   직통계단 2개소 대상(같은 조 제2항): 용도군 · 층 · 그 층 거실 바닥면적으로 판정
//   두 계단 사이: 출입구 간 가장 가까운 직선거리 ≥ 평면 최대 대각선의 1/2 (스프링클러 설치 시 1/3)
//   계단 종류(시행령 제35조): 5층 이상 · 지하 2층 이하 피난계단, 11층 이상(공동주택 16층) · 지하 3층 이하 특별피난계단
(function(){
  const root=document.getElementById('lab-egress'); if(!root) return;
  const USES=[{n:'업무 · 근생 · 기타',g:4},{n:'판매 · 학원 · 숙박 · 의료',g:2},{n:'공동주택 · 오피스텔',g:3},{n:'공연장 · 집회 · 종교',g:1}];
  const P={use:0,fl:5,tot:12,fire:1,spr:1,liv:80,ns:2};
  let poly=[[2,2],[48,2],[48,26],[2,26]];
  let ST=[{x:4,y:4,w:3,h:6},{x:40,y:18,w:3,h:6},{x:24,y:4,w:3,h:6}], OB=[{x:20,y:11,w:8,h:6,n:'EV · 샤프트'}];
  const app=root.querySelector('.app');
  app.innerHTML=`<div class="lctl"></div>
  <div class="nlv"><div class="cv sheet"><canvas class="top"></canvas><p class="hint">계단 · 코어 드래그 = 이동 · 꼭짓점 드래그 = 바닥판 · 변 더블클릭 = 점 추가</p></div>
  <div class="cv sheet"><canvas class="gr"></canvas><p class="hint">보행거리별 바닥 면적 누적 · 빨간 선 = 한도</p></div></div><div class="nls"></div>`;
  const cT=app.querySelector('.top'), cG=app.querySelector('.gr'), out=app.querySelector('.nls');
  const refresh=LabUI(app.querySelector('.lctl'),[
    {g:'건물',k:'용도',opts:USES.map(u=>u.n),get:()=>P.use,set:v=>P.use=v},
    {g:'건물',k:'검토 층',min:-3,max:40,step:1,get:()=>P.fl,set:v=>P.fl=v||1,fmt:v=>v<0?'B'+(-v):v+'F'},
    {g:'건물',k:'지상 층수',min:1,max:40,step:1,get:()=>P.tot,set:v=>P.tot=v},
    {g:'건물',k:'거실 비율 %',min:30,max:100,step:5,get:()=>P.liv,set:v=>P.liv=v},
    {g:'구조 · 설비',k:'내화 · 불연',opts:['아니오','예'],get:()=>P.fire,set:v=>P.fire=v},
    {g:'구조 · 설비',k:'스프링클러',opts:['없음','설치'],get:()=>P.spr,set:v=>P.spr=v},
    {g:'계단',k:'직통계단 수',min:1,max:3,step:1,get:()=>P.ns,set:v=>P.ns=v},
  ],()=>{calc();draw();});

  const area=p=>Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1];},0))/2;
  function inside(x,y,p){let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[d,e]=p[j];if((b>y)!==(e>y)&&x<(d-a)*(y-b)/(e-b)+a)c=!c;}return c;}
  const segD=(x,y,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);};
  const inR=(x,y,r)=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h;
  const rectD=(a,b)=>{const dx=Math.max(0,a.x-(b.x+b.w),b.x-(a.x+a.w)),dy=Math.max(0,a.y-(b.y+b.h),b.y-(a.y+a.h));return Math.hypot(dx,dy);};
  const stairs=()=>ST.slice(0,P.ns);
  function limit(){const U=USES[P.use];if(!P.fire)return {L:30,why:'기본'};if(U.g===3&&P.tot>=16)return {L:40,why:'16층 이상 공동주택 · 내화'};return {L:50,why:'주요구조부 내화 · 불연'};}
  function need2(liv){const U=USES[P.use],f=P.fl;
    if(f<0) return liv>=200?'지하층 거실 200㎡ 이상':'';
    if(U.g===1) return liv>=200?'관람 · 집회실 200㎡ 이상':'';
    if(U.g===2) return f>=2&&liv>=200?'2층 이상 · 거실 200㎡ 이상':'';
    if(U.g===3) return liv>=300?'거실 300㎡ 이상':'';
    return f>=3&&liv>=400?'3층 이상 · 거실 400㎡ 이상':'';}
  function stairType(){const ap=USES[P.use].g===3,top=P.tot,f=P.fl;
    if(f<=-3||top>=(ap?16:11))return '특별피난계단'; if(f<=-2||top>=5)return '피난계단'; return '직통계단';}

  // ---------- 보행거리 (16방향 다익스트라)
  const h=.5; let G=null;
  function calc(){
    const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]),x0=Math.min(...xs),y0=Math.min(...ys),nx=Math.ceil((Math.max(...xs)-x0)/h),ny=Math.ceil((Math.max(...ys)-y0)/h);
    const N=nx*ny, free=new Uint8Array(N), dist=new Float64Array(N).fill(Infinity), prev=new Int32Array(N).fill(-1), S=stairs();
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const x=x0+(i+.5)*h,y=y0+(j+.5)*h;
      if(inside(x,y,poly)&&!OB.some(o=>inR(x,y,o)))free[j*nx+i]=1;}
    const heap=[]; const push=(d,k)=>{heap.push([d,k]);let i=heap.length-1;while(i>0){const p=(i-1)>>1;if(heap[p][0]<=heap[i][0])break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p;}};
    const pop=()=>{const t=heap[0],l=heap.pop();if(heap.length){heap[0]=l;let i=0;while(true){const a=2*i+1,b=a+1;let m=i;if(a<heap.length&&heap[a][0]<heap[m][0])m=a;if(b<heap.length&&heap[b][0]<heap[m][0])m=b;if(m===i)break;[heap[m],heap[i]]=[heap[i],heap[m]];i=m;}}return t;};
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const k=j*nx+i;if(!free[k])continue;const x=x0+(i+.5)*h,y=y0+(j+.5)*h;if(S.some(s=>inR(x,y,s))){dist[k]=0;push(0,k);}}
    const NB=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1],[2,1],[2,-1],[-2,1],[-2,-1],[1,2],[1,-2],[-1,2],[-1,-2]];
    while(heap.length){const [d,k]=pop();if(d>dist[k])continue;const i=k%nx,j=(k/nx)|0;
      for(const [di,dj] of NB){const a=i+di,b=j+dj;if(a<0||b<0||a>=nx||b>=ny)continue;const q=b*nx+a;if(!free[q])continue;
        if(Math.abs(di)+Math.abs(dj)>=2){ // 대각 · 나이트 이동은 지나는 칸이 비어 있어야
          if(Math.abs(di)===1&&Math.abs(dj)===1){if(!free[j*nx+a]||!free[b*nx+i])continue;}
          else{const mi=i+Math.sign(di)*(Math.abs(di)>1?1:0),mj=j+Math.sign(dj)*(Math.abs(dj)>1?1:0);if(!free[mj*nx+mi]||!free[j*nx+a]||!free[b*nx+i])continue;}}
        const nd=d+Math.hypot(di,dj)*h;if(nd<dist[q]-1e-6){dist[q]=nd;prev[q]=k;push(nd,q);}}}
    let mx=0,mk=-1,cells=0,over=0,unreach=0; const {L}=limit();
    for(let k=0;k<N;k++){if(!free[k])continue;const i=k%nx,j=(k/nx)|0,x=x0+(i+.5)*h,y=y0+(j+.5)*h;if(S.some(s=>inR(x,y,s)))continue;cells++;
      if(!isFinite(dist[k])){unreach++;continue;} if(dist[k]>mx){mx=dist[k];mk=k;} if(dist[k]>L)over++;}
    const path=[];for(let k=mk;k>=0;k=prev[k])path.push([x0+(k%nx+.5)*h,y0+(((k/nx)|0)+.5)*h]);
    // 두 계단 이격
    let dia=0;poly.forEach(a=>poly.forEach(b=>{dia=Math.max(dia,Math.hypot(a[0]-b[0],a[1]-b[1]));}));
    let sep=Infinity;S.forEach((a,i)=>S.forEach((b,j)=>{if(j>i)sep=Math.min(sep,rectD(a,b));}));
    const fl=area(poly), core=OB.reduce((s,o)=>s+o.w*o.h,0)+S.reduce((s,o)=>s+o.w*o.h,0), liv=Math.max(0,(fl-core)*P.liv/100);
    G={x0,y0,nx,ny,dist,free,mx,path,cells,over,unreach,dia,sep,fl,liv,L};
  }
  // ---------- 그리기
  let T=null;
  function drawTop(){
    const [g,W,H]=LD.fit(cT), xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]),x0=Math.min(...xs)-3,y0=Math.min(...ys)-3,w=Math.max(...xs)-x0+3,hh=Math.max(...ys)-y0+3;
    const k=Math.min(W/w,(H-40)/hh); T={k,ox:(W-w*k)/2-x0*k,oy:(H-40-hh*k)/2-y0*k+14}; const M=p=>[T.ox+p[0]*k,T.oy+p[1]*k];
    const L=G.L;
    for(let j=0;j<G.ny;j++)for(let i=0;i<G.nx;i++){const q=j*G.nx+i;if(!G.free[q])continue;const d=G.dist[q];let c;
      if(!isFinite(d))c='rgba(255,107,74,.65)';else{const r=d/L;c=r>1?`rgba(255,107,74,${.35+Math.min(.4,(r-1)*2)})`:`rgba(${Math.round(80+150*r)},${Math.round(170+40*(1-r))},${Math.round(120-60*r)},${.12+.28*r})`;}
      g.fillStyle=c;const p=M([G.x0+i*h,G.y0+j*h]);g.fillRect(p[0],p[1],h*k+.4,h*k+.4);}
    // 등거리선 10m
    g.fillStyle=LD.DIM;g.font='9px '+LD.MONO;
    for(let j=1;j<G.ny-1;j+=1)for(let i=1;i<G.nx-1;i++){const q=j*G.nx+i,d=G.dist[q];if(!isFinite(d))continue;const r=G.dist[q+1];if(isFinite(r)&&Math.floor(d/10)!==Math.floor(r/10)){const p=M([G.x0+(i+1)*h,G.y0+j*h]);g.fillStyle='rgba(230,227,218,.55)';g.fillRect(p[0]-.5,p[1],1,h*k);}
      const b=G.dist[q+G.nx];if(isFinite(b)&&Math.floor(d/10)!==Math.floor(b/10)){const p=M([G.x0+i*h,G.y0+(j+1)*h]);g.fillStyle='rgba(230,227,218,.55)';g.fillRect(p[0],p[1]-.5,h*k,1);}}
    LD.path(g,poly.map(M));g.strokeStyle=LD.INK;g.lineWidth=1.6;g.stroke();
    OB.forEach(o=>{const q=[[o.x,o.y],[o.x+o.w,o.y],[o.x+o.w,o.y+o.h],[o.x,o.y+o.h]].map(M);LD.path(g,q);g.fillStyle='#2a2a26';g.fill();g.strokeStyle=LD.DIM;g.lineWidth=1;g.stroke();
      g.beginPath();g.moveTo(q[0][0],q[0][1]);g.lineTo(q[2][0],q[2][1]);g.moveTo(q[1][0],q[1][1]);g.lineTo(q[3][0],q[3][1]);g.stroke();LD.text(g,o.n,(q[0][0]+q[2][0])/2,q[2][1]+12,{a:'center'});});
    stairs().forEach((s,i)=>{const q=[[s.x,s.y],[s.x+s.w,s.y],[s.x+s.w,s.y+s.h],[s.x,s.y+s.h]].map(M);LD.path(g,q);g.fillStyle=LD.BG;g.fill();g.strokeStyle=LD.BLUE;g.lineWidth=1.6;g.stroke();
      g.lineWidth=.6;const n=Math.round(s.h/.28/2);for(let t=1;t<n;t++){const y=q[0][1]+(q[3][1]-q[0][1])*t/n;g.beginPath();g.moveTo(q[0][0],y);g.lineTo(q[1][0],y);g.stroke();}
      LD.text(g,'S'+(i+1),(q[0][0]+q[1][0])/2,q[0][1]-4,{a:'center',c:LD.BLUE,w:600});});
    // 가장 먼 점까지 경로
    if(G.path.length>1){LD.path(g,G.path.map(M),false);g.strokeStyle=G.mx>L?LD.RED:LD.INK;g.lineWidth=1.4;g.setLineDash([5,3]);g.stroke();g.setLineDash([]);
      const p=M(G.path[0]);g.beginPath();g.arc(p[0],p[1],4,0,7);g.fillStyle=G.mx>L?LD.RED:LD.INK;g.fill();LD.text(g,G.mx.toFixed(1)+'m',p[0]+7,p[1]-6,{c:G.mx>L?LD.RED:LD.INK,size:11,w:600});}
    // 두 계단 이격
    const S=stairs(); if(S.length>=2){let bi=0,bj=1,bd=1e9;S.forEach((a,i)=>S.forEach((b,j)=>{if(j>i){const d=rectD(a,b);if(d<bd){bd=d;bi=i;bj=j;}}}));
      const a=S[bi],b=S[bj],ca=M([a.x+a.w/2,a.y+a.h/2]),cb=M([b.x+b.w/2,b.y+b.h/2]),need=G.dia*(P.spr?1/3:1/2);
      g.strokeStyle=G.sep>=need?'rgba(77,163,255,.7)':LD.RED;g.lineWidth=.8;g.setLineDash([2,3]);g.beginPath();g.moveTo(ca[0],ca[1]);g.lineTo(cb[0],cb[1]);g.stroke();g.setLineDash([]);}
    poly.forEach(p=>{g.beginPath();g.arc(T.ox+p[0]*k,T.oy+p[1]*k,5,0,7);g.fillStyle=LD.BG;g.fill();g.strokeStyle=LD.BLUE;g.lineWidth=2;g.stroke();});
    LD.text(g,`${P.fl<0?'B'+(-P.fl):P.fl+'F'} · 최대 보행거리 ${G.mx.toFixed(1)}m / 한도 ${L}m`,12,18,{c:G.mx>L?LD.RED:LD.INK,size:11});
    LD.text(g,'초록 → 노랑 = 한도에 가까움 · 빨강 = 초과 · 흰 선 = 10m 간격',12,H-8);
  }
  function drawGraph(){
    const [g,W,H]=LD.fit(cG), L=G.L, mx=Math.max(L*1.3,G.mx*1.05), l=44,r=14,t=34,b=30;
    const X=v=>l+(W-l-r)*v/mx, Y=v=>H-b-(H-t-b)*v;
    g.strokeStyle=LD.FAINT;g.lineWidth=.6;for(let i=0;i<=4;i++){const y=Y(i/4);g.beginPath();g.moveTo(l,y);g.lineTo(W-r,y);g.stroke();LD.text(g,i*25+'%',l-6,y+3,{a:'right'});}
    for(let v=0;v<=mx;v+=10){LD.text(g,v+'m',X(v),H-b+14,{a:'center'});}
    const ds=[];for(let q=0;q<G.dist.length;q++)if(G.free[q]&&isFinite(G.dist[q])&&G.dist[q]>0)ds.push(G.dist[q]);ds.sort((a,b)=>a-b);
    g.beginPath();ds.forEach((d,i)=>{const p=[X(d),Y((i+1)/ds.length)];i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]);});g.strokeStyle=LD.INK;g.lineWidth=1.4;g.stroke();
    g.lineTo(X(ds[ds.length-1]||0),Y(0));g.lineTo(X(0),Y(0));g.closePath();g.fillStyle='rgba(230,227,218,.06)';g.fill();
    g.strokeStyle=LD.RED;g.lineWidth=1;g.beginPath();g.moveTo(X(L),t);g.lineTo(X(L),H-b);g.stroke();LD.text(g,`한도 ${L}m`,X(L)+4,t+10,{c:LD.RED});
    const share=G.cells?G.over/G.cells*100:0;
    LD.text(g,`한도 초과 바닥 ${share.toFixed(1)}% · 중앙값 ${(ds[ds.length>>1]||0).toFixed(1)}m`,12,18,{c:LD.INK,size:11});
  }
  function stats(){
    const L=limit(), n2=need2(G.liv), S=stairs(), need=G.dia*(P.spr?1/3:1/2), sepOK=S.length<2||G.sep>=need, distOK=G.mx<=L.L&&!G.unreach;
    LD.stats(out,[
      ['최대 보행거리',`${G.mx.toFixed(1)} m ${G.mx<=L.L?'≤':'>'} ${L.L} m`+(G.unreach?' · 닿지 않는 곳 있음':''),distOK?'':'ng'],['한도 근거',L.why],
      ['거실 바닥면적',`${Math.round(G.liv)} ㎡ (바닥 ${Math.round(G.fl)} ㎡)`],['직통계단 2개소',n2?`대상 · ${n2}`+(S.length<2?' → 부족':''):'대상 아님',n2&&S.length<2?'ng':''],
      ['두 계단 이격',S.length<2?'—':`${G.sep.toFixed(1)} m / 필요 ${need.toFixed(1)} m (대각선 ${G.dia.toFixed(1)}의 ${P.spr?'1/3':'1/2'})`,sepOK?'':'ng'],
      ['계단 종류',stairType()],['닿지 않는 바닥',G.unreach?Math.round(G.unreach*h*h)+' ㎡':'없음',G.unreach?'ng':''],['한도 초과 바닥',Math.round(G.over*h*h)+' ㎡',G.over?'ng':''],
    ],[0,3],'보행거리는 0.5m 격자에서 코어 · 샤프트를 돌아가는 최단 경로(16방향)로, 실이 칸막이된 실제 평면에서는 더 길어진다. 한도는 건축법 시행령 제34조(30m, 주요구조부 내화 · 불연 50m, 16층 이상 공동주택 40m), 2개소 대상은 같은 조 제2항을 용도군별로 단순화했다. 두 계단은 출입구 사이 가장 가까운 거리가 평면 최대 대각선의 1/2(스프링클러 설치 시 1/3) 이상이어야 하며, 여기서는 계단실 사이 거리로 본다. 계단 종류는 시행령 제35조.');
  }
  function draw(){drawTop();drawGraph();stats();}

  // ---------- 조작
  const W2=e=>{const r=cT.getBoundingClientRect();return [(e.clientX-r.left-T.ox)/T.k,(e.clientY-r.top-T.oy)/T.k];};
  let drag=null;
  cT.addEventListener('pointerdown',e=>{const [x,y]=W2(e);const vi=poly.findIndex(p=>Math.hypot(p[0]-x,p[1]-y)*T.k<12);
    if(vi>=0)drag={t:'v',i:vi};else{const si=stairs().findIndex(s=>inR(x,y,s));if(si>=0)drag={t:'s',o:ST[si],dx:x-ST[si].x,dy:y-ST[si].y};
      else{const oi=OB.findIndex(o=>inR(x,y,o));if(oi>=0)drag={t:'s',o:OB[oi],dx:x-OB[oi].x,dy:y-OB[oi].y};}}
    if(drag)cT.setPointerCapture(e.pointerId);});
  cT.addEventListener('pointermove',e=>{if(!drag)return;const [x,y]=W2(e);
    if(drag.t==='v')poly[drag.i]=[Math.round(x*2)/2,Math.round(y*2)/2];else{drag.o.x=Math.round((x-drag.dx)*2)/2;drag.o.y=Math.round((y-drag.dy)*2)/2;}calc();draw();});
  cT.addEventListener('pointerup',()=>drag=null);
  cT.addEventListener('dblclick',e=>{const [x,y]=W2(e);const vi=poly.findIndex(p=>Math.hypot(p[0]-x,p[1]-y)*T.k<12);
    if(vi>=0){if(poly.length>3)poly.splice(vi,1);}else{let bi=-1,bd=1e9;poly.forEach((a,i)=>{const d=segD(x,y,a,poly[(i+1)%poly.length]);if(d<bd){bd=d;bi=i;}});if(bd*T.k<14)poly.splice(bi+1,0,[Math.round(x*2)/2,Math.round(y*2)/2]);}calc();draw();});
  // 자동 시연: 두 번째 계단이 평면을 돌아다닌다
  app.demo={step:t=>{const s=ST[1];s.x=Math.round((25+18*Math.cos(t*.35))*2)/2;s.y=Math.round((13+8*Math.sin(t*.35))*2)/2;P.fire=Math.floor(t/9)%2?0:1;calc();draw();},stop:()=>refresh()};
  LabIO(app,{name:'egress',poly:{get:()=>poly,set:v=>poly=v},state:()=>({P,poly,ST,OB}),load:o=>{Object.assign(P,o.P||{});if(o.poly)poly=o.poly;if(o.ST)ST=o.ST;if(o.OB)OB=o.OB;refresh();},redraw:()=>{calc();draw();},
    dxf:()=>{const E=[{layer:'FLOOR',pts:poly}],R=o=>[[o.x,o.y],[o.x+o.w,o.y],[o.x+o.w,o.y+o.h],[o.x,o.y+o.h]];stairs().forEach(s=>E.push({layer:'STAIR',pts:R(s)}));OB.forEach(o=>E.push({layer:'CORE',pts:R(o)}));
      if(G.path.length>1)E.push({layer:'WORST_PATH',closed:false,pts:G.path});return E;}});
  addEventListener('resize',draw); calc(); draw();
})();
