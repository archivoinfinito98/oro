/* Cobertura total y plan de barrido · Buscador de oro. Sin dependencias y sin red: usa r/<id>/cobertura.js, los arroyos ya cargados y el almacenamiento del teléfono.
   Integración: ver INTEGRACION.md. */
(function(){
'use strict';
var A=null,D=null,DR={},on=false,plan=null,busy=false,shown=30,panel=null,IMG={},walk=null,lastP=null,dirty=0,marks=[],open_=false,inc=2,modo='vista',flash=null;
var RAD=Math.PI/180,Q=0.0002,NQ=1800000;
/* clases: 0 fuera · 1 poco probable · 2 falta información · 3 también puede haber · 4 busca primero · 5 poco probable, sobre arena o grava */
var CL=[null,{t:'Poco probable',c:[226,220,200,70],h:'#d9d2bd'},{t:'Falta información',c:[84,110,140,95],h:'#546e8c'},{t:'También puede haber',c:[232,145,42,165],h:'#e8912a'},{t:'Busca primero',c:[180,48,29,205],h:'#b4301d'},{t:'Poco probable',c:[226,220,200,70],h:'#d9d2bd'}];
var RZ=['Mina o prospecto de oro registrado','Placer registrado','Lugar histórico con oro (dentro de su círculo de error)','Muestra con oro (10 ppb o más)','Cuenca arriba de una muestra con oro','Arroyo abajo de oro conocido (hasta 8 km)','Alteración alta en satélite','Trabajos viejos (mapa topográfico o LiDAR)','Hubo claims de placer, hoy cerrados (el registro no dice el mineral)','Mina de oro en el registro del USGS (±1.8 km)','Mina de otro metal con oro: en el registro el oro no va primero. Puede ser subproducto; no es buen lugar para detector'];
var RC=['mina de oro','placer','lugar histórico','muestra con oro','arriba de muestra con oro','abajo de oro conocido','alteración alta','trabajos viejos','claim de placer cerrado','registro del USGS','mina de otro metal con oro'];
function $(i){return document.getElementById(i);}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function load(k,d){try{var v=localStorage.getItem(k);return v?JSON.parse(v):d;}catch(e){return d;}}
function store(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true;}catch(e){if(A&&A.toast)A.toast('El teléfono no tiene espacio: exporta tu avance');return false;}}
function km(a,b,c,d){var x=(d-b)*RAD*Math.cos((a+c)/2*RAD),y=(c-a)*RAD;return Math.sqrt(x*x+y*y)*6371;}
function fk(k){return k<1?Math.max(10,Math.round(k*100)*10)+' m':k<10?k.toFixed(1)+' km':Math.round(k)+' km';}
function gname(i){return String(i).toUpperCase().replace(/[^A-Z0-9]/g,'_');}
function pc(v){return v>=10?String(Math.round(v)):v>=1?v.toFixed(1):v>0?'menos de 1':'0';}

/* ---------- datos de la región ---------- */
function decode(o){var n=o.NX*o.NY,g=new Uint8Array(n),r=new Uint16Array(n),i=0,p=0,s=o.G;
  while(i<s.length){var v=s.charCodeAt(i++)-65,j=i;while(j<s.length&&s.charCodeAt(j)<65)j++;var c=j>i?+s.slice(i,j):1;g.fill(v,p,p+c);p+=c;i=j;}
  p=0;o.E.split(',').forEach(function(t){var q=t.split('.'),c=q[1]?parseInt(q[1],36):1,m=o.M[parseInt(q[0],36)];if(m)r.fill(m,p,p+c);p+=c;});
  o.g=g;o.r=r;delete o.G;delete o.E;return o;}
function cargar(cb){var id=A.region().id;if(DR[id]){D=DR[id].NX?DR[id]:null;cb(!!D);return;}
  var s=document.createElement('script');s.src=A.base(id)+'cobertura.js';
  s.onload=function(){var k='COBERTURA_'+gname(id),o=window[k];window[k]=undefined;try{DR[id]=o?decode(o):{};}catch(e){DR[id]={};}D=A.region().id===id&&DR[id].NX?DR[id]:null;cb(!!D);};
  s.onerror=function(){D=null;cb(false);};document.head.appendChild(s);}
function celda(la,lo){if(!D)return-1;var x=Math.floor((lo-D.LON0)/D.DD),y=Math.floor((la-D.LAT0)/D.DD);return x<0||y<0||x>=D.NX||y>=D.NY?-1:y*D.NX+x;}
function clase(la,lo){var i=celda(la,lo);return i<0?0:D.g[i];}
function razones(m,T){var o=[];for(var k=0;k<T.length;k++)if(m>>k&1)o.push(T[k]);return o;}

/* ---------- lo recorrido (celdas de ~22 m) y lo marcado a mano ---------- */
function wk(la,lo){return Math.floor((la+90)/Q)*NQ+Math.floor((lo+180)/Q);}
function wload(){walk=new Set();var s=load('oro.cbt.w','');if(s){var p=0;s.split(',').forEach(function(t){p+=parseInt(t,36);walk.add(p);});}marks=load('oro.cbt.m',[]);}
function wsave(){dirty=0;var a=Array.from(walk).sort(function(x,y){return x-y;}),p=0;store('oro.cbt.w',a.map(function(v){var d=v-p;p=v;return d.toString(36);}).join(','));}
function wline(a,b){var d=km(a[0],a[1],b[0],b[1])*1000,n=Math.max(1,Math.ceil(d/15)),c=0;for(var i=0;i<=n;i++){var k=wk(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n);if(!walk.has(k)){walk.add(k);c++;}}return c;}
/* posición GPS: sólo cuenta a pie (hasta 8 km/h) y con error de 30 m o menos */
function pos(la,lo,acc,t){if(!walk)return;t=t||Date.now();if(acc>30){lastP=null;return;}var P=[la,lo,t],L=lastP;
  if(!L){lastP=P;return;}var d=km(L[0],L[1],la,lo)*1000,dt=(t-L[2])/1000;if(d<8&&dt<60)return;lastP=P;if(dt<=0||d/dt>2.3||d>150)return;
  dirty+=wline(L,P);if(dirty>25)wsave();if(plan&&dirty%5===0){estados();if(open_)pinta();A.redraw();}}
function cerca(la,lo,m){var r=Math.ceil(m/20),y=Math.floor((la+90)/Q),x=Math.floor((lo+180)/Q),kx=111320*Math.cos(la*RAD)*Q,ky=110950*Q,rx=Math.ceil(m/kx);r=Math.ceil(m/ky);
  for(var j=-r;j<=r;j++)for(var i=-rx;i<=rx;i++)if(i*i*kx*kx+j*j*ky*ky<=m*m&&walk.has((y+j)*NQ+x+i))return true;return false;}
/* recorrido guardado antes (no trae hora): se usa sólo si el usuario lo pide */
function usarRecorrido(){var T=A.trk()||[],n=0;for(var i=1;i<T.length;i++)if(km(T[i-1][0],T[i-1][1],T[i][0],T[i][1])<0.03)n+=wline(T[i-1],T[i]);wsave();if(plan){estados();}A.toast(n?'Agregué tu recorrido guardado al plan':'No hay recorrido guardado que agregar');pinta();A.redraw();}

/* ---------- plan de barrido ---------- */
function tramos(box){var o=[],S=A.arroyos()||[];
  for(var a=0;a<S.length;a++){var b=S[a].b;if(b[2]<box[0]||b[0]>box[2]||b[3]<box[1]||b[1]>box[3])continue;var p=S[a].p,P=[],k;
    for(k=1;k<p.length;k++){var d=km(p[k-1][1],p[k-1][0],p[k][1],p[k][0]),n=Math.max(1,Math.ceil(d/0.05));for(var q=k===1?0:1;q<=n;q++)P.push([p[k-1][1]+(p[k][1]-p[k-1][1])*q/n,p[k-1][0]+(p[k][0]-p[k-1][0])*q/n]);}
    var L=(P.length-1)*0.05,m=Math.max(1,Math.round(L/1.0)),st=(P.length-1)/m;
    for(k=0;k<m;k++){var s=P.slice(Math.round(k*st),Math.round((k+1)*st)+1);if(s.length<2)continue;var c=s[s.length>>1];if(c[1]<box[0]||c[1]>box[2]||c[0]<box[1]||c[0]>box[3])continue;o.push(s);}}
  return o;}
function info(s){var mx=0,ev=0;for(var i=0;i<s.length;i++){var c=celda(s[i][0],s[i][1]);if(c<0)continue;var g=D.g[c];if(g===5)g=1;if(g>mx)mx=g;ev|=D.r[c];}return{c:mx,ev:ev};}
function entra(c,ev,n){return c===4||(n>=1&&ev>0)||(n>=2&&c===3);}
function hacerPlan(z){ /* z={r,box,n,inc} */
  var t0=Date.now(),box=z.box,w=(box[2]-box[0])*111*Math.cos((box[1]+box[3])/2*RAD),h=(box[3]-box[1])*111;
  if(w*h>12000)return{error:'La zona es muy grande ('+Math.round(w)+' × '+Math.round(h)+' km). Acércate en el mapa o elige un distrito.'};
  var it=[],cer=0,usa={},lar=0;
  tramos(box).forEach(function(s){var f=info(s);if(!entra(f.c,f.ev,z.inc))return;var m=s[s.length>>1];
    for(var i=0;i<s.length;i+=5)if(A.cerrado(s[i][0],s[i][1])){cer++;return;}
    if(A.cerrado(s[s.length-1][0],s[s.length-1][1])){cer++;return;}
    for(i=0;i<s.length;i++)usa[celda(s[i][0],s[i][1])]=1;var L=(s.length-1)*0.05;lar+=L;it.push({k:'t',p:s,la:m[0],lo:m[1],km:L,c:f.c,ev:f.ev,x:[]});});
  /* puntos con evidencia: los que quedan junto a un tramo se le suman; los demás van solos */
  var G={},gk=function(la,lo){return Math.floor(la/0.002)+','+Math.floor(lo/0.002);};
  it.forEach(function(t,j){t.p.forEach(function(q){var k=gk(q[0],q[1]);(G[k]||(G[k]={}))[j]=1;});});
  (A.puntos()||[]).forEach(function(p){if(p.lon<box[0]||p.lon>box[2]||p.lat<box[1]||p.lat>box[3])return;if(A.cerrado(p.lat,p.lon)){cer++;return;}
    var a=Math.floor(p.lat/0.002),b=Math.floor(p.lon/0.002),bj=-1,bd=0.12;for(var y=-1;y<=1;y++)for(var x=-1;x<=1;x++){var g=G[(a+y)+','+(b+x)];if(g)for(var j in g){it[j].p.forEach(function(q){var d=km(p.lat,p.lon,q[0],q[1]);if(d<bd){bd=d;bj=+j;}});}}
    usa[celda(p.lat,p.lon)]=1;if(bj>=0){it[bj].x.push(p.n);return;}
    it.push({k:'p',la:p.lat,lo:p.lon,km:0,c:Math.max(1,clase(p.lat,p.lon)),ev:0,n:p.n,t:p.t,r:p.r||0.06,x:[]});});
  /* terreno marcado sin arroyo ni punto: parches de 2×2 celdas (~1 km) */
  var ix0=Math.max(0,Math.floor((box[0]-D.LON0)/D.DD)),ix1=Math.min(D.NX-1,Math.floor((box[2]-D.LON0)/D.DD)),iy0=Math.max(0,Math.floor((box[1]-D.LAT0)/D.DD)),iy1=Math.min(D.NY-1,Math.floor((box[3]-D.LAT0)/D.DD)),B={},solo=0;
  for(var y=iy0;y<=iy1;y++)for(var x=ix0;x<=ix1;x++){var i=y*D.NX+x,g=D.g[i],e=D.r[i];if(!g||usa[i])continue;var si=g===4||(z.inc>=1&&(e&~48)>0)||z.inc>=3&&g===3;if(!si){if(g===3)solo++;continue;}   /* cuenca arriba o arroyo abajo se revisan en el arroyo, no en la ladera */
   
    var la=D.LAT0+(y+.5)*D.DD,lo=D.LON0+(x+.5)*D.DD;if(A.cerrado(la,lo)){cer++;continue;}var k=(y>>1)+','+(x>>1),q=B[k]||(B[k]={k:'a',la:0,lo:0,n_:0,km:0,c:1,ev:0,cs:[],x:[]});q.la+=la;q.lo+=lo;q.n_++;q.c=Math.max(q.c,g===5?1:g);q.ev|=e;q.cs.push(i);}
  for(var kb in B){var q=B[kb];q.la/=q.n_;q.lo/=q.n_;it.push(q);}
  if(it.length>4000)return{error:'Salieron '+it.length+' puntos. Acércate más o elige un distrito.'};
  ordena(it);it.forEach(function(t,j){t.i=j+1;});
  var P={z:z,it:it,cer:cer,solo:solo,lar:lar,ms:Date.now()-t0};plan=P;estados();P.ms=Date.now()-t0;store('oro.cbt.plan',z);return P;}
/* orden de recorrido: vecino más cercano desde donde estás (o desde lo más prometedor), y mejora 2-opt corta */
function ordena(it){var n=it.length;if(n<2)return;var P=A.st.pos,ky=110.95,kx=111.32*Math.cos(it[0].la*RAD),i,j;
  var X=it.map(function(t){var a=t.p?t.p[0]:[t.la,t.lo],b=t.p?t.p[t.p.length-1]:a;return[a[1]*kx,a[0]*ky,b[1]*kx,b[0]*ky];});
  var cx,cy,hay=false;if(P){cx=P.lon*kx;cy=P.lat*ky;for(i=0;i<n;i++)if(Math.hypot(X[i][0]-cx,X[i][1]-cy)<40){hay=true;break;}}
  if(!hay){var b=0;for(i=1;i<n;i++)if(it[i].c*10+cnt(it[i].ev)>it[b].c*10+cnt(it[b].ev))b=i;cx=X[b][0];cy=X[b][1];}
  var us=new Uint8Array(n),O=[],s;for(s=0;s<n;s++){var bd=1e18,bi=-1,rv=false;for(i=0;i<n;i++){if(us[i])continue;var q=X[i],d=(q[0]-cx)*(q[0]-cx)+(q[1]-cy)*(q[1]-cy),e=(q[2]-cx)*(q[2]-cx)+(q[3]-cy)*(q[3]-cy);if(d<bd){bd=d;bi=i;rv=false;}if(e<bd){bd=e;bi=i;rv=true;}}
    us[bi]=1;O.push([bi,rv]);var r=X[bi];cx=rv?r[0]:r[2];cy=rv?r[1]:r[3];}
  function S(o){var r=X[o[0]];return o[1]?[r[2],r[3]]:[r[0],r[1]];}function E(o){var r=X[o[0]];return o[1]?[r[0],r[1]]:[r[2],r[3]];}function H(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1]);}
  var t0=Date.now(),mej=true;while(mej&&Date.now()-t0<250){mej=false;for(i=0;i<n-2&&Date.now()-t0<250;i++)for(j=i+2;j<Math.min(n-1,i+60);j++){var a=E(O[i]),b1=S(O[i+1]),c=E(O[j]),d1=S(O[j+1]);if(H(a,c)+H(b1,d1)+1e-6<H(a,b1)+H(c,d1)){var R=O.slice(i+1,j+1).reverse().map(function(o){return[o[0],!o[1]];});for(var k=0;k<R.length;k++)O[i+1+k]=R[k];mej=true;}}}
  var out=O.map(function(o){var t=it[o[0]];if(o[1]&&t.p)t.p.reverse();return t;});for(i=0;i<n;i++)it[i]=out[i];}
