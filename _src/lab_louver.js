// LAB 12 — 루버 각도 · 빛
// 입면 방위 · 날짜 · 시각으로 태양 위치를 구하고, 루버(수평 날개 · 수직 핀) 단면에 햇빛을 쏘아 몇 %가 통과하는지 계산한다.
// 같은 각도로 1년(매월 21일, 15분 간격)을 돌려 여름에 막고 겨울에 들이는 정도, 정면 조망 개방도, 가장 나은 고정 각도를 찾는다.
(function(){
  const root=document.getElementById('lab-louver'); if(!root) return;
  const P={type:0,beta:20,s:.4,d:.3,fa:180,lat:37.5,mon:12,t:13,rd:7,hh:3.0};
  const DIRS=[['남',180],['남동',135],['남서',225],['동',90],['서',270],['북',0]];
  const app=root.querySelector('.app');
  app.innerHTML=`<div class="lctl"></div>
  <div class="nlv"><div class="cv sheet"><canvas class="sec"></canvas><p class="hint">단면(수평 루버) / 평면(수직 핀) · 노란 선 = 통과한 햇빛 · 날개를 위아래로 끌면 각도</p></div>
  <div class="cv sheet"><canvas class="hm"></canvas><p class="hint">월 × 시각별 들어오는 직달일사 (루버 없을 때 대비) · 칸을 누르면 그 날짜 · 시각으로</p></div></div><div class="nls"></div>`;
  const cS=app.querySelector('.sec'), cH=app.querySelector('.hm'), out=app.querySelector('.nls');
  const hm=v=>{const h=Math.floor(v),m=Math.round((v-h)*60);return h+':'+String(m).padStart(2,'0');};
  const refresh=LabUI(app.querySelector('.lctl'),[
    {g:'루버',k:'형식',opts:['수평 루버','수직 핀'],get:()=>P.type,set:v=>{P.type=v;}},
    {g:'루버',k:'각도 °',min:-60,max:75,step:1,get:()=>P.beta,set:v=>P.beta=v},
    {g:'루버',k:'간격 m',min:.1,max:1,step:.05,get:()=>P.s,set:v=>P.s=v},
    {g:'루버',k:'날개 깊이 m',min:.05,max:.8,step:.05,get:()=>P.d,set:v=>P.d=v},
    {g:'입면',k:'방위',opts:DIRS.map(d=>d[0]+' '+d[1]+'°'),get:()=>DIRS.findIndex(d=>d[1]===P.fa),set:v=>P.fa=DIRS[v][1]},
    {g:'입면',k:'실 깊이 m',min:3,max:15,step:.5,get:()=>P.rd,set:v=>P.rd=v},
    {g:'시점',k:'월',min:1,max:12,step:1,get:()=>P.mon,set:v=>P.mon=v},
    {g:'시점',k:'시각',min:5,max:20,step:.25,get:()=>P.t,set:v=>P.t=v,fmt:hm},
  ],()=>{year();draw();});

  // ---------- 태양 (진태양시)
  const rad=Math.PI/180;
  function sun(mon,t){const n=[21,52,80,111,141,172,202,233,264,294,325,355][mon-1],d=23.45*Math.sin(2*Math.PI*(284+n)/365)*rad,f=P.lat*rad,w=(t-12)*15*rad;
    const sh=Math.sin(f)*Math.sin(d)+Math.cos(f)*Math.cos(d)*Math.cos(w),h=Math.asin(sh);
    let A=Math.acos(Math.max(-1,Math.min(1,(Math.sin(d)-sh*Math.sin(f))/(Math.cos(h)*Math.cos(f)))))/rad; if(w>0)A=360-A; // 북 기준 시계방향
    let g=A-P.fa; g=((g+540)%360)-180; // 입면 법선 기준 수평각
    const on=h>0&&Math.abs(g)<90, cosi=on?Math.cos(h)*Math.cos(g*rad):0;
    const prof=on?Math.atan(Math.tan(h)/Math.cos(g*rad))/rad:0; // 단면 투영 고도 (수평 루버)
    return {h:h/rad,A,g,on,cosi,prof};}
  // 루버 단면에서의 통과율: 날개 중심이 (0, k·s), 바깥(+x) 끝이 β만큼 내려간다. 광선은 바깥 위에서 φ로 들어온다.
  function trans(phi,beta,s,d){
    const c=Math.cos(beta*rad),sn=Math.sin(beta*rad),vx=Math.cos(phi*rad),vy=Math.sin(phi*rad); let pass=0; const N=90;
    for(let i=0;i<N;i++){const yc=(i+.5)/N*s; let hit=false;
      for(let k=-6;k<=6&&!hit;k++){const ax=-d/2*c,ay=k*s+d/2*sn,bx=d/2*c,by=k*s-d/2*sn; // 날개 선분
        // 광선 (0,yc)+t(vx,vy) 와 선분 교차
        const ex=bx-ax,ey=by-ay,den=vx*ey-vy*ex; if(Math.abs(den)<1e-12)continue;
        const t=((ax-0)*ey-(ay-yc)*ex)/den, u=((ax-0)*vy-(ay-yc)*vx)/den; if(u>=0&&u<=1&&Math.abs(t)<50)hit=true;}
      if(!hit)pass++;}
    return pass/N;}
  const angOf=S=>P.type?S.g:S.prof; // 수직 핀은 평면에서 수평각(부호 포함)으로 본다
  const Tof=(S,beta)=>S.on?trans(angOf(S),beta===undefined?P.beta:beta,P.s,P.d):0;

  // ---------- 1년 계산
  let Y=null;
  function season(beta){let sI=0,sT=0,wI=0,wT=0;
    for(const m of [6,7,8,12,1,2])for(let t=5;t<=20;t+=.25){const S=sun(m,t);if(!S.on)continue;const T=trans(angOf(S),beta,P.s,P.d);
      if(m>=6&&m<=8){sI+=S.cosi;sT+=S.cosi*T;}else{wI+=S.cosi;wT+=S.cosi*T;}}
    return {sum:sI?sT/sI:0,win:wI?wT/wI:0,view:trans(0,beta,P.s,P.d)};}
  function year(){
    const grid=[];for(let m=1;m<=12;m++){const row=[];for(let t=5;t<=20-1e-9;t+=.5){const S=sun(m,t+.25);row.push({S,T:Tof(S),I:S.cosi});}grid.push(row);}
    const cur=season(P.beta);
    let best=null;for(let b=-40;b<=70;b+=5){const r=season(b);const sc=(r.win-r.sum)+.25*r.view;if(!best||sc>best.sc)best={b,sc,...r};}
    Y={grid,cur,best};
  }
  // ---------- 그리기
  let SG=null;
  function drawSec(){
    const [g,W,H]=LD.fit(cS), S=sun(P.mon,P.t), T=Tof(S), phi=P.type?Math.abs(angOf(S)):angOf(S), bsign=P.type&&angOf(S)<0?-1:1;
    const hh=P.hh, k=Math.min((W-40)/(P.rd+3.2),(H-70)/(hh+1.4)), ox=W-30-3*k, gy=H-40; // 창면 x=ox
    const X=v=>ox-v*k, Yy=v=>gy-v*k; // v: 실 안쪽 깊이(왼쪽), 높이
    // 실
    g.fillStyle='rgba(255,255,255,.03)';g.fillRect(X(P.rd),Yy(hh),P.rd*k,hh*k);
    g.strokeStyle=LD.INK;g.lineWidth=1.4;g.beginPath();g.moveTo(X(P.rd),Yy(0));g.lineTo(X(-3),Yy(0));g.moveTo(X(P.rd),Yy(hh));g.lineTo(X(0),Yy(hh));g.moveTo(X(P.rd),Yy(0));g.lineTo(X(P.rd),Yy(hh));g.stroke();
    g.fillStyle='#2a2a26';g.fillRect(X(.15),Yy(hh+.45),.3*k,.45*k); // 슬래브 끝
    g.strokeStyle='rgba(77,163,255,.6)';g.lineWidth=1;g.beginPath();g.moveTo(X(0),Yy(0));g.lineTo(X(0),Yy(hh));g.stroke(); // 유리
    LD.text(g,P.type?'평면 — 수직 핀 (위 = 실내 쪽)':'단면 — 수평 루버',12,18,{c:LD.INK,size:11});
    // 날개 (유리 밖 0.4m에 중심)
    const lx=-.25-P.d/2, n=Math.floor(hh/P.s), c=Math.cos(bsign*P.beta*rad),sn=Math.sin(bsign*P.beta*rad), blades=[];
    for(let i=0;i<=n;i++){const cy=i*P.s+(hh-n*P.s)/2;blades.push([[lx+P.d/2*c,cy+P.d/2*sn],[lx-P.d/2*c,cy-P.d/2*sn]]);}
    // 햇빛
    if(S.on&&phi>0){const vx=Math.cos(phi*rad),vy=Math.sin(phi*rad); let deep=0;
      for(let i=0;i<28;i++){const y0=(i+.5)/28*hh, x0=lx; // 루버면에서의 점
        let hit=null; blades.forEach(b=>{const ax=b[0][0],ay=b[0][1],ex=b[1][0]-ax,ey=b[1][1]-ay,dx=-vx,dy=-vy; // 광선 방향: 바깥(−x 쪽이 바깥)
          // 바깥에서 오는 광선: 시작 (x0 - 3vx, y0 + 3vy) → 실내로 (+vx, -vy)
          const sx=x0-3*vx,sy=y0+3*vy,rx=vx,ry=-vy,den=rx*ey-ry*ex;if(Math.abs(den)<1e-12)return;
          const t=((ax-sx)*ey-(ay-sy)*ex)/den,u=((ax-sx)*ry-(ay-sy)*rx)/den;if(u>=0&&u<=1&&t>0&&t<3+P.d*2/vx&&(!hit||t<hit))hit=t;});
        const sx=x0-3*vx,sy=y0+3*vy;
        const toFloor=sy/vy, tEnd=Math.min(toFloor, (P.rd-sx)/vx);
        const p0=[X(sx),Yy(sy)];
        if(hit){const p1=[X(sx+vx*hit),Yy(sy-vy*hit)];g.strokeStyle='rgba(224,161,90,.25)';g.lineWidth=.8;g.beginPath();g.moveTo(...p0);g.lineTo(...p1);g.stroke();}
        else{ if(sy-vy*(-sx/vx)>hh+.01)continue; const p1=[X(sx+vx*tEnd),Yy(sy-vy*tEnd)];g.strokeStyle='rgba(240,200,90,.85)';g.lineWidth=1;g.beginPath();g.moveTo(...p0);g.lineTo(...p1);g.stroke();
          if(tEnd===toFloor)deep=Math.max(deep,sx+vx*tEnd);}}
      if(deep>0){g.fillStyle='rgba(240,200,90,.35)';g.fillRect(X(deep),Yy(0)-3,(deep)*k,3);LD.dim(g,X(0),Yy(0),X(deep),Yy(0),`일사 깊이 ${deep.toFixed(1)}m`,18,'#e0a15a');}
      SG=deep;}
    else SG=0;
    g.strokeStyle=LD.INK;g.lineWidth=2.2;blades.forEach(b=>{g.beginPath();g.moveTo(X(b[0][0]),Yy(b[0][1]));g.lineTo(X(b[1][0]),Yy(b[1][1]));g.stroke();});
    LD.text(g,`${P.mon}월 21일 ${hm(P.t)} · 고도 ${S.h.toFixed(0)}° · ${P.type?'수평각':'단면 고도'} ${S.on?phi.toFixed(0)+'°':'—'} · 통과 ${(T*100).toFixed(0)}%`,12,34,{c:S.on?'#e0a15a':LD.DIM});
    if(!S.on)LD.text(g,S.h<=0?'해가 지평선 아래':'해가 입면 뒤쪽 — 직달일사 없음',12,50,{c:LD.DIM});
  }
  function drawHm(){
    const [g,W,H]=LD.fit(cH), l=40,r=14,t=34,b=30, cols=Y.grid[0].length, cw=(W-l-r)/cols, ch=(H-t-b)/12; SGH={l,t,cw,ch};
    let mx=0;Y.grid.forEach(row=>row.forEach(c=>mx=Math.max(mx,c.I)));
    Y.grid.forEach((row,i)=>row.forEach((c,j)=>{const v=c.I*c.T/(mx||1),v0=c.I/(mx||1);
      g.fillStyle=v0>0?`rgba(240,200,90,${.04+.9*v})`:'#1b1b18';g.fillRect(l+j*cw,t+i*ch,cw-1,ch-1);
      if(v0>0&&c.T<.02){g.strokeStyle='rgba(77,163,255,.35)';g.lineWidth=.6;g.beginPath();g.moveTo(l+j*cw+1,t+i*ch+ch-2);g.lineTo(l+j*cw+cw-2,t+i*ch+1);g.stroke();}}));
    const ci=P.mon-1,cj=Math.floor((P.t-5)/.5); g.strokeStyle=LD.RED;g.lineWidth=1.4;g.strokeRect(l+cj*cw-.5,t+ci*ch-.5,cw,ch);
    for(let i=0;i<12;i++)LD.text(g,(i+1)+'월',l-6,t+i*ch+ch/2+3,{a:'right',c:[5,6,7].includes(i)?LD.RED:[11,0,1].includes(i)?LD.BLUE:LD.DIM});
    for(let h=6;h<=20;h+=2)LD.text(g,h+'시',l+(h-5)/.5*cw,H-b+14,{a:'center'});
    LD.text(g,`여름(6–8월) ${(Y.cur.sum*100).toFixed(0)}% 들어옴 · 겨울(12–2월) ${(Y.cur.win*100).toFixed(0)}% 들어옴`,12,18,{c:LD.INK,size:11});
  }
  let SGH=null;
  function stats(){
    const S=sun(P.mon,P.t), c=Y.cur, bst=Y.best, gap=P.s-P.d*Math.abs(Math.sin(P.beta*rad));
    LD.stats(out,[
      ['지금 통과',S.on?(Tof(S)*100).toFixed(0)+'%':'직달 없음'],['일사 깊이',SG?SG.toFixed(1)+' m':'—'],
      ['여름 들어옴',(c.sum*100).toFixed(0)+'%',c.sum>.4?'ng':''],['겨울 들어옴',(c.win*100).toFixed(0)+'%'],
      ['정면 조망 개방',(c.view*100).toFixed(0)+'%',c.view<.3?'ng':''],['날개 틈 (정면)',Math.max(0,gap).toFixed(2)+' m'],
      ['추천 고정 각도',`${bst.b}° (여름 ${(bst.sum*100).toFixed(0)}% · 겨울 ${(bst.win*100).toFixed(0)}% · 조망 ${(bst.view*100).toFixed(0)}%)`],['입면',DIRS.find(d=>d[1]===P.fa)[0]+'향 · 위도 '+P.lat+'°'],
    ],[2,3,6],'태양 위치는 매월 21일 진태양시 기준 천문 공식으로 구했다. 수평 루버는 단면에 투영한 고도(프로파일 각), 수직 핀은 입면 법선과의 수평각으로 날개 사이를 지나는 광선 비율을 계산하고, 입사각 코사인으로 가중해 여름 · 겨울 평균을 냈다. 확산광 · 반사광 · 날개 두께는 넣지 않았다. 추천 각도는 (겨울 − 여름) + 0.25 × 조망이 가장 큰 고정 각도.');
  }
  function draw(){drawSec();drawHm();stats();}
  // 조작: 단면 위아래 드래그 = 각도, 히트맵 클릭 = 시점
  let dy=null;
  cS.addEventListener('pointerdown',e=>{dy=e.clientY;cS.setPointerCapture(e.pointerId);});
  cS.addEventListener('pointermove',e=>{if(dy===null)return;P.beta=Math.max(-60,Math.min(75,Math.round(P.beta+(e.clientY-dy)*.4)));dy=e.clientY;refresh();draw();});
  cS.addEventListener('pointerup',()=>{dy=null;year();draw();});
  cH.addEventListener('click',e=>{const r=cH.getBoundingClientRect(),j=Math.floor((e.clientX-r.left-SGH.l)/SGH.cw),i=Math.floor((e.clientY-r.top-SGH.t)/SGH.ch);
    if(i>=0&&i<12&&j>=0&&j<Y.grid[0].length){P.mon=i+1;P.t=5+j*.5+.25;refresh();draw();}});
  let lk='';app.demo={step:t=>{P.t=Math.round((12+6*Math.sin(t*.5))*4)/4;const b=Math.round(25+30*Math.sin(t*.13));const key=b+'/'+P.type;P.beta=b;if(key!==lk){lk=key;year();}draw();},stop:()=>refresh()};
  LabIO(app,{name:'louver',state:()=>({P}),load:o=>{Object.assign(P,o.P||{});refresh();},redraw:()=>{year();draw();}});
  addEventListener('resize',draw); year(); draw();
})();
