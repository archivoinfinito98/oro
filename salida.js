/* Hoja de salida y pepitas reportadas v1.0 · Buscador de oro.
   Hoja de salida: clima del día (Open-Meteo, se guarda para usar sin señal), sol calculado en el teléfono, hospital más cercano
   (CLUES 2024, Secretaría de Salud), gasolina (Google Maps), qué llevar y aviso a un familiar.
   Pepitas: r/<id>/salida.js = {H:[[lat,lon,nombre,ciudad,tel]], P:[[lat,lon,nombre,qué,cuándo,±km,nota,fuente,url]]}. No suman puntos. */
(function(root){'use strict';
var A=null,RAD=Math.PI/180,DAT={},TZ={bc:'America/Tijuana',bcs:'America/Mazatlan',ca_sur:'America/Los_Angeles',arizona:'America/Phoenix'};
function load(k,d){try{var v=JSON.parse(localStorage.getItem(k));return v==null?d:v;}catch(e){return d;}}
function store(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function km(a,o,b,p){var x=(p-o)*RAD*Math.cos((a+b)/2*RAD),y=(b-a)*RAD;return Math.sqrt(x*x+y*y)*6371;}
function $(i){return document.getElementById(i);}
function dat(){return DAT[A.region().id]||null;}
function carga(cb){var r=A.region(),id=r.id;if(!r.salida||DAT[id]){cb&&cb();return;}A.script(id,'salida.js',function(o){if(o)DAT[id]=o;cb&&cb();A.redraw();});}

/* ---------- sol: fórmula de la NOAA, error de 1 a 2 minutos en terreno plano ---------- */
function sol(la,lo,Y,M,D){function uno(sale){var n=Math.floor(Date.UTC(Y,M-1,D)/864e5)-Math.floor(Date.UTC(Y,0,1)/864e5)+1,t=n-1+((sale?6:18)-lo/15)/24;
    for(var k=0;k<2;k++){var g=2*Math.PI/365*t,eq=229.18*(0.000075+0.001868*Math.cos(g)-0.032077*Math.sin(g)-0.014615*Math.cos(2*g)-0.040849*Math.sin(2*g)),
      d=0.006918-0.399912*Math.cos(g)+0.070257*Math.sin(g)-0.006758*Math.cos(2*g)+0.000907*Math.sin(2*g)-0.002697*Math.cos(3*g)+0.00148*Math.sin(3*g),
      c=Math.cos(90.833*RAD)/(Math.cos(la*RAD)*Math.cos(d))-Math.tan(la*RAD)*Math.tan(d),ha=Math.acos(Math.max(-1,Math.min(1,c)))/RAD,min=720-4*(lo+(sale?ha:-ha))-eq;t=n-1+min/1440;}
    return Date.UTC(Y,M-1,D)+min*6e4;}
  return{sale:uno(true),pone:uno(false)};}
function hora(t){var o={hour:'numeric',minute:'2-digit',hour12:true},z=TZ[A.region().id];if(z)o.timeZone=z;return new Date(t).toLocaleTimeString('es-MX',o).replace(/\s?a\.\s?m\./,' am').replace(/\s?p\.\s?m\./,' pm');}
function hoy(n){var z=TZ[A.region().id],o={year:'numeric',month:'2-digit',day:'2-digit'};if(z)o.timeZone=z;var p=new Intl.DateTimeFormat('en-CA',o).format(new Date()).split('-').map(Number),d=new Date(Date.UTC(p[0],p[1]-1,p[2]+n));return d.toISOString().slice(0,10);}
function dia(iso,largo){return new Date(iso+'T12:00:00Z').toLocaleDateString('es-MX',largo?{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}:{weekday:'short',day:'numeric',timeZone:'UTC'});}

/* ---------- clima ---------- */
function pide(la,lo,cb){var k=la.toFixed(2)+','+lo.toFixed(2),C=load('oro.salida',{}),c=C[k];if(c&&Date.now()-c.t<3*3600e3){cb(c,false);return;}
  var u='https://api.open-meteo.com/v1/forecast?latitude='+la.toFixed(3)+'&longitude='+lo.toFixed(3)+'&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_gusts_10m_max&timezone=auto&past_days=3&forecast_days=7',p;
  try{p=fetch(u,{cache:'no-store'}).then(function(r){return r.ok?r.json():null;});}catch(e){p=Promise.resolve(null);}
  p.then(function(j){var d=j&&j.daily;if(!d||!d.time)throw 0;var o={t:Date.now(),d:{}};d.time.forEach(function(t,i){o.d[t]=[d.temperature_2m_max[i],d.temperature_2m_min[i],d.precipitation_sum[i],d.precipitation_probability_max[i],d.wind_gusts_10m_max[i]];});
    C=load('oro.salida',{});C[k]=o;var K=Object.keys(C);if(K.length>12){K.sort(function(a,b){return C[a].t-C[b].t;});K.slice(0,K.length-12).forEach(function(x){delete C[x];});}store('oro.salida',C);cb(o,false);}).catch(function(){cb(c||null,true);});}
function juzga(o,iso){var x=o.d[iso];if(!x||x[0]==null)return null;var a=[],n=0,prev=0;for(var i=1;i<=2;i++){var t=new Date(Date.parse(iso+'T12:00:00Z')-i*864e5).toISOString().slice(0,10),y=o.d[t];if(y)prev+=+y[2]||0;}
  if(x[2]>=5||x[3]>=60){n=2;a.push('Puede llover fuerte: el arroyo crece de golpe. Mejor otro día.');}else if(x[2]>=1||x[3]>=30){n=Math.max(n,1);a.push('Puede llover. No te metas al cauce ni estaciones el carro ahí.');}
  if(prev>=10){n=Math.max(n,1);a.push('Llovió '+Math.round(prev)+' mm los dos días antes: puede haber lodo y agua en los caminos.');}
  if(x[0]>=40){n=2;a.push('Calor peligroso. Mejor otro día.');}else if(x[0]>=33){n=Math.max(n,1);a.push('Mucho calor: busca temprano y descansa a mediodía.');}
  if(x[1]<=2){n=Math.max(n,1);a.push('Amanece cerca de cero grados: lleva ropa gruesa.');}
  if(x[4]>=70){n=2;a.push('Viento peligroso. Mejor otro día.');}else if(x[4]>=50){n=Math.max(n,1);a.push('Viento fuerte.');}
  if(!a.length)a.push('No se ve lluvia, calor ni viento fuerte ese día.');return{n:n,a:a,x:x};}

/* ---------- hoja ---------- */
var LLEVA=[['agua','Agua: 4 litros por persona, y más si hace calor'],['permiso','Permiso del dueño o del ejido'],['mapa','Distrito guardado sin internet'],['tel','Teléfono al 100 % y batería extra'],['tanque','Tanque lleno y llanta de refacción'],['bot','Botiquín, sombrero y botas'],['luz','Lámpara'],['eq','Detector cargado, pala, batea e imán']];
var H=null;   /* {la,lo,n,i} */
function hoja(la,lo,n){H={la:la,lo:lo,n:n||'Punto elegido',i:1};carga(pinta);}
function cerca(){var d=dat();if(!d||!d.H)return[];return d.H.map(function(h){return{h:h,k:km(H.la,H.lo,h[0],h[1])};}).sort(function(a,b){return a.k-b.k;}).slice(0,2);}
function regreso(iso){var p=iso.split('-').map(Number);return sol(H.la,H.lo,p[0],p[1],p[2]);}
function gm(la,lo){return'https://www.google.com/maps/dir/?api=1&destination='+la.toFixed(6)+','+lo.toFixed(6);}
function pinta(){var iso=hoy(H.i),s=regreso(iso),vuelta=s.pone-2*3600e3,h='<h2>Hoja de salida</h2><p class="lead">'+esc(H.n)+' · '+H.la.toFixed(5)+', '+H.lo.toFixed(5)+'</p><label class="cp-l">¿Qué día vas?</label><div class="cp-s sa-d" id="saD">';
  for(var i=0;i<7;i++)h+='<button data-i="'+i+'"'+(i===H.i?' class="on"':'')+'>'+(i===0?'Hoy':i===1?'Mañana':esc(dia(hoy(i))))+'</button>';
  h+='</div><h3>Clima</h3><div id="saC"><p class="lead">Consultando el clima…</p></div>';
  h+='<h3>Luz</h3><p class="lead">Sale el sol a las <b>'+hora(s.sale)+'</b> y se mete a las <b>'+hora(s.pone)+'</b>. Empieza a volver a más tardar a las <b>'+hora(vuelta)+'</b>. En un cañón oscurece antes.</p>';
  var av=A.aviso(H.la,H.lo);if(av)h+='<div class="perm no">'+A.ic('warn')+'<span><b>Aviso de seguridad</b>'+esc(av)+'</span></div>';
  h+='<h3>Emergencias</h3><div class="btns"><a class="btn pri" href="tel:911">Llamar al 911</a></div>';var c=cerca();
  if(c.length)h+=c.map(function(q){return'<div class="sa-h"><b>'+esc(q.h[2])+'</b><span>'+(q.h[2].indexOf(q.h[3])<0?esc(q.h[3])+' · ':'')+'a '+Math.round(q.k)+' km en línea recta; por camino es más</span><div class="btns"><a class="btn sm" target="_blank" rel="noopener" href="'+gm(q.h[0],q.h[1])+'">Cómo llegar</a>'+(q.h[4]?'<a class="btn sm" href="tel:+52'+q.h[4]+'">Llamar</a>':'')+'</div></div>';}).join('')+'<p class="cp-n">Hospitales públicos del registro oficial de 2024. Puede haber otros más cerca, y conviene confirmar el teléfono antes de salir.</p>';
  else h+='<div class="btns"><a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/search/hospital/@'+H.la.toFixed(5)+','+H.lo.toFixed(5)+',10z">Buscar hospital en Google Maps</a></div>';
  h+='<h3>Gasolina</h3><p class="lead">Llena el tanque antes de dejar la carretera.</p><div class="btns"><a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/search/gasolinera/@'+H.la.toFixed(5)+','+H.lo.toFixed(5)+',11z">Gasolineras cercanas en Google Maps</a></div>';
  var L=load('oro.lleva',{});h+='<h3>Qué llevar</h3><div id="saL">'+LLEVA.map(function(x){return'<button class="sa-l'+(L[x[0]]?' on':'')+'" data-k="'+x[0]+'" role="checkbox" aria-checked="'+(!!L[x[0]])+'"><i></i>'+x[1]+'</button>';}).join('')+'</div>';
  var ds=A.distrito(H.la,H.lo);if(ds)h+='<div class="btns"><button class="btn" id="saG">'+(ds.ok?'Distrito guardado. Guardar otra vez':'Guardar '+esc(ds.n)+' sin internet')+'</button></div>';
  h+='<h3>Avísale a alguien</h3><p class="lead">Manda tu plan antes de salir. Tú escoges a quién.</p><div class="btns"><button class="btn pri" id="saS">Compartir mi plan</button><button class="btn" id="saZ">Cerrar</button></div>';
  A.modal(h);Array.prototype.forEach.call($('saD').children,function(b){b.onclick=function(){var y=$('mbox')?$('mbox').scrollTop:0;H.i=+b.dataset.i;pinta();if($('mbox'))$('mbox').scrollTop=y;};});
  Array.prototype.forEach.call($('saL').children,function(b){b.onclick=function(){var L=load('oro.lleva',{}),k=b.dataset.k;L[k]=!L[k];store('oro.lleva',L);b.classList.toggle('on',L[k]);b.setAttribute('aria-checked',!!L[k]);};});
  $('saZ').onclick=A.cerrar;if($('saG'))$('saG').onclick=function(){A.cerrar();A.guardaDistrito(ds.id);};$('saS').onclick=function(){comparte(iso,vuelta,c);};
  var yo=H;pide(H.la,H.lo,function(o,mal){if(H!==yo||hoy(H.i)!==iso||!$('saC'))return;clima(o,mal,iso);});}
function clima(o,mal,iso){var j=o&&juzga(o,iso),e=$('saC');if(!j){e.innerHTML='<p class="lead">'+(mal?'No pude consultar el clima. Abre esta hoja con internet antes de salir: se queda guardada.':'Todavía no hay pronóstico para ese día.')+'</p>';return;}
  var x=j.x;e.innerHTML='<div class="perm '+['si','ojo','no'][j.n]+'">'+A.ic(j.n?'warn':'check')+'<span><b>'+['El clima se ve bien','Ve con cuidado','Mejor no vayas'][j.n]+'</b>'+j.a.map(esc).join(' ')+'</span></div><p class="lead">De '+Math.round(x[1])+' a '+Math.round(x[0])+' °C · lluvia '+(Math.round(x[2]*10)/10)+' mm'+(x[3]==null?'':' ('+x[3]+' %)')+' · rachas de '+Math.round(x[4])+' km/h</p><p class="cp-n">Open-Meteo, consultado el '+new Date(o.t).toLocaleString('es-MX',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}).replace(/a\.\s?m\./,'am').replace(/p\.\s?m\./,'pm')+(mal?' (guardado; no hay internet)':'')+'. Una tormenta lejos, arroyo arriba, también trae crecida.</p>';}
function plan(iso,vuelta,c){return'Voy a buscar oro el '+dia(iso,true)+'.\nLugar: '+H.n+' ('+H.la.toFixed(5)+', '+H.lo.toFixed(5)+')\nMapa: https://www.google.com/maps/search/?api=1&query='+H.la.toFixed(5)+','+H.lo.toFixed(5)+'\nEmpiezo a volver a más tardar a las '+hora(vuelta)+'.\nSi no te aviso antes de las '+hora(vuelta+4*3600e3)+', llama al 911 y dales esta ubicación.'+(c.length?'\nHospital público cercano: '+c[0].h[2]+(c[0].h[2].indexOf(c[0].h[3])<0?', '+c[0].h[3]:'')+(c[0].h[4]?', tel. '+c[0].h[4]:'')+'.':'');}
function comparte(iso,vuelta,c){var t=plan(iso,vuelta,c);if(navigator.share){navigator.share({text:t}).catch(function(){});return;}if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(function(){A.toast('Plan copiado. Pégalo en un mensaje.');},function(){A.toast('No se pudo copiar');});else A.toast('Este teléfono no permite compartir desde aquí');}

/* ---------- pepitas reportadas ---------- */
var CL=[];
function draw(ctx){CL=[];var d=dat();if(!A.capa()||!d||!d.P)return;var z=A.z();if(z<6)return;d.P.forEach(function(p){var x=A.sx(p[1]),y=A.sy(p[0]),r=p[5]*1000/(156543.034*Math.cos(p[0]*RAD)/Math.pow(2,z)),s=z>=10?1.15:0.9;
    if(r>14){ctx.beginPath();ctx.arc(x,y,r,0,6.283);ctx.fillStyle='rgba(255,193,7,.10)';ctx.fill();ctx.setLineDash([9,6]);ctx.lineWidth=2.5;ctx.strokeStyle='#b57900';ctx.stroke();ctx.setLineDash([]);}
    if(r>34)y-=r;   /* con el mapa cerca, el ícono va en la orilla de arriba para no tapar los lugares */
    ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.beginPath();ctx.moveTo(-10,2);ctx.bezierCurveTo(-13,-6,-5,-11,1,-9);ctx.bezierCurveTo(7,-12,14,-5,11,1);ctx.bezierCurveTo(14,7,5,12,-1,9);ctx.bezierCurveTo(-6,12,-12,8,-10,2);ctx.closePath();ctx.lineWidth=5;ctx.strokeStyle='#fff';ctx.stroke();ctx.fillStyle='#ffc107';ctx.fill();ctx.lineWidth=1.8;ctx.strokeStyle='#6b4300';ctx.stroke();ctx.beginPath();ctx.arc(-3,-3,2.2,0,6.283);ctx.fillStyle='#fff3c4';ctx.fill();ctx.restore();
    if(z>=8.5)A.label('Pepitas: '+p[2],x,r>34?y-16:y+26,'#6b4300',12.5,'center',800);CL.push([x,y,p]);});}
function tap(x,y){var b=17,q=null;if(!A.capa())return false;CL.forEach(function(c){var d=Math.hypot(c[0]-x,c[1]-y);if(d<b){b=d;q=c[2];}});if(!q)return false;ficha(q);return true;}
function ficha(p){var L=A.lugares(p[0],p[1],p[5]),h='<h2>Pepitas reportadas</h2><p class="lead"><b>'+esc(p[2])+'</b> · '+esc(p[4])+'</p><p>'+esc(p[3])+'</p><div class="perm ojo">'+A.ic('warn')+'<span><b>El punto puede fallar unos '+p[5]+' km</b>'+esc(p[6])+'</span></div>';
  if(L.length)h+='<h3>Lugares del mapa dentro del círculo</h3><div id="saP">'+L.map(function(t,i){return'<button class="sa-l sa-p" data-i="'+i+'"><b>Lugar '+t.rank+'</b>'+(t.cx?' · en concesión':'')+'</button>';}).join('')+'</div>';
  h+='<p class="cp-n">Es un reporte antiguo: dice que ahí salieron pepitas, no que queden. No suma puntos en el mapa.</p><p class="cp-n">Fuente: <a target="_blank" rel="noopener" href="'+esc(p[8])+'">'+esc(p[7])+'</a></p><div class="btns"><button class="btn pri" id="saF">¿Puedo buscar aquí?</button><button class="btn" id="saZ">Cerrar</button></div>';
  A.modal(h);$('saZ').onclick=A.cerrar;$('saF').onclick=function(){A.cerrar();A.ficha(p[0],p[1]);};if($('saP'))Array.prototype.forEach.call($('saP').children,function(b){b.onclick=function(){A.cerrar();A.ficha(L[+b.dataset.i].lat,L[+b.dataset.i].lon,L[+b.dataset.i]);};});}
function init(api){A=api;carga();}
root.Salida={init:init,hoja:hoja,draw:draw,tap:tap,region:function(){carga();},_t:{sol:sol,juzga:juzga,plan:function(iso){var s=regreso(iso);return plan(iso,s.pone-2*3600e3,cerca());},cl:function(){return CL;},dat:dat}};
})(window);