function cnt(m){var c=0;while(m){c+=m&1;m>>=1;}return c;}
/* estado: 0 sin revisar · 1 a medias · 2 recorrido (GPS) · 3 revisado (bitácora o marcado a mano) */
function estados(){if(!plan)return;var L=(A.log()||[]).filter(function(r){return r.lat!=null;}),h=0,m=0;
  plan.it.forEach(function(t){var e=0,b=null,i,rad=t.k==='t'?0.06:t.k==='a'?0.5:0.1;
    for(i=0;i<L.length&&!b;i++){var r=L[i];if(Math.abs(r.lat-t.la)>0.02||Math.abs(r.lon-t.lo)>0.02)continue;if(t.p){for(var j=0;j<t.p.length;j++)if(km(r.lat,r.lon,t.p[j][0],t.p[j][1])<rad){b=r;break;}}else if(km(r.lat,r.lon,t.la,t.lo)<rad)b=r;}
    t.b=b;t.m=false;for(i=0;i<marks.length;i++)if(marks[i][2]===t.k&&km(marks[i][0],marks[i][1],t.la,t.lo)<0.08){t.m=true;break;}
    if(t.k==='t'){var c=0;for(i=0;i<t.p.length;i++)if(cerca(t.p[i][0],t.p[i][1],35))c++;t.f=c/t.p.length;e=t.f>=0.7?2:t.f>=0.15?1:0;}
    else if(t.k==='p'){t.f=cerca(t.la,t.lo,60)?1:0;e=t.f?2:0;}
    else{var w=0;for(i=0;i<t.cs.length;i++){var y=Math.floor(t.cs[i]/D.NX),x=t.cs[i]%D.NX;for(var u=0;u<10;u++)for(var v=0;v<10;v++)if(cerca(D.LAT0+(y+(u+.5)/10)*D.DD,D.LON0+(x+(v+.5)/10)*D.DD,30))w++;}t.f=w/(100*t.cs.length);e=t.f>=0.35?2:t.f>=0.06?1:0;}
    if(b||t.m)e=3;t.e=e;if(e>=2)h++;else if(e===1)m++;});plan.h=h;plan.m=m;}
