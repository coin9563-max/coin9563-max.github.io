// LAB 11 — 면적표 → 용적률 산정
// 층별 바닥면적을 쌓고, 바닥면적 산정에서 빠지는 것(필로티 · 발코니 1.5m · 계단탑 · 공동주택 지상 기계실 등)과
// 용적률 산정에서 빠지는 것(지하층 · 지상 부속 주차)을 걸러 실제 용적률과 남은 연면적을 낸다 (건축법 시행령 제119조).
(function(){
  const root=document.getElementById('lab-far'); if(!root) return;
  const P={use:0,site:1200,far:250,bcr:60,bn:2,bA:1000,g1:520,pil:60,F:6,typ:420,gp:0,balD:1.5,balL:36,mech:0,roof:50};
  const app=root.querySelector('.app');
  app.innerHTML=`<div class="lctl"></div>
  <div class="nlv"><div class="cv sheet"><canvas class="sec"></canvas><p class="hint">층별 바닥면적 · 빗금 = 산정에서 빠지는 부분</p></div>
  <div class="cv sheet"><canvas class="wf"></canvas><p class="hint">총 바닥면적 → 빠지는 면적 → 용적률 산정 연면적</p></div></div><div class="nls"></div>`;
  const cS=app.querySelector('.sec'), cW=app.querySelector('.wf'), out=app.querySelector('.nls');
  const refresh=LabUI(app.querySelector('.lctl'),[
    {g:'대지',k:'용도',opts:['공동주택','업무 · 근생'],get:()=>P.use,set:v=>P.use=v},
    {g:'대지',k:'대지면적 ㎡',min:300,max:5000,step:10,get:()=>P.site,set:v=>P.site=v},
    {g:'대지',k:'용적률 %',min:100,max:1000,step:10,get:()=>P.far,set:v=>P.far=v},
    {g:'대지',k:'건폐율 %',min:20,max:80,step:5,get:()=>P.bcr,set:v=>P.bcr=v},
    {g:'지하',k:'지하 층수',min:0,max:6,step:1,get:()=>P.bn,set:v=>P.bn=v},
    {g:'지하',k:'지하층 면적 ㎡',min:100,max:5000,step:10,get:()=>P.bA,set:v=>P.bA=v},
    {g:'지상',k:'1층 면적 ㎡',min:100,max:3000,step:10,get:()=>P.g1,set:v=>P.g1=v},
    {g:'지상',k:'1층 필로티 %',min:0,max:100,step:5,get:()=>P.pil,set:v=>P.pil=v},
    {g:'지상',k:'2층 이상 층수',min:1,max:40,step:1,get:()=>P.F,set:v=>P.F=v},
    {g:'지상',k:'기준층 면적 ㎡',min:100,max:3000,step:10,get:()=>P.typ,set:v=>P.typ=v},
    {g:'지상',k:'지상 주차층',min:0,max:6,step:1,get:()=>P.gp,set:v=>P.gp=v},
    {g:'지상',k:'옥탑 면적 ㎡',min:0,max:300,step:5,get:()=>P.roof,set:v=>P.roof=v},
    {g:'공동주택',k:'발코니 깊이 m',min:0,max:2.5,step:.1,get:()=>P.balD,set:v=>P.balD=v},
    {g:'공동주택',k:'층당 발코니 길이 m',min:0,max:120,step:2,get:()=>P.balL,set:v=>P.balL=v},
    {g:'공동주택',k:'지상 기계 · 전기실 ㎡',min:0,max:300,step:5,get:()=>P.mech,set:v=>P.mech=v},
  ],()=>{calc();draw();});

  let R=null;
  function calc(){
    const apt=P.use===0, floors=[];
    for(let i=P.bn;i>=1;i--) floors.push({n:'B'+i,A:P.bA,parts:[{k:'지하층',a:P.bA,t:'far'}]});
    // 1층: 필로티(주차 · 통행 · 공동주택)는 바닥면적에서 제외
    const pa=P.g1*P.pil/100, m1=apt?Math.min(P.mech,P.g1-pa):0;
    floors.push({n:'1F',A:P.g1,parts:[{k:'필로티',a:pa,t:'floor'},{k:'기계 · 전기실',a:m1,t:'floor'}]});
    for(let i=2;i<=P.F+1;i++){const park=i-1<=P.gp, bal=apt&&!park?P.balL*Math.min(P.balD,1.5):0, balOver=apt&&!park?P.balL*Math.max(0,P.balD-1.5):0;
      floors.push({n:i+'F',A:P.typ+balOver,parts:park?[{k:'지상 주차',a:P.typ,t:'far'}]:[{k:'발코니 1.5m',a:bal,t:'floor',out:true}],balOver});}
    const foot=Math.max(P.g1,P.typ), roofFree=P.roof<=foot/8;
    floors.push({n:'옥탑',A:P.roof,roof:true,parts:[{k:roofFree?'계단 · 승강기탑':'옥탑 (1/8 초과)',a:roofFree?P.roof:0,t:'floor'}]});
    let total=0,exFloor=0,exFar=0; const by={};
    floors.forEach(f=>{const inF=f.parts.filter(p=>p.t==='floor').reduce((s,p)=>s+p.a,0);
      const gross=f.A+f.parts.filter(p=>p.out).reduce((s,p)=>s+p.a,0), fa=gross-inF; total+=fa; exFloor+=inF;
      f.parts.forEach(p=>{by[p.k]=(by[p.k]||0)+p.a;if(p.t==='far')exFar+=p.a;});
      f.floorA=fa;});
    const farA=total-exFar, legal=P.site*P.far/100, farPct=farA/P.site*100, rem=legal-farA, bcrA=foot, bcrPct=bcrA/P.site*100;
    const addF=rem>0?Math.floor(rem/P.typ):-Math.ceil(-rem/P.typ);
    const storeys=P.F+1+(roofFree?0:1);
    R={floors,total,exFloor,exFar,farA,legal,farPct,rem,bcrA,bcrPct,addF,by,roofFree,storeys,foot};
  }
  function drawSec(){
    const [g,W,H]=LD.fit(cS), fl=R.floors, n=fl.length, mxA=Math.max(...fl.map(f=>f.A+(f.parts.find(p=>p.out)?f.parts.find(p=>p.out).a:0)),1);
    const t=30,b=28, rh=Math.min(26,(H-t-b)/n), sc=(W*.5)/mxA;
    const gl=t+(fl.filter(f=>!f.n.startsWith('B')).length)*rh; // 지면선 y
    fl.slice().reverse().forEach((f,i)=>{ // 위에서부터
      const y=t+i*rh, w=f.A*sc, x=46;
      let off=0,lo=0; g.strokeStyle=LD.INK;g.lineWidth=.8;
      g.fillStyle=f.n.startsWith('B')?'rgba(77,163,255,.10)':'rgba(230,227,218,.10)';g.fillRect(x,y+2,w,rh-4);g.strokeRect(x,y+2,w,rh-4);
      f.parts.forEach(p=>{if(!p.a)return;const pw=p.a*sc;let px;
        if(p.out){px=x+w;off=pw;}else{px=x+lo;lo+=pw;} // 발코니는 바깥에 붙인다
        g.save();g.beginPath();g.rect(px,y+2,pw,rh-4);g.clip();g.fillStyle=p.t==='far'?'rgba(77,163,255,.18)':'rgba(255,107,74,.14)';g.fillRect(px,y+2,pw,rh-4);
        g.strokeStyle=p.t==='far'?'rgba(77,163,255,.7)':'rgba(255,107,74,.7)';g.lineWidth=.6;for(let s=-rh;s<pw;s+=5){g.beginPath();g.moveTo(px+s,y+rh);g.lineTo(px+s+rh,y);g.stroke();}g.restore();
        g.strokeStyle=p.t==='far'?LD.BLUE:LD.RED;g.lineWidth=.8;g.strokeRect(px,y+2,pw,rh-4);});
      LD.text(g,f.n,x-8,y+rh/2+3,{a:'right',c:LD.INK});
      const lab=f.parts.filter(p=>p.a).map(p=>p.k).join(' · ');
      LD.text(g,Math.round(f.A)+'㎡'+(lab?'  '+lab:''),x+w+off+6,y+rh/2+3,{c:LD.DIM,size:9});});
    g.strokeStyle=LD.DIM;g.lineWidth=1.2;g.beginPath();g.moveTo(20,gl);g.lineTo(W-20,gl);g.stroke();LD.text(g,'GL',22,gl-4);
    LD.text(g,`지상 ${R.storeys}층 · 지하 ${P.bn}층 · 건축면적 ${Math.round(R.foot)}㎡`,12,18,{c:LD.INK,size:11});
    LD.text(g,'▨ 바닥면적 제외   ▨ 용적률 산정 제외',12,H-8); g.fillStyle=LD.RED;g.fillRect(12,H-16,7,7);g.fillStyle=LD.BLUE;g.fillRect(106,H-16,7,7);
  }
  function drawWf(){
    const [g,W,H]=LD.fit(cW), bars=[]; let run=R.total+R.exFloor;
    bars.push({n:'총 바닥면적',a:run,k:'tot',y0:0,y1:run});
    Object.entries(R.by).forEach(([k,a])=>{if(!a||k==='지하층'||k==='지상 주차')return;bars.push({n:k,a:-a,k:'floor',y0:run,y1:run-a});run-=a;});
    bars.push({n:'연면적',a:R.total,k:'sum',y0:0,y1:R.total}); run=R.total;
    ['지하층','지상 주차'].forEach(k=>{const a=R.by[k];if(!a)return;bars.push({n:k,a:-a,k:'far',y0:run,y1:run-a});run-=a;});
    bars.push({n:'용적률 산정',a:R.farA,k:'res',y0:0,y1:R.farA});
    const mx=Math.max(R.total+R.exFloor,R.legal)*1.08, l=50,r=14,t=34,b=58, bw=(W-l-r)/bars.length, Y=v=>H-b-(H-t-b)*v/mx;
    g.strokeStyle=LD.FAINT;g.lineWidth=.6;for(let i=0;i<=4;i++){const v=mx*i/4,y=Y(v);g.beginPath();g.moveTo(l,y);g.lineTo(W-r,y);g.stroke();LD.text(g,Math.round(v/100)*100+'',l-6,y+3,{a:'right'});}
    bars.forEach((B,i)=>{const x=l+i*bw+4,w=bw-8,ya=Y(Math.max(B.y0,B.y1)),yb=Y(Math.min(B.y0,B.y1));
      g.fillStyle=B.k==='tot'||B.k==='sum'?'#55554e':B.k==='res'?(R.rem>=0?LD.GREEN:LD.RED):B.k==='far'?'rgba(77,163,255,.55)':'rgba(255,107,74,.55)';g.fillRect(x,ya,w,Math.max(1,yb-ya));
      g.save();g.translate(x+w/2,H-b+8);g.rotate(-.5);LD.text(g,B.n,0,0,{a:'right',size:9});g.restore();
      LD.text(g,(B.a<0?'−':'')+Math.round(Math.abs(B.a)),x+w/2,ya-4,{a:'center',size:9,c:LD.INK});});
    g.strokeStyle=LD.RED;g.setLineDash([5,4]);g.lineWidth=1;g.beginPath();g.moveTo(l,Y(R.legal));g.lineTo(W-r,Y(R.legal));g.stroke();g.setLineDash([]);
    LD.text(g,`법정 연면적 ${Math.round(R.legal)}㎡ (${P.far}%)`,W-r,Y(R.legal)-5,{a:'right',c:LD.RED});
    LD.text(g,`용적률 ${R.farPct.toFixed(1)}% / ${P.far}% · ${R.rem>=0?'남은 '+Math.round(R.rem)+'㎡':'초과 '+Math.round(-R.rem)+'㎡'}`,12,18,{c:R.rem>=0?LD.INK:LD.RED,size:11});
  }
  function stats(){
    const ok=R.rem>=0, bok=R.bcrPct<=P.bcr;
    LD.stats(out,[
      ['연면적 (바닥면적 합)',Math.round(R.total).toLocaleString()+' ㎡'],['용적률 산정 연면적',Math.round(R.farA).toLocaleString()+' ㎡'],
      ['용적률',`${R.farPct.toFixed(1)}% / ${P.far}%`,ok?'':'ng'],[ok?'남은 연면적':'초과 연면적',`${Math.round(Math.abs(R.rem)).toLocaleString()} ㎡ · 기준층 ${ok?R.addF+'개 층 더':(-R.addF)+'개 층 줄여야'}`,ok?'':'ng'],
      ['건폐율 (최대 층 기준)',`${R.bcrPct.toFixed(1)}% / ${P.bcr}%`,bok?'':'ng'],['바닥면적 제외',Math.round(R.exFloor).toLocaleString()+' ㎡'],
      ['용적률 산정 제외',Math.round(R.exFar).toLocaleString()+' ㎡'],['옥탑',R.roofFree?'건축면적 1/8 이하 · 층수 · 바닥면적 제외':'1/8 초과 · 한 층으로 산입',R.roofFree?'':'ng'],
    ],[1,2],'바닥면적 제외(건축법 시행령 제119조 제1항 제3호): 1층 필로티(주차 · 통행 · 공동주택), 노대(발코니)는 외벽에서 1.5m까지, 승강기탑 · 계단탑, 공동주택 지상 기계실 · 전기실 등. 용적률 산정 제외(같은 항 제4호): 지하층, 지상층의 부속 주차장, 피난안전구역 등. 옥탑은 수평투영면적이 건축면적의 1/8 이하일 때 층수에서 빠진다. 건폐율은 가장 큰 층 면적을 건축면적으로 본 근사이며, 조례별 완화 · 인센티브는 넣지 않았다.');
  }
  function draw(){drawSec();drawWf();stats();}
  app.demo={step:t=>{P.pil=Math.round((50+50*Math.sin(t*.4))/5)*5;P.F=Math.round(8+3*Math.sin(t*.23));P.balD=Math.round((1.4+.6*Math.sin(t*.31))*10)/10;P.gp=Math.floor(t/7)%2;calc();draw();},stop:()=>refresh()};
  LabIO(app,{name:'far-table',state:()=>({P}),load:o=>{Object.assign(P,o.P||{});refresh();},redraw:()=>{calc();draw();}});
  addEventListener('resize',draw); calc(); draw();
})();
