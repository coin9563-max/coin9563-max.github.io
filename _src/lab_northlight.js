// LAB 02 — 법정 최대 매스 (정북 일조사선 · 건축선 · 인접대지 띄움 · 건폐율 · 용적률)
// 대지 꼭짓점을 끌고 도로 변을 지정하면, 층마다 허용 바닥판을 다각형으로 계산해 법적으로 가능한 최대 매스를 쌓는다.
//   정북 일조사선(건축법 시행령 제86조, 전용 · 일반주거지역): 높이 10m 이하 1.5m / 10m 초과 높이의 1/2
//   정북 쪽이 도로면 도로 반대편 경계선을 기준으로 본다.
//   층 f의 허용 영역 = (대지를 도로 변 건축선 후퇴 · 인접대지 띄움만큼 줄인 것) ∩ (기준선을 정남으로 r만큼 민 것)
//   건폐율: 1층 영역을 북쪽부터 잘라 맞추고, 용적률: 아래층부터 쌓되 마지막 층은 북쪽을 잘라 남은 연면적을 다 쓴다.
(function(){
  const root=document.getElementById('lab-northlight'); if(!root) return;
  const ZONES=[{n:'제1종 전용주거',bcr:50,far:100,nl:1},{n:'제2종 전용주거',bcr:50,far:150,nl:1},{n:'제1종 일반주거',bcr:60,far:200,nl:1},
    {n:'제2종 일반주거',bcr:60,far:250,nl:1},{n:'제3종 일반주거',bcr:50,far:300,nl:1},{n:'준주거',bcr:70,far:500,nl:0},{n:'일반상업',bcr:80,far:1300,nl:0}];
  const P={zone:3, fh:3.3, maxF:15, maxH:0, bcr:60, far:250, sr:1.0, sa:1.0, rw:6, nang:0, yaw:-0.62};
  let poly=[[3,8],[31,2],[36,26],[8,31]], roads=[2];
  const app=root.querySelector('.app');
  app.innerHTML=`<div class="lctl"></div>
  <div class="nlv"><div class="cv sheet"><canvas class="top"></canvas><p class="hint">꼭짓점 드래그 · 변 클릭 = 도로 지정/해제 · 변 더블클릭 = 점 추가 · 점 더블클릭 = 삭제</p></div>
  <div class="cv sheet"><canvas class="iso"></canvas><p class="hint">드래그 = 회전</p></div></div>
  <div class="nls"></div>`;
  const cT=app.querySelector('.top'), cI=app.querySelector('.iso'), out=app.querySelector('.nls');
  const refresh=LabUI(app.querySelector('.lctl'),[
    {g:'용도지역',k:'지역',opts:ZONES.map(z=>z.n),get:()=>P.zone,set:v=>{P.zone=v;P.bcr=ZONES[v].bcr;P.far=ZONES[v].far;setTimeout(refresh,0);}},
    {g:'용도지역',k:'건폐율 %',min:20,max:80,step:5,get:()=>P.bcr,set:v=>P.bcr=v},
    {g:'용도지역',k:'용적률 %',min:50,max:1300,step:10,get:()=>P.far,set:v=>P.far=v},
    {g:'띄움',k:'건축선 후퇴 m',min:0,max:6,step:.5,get:()=>P.sr,set:v=>P.sr=v},
    {g:'띄움',k:'인접대지 m',min:0,max:6,step:.5,get:()=>P.sa,set:v=>P.sa=v},
    {g:'띄움',k:'도로 폭 m',min:4,max:20,step:1,get:()=>P.rw,set:v=>P.rw=v},
    {g:'띄움',k:'정북 방위 °',min:-45,max:45,step:1,get:()=>P.nang,set:v=>P.nang=v},
    {g:'건물',k:'층고 m',min:2.8,max:4.5,step:.1,get:()=>P.fh,set:v=>P.fh=v},
    {g:'건물',k:'최고 층수',min:3,max:40,step:1,get:()=>P.maxF,set:v=>P.maxF=v},
    {g:'건물',k:'높이 제한 m',min:0,max:120,step:1,get:()=>P.maxH,set:v=>P.maxH=v,fmt:v=>v?v:'없음'},
  ],draw);

  // ---------- 다각형 연산
  const area=p=>p.length<3?0:Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1];},0))/2;
  const sgn=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1];},0)>0?1:-1;
  function clipHalf(sub,a,b,off,s){ // 변 a→b의 안쪽 반평면, off만큼 더 안으로
    const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1;
    const nx=-dy/L*s, ny=dx/L*s;
    const f=p=>(p[0]-a[0])*nx+(p[1]-a[1])*ny-off, out=[];
    for(let i=0;i<sub.length;i++){const P1=sub[i],P2=sub[(i+1)%sub.length],f1=f(P1),f2=f(P2);
      if(f1>=0) out.push(P1); if((f1>=0)!==(f2>=0)){const t=f1/(f1-f2); out.push([P1[0]+t*(P2[0]-P1[0]),P1[1]+t*(P2[1]-P1[1])]);}}
    return out;
  }
  function clipPoly(sub,clip,off){const s=sgn(clip);for(let i=0;i<clip.length&&sub.length;i++) sub=clipHalf(sub,clip[i],clip[(i+1)%clip.length],typeof off==='number'?off:off[i],s); return sub;}
  const NV=()=>{const a=P.nang*Math.PI/180;return [Math.sin(a),-Math.cos(a)];}; // 정북 방향 (화면 위 = 북)
  function clipN(sub,c){const N=NV(),out=[];for(let i=0;i<sub.length;i++){const a=sub[i],b=sub[(i+1)%sub.length],fa=c-(a[0]*N[0]+a[1]*N[1]),fb=c-(b[0]*N[0]+b[1]*N[1]);
    if(fa>=0)out.push(a); if((fa>=0)!==(fb>=0)){const t=fa/(fa-fb);out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);}} return out;}
  function cutTo(pl,target){ // 북쪽부터 잘라 면적을 target에 맞춘다
    if(area(pl)<=target) return {p:pl,c:null}; const N=NV(),d=pl.map(p=>p[0]*N[0]+p[1]*N[1]);let lo=Math.min(...d),hi=Math.max(...d);
    for(let i=0;i<40;i++){const m=(lo+hi)/2; if(area(clipN(pl,m))>target) hi=m; else lo=m;} return {p:clipN(pl,lo),c:lo};}
  const req=h=>h<=10?1.5:h/2;
  const isN=i=>{const a=poly[i],b=poly[(i+1)%poly.length],s=sgn(poly),dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1,N=NV();return (dy/L*s)*N[0]+(-dx/L*s)*N[1]>.2;}; // 바깥 법선이 북쪽을 향하는 변
  function refPoly(){ // 정북 쪽 도로 변은 도로 폭만큼 밖으로 (도로 반대편 경계선)
    const s=sgn(poly),n=poly.length, L=poly.map((a,i)=>{const b=poly[(i+1)%n],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,o=roads.includes(i)&&isN(i)?P.rw:0;
      const nx=dy/l*s,ny=-dx/l*s;return {a:[a[0]+nx*o,a[1]+ny*o],d:[dx,dy]};});
    return L.map((l,i)=>{const m=L[(i-1+n)%n],den=m.d[0]*l.d[1]-m.d[1]*l.d[0];if(Math.abs(den)<1e-9)return l.a.slice();
      const t=((l.a[0]-m.a[0])*l.d[1]-(l.a[1]-m.a[1])*l.d[0])/den;return [m.a[0]+m.d[0]*t,m.a[1]+m.d[1]*t];});
  }
  const offs=()=>poly.map((_,i)=>roads.includes(i)?P.sr:P.sa);
  function plate(f){ // f층 윗면 높이(f*fh)에서의 허용 바닥판
    const base=clipPoly(poly.map(p=>p.slice()),poly,offs()); if(!ZONES[P.zone].nl) return base;
    const r=req(f*P.fh),N=NV(),sh=refPoly().map(p=>[p[0]-N[0]*r,p[1]-N[1]*r]);
    return clipPoly(base,sh,0);
  }

  // ---------- 계산
  function compute(){
    const site=area(poly), legalFoot=site*P.bcr/100, legalGFA=site*P.far/100, env=[];
    for(let f=1;f<=P.maxF;f++){if(P.maxH&&f*P.fh>P.maxH+1e-9)break;const pl=plate(f); if(area(pl)<4) break; env.push(pl);}
    const envGFA=env.reduce((s,p)=>s+area(p),0), topF=env.length;
    // 건폐율: 1층 영역의 북쪽을 잘라 법정 건축면적에 맞춘다 (북쪽이 사선에 가장 불리하므로)
    const fc=cutTo(env[0]||[],legalFoot), foot=fc.p, cut=fc.c;
    // 용적률: 아래층부터 쌓고, 넘치는 층은 북쪽을 잘라 남은 연면적만큼만
    const mass=[]; let gfa=0, partial=false;
    for(const pl of env){const p=cut===null?pl:clipN(pl,cut), a=area(p); if(a<4) break;
      if(gfa+a>legalGFA+0.01){const rem=legalGFA-gfa; if(rem>=Math.max(20,a*.15)){mass.push(cutTo(p,rem).p);gfa=legalGFA;partial=true;} break;}
      mass.push(p); gfa+=a;}
    const hitH=P.maxH&&topF>0&&(topF+1)*P.fh>P.maxH, farLim=gfa>=legalGFA-0.5;
    const lim=[farLim?'용적률':null,cut!==null?'건폐율':null,!farLim?(ZONES[P.zone].nl?(hitH?'높이 제한':'일조사선 · 띄움'):(hitH?'높이 제한':'층수 · 띄움')):null].filter(Boolean).join(' + ');
    return {site,legalFoot,legalGFA,env,envGFA,topF,foot,mass,gfa,lim,F:mass.length,partial};
  }

  // ---------- 그리기
  const INK='#e6e3da', RED='#ff6b4a', BLUE='#4da3ff', MONO='"JetBrains Mono",ui-monospace,monospace';
  function fit(cv){const r=cv.getBoundingClientRect(),dpr=devicePixelRatio||1;cv.width=r.width*dpr;cv.height=r.height*dpr;const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.lineJoin='round';return [g,r.width,r.height];}
  const path=(g,pts)=>{g.beginPath();pts.forEach((v,i)=>i?g.lineTo(v[0],v[1]):g.moveTo(v[0],v[1]));g.closePath();};
  let T=null;
  function drawTop(R){
    const [g,W,H]=fit(cT); g.fillStyle='#151513'; g.fillRect(0,0,W,H);
    const pad=Math.max(5,Math.min(P.rw,8)+1), xs=poly.map(p=>p[0]), ys=poly.map(p=>p[1]), x0=Math.min(...xs)-pad, y0=Math.min(...ys)-pad, w=Math.max(...xs)-x0+pad, h=Math.max(...ys)-y0+pad;
    const k=Math.min(W/w,(H-30)/h); T={k,ox:(W-w*k)/2-x0*k,oy:(H-30-h*k)/2-y0*k};
    const M=p=>[T.ox+p[0]*k,T.oy+p[1]*k], s=sgn(poly);
    // 도로
    poly.forEach((a,i)=>{if(!roads.includes(i))return;const b=poly[(i+1)%poly.length],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1,nx=dy/L*s,ny=-dx/L*s,o=Math.min(P.rw,8);
      path(g,[a,b,[b[0]+nx*o,b[1]+ny*o],[a[0]+nx*o,a[1]+ny*o]].map(M));g.fillStyle='rgba(255,255,255,.05)';g.fill();
      const m=M([(a[0]+b[0])/2+nx*o*.55,(a[1]+b[1])/2+ny*o*.55]);g.fillStyle='#8a8a80';g.font=`10px ${MONO}`;g.textAlign='center';g.fillText(`도로 ${P.rw}m`,m[0],m[1]+3);});
    if(ZONES[P.zone].nl&&roads.some(isN)){const rp=refPoly();g.setLineDash([2,4]);path(g,rp.map(M));g.strokeStyle='rgba(77,163,255,.6)';g.lineWidth=.8;g.stroke();g.setLineDash([]);}
    if(R.foot.length){path(g,R.foot.map(M));g.fillStyle='rgba(255,107,74,.12)';g.fill();g.strokeStyle=RED;g.lineWidth=1.4;g.stroke();}
    g.lineWidth=.6; R.env.forEach((pl,i)=>{path(g,pl.map(M));g.strokeStyle=i%5===4?'#8a8a80':'#3a3a35';g.stroke();});
    g.font=`10px ${MONO}`;g.fillStyle='#888';g.textAlign='left';
    const N=NV(); R.env.forEach((pl,i)=>{if(i%5!==4&&i!==R.env.length-1)return;const top=pl.reduce((a,b)=>b[0]*N[0]+b[1]*N[1]>a[0]*N[0]+a[1]*N[1]?b:a);const q=M(top);g.fillText((i+1)+'F',q[0]+3,q[1]-3);});
    path(g,poly.map(M));g.strokeStyle=INK;g.lineWidth=1.6;g.stroke();
    poly.forEach((a,i)=>{if(!roads.includes(i))return;const b=poly[(i+1)%poly.length];g.beginPath();g.moveTo(...M(a));g.lineTo(...M(b));g.strokeStyle='#e0a15a';g.lineWidth=2.4;g.stroke();});
    const inset=clipPoly(poly.map(p=>p.slice()),poly,offs()); if(inset.length){g.setLineDash([4,3]);path(g,inset.map(M));g.strokeStyle='#6a6a63';g.lineWidth=.8;g.stroke();g.setLineDash([]);}
    g.fillStyle=INK;g.textAlign='center';g.font=`11px ${MONO}`;
    poly.forEach((a,i)=>{const b=poly[(i+1)%poly.length],m=M([(a[0]+b[0])/2,(a[1]+b[1])/2]);const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy);
      const nx=dy/L*s, ny=-dx/L*s, o=roads.includes(i)?-14:14; // 바깥 법선 (도로 변은 안쪽에 적는다)
      g.fillText(L.toFixed(1),m[0]+nx*o,m[1]+ny*o+4);});
    poly.forEach(p=>{const q=M(p);g.beginPath();g.arc(q[0],q[1],5,0,7);g.fillStyle='#151513';g.fill();g.strokeStyle=BLUE;g.lineWidth=2;g.stroke();});
    const ax=W-26,ay=34; g.strokeStyle=INK;g.lineWidth=1;g.beginPath();g.moveTo(ax-N[0]*14,ay-N[1]*14);g.lineTo(ax+N[0]*14,ay+N[1]*14);
    const tx=ax+N[0]*14,ty=ay+N[1]*14,an=Math.atan2(N[1],N[0]);g.moveTo(tx-6*Math.cos(an-.5),ty-6*Math.sin(an-.5));g.lineTo(tx,ty);g.lineTo(tx-6*Math.cos(an+.5),ty-6*Math.sin(an+.5));g.stroke();
    g.fillStyle=INK;g.font=`600 11px ${MONO}`;g.fillText('N',ax-N[0]*24,ay-N[1]*24+4);
    g.textAlign='left';g.font=`10px ${MONO}`;g.fillStyle='#8a8a80';
    g.fillText('— 대지  ━ 도로 변  ··· 후퇴 · 띄움선  — 층별 허용선',12,H-12); g.fillStyle=RED; g.fillText('■ 계획 건축면적',12,H-26);
  }
  function drawIso(R){
    const [g,W,H]=fit(cI); g.fillStyle='#151513'; g.fillRect(0,0,W,H);
    const xs=poly.map(p=>p[0]), ys=poly.map(p=>p[1]), cx=(Math.min(...xs)+Math.max(...xs))/2, cy=(Math.min(...ys)+Math.max(...ys))/2;
    const span=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)), hz=R.topF*P.fh;
    const k=Math.min(W/(span*1.35),(H-40)/(span*.8+hz*.82));
    const co=Math.cos(P.yaw), si=Math.sin(P.yaw);
    const pr=(x,y,z)=>{x-=cx;y-=cy;const xr=x*co-y*si, yr=x*si+y*co;return [W/2+xr*k, H-34-span*.4*k+yr*k*.55-z*k*.82, yr];};
    path(g,poly.map(p=>pr(p[0],p[1],0)));g.fillStyle='#1c1c19';g.fill();g.strokeStyle=INK;g.lineWidth=1.2;g.stroke();
    g.setLineDash([3,3]);g.strokeStyle='rgba(77,163,255,.55)';g.lineWidth=.7;
    R.env.forEach((pl,i)=>{path(g,pl.map(p=>pr(p[0],p[1],(i+1)*P.fh)));g.stroke();}); g.setLineDash([]);
    R.mass.forEach((pl,i)=>{
      const z0=i*P.fh, z1=(i+1)*P.fh, s=sgn(pl), walls=[];
      for(let j=0;j<pl.length;j++){const a=pl[j],b=pl[(j+1)%pl.length],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy); if(L<1e-6) continue;
        const nx=dy/L*s, ny=-dx/L*s; const facing=nx*si+ny*co; if(facing<=1e-6) continue;
        walls.push({a,b,d:pr((a[0]+b[0])/2,(a[1]+b[1])/2,0)[2],v:Math.round(212+40*Math.abs(nx*co-ny*si))});}
      walls.sort((p,q)=>p.d-q.d).forEach(w=>{path(g,[pr(w.a[0],w.a[1],z0),pr(w.b[0],w.b[1],z0),pr(w.b[0],w.b[1],z1),pr(w.a[0],w.a[1],z1)]);
        g.fillStyle=`rgb(${w.v-195},${w.v-195},${w.v-198})`;g.fill();g.strokeStyle=INK;g.lineWidth=.9;g.stroke();});
      path(g,pl.map(p=>pr(p[0],p[1],z1)));g.fillStyle='#1e1e1b';g.fill();g.strokeStyle=INK;g.lineWidth=1;g.stroke();
    });
    if(R.mass.length){const pl=R.mass[R.mass.length-1],q=pl.reduce((a,b)=>pr(b[0],b[1],0)[0]>pr(a[0],a[1],0)[0]?b:a),t=pr(q[0],q[1],R.F*P.fh);
      const lab=`▼ +${(R.F*P.fh).toFixed(1)}  ${R.F}F`; g.font=`11px ${MONO}`; const tw=g.measureText(lab).width, L=t[0]+40+tw>W-8;
      const x1=L?t[0]-6:t[0]+6, x2=L?t[0]-36:t[0]+36;
      g.strokeStyle=RED;g.lineWidth=.8;g.beginPath();g.moveTo(x1,t[1]);g.lineTo(x2,t[1]);g.stroke();
      g.fillStyle=RED;g.textAlign=L?'right':'left';g.fillText(lab,L?x2-4:x2+4,t[1]+4);}
    g.fillStyle='#8a8a80';g.font=`10px ${MONO}`;g.textAlign='left';g.fillText('--- 사선 허용 볼륨   □ 계획 매스',12,H-12);
  }
  function stats(R){
    const f=v=>v.toLocaleString('ko-KR',{maximumFractionDigits:0}), Z=ZONES[P.zone];
    const rows=[['대지면적',f(R.site)+' ㎡'],['법정 최대 건축면적',f(R.legalFoot)+' ㎡ ('+P.bcr+'%)'],['법정 최대 연면적',f(R.legalGFA)+' ㎡ ('+P.far+'%)'],
      [Z.nl?'사선 허용 볼륨':'띄움 허용 볼륨',f(R.envGFA)+' ㎡ · '+R.topF+'층'],['계획 건축면적',f(area(R.foot))+' ㎡ ('+(area(R.foot)/R.site*100).toFixed(0)+'%)'],['계획 매스',R.F+'층'+(R.partial?' (최상층 일부)':'')+' · '+(R.F*P.fh).toFixed(1)+' m'],
      ['법적 최대 연면적',f(R.gfa)+' ㎡ ('+(R.gfa/R.site*100).toFixed(0)+'%)'],['결정 요인',R.lim||'—']];
    out.innerHTML=rows.map(([a,b],i)=>`<div class="${i>=6?'hi':''}"><span>${a}</span><b>${b}</b></div>`).join('')+
      `<p class="note">${Z.n}: 건폐율 ${Z.bcr}% · 용적률 ${Z.far}%는 국토계획법 시행령 상한이고 실제는 시 · 군 조례가 더 낮을 수 있다. ${Z.nl?'정북 경계에서 높이 10m까지는 1.5m, 그 위는 높이의 절반만큼 떨어지고(건축법 시행령 제86조), 정북 쪽이 도로면 도로 반대편 경계선(파란 점선)을 기준으로 본다. ':'이 지역은 정북 일조사선을 적용하지 않는다. '}도로 변은 건축선 후퇴, 나머지 변은 인접대지 띄움(대지안의 공지, 건축법 시행령 별표 2 범위에서 조례로 정함)만큼 줄였다. 건폐율은 1층을 북쪽부터 잘라 맞추고, 용적률은 아래층부터 쌓아 마지막 층을 북쪽부터 잘라 남은 연면적을 다 쓴다. 볼록한 대지 기준이며 가각전제 · 공동주택 채광사선 · 완화 규정은 넣지 않았다.</p>`;
  }
  function draw(){const R=compute();drawTop(R);drawIso(R);stats(R);}

  // ---------- 조작
  const W2=e=>{const r=cT.getBoundingClientRect();return [(e.clientX-r.left-T.ox)/T.k,(e.clientY-r.top-T.oy)/T.k];};
  const segD=(x,y,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);};
  let drag=-1, edge=-1, moved=false;
  cT.addEventListener('pointerdown',e=>{const [x,y]=W2(e);moved=false;edge=-1;drag=poly.findIndex(p=>Math.hypot(p[0]-x,p[1]-y)*T.k<12);
    if(drag<0){let bi=-1,bd=1e9;poly.forEach((a,i)=>{const d=segD(x,y,a,poly[(i+1)%poly.length]);if(d<bd){bd=d;bi=i;}});if(bd*T.k<12)edge=bi;}
    if(drag>=0)cT.setPointerCapture(e.pointerId);});
  cT.addEventListener('pointermove',e=>{if(drag<0)return;moved=true;const [x,y]=W2(e);poly[drag]=[Math.round(x*2)/2,Math.round(y*2)/2];draw();});
  cT.addEventListener('pointerup',()=>{if(edge>=0&&!moved){const j=roads.indexOf(edge);if(j>=0)roads.splice(j,1);else roads.push(edge);draw();}drag=-1;edge=-1;});
  cT.addEventListener('dblclick',e=>{const [x,y]=W2(e);const vi=poly.findIndex(p=>Math.hypot(p[0]-x,p[1]-y)*T.k<12);
    if(vi>=0){if(poly.length>3){poly.splice(vi,1);roads=roads.filter(r=>r!==vi).map(r=>r>vi?r-1:r);}}
    else {let bi=-1,bd=1e9;poly.forEach((a,i)=>{const d=segD(x,y,a,poly[(i+1)%poly.length]);if(d<bd){bd=d;bi=i;}}); if(bd*T.k<14){poly.splice(bi+1,0,[Math.round(x*2)/2,Math.round(y*2)/2]);roads=roads.flatMap(r=>r===bi?[r,r+1]:[r>bi?r+1:r]);}} draw();});
  let rx=null; cI.addEventListener('pointerdown',e=>{rx=e.clientX;cI.setPointerCapture(e.pointerId);});
  cI.addEventListener('pointermove',e=>{if(rx===null)return;P.yaw+=(e.clientX-rx)*.01;rx=e.clientX;drawIso(compute());});
  cI.addEventListener('pointerup',()=>rx=null);
  // 자동 시연
  const wave=(t,a,b,sp,ph)=>a+(b-a)*(1-Math.cos(t*sp+(ph||0)))/2, q=(v,st)=>Math.round(v/st)*st;
  app.demo={step:t=>{P.maxF=Math.round(wave(t,4,22,.5));P.sa=q(wave(t,0,3,.23,1),.5);P.nang=Math.round(20*Math.sin(t*.11));P.yaw=-0.62+0.35*Math.sin(t*.18);draw();},stop:()=>refresh()};
  LabIO(app,{name:'max-envelope',poly:{get:()=>poly,set:v=>{poly=v;roads=roads.filter(r=>r<v.length);}},state:()=>({P,poly,roads}),load:o=>{Object.assign(P,o.P||{});if(o.poly)poly=o.poly;if(o.roads)roads=o.roads;refresh();},redraw:draw,
    dxf:()=>{const R=compute(),E=[{layer:'SITE',pts:poly},{layer:'FOOTPRINT',pts:R.foot}];
      roads.forEach(i=>E.push({layer:'ROAD_EDGE',closed:false,pts:[poly[i],poly[(i+1)%poly.length]]}));
      R.env.forEach((pl,i)=>E.push({layer:'ENVELOPE',pts:pl,z:(i+1)*P.fh}));
      R.mass.forEach((pl,i)=>{E.push({layer:'MASS',pts:pl,z:i*P.fh},{layer:'MASS',pts:pl,z:(i+1)*P.fh});pl.forEach(p=>E.push({layer:'MASS',closed:false,pts:[[p[0],p[1],i*P.fh],[p[0],p[1],(i+1)*P.fh]]}));});return E;}});
  addEventListener('resize',draw); draw();
})();
