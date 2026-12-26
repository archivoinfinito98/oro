/* Herramientas de campo v1.0 · Buscador de oro. Módulo autónomo, sin red ni dependencias. Todo se queda en el teléfono.
   Vistas rápidas · carriles con avance · carro y guía · "Sigue el oro" (batea) · registro completo con foto · GPX.
   Uso: Campo.init(api) desde index.html; ver campoInit(). */
(function(root){'use strict';
var A=null,RAD=Math.PI/180;
function load(k,d){try{var v=JSON.parse(localStorage.getItem(k));return v==null?d:v;}catch(e){return d;}}
function store(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function m(a,o,b,p){var x=(p-o)*RAD*Math.cos((a+b)/2*RAD),y=(b-a)*RAD;return Math.sqrt(x*x+y*y)*6371000;}
function brg(a,o,b,p){return(Math.atan2((p-o)*Math.cos((a+b)/2*RAD),b-a)/RAD+360)%360;}
var CARD=['norte','noreste','este','sureste','sur','suroeste','oeste','noroeste'];
function card(b){return CARD[Math.round(b/45)%8];}
function fm(d){return d<1000?(d<20?Math.round(d):Math.round(d/10)*10)+' m':(d/1000).toFixed(1)+' km';}
function mas(la,lo,x,y){return[la+y/111200,lo+x/(111200*Math.cos(la*RAD))];}   /* suma metros este/norte */

/* ---------- vistas rápidas: cada una prende y apaga las capas de una vez ---------- */
var VIS={
  buscar:{t:'Dónde buscar',d:'Lugares, vetas, arroyos y concesiones',on:['heat','base','shade','claims','streams','traps','mines','vet','pep','trk']},
  vetas:{t:'Vetas y minas',d:'Vetas, minas viejas e historia',on:['base','shade','claims','mines','vet','trab','hist','pep','trk']},
  arroyos:{t:'Oro en arroyos',d:'Muestras con oro, arroyos y trampas',on:['base','shade','claims','streams','traps','smp','fuente','pep','trk']},
  todo:{t:'Todo',d:'Todas las capas',on:null}};
function vista(k){var v=VIS[k];if(!v)return;A.capas(v.on);store('oro.vista',k);A.redraw();}
function vistaHTML(){var c=load('oro.vista','');return'<div class="cp-v"><b>¿Qué quieres ver?</b><div>'+Object.keys(VIS).map(function(k){return'<button data-cpv="'+k+'"'+(c===k?' class="on"':'')+'>'+VIS[k].t+'<small>'+VIS[k].d+'</small></button>';}).join('')+'</div></div>';}
function bindVista(e,after){Array.prototype.forEach.call(e.querySelectorAll('[data-cpv]'),function(b){b.onclick=function(){vista(b.dataset.cpv);after&&after();A.toast('Vista: '+VIS[b.dataset.cpv].t);};});}
function capaTocada(){store('oro.vista','');}

/* ---------- guía a un punto y carro ---------- */
var G=load('oro.guia',null),CARRO=load('oro.carro',null);
function guiar(la,lo,n){G={lat:la,lon:lo,n:n||'Punto'};store('oro.guia',G);pinta();A.redraw();if(!A.pos())A.toast('Activa tu ubicación para ver el rumbo');}
function noGuia(){G=null;store('oro.guia',null);pinta();A.redraw();}
function pinta(){var e=document.getElementById('cpNav');if(!e){e=document.createElement('div');e.id='cpNav';document.body.appendChild(e);}
  if(!G){e.hidden=true;return;}var p=A.pos(),h='';
  if(p){var d=m(p.lat,p.lon,G.lat,G.lon),b=brg(p.lat,p.lon,G.lat,G.lon),c=A.brujula(),cerca=d<=Math.max(8,p.acc||0);
    h='<svg viewBox="0 0 24 24" style="transform:rotate('+Math.round(b-(c==null?0:c))+'deg)"><path d="M12 2l7 19-7-5-7 5z" fill="currentColor"/></svg><span><b>'+esc(G.n)+'</b>'+(cerca?'Ya estás ahí (GPS ±'+Math.round(p.acc)+' m)':fm(d)+' al '+card(b)+(c==null?' · flecha con el norte arriba':''))+'</span>';}
  else h='<span><b>'+esc(G.n)+'</b>Activa tu ubicación para ver el rumbo</span>';
  e.innerHTML=h+'<button aria-label="Quitar la guía">✕</button>';e.hidden=false;e.querySelector('button').onclick=function(ev){ev.stopPropagation();noGuia();};e.onclick=function(){A.goTo(G.lat,G.lon);};}
function carro(){var p=A.pos();if(!p){A.toast('Activa tu ubicación primero');return false;}CARRO={lat:+p.lat.toFixed(6),lon:+p.lon.toFixed(6),t:Date.now(),acc:Math.round(p.acc||0)};store('oro.carro',CARRO);A.redraw();A.toast('Carro guardado (GPS ±'+CARRO.acc+' m)');return true;}

/* ---------- carriles: recuadro con líneas paralelas; se pinta lo ya recorrido ---------- */
var C=load('oro.carriles',null),HECHO=null,PASO=2;
function lineas(c){var n=Math.max(1,Math.round(c.w/c.sp)),L=[],s=Math.sin(c.rot*RAD),k=Math.cos(c.rot*RAD);   /* rot = rumbo de los carriles */
  for(var i=0;i<n;i++){var u=(i+0.5)*c.w/n-c.w/2,a=[],y0=-c.h/2,y1=c.h/2;if(i%2){y0=c.h/2;y1=-c.h/2;}
    [y0,y1].forEach(function(v){a.push(mas(c.lat,c.lon,u*k+v*s,-u*s+v*k));});L.push(a);}return L;}
function muestras(c){var o=[];lineas(c).forEach(function(l){var n=Math.round(c.h/PASO);for(var i=0;i<=n;i++)o.push([l[0][0]+(l[1][0]-l[0][0])*i/n,l[0][1]+(l[1][1]-l[0][1])*i/n]);});return o;}
function recalc(){if(!C){HECHO=null;return;}var M=muestras(C),f=C.hecho||'';HECHO={M:M,f:new Uint8Array(M.length),n:0};for(var i=0;i<M.length;i++)if(f.charAt(i)==='1'){HECHO.f[i]=1;HECHO.n++;}}
var ult=null;
function marca(la,lo){if(!HECHO)return;var r=Math.max(1.5,C.sp*0.6),n=HECHO.n;
  for(var i=0;i<HECHO.M.length;i++)if(!HECHO.f[i]&&m(la,lo,HECHO.M[i][0],HECHO.M[i][1])<=r){HECHO.f[i]=1;HECHO.n++;}return HECHO.n>n;}
function pos(la,lo,acc){if(G)pinta();if(!C||acc>12){ult=null;return;}var ch=false;
  if(ult){var d=m(ult[0],ult[1],la,lo),n=d<40?Math.max(1,Math.ceil(d/PASO)):1;for(var i=1;i<=n;i++){var t=n===1&&d>=40?1:i/n;ch=marca(ult[0]+(la-ult[0])*t,ult[1]+(lo-ult[1])*t)||ch;}}else ch=marca(la,lo);
  ult=[la,lo];if(ch){C.hecho=Array.prototype.join.call(HECHO.f,'');store('oro.carriles',C);}}
function poner(c){C=c;if(C){C.hecho='';ult=null;}store('oro.carriles',C);recalc();A.redraw();}
function pct(){return HECHO&&HECHO.M.length?Math.round(100*HECHO.n/HECHO.M.length):0;}
function largo(c){return Math.round(c.w/c.sp)*c.h;}

/* ---------- "Sigue el oro": red de arroyos río arriba ----------
   Cada línea va de arriba (inicio) hacia abajo (fin). El fin de una se pega a la línea donde desemboca (30 m). */
var RED=null,redK='';
function red(){var S=A.arroyos(),k=S.length+':'+(S[0]?S[0].p[0].join():'');if(RED&&k===redK)return RED;redK=k;
  var L=S.map(function(s){var p=s.p,c=[0];for(var i=1;i<p.length;i++)c.push(c[i-1]+m(p[i-1][1],p[i-1][0],p[i][1],p[i][0]));return{p:p,c:c,b:s.b,L:c[c.length-1],e:[]};});
  L.forEach(function(l,i){var q=l.p[l.p.length-1],h=pega(L,q[1],q[0],30,i,true);if(h&&!(h.l===i)){l.a=h.l;l.as=h.s;L[h.l].e.push({l:i,s:h.s});}});return RED=L;}
function pega(L,la,lo,max,no,sinFin){var B=null,g=max/90000;for(var i=0;i<L.length;i++){if(i===no)continue;var b=L[i].b;if(lo<b[0]-g||lo>b[2]+g||la<b[1]-g||la>b[3]+g)continue;var p=L[i].p,kx=111200*Math.cos(la*RAD);
    for(var j=1;j<p.length;j++){var ax=(p[j-1][0]-lo)*kx,ay=(p[j-1][1]-la)*111200,bx=(p[j][0]-lo)*kx,by=(p[j][1]-la)*111200,dx=bx-ax,dy=by-ay,q=dx*dx+dy*dy,t=q?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/q)):0,d=Math.hypot(ax+t*dx,ay+t*dy);if(sinFin&&L[i].c[j-1]+t*(L[i].c[j]-L[i].c[j-1])>L[i].L-3)continue;
      if(d<=max&&(!B||d<B.d))B={l:i,s:L[i].c[j-1]+t*(L[i].c[j]-L[i].c[j-1]),d:d};}}return B;}
function en(l,s){var c=l.c,i=1;s=Math.max(0,Math.min(l.L,s));while(i<c.length-1&&c[i]<s)i++;var t=c[i]>c[i-1]?(s-c[i-1])/(c[i]-c[i-1]):0;return[l.p[i-1][1]+(l.p[i][1]-l.p[i-1][1])*t,l.p[i-1][0]+(l.p[i][0]-l.p[i-1][0])*t];}
function tramo(l,s0,s1){var o=[en(l,s0)];for(var i=0;i<l.c.length;i++)if(l.c[i]>s0&&l.c[i]<s1)o.push([l.p[i][1],l.p[i][0]]);o.push(en(l,s1));return o;}
function chispas(r){return r.k==='sin'?0:r.c!=null?r.c:r.k==='bueno'?10:r.k==='fino'?2:null;}
/* devuelve {msg, rutas:[[lat,lon]…], pruebas:[{lat,lon,n}]} a partir de las bateas anotadas */
function sigue(la,lo){var L=red(),T=[];A.log().forEach(function(r){if(r.lat==null)return;var n=chispas(r);if(n==null)return;if(la!=null&&m(la,lo,r.lat,r.lon)>5000)return;var h=pega(L,r.lat,r.lon,80,-1);T.push({n:n,h:h,r:r});});
  if(!T.length)return{msg:'Todavía no hay pruebas de batea cerca. Haz la primera en el arroyo, cuenta las chispas de oro y toca <b>Registrar</b>.',rutas:[],pruebas:[]};
  var B=T.filter(function(t){return t.h&&t.n>0;}).sort(function(a,b){return b.n-a.n||b.r.id-a.r.id;})[0];
  if(!B)return{msg:T.some(function(t){return t.h;})?'Ninguna prueba dio oro. Cambia de arroyo o prueba más abajo, donde se juntan varios.':'Tus pruebas no caen sobre un arroyo del mapa. Acércate al cauce o abre el distrito para cargar sus arroyos.',rutas:[],pruebas:[]};
  var l=L[B.h.l],s=B.h.s,o={rutas:[],pruebas:[],base:B.r,msg:''},UMB=Math.max(1,B.n*0.5),nom='la prueba con '+B.n+' chispa'+(B.n===1?'':'s');
  /* entradas río arriba en esta línea, y prueba más cercana río arriba */
  var E=l.e.filter(function(e){return e.s<s-5;}).sort(function(a,b){return b.s-a.s;}),U=T.filter(function(t){return t!==B&&t.h&&t.h.l===B.h.l&&t.h.s<s-5;}).sort(function(a,b){return b.h.s-a.h.s;})[0],j=E[0],tope=j?j.s:0;
  if(U&&U.h.s>=tope){if(U.n<UMB){o.rutas.push(tramo(l,U.h.s,s));o.msg='El oro parece entrar <b>entre estas dos pruebas</b>: abajo hay '+B.n+' y arriba '+U.n+'. Busca en las dos laderas de ese tramo: cuarzo, óxido y hoyos viejos.';return o;}
    s=U.h.s;nom='la prueba de arriba, con '+U.n;}
  if(!j){if(s<120){o.msg='Ya estás casi en la cabecera del arroyo y sigue saliendo oro. <b>El origen debe estar en la ladera de arriba</b>: sube buscando cuarzo con óxido.';o.rutas.push(tramo(l,0,s));return o;}
    var d=Math.min(200,s/2),q=en(l,s-d);o.rutas.push(tramo(l,s-d,s));o.pruebas.push({lat:q[0],lon:q[1],n:'Prueba aquí'});o.msg='Desde '+nom+', sube unos '+fm(d)+' por el mismo arroyo y haz otra prueba. Si salen más chispas, sigue subiendo; si bajan de golpe, el oro entra en medio.';return o;}
  /* hay unión arriba: comparar los brazos */
  var R=[{l:B.h.l,s:j.s-30,n:'este arroyo'}];l.e.filter(function(e){return Math.abs(e.s-j.s)<25;}).forEach(function(e){R.push({l:e.l,s:L[e.l].L-30,n:'el otro brazo'});});R=R.filter(function(r){return r.s>5;});
  R.forEach(function(r){r.t=T.filter(function(t){return t.h&&t.h.l===r.l&&t.h.s<=r.s+31&&t.h.s>r.s-250;}).sort(function(a,b){return b.n-a.n;})[0];r.q=en(L[r.l],r.s);});
  /* brazos que en realidad son el mismo cauce (puntos a menos de 20 m) cuentan una vez */
  R=R.filter(function(r,i){return!R.some(function(q,k){return k!==i&&m(q.q[0],q.q[1],r.q[0],r.q[1])<20&&(q.t&&!r.t||(!!q.t===!!r.t&&k<i));});});
  if(R.length<2){var w=en(l,Math.max(5,j.s-60));o.pruebas.push({lat:w[0],lon:w[1],n:'Prueba aquí'});o.rutas.push(tramo(l,j.s,s));o.msg='Desde '+nom+', sube por el mismo arroyo hasta pasar la siguiente entrada de agua y haz otra prueba.';return o;}
  var falta=R.filter(function(r){return!r.t;});o.rutas.push(tramo(l,j.s,s));
  if(falta.length){falta.forEach(function(r,i){o.pruebas.push({lat:r.q[0],lon:r.q[1],n:'Prueba '+'ABCDEF'[i]});});o.msg='Arriba de '+nom+' se juntan '+R.length+' arroyos, a '+fm(s-j.s)+'. '+(falta.length===R.length?'Haz <b>una prueba en cada brazo</b>, unos 30 m arriba de la unión.':falta.length===1?'<b>Falta probar un brazo</b>: hazlo unos 30 m arriba de la unión.':'<b>Faltan '+falta.length+' brazos por probar</b>, unos 30 m arriba de la unión.')+' El que traiga más chispas es el camino.';return o;}
  var M=R.slice().sort(function(a,b){return b.t.n-a.t.n;})[0];
  if(M.t.n<UMB){o.msg='Los brazos de arriba traen poco. El oro parece entrar <b>entre la unión y '+nom+'</b>. Busca en las laderas de ese tramo.';return o;}
  var u=M.t.h.s,L2=L[M.l],d2=Math.min(200,u/2);if(u<60){o.msg='El oro viene por el brazo marcado y ya casi se acaba el arroyo: <b>busca en la ladera de arriba</b>.';o.rutas=[tramo(L2,0,L2.L)];return o;}
  var q2=en(L2,u-d2);o.rutas.push(tramo(L2,u-d2,L2.L));o.pruebas.push({lat:q2[0],lon:q2[1],n:'Prueba aquí'});o.msg='El oro viene por <b>el brazo marcado</b>. Súbelo unos '+fm(d2)+' y haz otra prueba.';return o;}
function forma(){var a=A.log().filter(function(r){return r.f==='filosa';}).length,b=A.log().filter(function(r){return r.f==='gastada';}).length;return a+b?'<p class="cp-n">Forma del oro: '+a+' filoso y '+b+' gastado. El oro filoso o rugoso suele estar cerca de donde nació; el liso y aplastado ya viajó. Es una pista, no una medida.</p>':'';}
var SIG=null;

/* ---------- fotos de los registros (IndexedDB) ---------- */
var DB=null;
function db(f){if(DB)return f(DB);try{var q=indexedDB.open('oro-campo',1);q.onupgradeneeded=function(){q.result.createObjectStore('fotos');};q.onsuccess=function(){DB=q.result;f(DB);};q.onerror=function(){f(null);};}catch(e){f(null);}}
function gFoto(id,url,f){db(function(d){if(!d)return f&&f(false);var t=d.transaction('fotos','readwrite');t.objectStore('fotos').put(url,String(id));t.oncomplete=function(){f&&f(true);};t.onerror=function(){f&&f(false);};});}
function lFoto(id,f){db(function(d){if(!d)return f(null);var q=d.transaction('fotos').objectStore('fotos').get(String(id));q.onsuccess=function(){f(q.result||null);};q.onerror=function(){f(null);};});}
function bFoto(id){db(function(d){if(d)d.transaction('fotos','readwrite').objectStore('fotos').delete(String(id));});}
function achica(file,f){var u=URL.createObjectURL(file),i=new Image();i.onload=function(){var k=Math.min(1,1100/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);c.getContext('2d').drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(u);f(c.toDataURL('image/jpeg',0.78));};i.onerror=function(){URL.revokeObjectURL(u);f(null);};i.src=u;}
function miniaturas(e){Array.prototype.forEach.call(e.querySelectorAll('[data-cpf]'),function(s){lFoto(s.dataset.cpf,function(u){if(u){s.innerHTML='<img class="cp-f" alt="Foto del registro" src="'+u+'">';s.firstChild.onclick=function(ev){ev.stopPropagation();A.modal('<img alt="Foto del registro" style="width:100%;border-radius:12px" src="'+u+'"><div class="btns"><button class="btn pri" id="cpX">Cerrar</button></div>');document.getElementById('cpX').onclick=A.cerrar;};}});});}

/* ---------- registro completo ---------- */
function resumen(r){var o=[];if(r.c!=null)o.push(r.c+' chispa'+(r.c===1?'':'s'));if(r.g!=null)o.push(r.g+' g');if(r.cm!=null)o.push('a '+r.cm+' cm');if(r.f)o.push('grano '+r.f);return o.join(' · ');}
function registro(at,TP){var sel='fino',fo=null,f='',c=null,src=at===A.pos()?'tu ubicación (±'+Math.round(at.acc)+' m)':'el punto marcado';
  var h='<h2>Nuevo registro</h2><p class="lead">En '+src+' · '+at.lat.toFixed(5)+', '+at.lon.toFixed(5)+'</p><div class="tp">';
  TP.forEach(function(t){h+='<button data-k="'+t[0]+'"'+(t[0]===sel?' class="on"':'')+'><span class="dot" style="background:'+t[2]+'"></span>'+t[1]+'</button>';});
  h+='</div><div id="cpB"><label class="cp-l">¿Cuántas chispas de oro en la batea?</label><div class="cp-s" id="cpC">'+['1','2-3','4-9','10-20','más de 20'].map(function(t,i){return'<button data-c="'+[1,3,6,15,30][i]+'">'+t+'</button>';}).join('')+'</div><label class="cp-l">¿Cómo se ve el oro?</label><div class="cp-s" id="cpG"><button data-f="filosa">Filoso o rugoso</button><button data-f="gastada">Liso y gastado</button><button data-f="">No sé</button></div></div>'+
    '<div class="cp-2"><label class="cp-l" id="cpPl">Peso (gramos)<input id="cpP" inputmode="decimal" placeholder="0.3"></label><label class="cp-l">Profundidad (cm)<input id="cpH" inputmode="numeric" placeholder="15"></label></div>'+
    '<textarea id="aN" placeholder="Nota: tipo de roca, color de la arena, qué salió…"></textarea><input type="file" id="cpFi" accept="image/*" capture="environment" hidden><div class="btns"><button class="btn" id="cpFo">Tomar foto</button></div><div id="cpFv"></div><div class="btns"><button class="btn" id="aX">Cancelar</button><button class="btn pri" id="aS">Guardar</button></div>';
  A.modal(h);var $=function(i){return document.getElementById(i);},Q=function(s){return Array.prototype.slice.call($('mbox').querySelectorAll(s));};
  function ver(){$('cpB').hidden=!(sel==='fino'||sel==='bueno');$('cpPl').hidden=sel!=='pepita';}
  Q('.tp button').forEach(function(b){b.onclick=function(){sel=b.dataset.k;Q('.tp button').forEach(function(o){o.classList.toggle('on',o===b);});ver();};});
  Q('#cpC button').forEach(function(b){b.onclick=function(){c=+b.dataset.c;Q('#cpC button').forEach(function(o){o.classList.toggle('on',o===b);});};});
  Q('#cpG button').forEach(function(b){b.onclick=function(){f=b.dataset.f;Q('#cpG button').forEach(function(o){o.classList.toggle('on',o===b);});};});
  ver();$('aX').onclick=A.cerrar;$('cpFo').onclick=function(){$('cpFi').click();};
  $('cpFi').onchange=function(){var x=this.files&&this.files[0];if(!x)return;achica(x,function(u){if(!u){A.toast('No se pudo leer la foto');return;}fo=u;if($('cpFv'))$('cpFv').innerHTML='<img alt="Foto tomada" class="cp-p" src="'+u+'">';});};
  $('aS').onclick=function(){function num(i){var v=parseFloat(String($(i).value).replace(',','.'));return isFinite(v)&&v>=0?v:null;}var bat=sel==='fino'||sel==='bueno',r={k:sel,n:$('aN').value.trim()};
    if(bat&&c!=null)r.c=c;if(bat&&f)r.f=f;if(sel==='pepita'&&num('cpP')!=null)r.g=num('cpP');if(num('cpH')!=null)r.cm=num('cpH');if(fo)r.ft=1;
    var id=A.guardar(at,r);if(fo)gFoto(id,fo,function(ok){if(!ok)A.toast('El registro se guardó, pero la foto no');});A.cerrar();A.toast('Registro guardado');};}

/* ---------- GPX ---------- */
function gpx(){var o=['<?xml version="1.0" encoding="UTF-8"?>','<gpx version="1.1" creator="Buscador de oro" xmlns="http://www.topografix.com/GPX/1/1">'];
  if(CARRO)o.push('<wpt lat="'+CARRO.lat+'" lon="'+CARRO.lon+'"><name>Carro</name></wpt>');
  A.log().forEach(function(r){if(r.lat!=null)o.push('<wpt lat="'+r.lat+'" lon="'+r.lon+'"><time>'+esc(r.t)+'</time><name>'+esc(A.tipo(r.k))+'</name><desc>'+esc([resumen(r),r.n].filter(Boolean).join(' · '))+'</desc></wpt>');});
  var T=A.trk(),s=null,a=null;if(T.length>1){o.push('<trk><name>Mi recorrido</name>');T.forEach(function(p){if(!a||m(a[0],a[1],p[0],p[1])>300){if(s)o.push('</trkseg>');o.push('<trkseg>');s=1;}o.push('<trkpt lat="'+p[0]+'" lon="'+p[1]+'"/>');a=p;});o.push('</trkseg></trk>');}
  o.push('</gpx>');return o.join('\n');}
function bajaGPX(){var t=gpx(),f=null;try{f=new File([t],'buscador-de-oro.gpx',{type:'application/gpx+xml'});}catch(e){}
  if(f&&navigator.canShare&&navigator.canShare({files:[f]})){navigator.share({files:[f],title:'Buscador de oro'}).catch(function(){});return;}
  var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'application/gpx+xml'}));a.download='buscador-de-oro.gpx';document.body.appendChild(a);a.click();a.remove();}