function marcar(t){var i;if(t.m){marks=marks.filter(function(q){return!(q[2]===t.k&&km(q[0],q[1],t.la,t.lo)<0.08);});}else marks.push([+t.la.toFixed(5),+t.lo.toFixed(5),t.k,new Date().toISOString().slice(0,10)]);store('oro.cbt.m',marks);estados();pinta();A.redraw();}

/* ---------- dibujo ---------- */
function imagen(id,fn){var k=D.id+'/'+id;if(IMG[k])return IMG[k];var c=document.createElement('canvas');c.width=D.NX;c.height=D.NY;var x=c.getContext('2d'),im=x.createImageData(D.NX,D.NY);
  for(var y=0;y<D.NY;y++)for(var i=0;i<D.NX;i++){var g0=D.g[y*D.NX+i],v=g0>=3&&g0!==5&&A.celdaCerrada&&A.celdaCerrada(y*D.NX+i,D.LAT0+(y+.5)*D.DD,D.LON0+(i+.5)*D.DD)?null:fn(g0);if(v){var o=((D.NY-1-y)*D.NX+i)*4;im.data[o]=v[0];im.data[o+1]=v[1];im.data[o+2]=v[2];im.data[o+3]=v[3];}}
  x.putImageData(im,0,0);return IMG[k]=c;}
