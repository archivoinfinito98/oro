/* Foto de la roca v1.0 — módulo autónomo para Buscador de oro.
   Todo el análisis corre en el teléfono y sin internet. La foto sólo sale del teléfono si el usuario pulsa compartir.
   No usa claves de API ni manda nada por su cuenta. Son PISTAS de color y textura, no identifican minerales.
   Uso: FotoRoca.init({...}); FotoRoca.open({at:{lat,lon,acc}, contexto:{...}}).  Enganches exactos: INTEGRACION.md */
(function(root){'use strict';

/* ---------- 1. análisis (sin DOM: también se usa en las pruebas) ---------- */
var LADO=480;            /* lado mayor de la imagen que se analiza */
var U={                  /* umbrales; ver ia/medir_color.js para lo que se midió con ellos */
  borrosa:5.5,           /* varianza del laplaciano relativa al contraste (ver INTEGRACION.md) */
  oscura:42,quemado:0.12,  /* percentil 95 de L en toda la foto; fracción quemada dentro del círculo */
  blancoL:62,blancoC:15,
  negroL:30,negroC:11,brilloDL:26
};
function lab(r,g,b){
  function f(v){v/=255;return v>0.04045?Math.pow((v+0.055)/1.055,2.4):v/12.92;}
  var R=f(r),G=f(g),B=f(b),X=(0.4124*R+0.3576*G+0.1805*B)/0.95047,Y=0.2126*R+0.7152*G+0.0722*B,Z=(0.0193*R+0.1192*G+0.9505*B)/1.08883;
  function h(t){return t>0.008856?Math.cbrt(t):7.787*t+16/116;}
  var fx=h(X),fy=h(Y),fz=h(Z);return[116*fy-16,500*(fx-fy),200*(fy-fz)];
}
/* box blur separable (integral) sobre Float32 */
function caja(a,w,h,r){var I=new Float64Array((w+1)*(h+1)),o=new Float32Array(w*h),x,y;
  for(y=0;y<h;y++){var s=0;for(x=0;x<w;x++){s+=a[y*w+x];I[(y+1)*(w+1)+x+1]=I[y*(w+1)+x+1]+s;}}
  for(y=0;y<h;y++){var y0=Math.max(0,y-r),y1=Math.min(h,y+r+1);for(x=0;x<w;x++){var x0=Math.max(0,x-r),x1=Math.min(w,x+r+1);
    o[y*w+x]=(I[y1*(w+1)+x1]-I[y0*(w+1)+x1]-I[y1*(w+1)+x0]+I[y0*(w+1)+x0])/((y1-y0)*(x1-x0));}}return o;}
/* zona: {x,y,r} en fracciones del ancho/alto/lado menor; r>=1 = foto completa */
function analizar(img,zona){
  var w=img.width,h=img.height,d=img.data,n=w*h,i,x,y;
  zona=zona||{x:.5,y:.5,r:.42};var R=zona.r*Math.min(w,h),cx=zona.x*w,cy=zona.y*h,todo=zona.r>=1;
  var L=new Float32Array(n),A=new Float32Array(n),B=new Float32Array(n),M=new Uint8Array(n),nz=0,sL=0,sL2=0,quem=0,hist=new Uint32Array(101);
  for(i=0;i<n;i++){var r=d[i*4],g=d[i*4+1],b=d[i*4+2],q=lab(r,g,b);L[i]=q[0];A[i]=q[1];B[i]=q[2];hist[Math.max(0,Math.min(100,Math.round(q[0])))]++;
    x=i%w;y=(i-x)/w;if(todo||(x-cx)*(x-cx)+(y-cy)*(y-cy)<=R*R){M[i]=1;nz++;sL+=q[0];sL2+=q[0]*q[0];if(r>251&&g>251&&b>251)quem++;}}
  var p95=100,ac=0;while(p95>0&&ac<n*0.05)ac+=hist[p95--];
  nz=nz||1;var mL=sL/nz,sd=Math.sqrt(Math.max(0,sL2/nz-mL*mL));
  /* enfoque: varianza del laplaciano de L relativa al contraste de la zona */
  var ls=0,ls2=0,ln=0;for(y=1;y<h-1;y++)for(x=1;x<w-1;x++){i=y*w+x;if(!M[i])continue;var lp=4*L[i]-L[i-1]-L[i+1]-L[i-w]-L[i+w];ls+=lp;ls2+=lp*lp;ln++;}
  var lv=ln?ls2/ln-(ls/ln)*(ls/ln):0,enf=100*lv/(sd*sd+25);
  /* textura local y brillos */
  var L1=caja(L,w,h,2),L2=new Float32Array(n);for(i=0;i<n;i++)L2[i]=L[i]*L[i];var q2=caja(L2,w,h,6),q1=caja(L,w,h,6);
  var masc=new Uint8Array(n);   /* 1 blanco · 2 óxido rojo · 3 óxido ocre/café · 4 amarillo brillante · 5 oscuro brillante · 6 vetilla */
  var c=[0,0,0,0,0,0,0],osc=0;
  for(i=0;i<n;i++){if(!M[i])continue;
    var l=L[i],a=A[i],bb=B[i],C=Math.sqrt(a*a+bb*bb),H=Math.atan2(bb,a)*180/Math.PI,sdl=Math.sqrt(Math.max(0,q2[i]-q1[i]*q1[i])),k=0;
    if(l>U.blancoL&&C<U.blancoC&&!(d[i*4]>252&&d[i*4+1]>252&&d[i*4+2]>252))k=1;
    else if(l>=14&&l<74&&C>17&&H>=18&&H<58)k=2;
    else if(l>=20&&l<80&&C>22&&H>=58&&H<80)k=3;
    else if(l>42&&C>30&&H>=76&&H<102&&sdl>11)k=4;
    if(l<U.negroL&&C<U.negroC)osc++;
    if(k===0&&C<U.negroC+3&&q1[i]<42&&sdl>9&&(l<U.negroL||l-q1[i]>U.brilloDL))k=5;
    masc[i]=k;c[k]++;}
  /* vetillas: líneas claras y poco coloridas, más claras que ambos lados */
  var ve=vetillas(L1,A,B,M,w,h,masc);
  for(i=0;i<7;i++)c[i]/=nz;
  return{w:w,h:h,masc:masc,zona:zona,
    calidad:{enfoque:+enf.toFixed(1),luz:Math.round(mL),contraste:Math.round(sd),quemado:+(quem/nz).toFixed(3),borrosa:enf<U.borrosa,oscura:p95<U.oscura,muyClara:quem/nz>U.quemado},
    pct:{blanco:r1(c[1]),rojo:r1(c[2]),ocre:r1(c[3]),oxidos:r1(c[2]+c[3]),amarillo:r1(c[4]),negro:r1(c[5]),oscuro:r1(osc/nz)},
    vetillas:ve};
}
function r1(v){return Math.round(v*1000)/10;}
function vetillas(L,A,B,M,w,h,masc){
  var n=w*h,V=new Uint8Array(n),D=[[1,0],[0,1],[1,1],[1,-1]],S=[4,8],i,x,y,k,s;
  for(y=12;y<h-12;y++)for(x=12;x<w-12;x++){i=y*w+x;if(!M[i]||L[i]<45)continue;if(A[i]*A[i]+B[i]*B[i]>400)continue;var ok=false;
    for(s=0;s<2&&!ok;s++)for(k=0;k<4&&!ok;k++){var dd=(k>1?Math.round(S[s]*0.72):S[s]),o=D[k][1]*dd*w+D[k][0]*dd;if(L[i]-L[i+o]>9&&L[i]-L[i-o]>9)ok=true;}
    if(ok)V[i]=1;}
  /* componentes conexas y forma (segundo momento) */
  var lbl=new Int32Array(n),st=[],out=[],id=0,mn=Math.min(w,h);
  for(i=0;i<n;i++){if(!V[i]||lbl[i])continue;id++;st.length=0;st.push(i);lbl[i]=id;var P=[],sx=0,sy=0,xx=0,yy=0,xy=0;
    while(st.length){var p=st.pop(),px=p%w,py=(p-px)/w;P.push(p);sx+=px;sy+=py;xx+=px*px;yy+=py*py;xy+=px*py;
      for(var dy=-1;dy<=1;dy++)for(var dx=-1;dx<=1;dx++){var qx=px+dx,qy=py+dy;if(qx<0||qy<0||qx>=w||qy>=h)continue;var q=qy*w+qx;if(V[q]&&!lbl[q]){lbl[q]=id;st.push(q);}}}
    var m=P.length;if(m<40)continue;var ux=sx/m,uy=sy/m,cxx=xx/m-ux*ux,cyy=yy/m-uy*uy,cxy=xy/m-ux*uy,t=Math.sqrt((cxx-cyy)*(cxx-cyy)/4+cxy*cxy),e1=(cxx+cyy)/2+t,e2=Math.max(.3,(cxx+cyy)/2-t),len=Math.sqrt(12*e1),anc=Math.sqrt(12*e2);
    if(len>mn*0.16&&len/anc>4.5){out.push({largo:r1(len/mn),ancho:r1(anc/mn),rumbo:Math.round((Math.atan2(2*cxy,cxx-cyy)*90/Math.PI+180)%180)});for(k=0;k<m;k++)masc[P[k]]=6;}}
  out.sort(function(a,b){return b.largo-a.largo;});return out.slice(0,12);
}
/* niveles en palabras: 0 nada, 1 algo, 2 bastante */
function nivel(v,a,b){return v>=b?2:v>=a?1:0;}
function pistas(R){var p=R.pct;return{
  blanco:nivel(p.blanco,8,35),oxidos:nivel(p.oxidos,6,25),amarillo:nivel(p.amarillo,1.5,8),negro:nivel(p.negro,8,30),vetillas:nivel(R.vetillas.length,1,3)};}

/* ---------- 2. prueba del brillo amarillo (clave clásica de campo; no es IA) ---------- */
var CLAVE=[
  {k:'raya',q:'Raya en porcelana sin esmaltar (reverso de un azulejo)',o:[['ama','Amarilla dorada'],['neg','Verde-negra'],['bla','Blanca o sin color']]},
  {k:'nav',q:'¿La navaja de acero lo raya?',o:[['si','Sí, fácil'],['no','No, es más duro']]},
  {k:'agu',q:'Apriétalo con una aguja',o:[['aplasta','Se aplasta o se marca'],['quiebra','Se quiebra en polvo'],['lamina','Se abre en laminitas']]},
  {k:'gir',q:'Gíralo, y luego míralo en la sombra',o:[['igual','Siempre amarillo'],['cambia','Se prende y se apaga']]},
  {k:'pes',q:'En la batea con agua',o:[['fondo','Se queda al fondo, atrás'],['flota','El agua se lo lleva']]}];
var PTS={   /* a favor (+) o en contra (−) de cada mineral */
  raya:{ama:{oro:3,pir:-3,cal:-3,mic:-2},neg:{oro:-4,pir:2,cal:2,mic:-2},bla:{oro:-4,pir:-2,cal:-2,mic:3}},
  nav:{si:{oro:1,pir:-4,cal:1,mic:1},no:{oro:-4,pir:3,cal:-3,mic:-3}},
  agu:{aplasta:{oro:4,pir:-4,cal:-3,mic:-3},quiebra:{oro:-4,pir:2,cal:2,mic:-2},lamina:{oro:-4,pir:-3,cal:-3,mic:4}},
  gir:{igual:{oro:2,pir:0,cal:0,mic:-3},cambia:{oro:-2,pir:1,cal:1,mic:2}},
  pes:{fondo:{oro:2,pir:0,cal:0,mic:-3},flota:{oro:-3,pir:0,cal:0,mic:2}}};
var NOM={oro:'oro nativo',pir:'pirita',cal:'calcopirita',mic:'mica'};
function clave(r){var s={oro:0,pir:0,cal:0,mic:0},n=0,k,m;for(k in r)if(PTS[k]&&PTS[k][r[k]]){n++;for(m in s)s[m]+=PTS[k][r[k]][m];}
  if(!n)return null;var o=Object.keys(s).sort(function(a,b){return s[b]-s[a];}),t;
  if(n<2)return{n:n,m:null,t:'Falta al menos otra prueba para decir algo.'};
  if(o[0]==='oro'&&s.oro>=5&&(r.agu==='aplasta'||r.raya==='ama')&&n>=3)t='Tus pruebas <b>son compatibles con oro</b>. Guárdalo aparte y llévalo a que lo revisen: sólo un ensaye lo confirma.';
  else if(s[o[0]]<=0)t='Las respuestas se contradicen. Repite las pruebas con un pedacito limpio.';
  else if(o[0]==='oro')t='Todavía puede ser oro, pero falta comprobar. Haz la de la aguja y la de la raya.';
  else if(s[o[0]]-s[o[1]]<2)t='No parece oro. Puede ser '+NOM[o[0]]+' o '+NOM[o[1]]+'.';
  else t='No parece oro: se comporta como <b>'+NOM[o[0]]+'</b>.';
  return{n:n,m:o[0],t:t,s:s};}

/* ---------- 3. IndexedDB ---------- */
var BD='oro-fotos',DB=null;
function db(){return DB||(DB=new Promise(function(ok,no){var q;try{q=indexedDB.open(BD,1);}catch(e){DB=null;no(e);return;}
  q.onupgradeneeded=function(){var s=q.result.createObjectStore('fotos',{keyPath:'id'});s.createIndex('log','log');};
  q.onsuccess=function(){q.result.onversionchange=function(){q.result.close();DB=null;};ok(q.result);};q.onerror=function(){DB=null;no(q.error);};}));}
function tx(modo,fn){return db().then(function(D){return new Promise(function(ok,no){var t=D.transaction('fotos',modo),r=fn(t.objectStore('fotos'));t.oncomplete=function(){ok(r&&'result'in r?r.result:undefined);};t.onerror=t.onabort=function(){no(t.error||new Error('IndexedDB'));};});});}
function getF(id){return tx('readonly',function(s){return s.get(id);});}
function putF(f){return tx('readwrite',function(s){return s.put(f);});}
function delF(id){return tx('readwrite',function(s){return s['delete'](id);});}
function todas(){return tx('readonly',function(s){return s.getAll();});}
function deLog(log){return tx('readonly',function(s){return s.index('log').getAll(String(log));});}
/* se guarda como ArrayBuffer: los Blob en IndexedDB fallan en algunos Safari */
function b2a(b){return new Promise(function(ok,no){var r=new FileReader();r.onload=function(){ok(r.result);};r.onerror=no;r.readAsArrayBuffer(b);});}
function a2b(a){return new Blob([a],{type:'image/jpeg'});}
function a2u(a){var u=new Uint8Array(a),s='',i;for(i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return'data:image/jpeg;base64,'+btoa(s);}
function u2a(u){var s=atob(String(u).split(',')[1]||''),a=new Uint8Array(s.length);for(var i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return a.buffer;}

/* ---------- 4. utilidades de pantalla ---------- */
var H={toast:function(t){try{console.log(t);}catch(e){}},guardar:null,borrar:null};
var S=null;   /* estado de la hoja abierta */
function $(i){return document.getElementById(i);}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
var SV={cam:'<path d="M4 8h3l2-3h6l2 3h3v11H4V8Z"/><circle cx="12" cy="13" r="3.5"/>',img:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m4 17 5-5 4 4 3-3 4 4"/><circle cx="9" cy="9" r="1.4"/>',x:'<path d="M6 6l12 12M18 6 6 18"/>',ok:'<path d="m5 12 5 5L20 7"/>',share:'<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 14v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5"/>',warn:'<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17v.5"/>',chev:'<path d="m6 9 6 6 6-6"/>',trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',copy:'<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/>'};
function ic(n){return'<svg class="i" viewBox="0 0 24 24" aria-hidden="true">'+SV[n]+'</svg>';}
function lienzo(src,lado){var w=src.naturalWidth||src.width,h=src.naturalHeight||src.height,k=Math.min(1,lado/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));var g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(src,0,0,c.width,c.height);return c;}
function jpg(c,q){return new Promise(function(ok,no){c.toBlob(function(b){b?ok(b):no(new Error('jpeg'));},'image/jpeg',q);});}
function leer(file){return new Promise(function(ok,no){var u=URL.createObjectURL(file),im=new Image();im.onload=function(){ok(im);setTimeout(function(){URL.revokeObjectURL(u);},4000);};im.onerror=function(){URL.revokeObjectURL(u);no(new Error('imagen'));};im.src=u;});}

/* ---------- 5. pantalla ---------- */
function caja0(){var e=$('frBox');if(e)return e;e=document.createElement('div');e.id='frBox';e.className='fr';e.hidden=true;e.setAttribute('role','dialog');e.setAttribute('aria-label','Foto de la roca');document.body.appendChild(e);
  document.addEventListener('keydown',function(ev){if(ev.key==='Escape'&&S)cerrar();});return e;}
var AVISO='<div class="fr-n warn">'+ic('warn')+'<div><b>Sin medir:</b> esta función no se ha probado con fotos reales de oro nativo, gossan ni veta de cuarzo lechoso. No la uses para confirmarlos ni para descartarlos.</div></div>';
var FIABLE='<details class="fr-det" id="frF"><summary>Qué tan confiable es'+ic('chev')+'</summary>'+AVISO+'<p>Se midió con 392 fotos de 126 piedras de laboratorio, no de campo:</p><ul class="fr-ol"><li>El brillo amarillo no se marcó en ninguna de 6 fotos de pirita. Que salga 0 % no descarta nada.</li><li>La mitad de las fotos de roca con óxido (7 de 14) salió sin pistas.</li><li>El blanco no distingue cuarzo de calcita.</li><li>El 7 % de las fotos de roca común (12 de 183) salió como «vale la pena revisar más».</li></ul></details>';
function cab(t){return'<div class="fr-h"><h2>'+t+'</h2><button class="fr-x" id="frX" aria-label="Cerrar">'+ic('x')+'</button></div>';}
function open(o){o=o||{};S={at:o.at||null,ctx:o.contexto||{},onDone:o.onDone||null,pruebas:{},zona:{x:.5,y:.5,r:.42},capa:'',coords:false,log:o.log||null};inicio();}
function cerrar(){S=null;var e=$('frBox');if(e){e.hidden=true;e.innerHTML='';}}
function inicio(err){var e=caja0();e.innerHTML=cab('Foto de la roca')+'<div class="fr-b">'+(err?'<div class="fr-n bad">'+ic('warn')+'<div>'+esc(err)+'</div></div>':'')+
  '<p class="fr-l">Te ayuda a decidir si vale la pena seguir aquí. Lee colores y vetillas en tu teléfono, sin internet. <b>Da pistas, no identifica minerales.</b></p>'+
  '<ol class="fr-ol"><li>Rompe un pedazo: la cara fresca y seca dice más que la costra. Usa lentes de seguridad.</li><li>Ponlo a la sombra, con una moneda o la navaja al lado como escala.</li><li>Acércate hasta llenar la foto y toca la pantalla para enfocar.</li></ol>'+
  AVISO+'<div class="fr-bs"><label class="fr-bt pri">'+ic('cam')+'Tomar foto<input type="file" id="frCam" accept="image/*" capture="environment"></label><label class="fr-bt">'+ic('img')+'Elegir de la galería<input type="file" id="frGal" accept="image/*"></label></div></div>';
  e.hidden=false;e.scrollTop=0;$('frX').onclick=cerrar;
  $('frCam').onchange=$('frGal').onchange=function(){var f=this.files&&this.files[0];if(f)cargar(f);};}
function cargar(file){var me=S;return leer(file).then(function(im){if(S!==me)return;
    S.img=lienzo(im,1280);S.an=lienzo(im,LADO);S.dat=S.an.getContext('2d').getImageData(0,0,S.an.width,S.an.height);
    S.blob=null;jpg(S.img,.85).then(function(b){if(S===me){S.blob=b;}});medir();resultado();
  },function(){if(S===me)inicio('No pude abrir esa foto. Prueba con otra en JPG o PNG.');});}
function medir(){var t=(root.performance||Date).now();S.R=analizar(S.dat,S.zona);S.R.ms=Math.round((root.performance||Date).now()-t);}
var COL={blanco:[1],oxidos:[2,3],amarillo:[4],negro:[5],vetillas:[6]},PIN={blanco:[60,170,255],oxidos:[255,60,30],amarillo:[255,0,200],negro:[0,230,120],vetillas:[0,220,255]};
function pinta(){var c=$('frC');if(!c||!S)return;var w=S.an.width,h=S.an.height;c.width=S.img.width;c.height=S.img.height;var g=c.getContext('2d');g.drawImage(S.img,0,0);
  if(S.capa){var m=document.createElement('canvas');m.width=w;m.height=h;var mg=m.getContext('2d'),im=mg.createImageData(w,h),k=COL[S.capa],p=PIN[S.capa];for(var i=0;i<w*h;i++)if(k.indexOf(S.R.masc[i])>=0){im.data[i*4]=p[0];im.data[i*4+1]=p[1];im.data[i*4+2]=p[2];im.data[i*4+3]=165;}mg.putImageData(im,0,0);g.imageSmoothingEnabled=false;g.drawImage(m,0,0,c.width,c.height);}
  if(S.zona.r<1){var R=S.zona.r*Math.min(c.width,c.height);g.save();g.beginPath();g.rect(0,0,c.width,c.height);g.moveTo(S.zona.x*c.width+R,S.zona.y*c.height);g.arc(S.zona.x*c.width,S.zona.y*c.height,R,0,2*Math.PI);g.fillStyle='rgba(0,0,0,.42)';g.fill('evenodd');g.beginPath();g.arc(S.zona.x*c.width,S.zona.y*c.height,R,0,7);g.lineWidth=Math.max(3,c.width/220);g.strokeStyle='#f0c75c';g.stroke();g.restore();}}
var TXT={
  blanco:{t:'Blanco lechoso',si:'Puede ser cuarzo.',no:'También puede ser calcita, yeso, feldespato, caliza o mármol.',p:'Rayado: el cuarzo raya el vidrio y la navaja no lo raya. Si la navaja lo raya, es calcita o yeso.'},
  oxidos:{t:'Rojo, ocre y café',si:'Puede ser óxido de hierro: limonita, hematita o gossan (la costra que deja una veta de sulfuros al oxidarse).',no:'También lo dan el granito rosa, el barro rojo, el barniz del desierto, una tela o mesa de color y la luz del atardecer.',p:'Rómpela: si el color sigue adentro, con huecos cuadrados o cuarzo, interesa. Si es sólo la cáscara, vale poco.'},
  amarillo:{t:'Amarillo con brillo',si:'Hay puntos amarillos que brillan.',no:'Casi siempre es pirita, mica o calcopirita. Una foto no distingue el oro de ellas.',p:'Haz la prueba del brillo amarillo, aquí abajo.'},
  negro:{t:'Oscuro con brillo',si:'Puede ser magnetita, hematita, galena o turmalina.',no:'También puede ser mica negra, basalto, vidrio volcánico o una piedra mojada.',p:'Acerca un imán: la magnetita se pega. La galena pesa mucho y se parte en cubitos.'},
  vetillas:{t:'Líneas claras (vetillas)',si:'Pueden ser vetillas de cuarzo que rellenan grietas.',no:'También las da la calcita, un rayón, el pasto o un reflejo.',p:'Ráyalas con la navaja: el cuarzo no se deja. Mira si tienen óxido en las orillas.'}};
var NV=['Casi nada','Algo','Bastante'];
function consejo(R,nv,no){var p=pistas(R),q=R.calidad,L=+nv||0,t,c,d1;
  if(q.borrosa||q.oscura)return{c:'warn',t:'Repite la foto primero',d:'Así como está, los números de abajo no son confiables.'};
  if(p.blanco&&p.oxidos){c='ok';t='Vale la pena revisar más';d1='Hay blanco y óxidos juntos. Si el blanco es cuarzo, esa mezcla acompaña a muchas vetas con oro, aunque la mayoría no lo trae.';}
  else if(p.vetillas&&p.oxidos){c='ok';t='Vale la pena revisar más';d1='Hay líneas claras y óxidos. Busca de dónde salió la piedra.';}
  else if(p.amarillo){c='gold';t='Haz la prueba antes de emocionarte';d1='Hay brillo amarillo. Con la aguja y la raya sales de dudas en un minuto.';}
  else if(p.oxidos){c='gold';t='Revisa si el óxido entra en la roca';d1='Hay color de óxido, sin blanco claro. Rompe otro pedazo y busca cuarzo.';}
  else if(p.blanco){c='gold';t='Busca la parte manchada';d1='Se ve blanco limpio. El cuarzo muy limpio suele venir sin oro: busca el que tenga óxido o huecos.';}
  else{c='info';t='La foto no da pistas a favor';d1='No se ve cuarzo ni óxidos claros. Eso no descarta oro: el oro fino no se ve en una foto.';}
  var d=d1;if(L)d+=' El mapa marca nivel '+L+' de 5 en este punto'+(L>=4?(no?'.':'. Donde esté permitido, prueba con batea o detector.'):L===3?'.':', bajo: no te detengas mucho sin otra prueba.');
  if(no){d+=' <b>Aquí no se puede sacar nada:</b> '+esc(no);if(c==='ok')c='warn';}
  return{c:c,t:t,d:d};}
function resultado(){var e=caja0(),R=S.R,q=R.calidad,p=pistas(R),av=[],c=consejo(R,S.ctx.nivel,S.ctx.prohibido),h;
  if(q.borrosa)av.push('Está <b>borrosa</b>. Limpia el lente y toca la pantalla para enfocar.');
  if(q.oscura)av.push('Está <b>oscura</b>. Busca más luz, sin flash directo.');
  if(q.muyClara)av.push('Tiene partes <b>quemadas por el sol</b>. Tómala a la sombra.');
  h=cab('Foto de la roca')+'<div class="fr-b"><div class="fr-c"><canvas id="frC"></canvas></div>'+
    '<div class="fr-z"><span>Toca la roca. Que en el círculo quede <b>pura roca</b>, sin fondo ni mano.</span><div class="fr-sg">'+[['.24','Chico'],['.42','Mediano'],['1','Toda']].map(function(z){return'<button data-z="'+z[0]+'"'+(+z[0]===S.zona.r?' class="on"':'')+'>'+z[1]+'</button>';}).join('')+'</div></div>';
  av.forEach(function(a){h+='<div class="fr-n warn">'+ic('warn')+'<div>'+a+'</div></div>';});
  h+='<div class="fr-n '+c.c+'"><div><b class="fr-t">'+c.t+'</b>'+c.d+'</div></div>'+
    '<label class="fr-k"><input type="checkbox" id="frEsc"'+(S.escala?' checked':'')+'><span>Hay una moneda, navaja o regla en la foto<small>La app no sabe medir el tamaño sola; sin escala nadie puede.</small></span></label>';
  h+='<h3>Lo que se ve</h3><p class="fr-l">Porcentaje del área del círculo. Toca una pista para verla marcada en la foto.</p>';
  Object.keys(TXT).forEach(function(k){var v=k==='vetillas'?(R.vetillas.length||''):R.pct[k]+' %',n=p[k];
    h+='<button class="fr-p n'+n+(S.capa===k?' on':'')+'" data-c="'+k+'" aria-pressed="'+(S.capa===k)+'"><span class="fr-d" style="background:rgb('+PIN[k]+')"></span><span><b>'+TXT[k].t+'</b><small>'+NV[n]+'</small></span><span class="fr-v">'+v+'</span></button>';
    if(n)h+='<div class="fr-w"><p>'+TXT[k].si+' '+TXT[k].no+'</p><p><b>Compruébalo:</b> '+TXT[k].p+'</p></div>';});
  h+='<details class="fr-det"'+(p.amarillo||Object.keys(S.pruebas).length?' open':'')+'><summary>Prueba del brillo amarillo'+ic('chev')+'</summary><p class="fr-l">¿Oro, pirita, calcopirita o mica? Haz las que puedas con un granito suelto, aunque la app no haya marcado amarillo.</p>';
  CLAVE.forEach(function(x){h+='<div class="fr-q">'+x.q+'</div><div class="fr-sg w">'+x.o.map(function(o){return'<button data-q="'+x.k+'" data-a="'+o[0]+'"'+(S.pruebas[x.k]===o[0]?' class="on"':'')+'>'+o[1]+'</button>';}).join('')+'</div>';});
  h+='<div id="frR"></div><p class="fr-f">Nunca uses ácidos ni mercurio: queman, envenenan y no hacen falta. No muelas ni calientes roca que huela a ajo: puede tener arsénico.</p></details>';
  h+=FIABLE+'<h3>Pregúntale a Claude</h3><p class="fr-l">Se abre el menú de compartir de tu teléfono con la foto y una pregunta ya escrita. Elige Claude ahí. Nada sale del teléfono hasta que tú lo elijas.</p>';
  if(S.at)h+='<label class="fr-k"><input type="checkbox" id="frGeo"'+(S.coords?' checked':'')+'><span>Incluir el lugar aproximado<small>'+esc(redondo(S.at))+' (redondeado a cerca de 1 km) y los nombres de minas cercanas.</small></span></label>';
  h+='<details class="fr-det"><summary>Ver el texto que se manda'+ic('chev')+'</summary><pre id="frT"></pre></details>'+
    '<div class="fr-bs"><button class="fr-bt pri" id="frS">'+ic('share')+'Preguntar a Claude</button><button class="fr-bt" id="frTx">'+ic('copy')+'Copiar texto</button></div>'+
    '<textarea id="frN" placeholder="Nota: dónde estaba, qué tan ancha es la veta…">'+esc(S.nota||'')+'</textarea>'+
    '<div class="fr-bs"><button class="fr-bt" id="frO">'+ic('cam')+'Otra foto</button>'+(S.onDone||H.guardar?'<button class="fr-bt pri" id="frG">'+ic('ok')+(S.onDone?'Usar en el registro':'Guardar en bitácora')+'</button>':'')+'</div>'+
    '<p class="fr-f">Medido en tu teléfono en '+R.ms+' ms. Los colores cambian con la luz y con cada cámara.</p></div>';
  var sc=e.scrollTop;e.innerHTML=h;e.hidden=false;e.scrollTop=S.visto?sc:0;S.visto=true;pinta();verClave();verTexto();
  $('frX').onclick=cerrar;
  $('frC').onclick=function(ev){var b=this.getBoundingClientRect();if(S.zona.r>=1)S.zona.r=.42;S.zona.x=(ev.clientX-b.left)/b.width;S.zona.y=(ev.clientY-b.top)/b.height;medir();resultado();};
  each(e,'[data-z]',function(b){b.onclick=function(){S.zona.r=+b.dataset.z;medir();resultado();};});
  each(e,'[data-c]',function(b){b.onclick=function(){S.capa=S.capa===b.dataset.c?'':b.dataset.c;each(e,'[data-c]',function(o){var on=o.dataset.c===S.capa;o.classList.toggle('on',on);o.setAttribute('aria-pressed',on);});pinta();if(S.capa&&$('frC').getBoundingClientRect().bottom<80)e.scrollTo({top:0,behavior:'smooth'});};});
  each(e,'[data-q]',function(b){b.onclick=function(){var k=b.dataset.q;if(S.pruebas[k]===b.dataset.a)delete S.pruebas[k];else S.pruebas[k]=b.dataset.a;each(e,'[data-q="'+k+'"]',function(o){o.classList.toggle('on',S.pruebas[k]===o.dataset.a);});verClave();verTexto();};});
  $('frEsc').onchange=function(){S.escala=this.checked;verTexto();};if($('frGeo'))$('frGeo').onchange=function(){S.coords=this.checked;verTexto();};
  $('frN').oninput=function(){S.nota=this.value;verTexto();};
  $('frS').onclick=preguntar;$('frTx').onclick=function(){copiar(texto()).then(function(ok){H.toast(ok?'Texto copiado':'No se pudo copiar');});};
  $('frO').onclick=function(){S.zona={x:.5,y:.5,r:.42};S.capa='';S.visto=false;S.pruebas={};S.escala=false;inicio();};
  if($('frG'))$('frG').onclick=guardar;}
function each(e,q,f){Array.prototype.forEach.call(e.querySelectorAll(q),f);}
function verClave(){var r=clave(S.pruebas),e=$('frR');if(e)e.innerHTML=r?'<div class="fr-n '+(r.m==='oro'&&/compatibles/.test(r.t)?'ok':'info')+'"><div>'+r.t+'</div></div>':'';}
function verTexto(){var e=$('frT');if(e)e.textContent=texto();}

/* ---------- 6. preguntar a Claude ---------- */
function redondo(a){return a.lat.toFixed(2)+', '+a.lon.toFixed(2);}
function plano(t){return String(t).replace(/<[^>]+>/g,'');}
function texto(){var R=S.R,p=R.pct,c=S.ctx,t=[],k=clave(S.pruebas),q=R.calidad;
  t.push('Estoy buscando oro en el campo (uso personal, con batea y detector). Te mando la foto de una roca. Ayúdame a decidir si vale la pena seguir aquí.','');
  if(S.coords&&S.at)t.push('Lugar aproximado (redondeado a ~1 km): '+redondo(S.at)+(c.region?', '+c.region:''));else if(c.region)t.push('Región: '+c.region);
  if(c.litologia)t.push('Roca según el mapa geológico: '+c.litologia);
  if(c.nivel)t.push('Nivel de mi mapa en esta celda: '+c.nivel+' de 5 (es un modelo, puede fallar)');
  var al=c.alteracion===2?'alteración alta (arcillas y óxidos de hierro)':c.alteracion===1?'alteración media (arcillas)':typeof c.alteracion==='string'?c.alteracion:'';if(al)t.push('Satélite Sentinel-2 en este punto: '+al);
  if(c.prohibido)t.push('Restricción del lugar: '+c.prohibido+' Tómalo en cuenta: no me recomiendes sacar nada aquí.');
  (c.cerca||[]).forEach(function(x){t.push('Cerca: '+x.t+(S.coords&&x.n?' «'+x.n+'»':'')+(x.d?' a '+x.d:''));});
  t.push('Escala en la foto: '+(S.escala?'sí, hay un objeto de tamaño conocido':'no'));
  t.push('Medidas de color hechas en el teléfono (pistas, no identificación): blanco lechoso '+p.blanco+' %, rojo-ocre '+p.oxidos+' %, amarillo con brillo '+p.amarillo+' %, oscuro con brillo '+p.negro+' %, líneas claras '+R.vetillas.length+(q.borrosa?'. La foto salió borrosa':'')+(q.oscura?'. La foto salió oscura':'')+'.');
  CLAVE.forEach(function(x){if(S.pruebas[x.k])t.push('Prueba — '+x.q+': '+x.o.filter(function(o){return o[0]===S.pruebas[x.k];})[0][1]);});
  if(k)t.push('Resultado de esas pruebas: '+plano(k.t));
  if(S.nota)t.push('Mi nota: '+S.nota);
  t.push('','Contesta en español, corto y claro:','1. ¿Qué rocas y minerales ves, y qué tan seguro estás de cada uno? Si la foto no alcanza, dilo.','2. ¿Es cuarzo de veta, o puede ser calcita, feldespato, cuarcita o mármol?','3. ¿El color rojizo es gossan o limonita de sulfuros oxidados, o sólo una costra superficial?','4. Si hay algo amarillo que brilla, ¿parece oro, pirita, calcopirita o mica? ¿Qué lo separa?','5. ¿Qué prueba sencilla hago ahora mismo (raya, navaja, aguja, imán, peso)? Sin ácidos ni mercurio.','6. ¿Sigo aquí, busco de dónde salió la piedra o me voy? ¿Qué te haría cambiar de opinión?','7. ¿Qué otra foto te ayudaría más?','No me digas que hay oro si no se ve con claridad.');
  return t.join('\n');}
function copiar(t){function fb(){var a=document.createElement('textarea');a.value=t;a.style.cssText='position:fixed;opacity:0';document.body.appendChild(a);a.select();var ok=false;try{ok=document.execCommand('copy');}catch(e){}a.remove();return ok;}
  if(navigator.clipboard&&navigator.clipboard.writeText)return navigator.clipboard.writeText(t).then(function(){return true;},fb);return Promise.resolve(fb());}
function bajar(b,n){var a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href);},8000);}
function sello(){var d=new Date();function z(v){return('0'+v).slice(-2);}return d.getFullYear()+z(d.getMonth()+1)+z(d.getDate())+'-'+z(d.getHours())+z(d.getMinutes());}
function preguntar(){var t=texto(),b=S.blob,n='roca-'+sello()+'.jpg',f=null;
  if(!b){H.toast('Preparando la foto, toca otra vez');return;}
  try{f=new File([b],n,{type:'image/jpeg'});}catch(e){}
  /* se copia el texto porque algunas apps reciben la foto y tiran el texto */
  copiar(t);
  if(f&&navigator.canShare&&navigator.canShare({files:[f]})){H.toast('El texto también quedó copiado: si no aparece, pégalo');
    navigator.share({files:[f],text:t,title:'Foto de la roca'})['catch'](function(e){if(e&&e.name==='AbortError')return;salida(b,n);});return;}
  salida(b,n);}
function salida(b,n){bajar(b,n);H.toast('Foto descargada y texto copiado. Abre Claude, adjunta la foto y pega el texto.',6000);}

/* ---------- 7. guardar, mostrar, exportar ---------- */
function resumen(){var R=S.R,p=R.pct,k=clave(S.pruebas);return{v:1,blanco:p.blanco,oxidos:p.oxidos,amarillo:p.amarillo,negro:p.negro,vetillas:R.vetillas.length,borrosa:R.calidad.borrosa,oscura:R.calidad.oscura,escala:!!S.escala,zona:{x:+S.zona.x.toFixed(2),y:+S.zona.y.toFixed(2),r:S.zona.r},pruebas:S.pruebas,prueba:k?plano(k.t):'',consejo:consejo(R,S.ctx.nivel,S.ctx.prohibido).t};}
function enPalabras(r){var a=['blanco '+r.blanco+' %','óxidos '+r.oxidos+' %'];if(r.amarillo>=1.5)a.push('amarillo '+r.amarillo+' %');if(r.vetillas)a.push(r.vetillas+' vetilla'+(r.vetillas>1?'s':''));return'Foto: '+a.join(', ')+'.'+(r.prueba?' '+r.prueba:'');}
function guardar(){var me=S,r=resumen(),id='f'+Date.now()+Math.random().toString(36).slice(2,6),b=$('frG');if(b.disabled)return;b.disabled=true;
  Promise.all([jpg(lienzo(S.img,256),.7).then(b2a),jpg(lienzo(S.img,1024),.75).then(b2a)]).then(function(a){
    var f={id:id,log:'',t:new Date().toISOString(),lat:me.at?me.at.lat:null,lon:me.at?me.at.lon:null,mini:a[0],foto:a[1],res:r,nota:me.nota||''};
    return putF(f).then(function(){if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()['catch'](function(){});
      var info={id:id,res:r,nota:f.nota,at:me.at,texto:enPalabras(r)};
      if(me.onDone){cerrar();me.onDone(info);return;}
      var log=H.guardar(info);if(log==null)return delF(id).then(function(){b.disabled=false;});
      return vincular(id,log).then(function(){cerrar();miniaturas(document);H.toast('Foto guardada en la bitácora');});});
  })['catch'](function(e){b.disabled=false;H.toast(e&&e.name==='QuotaExceededError'?'No hay espacio en el teléfono para la foto':'No se pudo guardar la foto. ¿Estás en modo privado?',5000);});}
function vincular(id,log){return getF(id).then(function(f){if(!f)return;f.log=String(log);return putF(f);});}
function borrarLog(log){return deLog(log).then(function(a){return Promise.all(a.map(function(f){return delF(f.id);}));});}
/* pone miniaturas en cada elemento [data-fr="<id del registro>"] que haya dentro de e */
function miniaturas(e){return todas().then(function(a){var m={};a.forEach(function(f){if(f.log)(m[f.log]=m[f.log]||[]).push(f);});
  each(e,'[data-fr]',function(x){var l=m[x.dataset.fr];x.innerHTML='';if(!l)return;l.forEach(function(f){var b=document.createElement('button');b.type='button';b.className='fr-m';b.setAttribute('aria-label','Ver foto de la roca');var i=new Image();i.alt='';i.src=a2u(f.mini);b.appendChild(i);b.onclick=function(ev){ev.stopPropagation();ver(f.id);};x.appendChild(b);});});return a.length;},function(){return 0;});}
function ver(id){return getF(id).then(function(f){if(!f)return;var e=caja0();S={ver:id};var r=f.res;e.innerHTML=cab('Foto guardada')+'<div class="fr-b"><img class="fr-g" alt="Foto de la roca" src="'+a2u(f.foto)+'"><p class="fr-l">'+new Date(f.t).toLocaleString('es-MX',{dateStyle:'medium',timeStyle:'short'})+(f.lat!=null?' · '+f.lat.toFixed(5)+', '+f.lon.toFixed(5):'')+'</p>'+
    '<p><b>'+esc(r.prueba||r.consejo+'.')+'</b></p><p class="fr-l">'+esc(enPalabras(r).replace(' '+r.prueba,''))+'</p>'+(f.nota?'<p>'+esc(f.nota)+'</p>':'')+'<div class="fr-bs"><button class="fr-bt" id="frD">'+ic('share')+'Sacar la foto</button><button class="fr-bt dan" id="frB">'+ic('trash')+'Borrar</button></div></div>';
  e.hidden=false;e.scrollTop=0;$('frX').onclick=cerrar;
  $('frD').onclick=function(){sacar(a2b(f.foto),'roca-'+f.t.slice(0,10)+'.jpg');};
  $('frB').onclick=function(){if(!confirm('¿Borrar esta foto?'))return;delF(id).then(function(){cerrar();if(H.borrar)H.borrar(id,f.log);H.toast('Foto borrada');});};});}
function sacar(b,n){var f=null;try{f=new File([b],n,{type:b.type});}catch(e){}if(f&&navigator.canShare&&navigator.canShare({files:[f]})){navigator.share({files:[f]})['catch'](function(){});return;}bajar(b,n);}
/* exportar: {app,tipo,fotos:[{…,mini:'data:…',foto:'data:…'}]}; completo=false deja sólo miniaturas (ligero, para pegar en Claude) */
function exportar(completo){return todas().then(function(a){return{app:'Buscador de oro',tipo:'fotos',version:1,exportado:new Date().toISOString(),fotos:a.map(function(f){var o={id:f.id,registro:f.log,t:f.t,lat:f.lat,lon:f.lon,res:f.res,nota:f.nota,mini:a2u(f.mini)};if(completo)o.foto=a2u(f.foto);return o;})};});}
function exportarArchivo(completo){return exportar(completo).then(function(j){if(!j.fotos.length){H.toast('Todavía no hay fotos guardadas');return 0;}sacar(new Blob([JSON.stringify(j)],{type:'application/json'}),'fotos-oro.json');return j.fotos.length;});}
function importar(txt){var j;try{j=typeof txt==='string'?JSON.parse(txt):txt;}catch(e){return Promise.resolve(-1);}if(!j||!Array.isArray(j.fotos))return Promise.resolve(-1);
  return todas().then(function(a){var h={};a.forEach(function(f){h[f.id]=1;});var n=0,p=[];j.fotos.forEach(function(f){if(!f||!f.id||h[f.id]||!/^data:image\/jpeg;base64,/.test(f.mini||''))return;n++;var m=u2a(f.mini);p.push(putF({id:String(f.id),log:String(f.registro||''),t:String(f.t||new Date().toISOString()),lat:typeof f.lat==='number'?f.lat:null,lon:typeof f.lon==='number'?f.lon:null,mini:m,foto:/^data:image\/jpeg;base64,/.test(f.foto||'')?u2a(f.foto):m,res:f.res||{},nota:String(f.nota||'')}));});return Promise.all(p).then(function(){return n;});});}
function uso(){return todas().then(function(a){var b=0;a.forEach(function(f){b+=f.mini.byteLength+f.foto.byteLength;});return{fotos:a.length,bytes:b};});}
/* borra fotos que se quedaron sin registro (p. ej. se canceló el registro nuevo) */
function limpiar(ids){var h={};(ids||[]).forEach(function(i){h[String(i)]=1;});var lim=Date.now()-36e5;return todas().then(function(a){return Promise.all(a.filter(function(f){return f.log?ids&&!h[f.log]:Date.parse(f.t)<lim;}).map(function(f){return delF(f.id);})).then(function(r){return r.length;});});}

var API={version:'1.0',init:function(o){for(var k in o)H[k]=o[k];return API;},open:open,cerrar:cerrar,cargar:cargar,vincular:vincular,borrar:delF,borrarLog:borrarLog,miniaturas:miniaturas,ver:ver,exportar:exportar,exportarArchivo:exportarArchivo,importar:importar,uso:uso,limpiar:limpiar,
  _:{analizar:analizar,pistas:pistas,clave:clave,consejo:consejo,lab:lab,U:U,LADO:LADO,texto:texto,estado:function(){return S;}}};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else root.FotoRoca=API;
})(typeof window!=='undefined'?window:globalThis);