/* ---------- panel ---------- */
function centro(){var s=A.sel()||A.pos()||A.centro();return{lat:s.lat,lon:s.lon};}
function panel(){var p=A.pos(),h='<h2>Herramientas de campo</h2>';
  h+='<h3>Volver al carro</h3><p class="lead">'+(CARRO?'Guardado '+new Date(CARRO.t).toLocaleString('es-MX',{weekday:'short',hour:'2-digit',minute:'2-digit'})+(p?' · está a '+fm(m(p.lat,p.lon,CARRO.lat,CARRO.lon))+' al '+card(brg(p.lat,p.lon,CARRO.lat,CARRO.lon)):''):'Al bajarte, guarda dónde lo dejaste. Funciona sin señal.')+'</p><div class="btns"><button class="btn'+(CARRO?'':' pri')+'" id="cpK">'+(CARRO?'Guardar aquí otra vez':'Aquí dejé el carro')+'</button>'+(CARRO?'<button class="btn pri" id="cpV">Llévame al carro</button>':'')+'</div>';
  h+='<h3>Carriles para no repetir terreno</h3>';
  if(C)h+='<p class="lead">Llevas <b>'+pct()+' %</b> de un cuadro de '+C.w+' × '+C.h+' m, con carriles cada '+C.sp+' m. Camina por las líneas con la app abierta y la pantalla prendida: lo recorrido se pinta de verde.</p><div class="btns"><button class="btn" id="cpR">Girar 30°</button><button class="btn" id="cpVe">Ver en el mapa</button><button class="btn dan" id="cpQ">Quitar</button></div>';
  else h+='<p class="lead">Se ponen en el punto que tocaste, o donde estás.</p><label class="cp-l">Tamaño</label><div class="cp-s" id="cpT"><button data-v="20">20 m</button><button data-v="40" class="on">40 m</button><button data-v="80">80 m</button></div><label class="cp-l">Distancia entre carriles</label><div class="cp-s" id="cpE"><button data-v="2">2 m</button><button data-v="4" class="on">4 m</button><button data-v="8">8 m</button></div><p class="cp-n">El GPS del teléfono falla unos 3 a 5 m. Con carriles de 2 m, ayúdate con estacas o piedras.</p><div class="btns"><button class="btn pri" id="cpN">Poner carriles</button></div>';
  h+='<h3>Sigue el oro</h3><p class="lead">Haz pruebas con la batea y anota las chispas. La app compara tus pruebas y te dice hacia dónde subir.</p><div class="btns"><button class="btn pri" id="cpS">¿Hacia dónde sigo?</button>'+(SIG?'<button class="btn" id="cpSq">Quitar del mapa</button>':'')+'</div><div id="cpM"></div>'+(A.mx()?'<p class="cp-n">En México pregunta antes a CONAGUA y a la Dirección General de Minas si puedes batear en ese arroyo.</p>':'');
  h+='<h3>Mi recorrido</h3><div class="btns"><button class="btn" id="cpX2">Bajar archivo GPX</button><button class="btn" id="cpW">'+(A.wake()?'Pantalla: siempre prendida':'Mantener pantalla prendida')+'</button></div><p class="cp-n">El archivo GPX lleva tus registros, el carro y tu ruta; lo abren Google Earth y casi todas las apps de mapas. Si apagas la pantalla, la ruta se deja de grabar.</p><div class="btns"><button class="btn" id="cpZ">Cerrar</button></div>';
  A.modal(h);var $=function(i){return document.getElementById(i);};
  function seg(id){Array.prototype.forEach.call($(id)?$(id).children:[],function(b){b.onclick=function(){Array.prototype.forEach.call($(id).children,function(o){o.classList.toggle('on',o===b);});};});}
  function val(id){return+$(id).querySelector('.on').dataset.v;}seg('cpT');seg('cpE');
  $('cpZ').onclick=A.cerrar;$('cpK').onclick=function(){if(carro())panel();};if($('cpV'))$('cpV').onclick=function(){A.cerrar();guiar(CARRO.lat,CARRO.lon,'Tu carro');A.goTo(CARRO.lat,CARRO.lon);};
  if($('cpN'))$('cpN').onclick=function(){var q=centro(),t=val('cpT');poner({lat:q.lat,lon:q.lon,w:t,h:t,sp:val('cpE'),rot:0});A.cerrar();A.cerrarFicha();A.goTo(q.lat,q.lon,t<=20?20:t<=40?19:18);A.toast('Carriles puestos. Unos '+fm(largo(C))+' de caminata');};
  if($('cpR'))$('cpR').onclick=function(){if(HECHO.n&&!confirm('Al girar se borra lo ya recorrido. ¿Seguir?'))return;C.rot=(C.rot+30)%180;poner(C);A.cerrar();A.goTo(C.lat,C.lon,C.w<=20?20:C.w<=40?19:18);};
  if($('cpVe'))$('cpVe').onclick=function(){A.cerrar();A.goTo(C.lat,C.lon,C.w<=20?20:C.w<=40?19:18);};if($('cpQ'))$('cpQ').onclick=function(){if(!confirm('¿Quitar los carriles?'))return;poner(null);panel();};
  $('cpS').onclick=function(){var q=centro();SIG=sigue(q.lat,q.lon);A.redraw();$('cpM').innerHTML='<div class="note gold"><div>'+SIG.msg+'</div></div>'+forma()+(SIG.rutas.length||SIG.pruebas.length?'<div class="btns"><button class="btn" id="cpMv">Verlo en el mapa</button>'+(SIG.pruebas.length?'<button class="btn pri" id="cpMg">Guiarme a la prueba</button>':'')+'</div>':'');
    var t=SIG.pruebas[0]||(SIG.rutas[0]?{lat:SIG.rutas[0][0][0],lon:SIG.rutas[0][0][1]}:null);if($('cpMv'))$('cpMv').onclick=function(){A.cerrar();A.cerrarFicha();A.goTo(t.lat,t.lon,16);};if($('cpMg'))$('cpMg').onclick=function(){A.cerrar();guiar(t.lat,t.lon,t.n);A.goTo(t.lat,t.lon,16);};};
  if($('cpSq'))$('cpSq').onclick=function(){SIG=null;A.redraw();panel();};
  $('cpX2').onclick=bajaGPX;$('cpW').onclick=function(){A.setWake();panel();};}