var off=null,PAT=null;
function draw(c,W,H){if(!on||!D)return;var S=A,ix0=Math.max(0,Math.floor((S.s2lon(0)-D.LON0)/D.DD)),ix1=Math.min(D.NX,Math.ceil((S.s2lon(W)-D.LON0)/D.DD)),iy0=Math.max(0,Math.floor((S.s2lat(H)-D.LAT0)/D.DD)),iy1=Math.min(D.NY,Math.ceil((S.s2lat(0)-D.LAT0)/D.DD));
  if(ix1>ix0&&iy1>iy0){var xa=S.sx(D.LON0+ix0*D.DD),wd=S.sx(D.LON0+ix1*D.DD)-xa,rows=[];for(var y=iy0;y<iy1;y++){var a=Math.round(S.sy(D.LAT0+(y+1)*D.DD)),b=Math.round(S.sy(D.LAT0+y*D.DD));rows.push([D.NY-1-y,a,Math.max(1,b-a)]);}
    var bl=function(g,im){for(var k=0;k<rows.length;k++)g.drawImage(im,ix0,rows[k][0],ix1-ix0,1,xa,rows[k][1],wd,rows[k][2]);};
    c.save();c.imageSmoothingEnabled=false;c.globalAlpha=S.st.z>=13?0.62:0.85;bl(c,imagen('z',function(v){return CL[v]&&v!==2?CL[v].c:null;}));c.globalAlpha=1;
    /* falta información: puntos azul-gris, para que no se confunda con "poco probable" */
    var dp=S.st.dpr||1;if(!off)off=document.createElement('canvas');if(off.width!==Math.round(W*dp)||off.height!==Math.round(H*dp)){off.width=Math.round(W*dp);off.height=Math.round(H*dp);}
    var g=off.getContext('2d');g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-over';g.clearRect(0,0,off.width,off.height);g.setTransform(dp,0,0,dp,0,0);g.imageSmoothingEnabled=false;bl(g,imagen('f',function(v){return v===2?[0,0,0,255]:null;}));
    if(!PAT){var q=document.createElement('canvas');q.width=q.height=8;var h=q.getContext('2d');h.fillStyle='rgba(84,110,140,.22)';h.fillRect(0,0,8,8);h.fillStyle='rgba(52,78,110,.8)';h.beginPath();h.arc(2,2,1.1,0,7);h.arc(6,6,1.1,0,7);h.fill();PAT=q;}
    g.globalCompositeOperation='source-in';g.fillStyle=g.createPattern(PAT,'repeat');g.fillRect(0,0,W,H);c.drawImage(off,0,0,W,H);c.restore();}
  if(plan&&plan.z.r===D.id)dibPlan(c,W,H);
  if(D.bateas&&S.st.z>=8)D.bateas.forEach(function(b,i){var x=S.sx(b.lon),y=S.sy(b.lat);if(x<-20||y<-20||x>W+20||y>H+20)return;c.beginPath();c.arc(x,y,11,0,7);c.fillStyle='#fff';c.fill();c.beginPath();c.arc(x,y,9,0,7);c.fillStyle='#2f4d73';c.fill();c.fillStyle='#fff';c.font='800 11px system-ui';c.textAlign='center';c.fillText('B'+(i+1),x,y+4);});}
