'use strict';
const $=id=>document.getElementById(id), E=new TextEncoder(),D=new TextDecoder(), say=s=>$('note').textContent=s
const demand=(v,m)=>{if(!v)throw Error(m)}
const mk=(tag,text='',cls='')=>{let e=document.createElement(tag);e.textContent=text;e.className=cls;return e}
const button=(s,f,c)=>{let b=mk('button',s,c);b.onclick=f;return b}
const bytes=s=>{let t=atob(s),a=new Uint8Array(t.length);for(let i=0;i<t.length;i++)a[i]=t.charCodeAt(i);return a}
const base=a=>new Promise((yes,no)=>{let r=new FileReader();r.onload=()=>yes(r.result.split(',')[1]);r.onerror=no;r.readAsDataURL(new Blob([a]))})
const stream=(a,c)=>new Response(new Blob([a]).stream().pipeThrough(c)).arrayBuffer()
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('')
async function derive(p,s,u){
 let k=await crypto.subtle.importKey('raw',E.encode(p),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',salt:s,iterations:600000,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,[u])
}
let repo='',head='',password='',html='',frame,session,rows=[],places=[],past=[],future=[],idx=0,busy=false,pending,editIndex,initial,source='',changes=[]
const backup=/(<script id=["']?backup["']? type=["']?application\/json["']?>)[\s\S]*?(<\/script>)/i
const labels=['Sábado 26 · Bratislava','Domingo 27 · Tren y Budapest','Lunes 28 · Budapest','Martes 29 · Budapest']
const allowed={pdf:'application/pdf',txt:'text/plain',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',kml:'application/vnd.google-earth.kml+xml',html:'text/html;charset=utf-8'}
function valid(){repo=$('repo').value.trim();demand(/^[a-z0-9-]+\/[a-z0-9_-][a-z0-9_.-]*$/i.test(repo),'Revisa propietario/repositorio.')}
async function run(f){
 if(busy)return
 busy=true;$('work').inert=$('login').inert=true
 try{await f()}catch(e){say(e.message||'Operación interrumpida.')}finally{busy=false;$('work').inert=$('login').inert=false}
}
$('lock').onclick=()=>{if(!busy&&(!session||confirm('¿Cerrar y descartar los cambios de esta sesión?'))){for(const x of document.querySelectorAll('input'))x.value='';location.reload()}}
async function api(path,token='',data,method='POST',raw=false){
 let h={Accept:raw?'application/vnd.github.raw+json':'application/vnd.github+json'}
 if(token)h.Authorization='Bearer '+token
 let r=await fetch('https://api.github.com/repos/'+repo+path,{headers:h,cache:'no-store',redirect:'error',...(data?{method,body:JSON.stringify(data)}:{})})
 demand(r.ok,'GitHub '+r.status+' · Revisa el repositorio, los permisos o el límite de consultas.')
 return raw?r.text():r.json()
}
const latest=()=>api('/commits/main').then(r=>r.sha)
const tree=async sha=>(await api('/git/trees/'+sha)).tree
const blocks=t=>t.filter(x=>/^p\d+\.js$/.test(x.path)).sort((a,b)=>a.path.slice(1,-3)-b.path.slice(1,-3))
async function load(sha){
 valid();say('Consultando la versión publicada…');demand($('pw').value.trim(),'Introduce la contraseña del viaje.');head=await latest();sha=sha||head
 let list=blocks(await tree(sha)),arr=[]
 demand(list.length&&list.length<=24,'No hay un viaje compatible.')
 for(let [i,x] of list.entries()){
  say('Leyendo bloque cifrado '+(i+1)+' de '+list.length)
  demand(x.path==='p'+i+'.js','Faltan bloques.')
  let s=await api('/git/blobs/'+x.sha,'',null,null,true)
  demand(/^parts\.push\('[A-Za-z0-9+/=]+'\)\s*$/.test(s),'Formato incompatible.')
  arr.push(bytes(s.split("'")[1]))
 }
 await openTrip(new Uint8Array(await new Blob(arr).arrayBuffer()),sha)
}
$('fetchTrip').onclick=()=>run(()=>load())
$('versions').onclick=()=>run(async()=>{
 valid();let dest=repo,v=await api('/commits?sha=main&per_page=20')
 $('past').replaceChildren(...v.map(x=>button(new Date(x.commit.author.date).toLocaleString('es')+' · '+x.commit.message.slice(0,70),()=>run(()=>{demand(dest===$('repo').value.trim(),'Actualiza el historial.');return load(x.sha)}))))
 say('Selecciona una versión que contenga un viaje cifrado.')
})
$('local').onclick=()=>run(async()=>{
 valid();let f=$('disk').files[0];demand(f&&f.size<180000000,'Selecciona una copia .viaje compatible.')
 head='';await openTrip(new Uint8Array(await f.arrayBuffer()),'')
})
function patch(){
 const data=JSON.stringify([['Agenda editada',session]]).replaceAll('<','\\u003c')
 return html.replace(backup,(_,a,b)=>a+data+b)
}
function bridge(){
 return new Promise((ok,no)=>{
  frame=document.createElement('iframe');frame.sandbox='allow-scripts';frame.title='Vista previa del viaje';frame.hidden=true
  $('map').replaceChildren(frame)
  const timer=setTimeout(()=>{no(Error('No se pudo leer la agenda. Comprueba la versión del planificador.'))},45000)
  window.onmessage=e=>{
   if(e.source!==frame.contentWindow||!e.data?.agenda26)return
   clearTimeout(timer)
   if(e.data.error)return no(Error('Agenda no compatible.'))
   if(!session){session=e.data.agenda26;initial=structuredClone(session);places=e.data.coords;ok()}
   else showLegs(e.data)
  }
  frame.srcdoc=html.replace(/<head>|<html[^>]*>/i,x=>x+'<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">')+
  '<script>try{parent.postMessage({agenda26:S,coords:S.a.flat().map(r=>[r[2],point(r)])},"*");window.onmessage=e=>{if(e.source!==parent||!e.data.draw26)return;S=e.data.draw26;day=e.data.d;pos=0;render();panel(day,0);parent.postMessage({agenda26:true,d:day,legs:S.a[day].map((r,i)=>trip(S.a[day],i))},"*")}}catch{parent.postMessage({agenda26:true,error:true},"*")}<\/script>'
 })
}
async function openTrip(a,sha){
 password=$('pw').value.trim();$('pw').value=''
 demand(password&&crypto.subtle&&window.CompressionStream,'Introduce la clave y usa un navegador actualizado con HTTPS.')
 say('Abriendo la copia cifrada…')
 let k=await derive(password,a.slice(0,16),'decrypt'),raw
 try{raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:a.slice(16,28)},k,a.subarray(28))}catch{throw Error('Contraseña incorrecta o copia dañada.')}
 rows=JSON.parse(D.decode(await stream(raw,new DecompressionStream('gzip'))))
 demand(rows[0][0]==='main','No hay planificador.')
 html=D.decode(bytes(rows.shift()[1]))
 demand(backup.test(html)&&html.includes('function point(r){'),'Se necesita un planificador con agenda compatible.')
 if(!html.includes('/*coords26*/'))html=html.replace('function point(r){','function point(r){/*coords26*/if(Array.isArray(r[4])&&r[4].length===2)return r[4];')
 session=null;source=sha;raw=null;a=null
 await bridge()
 $('login').hidden=true;$('work').hidden=false;$('dest').textContent=repo
 $('origin').textContent=sha?'Versión '+sha.slice(0,8)+(sha!==head?' · Histórica':' · Actual'):'Copia local · Solo exportación'
 $('publish').disabled=!head
 for(let id of ['day','date'])$(id).replaceChildren(...session.a.map((_,i)=>new Option(labels[i]||'Día '+(i+1),i)))
 $('place').replaceChildren(...places.map(([n],i)=>new Option(n,i)))
 draw();say('Agenda abierta. Los cambios serán privados hasta que publiques.')
}
function snap(){return {session,rows,changes,idx}}
function commit(text,fn){
 let old=snap();session=structuredClone(session);rows=rows.slice()
 fn();past.push(old);future=[];changes=changes.concat(text);pending=null;draw();say(text)
}
function restore(from,to){
 if(!from.length)return
 to.push(snap());({session,rows,changes,idx}=from.pop());pending=null;draw();say('Agenda actualizada.')
}
$('undo').onclick=()=>restore(past,future);$('redo').onclick=()=>restore(future,past)
$('day').onchange=()=>{idx=+$('day').value;draw()}
$('preview').onclick=()=>{frame.hidden=!frame.hidden;$('preview').textContent=frame.hidden?'Ver mapa y agenda':'Cerrar mapa';draw()}
const fixed=r=>/Civitatis|Forni di Napoli|Tren directo|Vuelo de regreso|Városliget Café|reservad[ao]/i.test(r[2])
const mins=h=>Number(h.slice(0,2))*60+Number(h.slice(3))
function showLegs({d,legs}){
 if(d!==idx||!legs)return
 let alerts=[]
 legs.forEach(([n,m,dist],i)=>{
  let el=$('leg'+i),day=session.a[d]
  if(!el||!day[i])return
  el.textContent=i?m+' · '+n+' min '+(dist||''):'Inicio del día'
  if(i&&mins(day[i][1])-mins(day[i-1][1])<=n)alerts.push('Sin margen antes de '+day[i][2])
 })
 $('issues').textContent=alerts.join(' · ')
}
function draw(){
 $('issues').textContent='';$('undo').disabled=!past.length;$('redo').disabled=!future.length
 $('log').replaceChildren(...changes.map(x=>mk('li',x)))
 $('day').value=idx
 const a=session.a[idx]
 $('list').replaceChildren(...a.map((r,i)=>{
  let card=mk('article'),tools=mk('div','','row'),leg=mk('small');leg.id='leg'+i
  card.append(mk('strong',r[1]+' · '+r[2]),leg,mk('p',r[3]))
  if(fixed(r))tools.append(mk('small','Horario protegido · Reserva o conexión'))
  else{
   for(let delta of [-1,1]){
    let j=i+delta
    let b=button(delta<0?'↑':'↓',()=>commit('Intercambio · '+r[2]+' ↔ '+a[j][2],()=>{
     let day=session.a[idx];[day[i],day[j]]=[day[j],day[i]];day[i][1]=r[1];day[j][1]=a[j][1];day[i][0]=day[j][0]='C'
    }))
    b.setAttribute('aria-label',delta<0?'Adelantar':'Retrasar');b.disabled=!a[j]||fixed(a[j]);tools.append(b)
   }
   tools.append(button('Editar',()=>edit(i)),button('Eliminar',()=>{
    if(confirm('¿Eliminar '+r[1]+' · '+r[2]+'?'))commit('Eliminada · '+r[2],()=>session.a[idx].splice(i,1))
   },'bad'))
   tools.lastChild.disabled=a.length===1
  }
  card.append(tools);return card
 }))
 $('docs').textContent='Documentos adjuntos ('+rows.length+')'
 $('files').replaceChildren(...rows.map(([n,b,t],i)=>{
  let div=mk('p'),input=mk('input');input.type='file';input.hidden=true;input.onchange=()=>addFile(input,i)
  div.append(mk('small',n),button('Descargar',()=>download(new Blob([bytes(b)],{type:t}),n)),button('Sustituir',()=>input.click()),input,button('Quitar',()=>{if(confirm('¿Quitar '+n+'?'))commit('Retirado · '+n,()=>rows.splice(i,1))},'bad'))
  return div
 }))
 frame.contentWindow.postMessage({draw26:session,d:idx},'*')
}
function edit(i){
 editIndex=i
 let r=session.a[idx][i]
 $('date').value=idx;$('hour').value=r?.[1]||'';$('title').value=r?.[2]||'';$('notes').value=r?.[3]||''
 $('place').selectedIndex=r?places.findIndex(([n,c])=>r[4]?String(c)===String(r[4]):n===r[2]):-1
 $('err').textContent='';$('editor').showModal()
}
$('add').onclick=()=>edit(-1);$('cancel').onclick=()=>$('editor').close()
$('edit').onsubmit=e=>{
 e.preventDefault()
 let d=+$('date').value,h=$('hour').value,name=$('title').value.trim(),desc=$('notes').value,loc=places[$('place').selectedIndex],i=editIndex,a=session.a[idx]
 if(!loc||!name||/[<>]/.test(name+desc)||fixed([0,0,name]))return $('err').textContent='Elige una ubicación y un nombre sin etiquetas ni términos de reservas protegidas.'
 if((a.length===1&&i>=0&&d!==idx)||session.a[d].some((r,j)=>r[1]===h&&(d!==idx||i!==j)))return $('err').textContent='Elige una hora libre y conserva al menos una actividad por día.'
 commit((i<0?'Nueva':a[i][2]+' '+a[i][1])+' → '+labels[d]+' '+h+' · '+name,()=>{
  if(i>=0)session.a[idx].splice(i,1)
  session.a[d].push(['C',h,name,desc,loc[1]])
  session.a[d].sort((a,b)=>a[1].localeCompare(b[1]));idx=d
 })
 $('editor').close()
}
function download(b,n){
 let a=mk('a');a.download=n;a.href=URL.createObjectURL(b);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function addFile(el,i=-1){run(async()=>{
 let f=el.files[0];el.value='';if(!f)return
 let ext=f.name.split('.').pop().toLowerCase(),n=i<0?f.name:rows[i][0]
 demand(Object.hasOwn(allowed,ext)&&f.size&&f.size<=41943040&&!/[<>"&\\/:*?|#%]/.test(n)&&n.includes('.'),'Formato o nombre no admitido. Máximo 40 MiB.')
 demand(i<0?!rows.some(r=>r[0].toLowerCase()===n.toLowerCase()):ext===n.split('.').pop().toLowerCase(),'Nombre repetido o extensión distinta.')
 let v=[n,await base(f),allowed[ext]]
 commit((i<0?'Añadido · ':'Sustituido · ')+n,()=>rows.splice(i<0?rows.length:i,i<0?0:1,v))
})}
$('attach').onchange=()=>addFile($('attach'))
async function pack(){
 let p=$('newpw').value||password
 demand(!$('repeat').value&&!$('newpw').value||p===$('repeat').value&&p.length>=16&&p.trim()===p,'Repite la contraseña nueva sin espacios exteriores.')
 say('Preparando la copia cifrada…')
 let main=new Blob([patch()])
 demand(main.size+rows.reduce((s,r)=>s+r[1].length*.75,0)<=120*1048576,'Se supera el límite de 120 MiB.')
 let blob=new Blob(['[["main","',await base(main),'","text/html"],'.replace(/,$/,rows.length?',':''),...rows.map((r,i)=>(i?',':'')+JSON.stringify(r)),']'])
 let zipped=await stream(blob,new CompressionStream('gzip')),salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12))
 let k=await derive(p,salt,'encrypt')
 return new Blob([salt,iv,await crypto.subtle.encrypt({name:'AES-GCM',iv},k,zipped)])
}
$('export').onclick=()=>run(async()=>{download(await pack(),'Viaje-'+Date.now()+'.viaje');say('Copia preparada. Comprueba que se haya guardado en Archivos.')})
async function publication(data){
 let files={},size=9000000
 for(let i=0;i*size<data.size;i++)files['p'+i+'.js']=new Blob(["parts.push('",await base(data.slice(i*size,(i+1)*size)),"')"])
 let res=await fetch('./portal.tpl')
 demand(res.ok,'No se encontró la plantilla.')
 let tpl=(await res.text()).replaceAll('\r\n','\n')
 demand(tpl.includes('AES-GCM')&&tpl.includes('VERSION_ID'),'Plantilla incompatible.')
 files['index.html']=new Blob([tpl.replaceAll('COUNT',Object.keys(files).length).replaceAll('VERSION_ID',(await hash(await data.arrayBuffer())).slice(0,16))])
 return files
}
async function verify(){
 demand(pending,'Primero publica desde esta sesión.')
 let [u,r]=repo.split('/')
 for(let [n,b] of Object.entries(pending)){
  let res=await fetch('https://'+u+'.github.io/'+r+'/'+n+'?check='+Date.now(),{cache:'no-store'})
  demand(res.ok&&await hash(await res.arrayBuffer())===await hash(await b.arrayBuffer()),'GitHub Pages aún no coincide. Vuelve a verificar más tarde.')
 }
 say('3/3 · Publicación verificada. Todos los archivos coinciden.')
}
$('check').onclick=()=>run(verify)
$('publish').onclick=()=>run(async()=>{
 let token=$('token').value.trim();$('token').value=''
 demand(head&&token.startsWith('github_pat_'),'Abre desde GitHub y usa un token de acceso específico.')
 if(prompt('Publicar en '+repo+' desde '+source.slice(0,8)+' · '+changes.length+' cambios. Revisa los horarios y las reservas. Escribe PUBLICAR para continuar.')!=='PUBLICAR')return
 demand(await latest()===head,'Otro usuario ha publicado. Exporta una copia y vuelve a abrir el viaje.')
 let t=await tree(head)
 demand(t.some(x=>x.path==='index.html')&&blocks(t).length&&t.every(x=>x.mode==='100644'&&/^(index\.html|p\d+\.js|\.nojekyll|README\.md)$/.test(x.path)),'Destino incompatible. No se ha modificado.')
 let files=await publication(await pack()),items=[]
 for(let [name,b] of Object.entries(files)){
  say('1/3 · Publicando '+name)
  let {sha}=await api('/git/blobs',token,{content:await base(b),encoding:'base64'})
  items.push({path:name,mode:'100644',type:'blob',sha})
 }
 for(let x of blocks(t))if(!files[x.path])items.push({path:x.path,mode:'100644',type:'blob',sha:null})
 let root=await api('/git/trees',token,{tree:items,base_tree:(await api('/git/commits/'+head,token)).tree.sha})
 let rev=await api('/git/commits',token,{message:'Actualizar viaje cifrado',tree:root.sha,parents:[head]})
 await api('/git/refs/heads/main',token,{sha:rev.sha,force:false},'PATCH')
 token='';head=source=rev.sha;pending=files;$('origin').textContent='Publicada · '+head.slice(0,8)
 if($('newpw').value)password=$('newpw').value
 $('newpw').value=$('repeat').value=''
 for(let i=1;i<=12;i++){
  say('2/3 · GitHub recibió la versión. Verificando '+i+'/12…')
  await new Promise(r=>setTimeout(r,10000))
  try{await verify();return}catch{}
 }
 say('Publicada. Verifica más tarde sin repetir el envío.')
})
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js')