/* ---------- dibujo ---------- */
function traza(x,P){x.beginPath();P.forEach(function(q,i){var a=A.sx(q[1]),b=A.sy(q[0]);if(i)x.lineTo(a,b);else x.moveTo(a,b);});}
function etq(x,t,a,b,c){x.font='800 12px system-ui,sans-serif';x.textAlign='center';x.lineWidth=4;x.strokeStyle='rgba(255,255,255,.95)';x.strokeText(t,a,b);x.fillStyle=c;x.fillText(t,a,b);}
function draw(x){x.lineCap='round';x.lineJoin='round';
  if(C&&HECHO&&A.z()>=14){var n=Math.round(C.h/PASO)+1;lineas(C).forEach(function(l,i){traza(x,l);x.lineWidth=5;x.strokeStyle='rgba(255,255,255,.8)';x.stroke();x.lineWidth=2;x.strokeStyle='#0d47a1';x.stroke();
      for(var j=0;j<n-1;j++)if(HECHO.f[i*n+j]&&HECHO.f[i*n+j+1]){traza(x,[HECHO.M[i*n+j],HECHO.M[i*n+j+1]]);x.lineWidth=7;x.strokeStyle='#2e7d32';x.stroke();}});
    if(A.z()>=16){var t=lineas(C)[0][0];etq(x,'Empieza aquí · '+pct()+' %',A.sx(t[1]),A.sy(t[0])-10,'#0d47a1');}}
  if(SIG){SIG.rutas.forEach(function(r){traza(x,r);x.lineWidth=11;x.strokeStyle='rgba(255,255,255,.9)';x.stroke();x.lineWidth=6;x.strokeStyle='#f9a825';x.stroke();});
    SIG.pruebas.forEach(function(p){var a=A.sx(p.lon),b=A.sy(p.lat);x.beginPath();x.arc(a,b,9,0,6.283);x.fillStyle='#f9a825';x.fill();x.lineWidth=3;x.strokeStyle='#1a1a17';x.stroke();etq(x,p.n,a,b-15,'#1a1a17');});}
  if(CARRO){var a=A.sx(CARRO.lon),b=A.sy(CARRO.lat);x.beginPath();x.arc(a,b,12,0,6.283);x.fillStyle='#1a1a17';x.fill();x.lineWidth=2.5;x.strokeStyle='#fff';x.stroke();x.fillStyle='#ffd54a';x.fillRect(a-6,b-1,12,4);x.fillRect(a-3.5,b-4.5,7,4);x.beginPath();x.arc(a-3.5,b+4,1.8,0,6.283);x.arc(a+3.5,b+4,1.8,0,6.283);x.fill();if(A.z()>=14)etq(x,'Carro',a,b-17,'#1a1a17');}
  if(G&&A.pos()){var p=A.pos();traza(x,[[p.lat,p.lon],[G.lat,G.lon]]);x.setLineDash([3,8]);x.lineWidth=3.5;x.strokeStyle='#1a1a17';x.stroke();x.setLineDash([]);}}

function init(api){A=api;recalc();pinta();}
root.Campo={init:init,draw:draw,pos:pos,panel:panel,registro:registro,resumen:resumen,miniaturas:miniaturas,borrarFoto:bFoto,vistaHTML:vistaHTML,bindVista:bindVista,vista:vista,capaTocada:capaTocada,guiar:guiar,fino:function(){return!!C;},brujula:function(){if(G)pinta();},
  _t:{sigue:sigue,red:red,poner:poner,pct:pct,lineas:function(){return C?lineas(C):[];},gpx:gpx,carro:function(){return CARRO;},guia:function(){return G;},lFoto:lFoto,gFoto:gFoto,sig:function(x){SIG=x;}}};
})(window);