var CE=['#1a1a17','#1565c0','#1e6b3a','#1e6b3a'];
function dibPlan(c,W,H){var z=A.st.z,b=plan.z.box,x0=A.sx(b[0]),y0=A.sy(b[3]);c.save();c.setLineDash([8,5]);c.lineWidth=2;c.strokeStyle='#4527a0';c.strokeRect(x0,y0,A.sx(b[2])-x0,A.sy(b[1])-y0);c.setLineDash([]);c.lineCap='round';c.lineJoin='round';
  if(z>=10)[1,0].forEach(function(cas){plan.it.forEach(function(t){if(!t.p)return;var x=A.sx(t.lo),y=A.sy(t.la),m=60*Math.pow(2,z-12);if(x<-m||y<-m||x>W+m||y>H+m)return;c.beginPath();t.p.forEach(function(q,i){var u=A.sx(q[1]),v=A.sy(q[0]);if(i)c.lineTo(u,v);else c.moveTo(u,v);});c.lineWidth=(z>=13?4:2.2)+(cas?2.4:0);c.strokeStyle=cas?'rgba(255,255,255,.9)':CE[t.e];c.stroke();});});
  if(z>=11)plan.it.forEach(function(t){if(t.p&&z<12.5)return;var x=A.sx(t.lo),y=A.sy(t.la);if(x<-12||y<-12||x>W+12||y>H+12)return;var r=t.k==='a'?(z>=14?9:z>=12.5?4:0):z>=13?10:t.p?0:5;if(!r)return;c.beginPath();if(t.k==='a')c.rect(x-r,y-r,2*r,2*r);else c.arc(x,y,r,0,7);c.fillStyle=CE[t.e];c.fill();c.lineWidth=2;c.strokeStyle='#fff';c.stroke();if(z>=(t.k==='a'?14:13)){c.fillStyle='#fff';c.font='800 '+(t.i>99?9:11)+'px system-ui';c.textAlign='center';c.fillText(t.e>=2?'✓':t.i,x,y+4);}});
  if(flash){var x=A.sx(flash.lo),y=A.sy(flash.la);c.beginPath();c.arc(x,y,17,0,7);c.lineWidth=3;c.strokeStyle='#4527a0';c.stroke();}c.restore();}
function tap(x,y){if(!on||!D)return false;var i,b=null,bd=18;if(D.bateas&&A.st.z>=8)for(i=0;i<D.bateas.length;i++){var q=D.bateas[i],d=Math.hypot(A.sx(q.lon)-x,A.sy(q.lat)-y);if(d<16){A.select(q.lat,q.lon);return true;}}
  if(!plan||A.st.z<12)return false;plan.it.forEach(function(t){var d=Math.hypot(A.sx(t.lo)-x,A.sy(t.la)-y);if(d<bd){bd=d;b=t;}});if(!b)return false;ir(b);return true;}
