/* Cómo llegar v1.0 · Buscador de oro.
   r/<id>/acceso.js = {F, P:{"distrito:trampa":[nivel, lat, lon del punto para dejar el carro (1e-5°), m a pie, min a pie, m que sube, m que baja, km de terracería, km de brecha,
   km y min desde Ensenada, [casas a 100 m, a 300 m, a 500 m, m a la más cercana], casas junto a la caminata, m del carro a una casa, m finales por camino particular, 1 = sin casas ni camino particular conocidos,
   caminata, últimos 12 km en carro (deltas 1e-5°), nota de la foto de satélite o 0, concesión o claim que cruza la caminata o 0; en EUA además: dueño (B BLM, F bosque nacional, P privado, U sin dato, S estado), monumento o 0, zona ACEC o 0]}, O: desde dónde se miden los km}. nivel: 1 fácil, 2 regular, 3 difícil, 4 sin camino conocido. */
(function(root){'use strict';
var A=null,DAT={},RUTA=null;
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function $(i){return document.getElementById(i);}
function dat(){return DAT[A.region().id]||null;}
function carga(){var r=A.region();if(!r.acceso||DAT[r.id])return;var id=r.id;A.script(id,'acceso.js',function(o){if(o){DAT[id]=o;A.listo();}});}
function de(t){var d=dat();return d&&t&&t.d&&t.id?d.P[t.d+':'+(t.id-1)]||null:null;}
function linea(v){var a=0,b=0,p=[];for(var i=0;i<v.length;i+=2){a+=v[i];b+=v[i+1];p.push([a/1e5,b/1e5]);}return p;}
function bien(t){var x=de(t);return!!x&&x[0]<=2&&x[15]===1&&x[20]!=='P'&&x[20]!=='U';}
function m(n){return n<950?Math.max(10,Math.round(n/10)*10)+' m':(n/1000).toFixed(1)+' km';}
function min(n){n=Math.max(1,n);return n<60?n+' min':Math.floor(n/60)+' h'+(n%60>4?' '+Math.round(n%60/5)*5+' min':'');}
var NV={1:['si','check','Fácil de llegar'],2:['ojo','warn','Se llega caminando un poco'],3:['no','warn','Difícil de llegar'],4:['no','warn','Sin camino conocido']};
function nivel(x){return x[20]==='P'||x[20]==='U'?['ojo','warn','Hay camino, pero el terreno puede ser privado']:x[0]===1&&!x[15]?['ojo','warn','Cerca del camino, pero hay casas o paso particular']:NV[x[0]];}
function tag(t){var x=de(t);if(!x)return'';var c=bien(t)?(x[0]===1?'Fácil de llegar':'Llegada regular'):x[0]===4?'Sin camino':x[0]===3?'Difícil de llegar':x[11][1]||x[12]||(x[13]&&x[13]<100)?'Casas cerca':x[20]==='P'||x[20]==='U'?'Quizá privado':'Camino particular';return'<span class="tag'+(bien(t)?'':' w')+'"'+(bien(t)?' style="background:#e1f0fb;color:#0b4a7a"':'')+'>'+c+'</span>';}
function gm(x){return'https://www.google.com/maps/dir/?api=1&destination='+(x[1]/1e5).toFixed(5)+','+(x[2]/1e5).toFixed(5)+'&travelmode=driving';}
function destino(t){var x=de(t);return x&&x[0]<4?gm(x):null;}
function html(t){var x=de(t);if(!x)return'';var US=A.region().pais==='US';var k=nivel(x),c=x[11],L=[];
  if(x[0]===4)L.push('No encontré ningún camino por donde se pueda llegar a menos de 7 km en línea recta.');
  else{L.push('<b>En carro:</b> '+(x[7]<0.3?'el camino pavimentado llega hasta el punto para estacionarte':m(x[7]*1000)+(US?' por caminos chicos que pueden ser de tierra':' sin pavimento')+(x[8]>=0.3?', de ellos '+m(x[8]*1000)+' de brecha (mejor con 4x4)':''))+(x[9]?'. Desde '+(dat().O||'Ensenada')+' son unos '+x[9]+' km':'')+'.');
    L.push('<b>A pie:</b> '+(x[3]<60?'casi nada, el camino pasa a un lado':m(x[3])+', unos '+min(x[4])+' de ida'+(x[5]>=15||x[6]>=15?'; subes '+x[5]+' m y bajas '+x[6]+' m':''))+'.');}
  L.push('<b>Casas:</b> '+(c[1]?c[1]+(c[1]===1?' casa':' casas')+' a menos de 300 m del lugar':c[2]?'ninguna a 300 m; '+c[2]+' a menos de 500 m':c[3]?'ninguna a menos de 500 m; la más cercana, a '+m(c[3]):'ninguna en varios kilómetros')+'.'+(x[12]?' La caminata pasa junto a '+x[12]+(x[12]===1?' casa':' casas')+': toca y pide paso.':''));
  if(x[14])L.push('<b>Camino particular:</b> los últimos '+m(x[14])+' son de un dueño según INEGI. Puede haber portón.');
  if(x[19])L.push('<b>'+(US?'Claim':'Concesión')+' en el paso:</b> la caminata cruza «'+esc(x[19])+'». Ahí solo pasa; no busques'+(t.cx?'':' hasta salir de la zona rayada')+'.');
  if(x[18])L.push('<b>Foto de satélite:</b> la revisé y no vi casas junto al lugar.'+(x[18]===1?'':' '+esc(x[18])));
  if(x[20])L.push('<b>De quién es:</b> '+({B:'terreno público del BLM',F:'bosque nacional (terreno público)',P:'privado según el mapa oficial: necesitas permiso del dueño',U:'el mapa oficial no lo marca como público: trátalo como privado',S:'terreno del estado de California: pregunta antes'}[x[20]]||'otra oficina de gobierno: pregunta antes')+(x[21]?', dentro del monumento '+esc(String(x[21]).replace(' National Monument','')):'')+(x[22]?'. Zona de protección ambiental: maneja solo por caminos marcados':'')+'.');
  return'<div class="acc"><h3>¿Cómo se llega?</h3><div class="perm '+k[0]+'">'+A.ic(k[1])+'<span><b>'+k[2]+'</b></span></div><ul>'+L.map(function(q){return'<li>'+q+'</li>';}).join('')+'</ul>'+
    (x[0]<4?'<div class="btns"><a class="btn sm pri" target="_blank" rel="noopener" href="'+gm(x)+'">'+A.ic('nav')+'Ir a donde dejo el carro</a><button class="btn sm" id="accV">'+A.ic('map')+'Ver el camino</button></div>':'')+
    '<p class="co"><b>Los alambrados no salen en ningún mapa.</b> Si topas con cerco o portón, no lo brinques: busca al dueño'+(x[0]<4?' antes de salir':'')+'. Casas nuevas o de lona también pueden faltar, y la caminata está calculada, nadie la ha recorrido.</p></div>';}
function liga(t){var b=$('accV'),x=de(t);if(!b||!x)return;b.onclick=function(){RUTA={t:t,x:x,P:linea(x[16]),C:linea(x[17])};A.cerrarFicha();var Q=RUTA.P.concat([[x[1]/1e5,x[2]/1e5]]);
    if(x[3]<400)Q=Q.concat(RUTA.C.slice(0,4));A.encuadra(Q);pill();};}
function pill(){var e=$('accP');if(!e){e=document.createElement('div');e.id='accP';document.body.appendChild(e);}if(!RUTA){e.hidden=true;return;}
  e.innerHTML='<span><b>Camino a '+(RUTA.t.rank?'Lugar '+RUTA.t.rank:'la trampa '+RUTA.t.id)+'</b>Azul: en carro. Punteado: a pie</span><button aria-label="Quitar el camino">✕</button>';e.hidden=false;e.querySelector('button').onclick=function(){RUTA=null;pill();A.redraw();};}
function trazo(ctx,P){ctx.beginPath();P.forEach(function(p,i){var x=A.sx(p[1]),y=A.sy(p[0]);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);});}
function draw(ctx){if(!RUTA||A.z()<8)return;if(RUTA.rid&&RUTA.rid!==A.region().id)return;ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  trazo(ctx,RUTA.C);ctx.lineWidth=9;ctx.strokeStyle='#fff';ctx.stroke();ctx.lineWidth=5;ctx.strokeStyle='#1565c0';ctx.stroke();
  trazo(ctx,RUTA.P);ctx.lineWidth=8;ctx.strokeStyle='#fff';ctx.stroke();ctx.setLineDash([3,9]);ctx.lineWidth=5;ctx.strokeStyle='#0d2c54';ctx.stroke();ctx.setLineDash([]);
  var x=A.sx(RUTA.x[2]/1e5),y=A.sy(RUTA.x[1]/1e5);ctx.beginPath();ctx.arc(x,y,12,0,6.283);ctx.fillStyle='#1565c0';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#fff';ctx.stroke();ctx.fillStyle='#fff';ctx.font='800 14px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('P',x,y+0.5);ctx.restore();
  if(A.z()>=11)A.label('Deja el carro aquí',x,y+26,'#0d2c54',12.5,'center',800);}
function quita(){if(RUTA){RUTA=null;pill();}}
function init(api){A=api;carga();}
root.Acceso={init:init,carga:carga,de:de,bien:bien,tag:tag,html:html,liga:liga,draw:draw,destino:destino,quita:quita,hay:function(){return!!dat();},_t:{linea:linea,ruta:function(){return RUTA;}}};
})(window);