function ir(t){flash=t;shown=Math.max(shown,t.i+5);A.goTo(t.la,t.lo,Math.max(A.st.z,14));if(!open_)abrir();else pinta();setTimeout(function(){var e=panel.querySelector('[data-it="'+t.i+'"]');if(e)e.scrollIntoView({block:'center'});},60);}

/* ---------- ficha del punto ---------- */
function ficha(la,lo){if(!D)return'';var i=celda(la,lo);if(i<0||!D.g[i])return'';if(A.cerrado(la,lo))return'<div class="cbt-f"><b><i style="background:#9a958b"></i>Zona cerrada o de peligro</b><p>No entra al plan de barrido, aunque haya oro registrado.</p></div>';var g=D.g[i],R=razones(D.r[i],RZ),m=D.muestras,h='<div class="cbt-f"><b><i style="background:'+CL[g].h+'"></i>'+CL[g].t+'</b>';
  if(R.length)h+='<ul>'+R.map(function(t){return'<li>'+t+'</li>';}).join('')+'</ul>';
  else if(g>=3)h+='<p>Lo marca el modelo por la roca, las fallas, la química o las minas vecinas. No hay registro de oro en esta celda.</p>';
  if(g===2)h+='<p>No hay ninguna muestra que sirva para ver oro a menos de 3 km. No se puede descartar.'+(D.modelo&&m&&m.sin_n>=10&&m.sin_escapan?' En la prueba, en terreno así se nos escaparon '+m.sin_escapan+' de '+m.sin_n+' minas.':'')+'</p>';
  if(g===1)h+='<p>'+(D.modelo?'El modelo ve poca señal y no hay oro registrado aquí.':'Hay muestras cerca y ninguna trae 10 ppb de oro o más. No hay oro registrado aquí.')+' No quiere decir que no haya.</p>';
  if(g===5)h+='<p>Arena o grava con poca señal'+(D.aluvion?': en la prueba, en terreno así se nos escaparon '+D.aluvion.escapan+' de '+D.aluvion.n+' minas':'')+'. No quiere decir que no haya oro.</p>';
  return h+'</div>';}

/* ---------- panel ---------- */
function visible(){var W=A.st.W,H=A.st.H;return[A.s2lon(0),A.s2lat(H),A.s2lon(W),A.s2lat(0)].map(function(v){return+v.toFixed(5);});}
function activar(v){on=v;store('oro.cbt.on',v);if(v)cargar(function(ok){if(!ok){on=false;A.toast('Esta región todavía no tiene Cobertura total');}if(A.modo)A.modo(on);if(open_)pinta();A.redraw();});else{if(A.modo)A.modo(false);A.redraw();}}
function abrir(){if(!panel){panel=document.createElement('section');panel.id='cbt';panel.setAttribute('aria-label','Cobertura total');document.body.appendChild(panel);panel.addEventListener('click',clic);}
  open_=true;panel.classList.add('open');panel.innerHTML='<div class="cbt-h"><h2>Cobertura total</h2></div><p class="cbt-l">Cargando…</p>';if(!on)activar(true);else cargar(function(){pinta();A.redraw();});}
function cerrar(){open_=false;if(panel)panel.classList.remove('open');}
function chip(k,v,t,s){return'<button data-'+k+'="'+v+'"'+(s?' class="on" aria-pressed="true"':' aria-pressed="false"')+'>'+t+'</button>';}
function pinta(){if(!panel||!open_)return;var top=panel.scrollTop,h='<div class="cbt-h"><h2>Cobertura total</h2><button data-x="1" aria-label="Cerrar">×</button></div>',i;
  if(!D){panel.innerHTML=h+'<p class="cbt-l">'+(on?'Cargando…':'Esta región todavía no tiene Cobertura total, o no se ha descargado. Ábrela una vez con internet.')+'</p>';return;}
  var p=D.prueba,a=D.area;
  h+='<p class="cbt-p">'+(p?'En la prueba, la zona roja y naranja contuvo <b>'+Math.floor(p.zona[0])+' de cada 100 minas que escondimos</b> (entre '+Math.floor(p.zona[1])+' y '+Math.min(99,Math.floor(p.zona[2]))+'). Mide minas ya conocidas; no es todo el oro que existe.':'Aquí no hay modelo'+(D.n_minas<30?': hay muy pocas minas de oro para calcularlo':'')+'. El naranja es sólo oro registrado, con su círculo de error. Por eso no hay "Busca primero".')+'</p>';
  h+='<div class="cbt-g">'+[[4,a.busca],[3,a.tambien],[2,a.falta],[1,a.poco]].map(function(q){return'<div><i class="k'+q[0]+'"></i><span>'+CL[q[0]].t+'</span><b>'+pc(q[1])+' %</b></div>';}).join('')+'</div><p class="cbt-l">Porcentaje del terreno. "Falta información": poca señal y ninguna muestra que sirva para ver oro (20 ppb) a 3 km. En total, '+pc(a.sin_muestra)+' % de la región está sin muestrear.</p>';
  h+='<h3>Plan de barrido</h3><div class="cbt-c">'+chip('modo','vista','Lo que veo en el mapa',modo==='vista')+chip('modo','dist','Este distrito',modo==='dist')+'</div><div class="cbt-c">'+chip('inc',0,'Sólo rojo',inc===0)+chip('inc',1,'+ evidencia',inc===1)+chip('inc',2,'+ naranja',inc===2)+chip('inc',3,'+ laderas',inc===3)+'</div><button class="cbt-b" data-plan="1">'+(plan&&plan.z.r===D.id?'Rehacer el plan':'Armar el plan')+'</button>';
  if(plan&&plan.error)h+='<p class="cbt-w">'+esc(plan.error)+'</p>';
  else if(plan&&plan.z.r===D.id){var n=plan.it.length,T=0,Th=0;plan.it.forEach(function(t){if(t.k==='t'){T++;if(t.e>=2)Th++;}});
    h+='<div class="cbt-r"><b>Llevas '+Th+' de '+T+' tramos</b>'+(n>T?' y '+(plan.h-Th)+' de '+(n-T)+' puntos':'')+'<div class="cbt-bar"><i style="width:'+(n?100*plan.h/n:0)+'%"></i><i class="m" style="width:'+(n?100*plan.m/n:0)+'%"></i></div><span>'+esc(plan.z.n)+' · '+Math.round(plan.lar)+' km de arroyo'+(plan.m?' · '+plan.m+' a medias':'')+'</span></div>';
    if(plan.cer)h+='<p class="cbt-l">Quité '+plan.cer+' en zonas cerradas o con explosivos.</p>';
    if(plan.solo&&plan.z.inc<3)h+='<p class="cbt-l">'+(plan.z.inc<2?'El plan no incluye todo el naranja. ':'')+'Quedan '+plan.solo+' cuadros naranjas de 500 m fuera de la lista'+(plan.z.inc===2?' porque no tienen arroyo en el mapa. "+ laderas" los agrega.':'.')+'</p>';
    if(!n)h+='<p class="cbt-l">No hay nada marcado en esta zona con ese filtro. No quiere decir que no haya oro.</p>';
    var v=0;for(i=0;i<n&&v<shown;i++){h+=fila(plan.it[i]);v++;}if(n>v)h+='<button class="cbt-b s" data-mas="1">Ver más ('+(n-v)+')</button>';
    h+='<p class="cbt-l">Verde: ya lo caminaste o lo registraste. Sólo cuenta a pie, con el GPS encendido y la app abierta. Caminarlo no lo descarta: el oro fino no lo ve el detector.</p><div class="cbt-c"><button data-trk="1">Usar mi recorrido guardado</button><button data-exp="1">Exportar avance</button><button data-imp="1">Importar</button></div>';}
  if(D.bateas&&D.bateas.length){h+='<h3>Dónde una batea informa más</h3><p class="cbt-l">Arroyos que juntan más terreno sin muestrear, con camino a 400 m o menos en el mapa de caminos y fuera de zonas cerradas, explosivos y '+(A.region().pais==='US'?'claims':'concesiones')+' conocidos. Confirma permiso y acceso.</p>';
    D.bateas.forEach(function(b,i){h+='<div class="cbt-i"><button class="cbt-n b" data-bat="'+i+'">B'+(i+1)+'</button><button class="cbt-t" data-bat="'+i+'"><b>'+b.km2+' km² sin muestra</b><span>'+(b.ref?'a '+fk(b.ref_km)+' de '+esc(b.ref)+' · ':'')+'camino a '+b.camino_m+' m</span></button></div>';});}
  var m=D.muestras,X=[];if(m){if(m.sin_n>=10)X.push('Donde no hay muestras se escaparon '+m.sin_escapan+' de '+m.sin_n+' minas; donde sí hay, '+m.con_escapan+' de '+m.con_n+'.');}if(D.aluvion&&D.aluvion.n>=20)X.push('Sobre arena o grava se escaparon '+D.aluvion.escapan+' de '+D.aluvion.n+'; sobre roca, '+D.aluvion.roca_escapan+' de '+D.aluvion.roca_n+'.');if(D.sin_ubicar)X.push(D.sin_ubicar+' lugares históricos no se pudieron ubicar y no están en el mapa.');if(D.falta&&D.falta.length)X.push('Faltan capas en esta región: '+D.falta.map(function(f){return{alteracion:'alteración de satélite',arroyos:'arroyos',labores_topo:'labores del mapa topográfico',placer_cerrado:'claims de placer cerrados'}[f]||f;}).join(', ')+'.');
  if(X.length)h+='<h3>Lo que todavía se escapa</h3><ul class="cbt-u"><li>'+X.join('</li><li>')+'</li></ul>';
  h+='<div class="cbt-c"><button data-off="1">Quitar del mapa</button></div>';panel.innerHTML=h;panel.scrollTop=top;}
function fila(t){var lim=A.limite?A.limite(t.la,t.lo):'',P=A.st.pos,R=razones(t.ev,RC),nm=t.k==='t'?'Tramo de arroyo, '+fk(t.km):t.k==='a'?'Terreno sin arroyo, ~'+(t.cs.length*25)+' ha':esc(t.n),w=[];
  if(t.x.length)w.push('junto a '+esc(t.x.slice(0,2).join(', '))+(t.x.length>2?' y '+(t.x.length-2)+' más':''));if(t.k==='p'&&t.t)w.push(esc(t.t));if(R.length)w.push(R.slice(0,3).join(', '));if(!w.length)w.push('sólo por el modelo');if(P)w.push('a '+fk(km(P.lat,P.lon,t.la,t.lo)));
  var e=t.e===3?(t.b?'En tu bitácora':'Marcado por ti'):t.e===2?'Recorrido':t.e===1?'A medias ('+Math.round(t.f*100)+' %)':'';
  return'<div class="cbt-i'+(flash===t?' f':'')+'" data-it="'+t.i+'"><button class="cbt-n e'+t.e+'" data-ir="'+t.i+'">'+t.i+'</button><button class="cbt-t" data-ir="'+t.i+'"><b><i style="background:'+CL[t.c].h+'"></i>'+nm+'</b><span>'+w.join(' · ')+'</span>'+(e||lim?'<span>'+(e?'<em>'+e+'</em>':'')+(lim?'<em class="l">'+esc(lim)+'</em>':'')+'</span>':'')+'</button><button class="cbt-v'+(t.e>=2?' on':'')+'" data-ok="'+t.i+'" aria-label="'+(t.m?'Desmarcar':'Marcar como revisado')+'">✓</button></div>';}
function clic(ev){var b=ev.target.closest('button');if(!b)return;var d=b.dataset;
  if(d.x)cerrar();else if(d.off){activar(false);cerrar();}
  else if(d.modo){modo=d.modo;pinta();}else if(d.inc){inc=+d.inc;pinta();}
  else if(d.plan)armar();else if(d.mas){shown+=60;pinta();}
  else if(d.ir)ir(plan.it[d.ir-1]);else if(d.ok){var t=plan.it[d.ok-1];if(t.e>=2&&!t.m){A.toast(t.b?'Está en tu bitácora':'Ya lo recorriste con el GPS');return;}marcar(t);}
  else if(d.bat){var q=D.bateas[+d.bat];cerrar();A.goTo(q.lat,q.lon,14);A.select(q.lat,q.lon);}
  else if(d.trk)usarRecorrido();else if(d.exp)bajar();else if(d.imp)subir();}
function armar(){var z={r:D.id,inc:inc};if(modo==='dist'){var q=A.distritoEn(A.st.lat,A.st.lon);if(!q){plan={error:'El centro del mapa no cae en ningún distrito. Muévelo o usa "Lo que veo en el mapa".',z:{},it:[]};pinta();return;}z.box=q.box.slice();z.n=q.n;}else{z.box=visible();z.n='Zona elegida en el mapa';}
  shown=30;flash=null;var r=hacerPlan(z);if(r.error)plan={error:r.error,z:{},it:[]};pinta();A.redraw();}
function exportar(){wsave();return JSON.stringify({app:'Buscador de oro',que:'cobertura',v:1,fecha:new Date().toISOString(),recorrido:load('oro.cbt.w',''),marcas:marks,plan:load('oro.cbt.plan',null)});}
function importar(s){var j;try{j=JSON.parse(s);}catch(e){return false;}if(!j||j.que!=='cobertura')return false;var p=0;String(j.recorrido||'').split(',').forEach(function(t){if(!t)return;p+=parseInt(t,36);if(isFinite(p))walk.add(p);});(j.marcas||[]).forEach(function(m){if(!marks.some(function(q){return q[0]===m[0]&&q[1]===m[1]&&q[2]===m[2];}))marks.push(m);});wsave();store('oro.cbt.m',marks);if(plan&&plan.it)estados();return true;}
function bajar(){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([exportar()],{type:'application/json'}));a.download='cobertura-oro.json';a.click();setTimeout(function(){URL.revokeObjectURL(a.href);},5000);}
function subir(){var f=document.createElement('input');f.type='file';f.accept='.json,application/json';f.onchange=function(){var r=new FileReader();r.onload=function(){A.toast(importar(r.result)?'Avance importado':'Ese archivo no es un avance de cobertura');pinta();A.redraw();};r.readAsText(f.files[0]);};f.click();}
/* al cambiar de región, o al arrancar */
function region(){if(!A)return;D=null;plan=null;flash=null;if(!on)return;cargar(function(ok){if(!ok){if(A.modo)A.modo(false);}else{var z=load('oro.cbt.plan',null);if(z&&z.r===D.id){inc=z.inc;hacerPlan(z);}if(A.modo)A.modo(true);}if(open_)pinta();A.redraw();});}
function init(api){A=api;wload();on=!!load('oro.cbt.on',false);window.addEventListener('pagehide',function(){if(dirty)wsave();});document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden'&&dirty)wsave();});region();}
window.CoberturaTotal={init:init,region:region,draw:draw,tap:tap,pos:pos,ficha:ficha,abrir:abrir,cerrar:cerrar,activar:activar,activo:function(){return on;},clase:function(a,o){return on&&D?clase(a,o):0;},bitacora:function(){if(plan&&plan.it){estados();if(open_)pinta();}},exportar:exportar,importar:importar,_:{plan:function(){return plan;},hacerPlan:hacerPlan,datos:function(){return D;},andado:function(){return walk;},clase:clase}};
})();
