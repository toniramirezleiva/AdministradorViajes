<!doctype html><html lang="es"><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><meta name=referrer content=no-referrer><title>Cuaderno de viaje · Acceso privado</title>
<style>*{box-sizing:border-box}body{margin:0;background:linear-gradient(135deg,#0b2536,#125a60);color:#163747;font:16px/1.5 system-ui;min-height:100vh;display:grid;place-items:center}form{background:#fffcf5;width:min(90vw,425px);border-radius:18px;padding:32px}small{letter-spacing:2px;color:#18685d}h1{font:36px Georgia;margin:15px 0 25px}input,button{font:inherit;width:100%;padding:12px;border:1px solid #9ab3ad;border-radius:8px;margin:6px 0 14px}button{background:#08655e;color:white;cursor:pointer}iframe{position:fixed;inset:0;border:none;width:100%;height:100%;background:white}</style>
<form><small>ACCESO FAMILIAR</small><h1>Cuaderno de viaje</h1><label>Contraseña familiar<input required type=password autocomplete=current-password autocapitalize=none></label><button>Abrir el planificador</button><output role=status></output></form>
<script>
const parts=[],form=document.querySelector('form'),msg=document.querySelector('output'),btn=document.querySelector('button')
const bytes=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))
form.onsubmit=async e=>{
e.preventDefault();btn.disabled=true;msg.textContent='Comprobando la clave…'
let stage=0
try{
if(!window.DecompressionStream||!crypto.subtle)throw Error()
while(parts.length<COUNT)await new Promise((ok,no)=>{let s=document.createElement('script');s.src='p'+parts.length+'.js?v=VERSION_ID';s.onload=ok;s.onerror=no;document.head.append(s)})
let input=form.querySelector('input'),pass=await crypto.subtle.importKey('raw',new TextEncoder().encode(input.value.trim()),'PBKDF2',false,['deriveKey'])
input.value=''
let data=new Uint8Array(await new Blob(parts.map(bytes)).arrayBuffer())
let key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:data.slice(0,16),iterations:600000,hash:'SHA-256'},pass,{name:'AES-GCM',length:256},false,['decrypt'])
stage=1
let raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(16,28)},key,data.subarray(28))
stage=2;parts.length=0;msg.textContent='Abriendo el viaje…'
let files=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
let html=new TextDecoder().decode(bytes(files.shift()[1]))

const links=[]
for(let [n,b,t] of files){
 const u=URL.createObjectURL(new Blob([bytes(b)],{type:t}))
 html=html.replaceAll('href="'+n+'"','href="'+u+'"')
 const a=document.createElement('a');a.textContent=n;a.href=u;a.target='_blank';a.rel='noopener'
 if(n.toLowerCase().endsWith('.kml'))a.download=n
 a.style='color:#005d59;padding:10px;display:block'
 links.push(a.outerHTML)
}
const frame=document.createElement('iframe');frame.title='Planificador';frame.srcdoc=html
frame.onload=()=>{
 let d=frame.contentDocument,nav=d.querySelector('header details nav')
 if(nav){
  for(const a of nav.querySelectorAll('a'))if(!a.href.startsWith('blob:'))a.remove()
  for(let link of links)if(!nav.innerHTML.includes(link.split('href="')[1].split('"')[0]))nav.insertAdjacentHTML('beforeend',link)
 }else d.body.insertAdjacentHTML('afterbegin','<details open style="background:white;color:#184052;padding:15px"><summary>Documentos del viaje</summary>'+links.join('')+'</details>')
}
if(links.length){
 const toggle=document.createElement('button'), panel=document.createElement('section')
 toggle.style='position:fixed;inset:0 0 auto;z-index:3;height:46px;margin:0;padding:4px;border:0;border-radius:0;background:#103448;font-weight:600'
 panel.id='adjuntos'
 panel.style='position:fixed;inset:46px 0 0;z-index:2;background:#f4f8f7;overflow:auto;padding:12px'
 panel.setAttribute('aria-label','Documentos adjuntos')
 toggle.setAttribute('aria-controls',panel.id)
 const show=open=>{
  panel.hidden=!open
  frame.inert=open
  toggle.setAttribute('aria-expanded',String(open))
  toggle.textContent=open?'Cerrar documentos · Volver al viaje':'Documentos adjuntos ('+links.length+') ▾'
 }
 toggle.onclick=()=>show(panel.hidden)
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){show(false);toggle.focus()}})
 for(const link of links){
  const row=document.createElement('div')
  row.style='display:flex;align-items:center;gap:6px;max-width:740px;margin:0 auto 8px;background:white;border-radius:10px;padding:5px'
  row.innerHTML=link
  const a=row.firstElementChild
  a.style.cssText+=';flex:1;min-width:0;overflow-wrap:anywhere'
  if(!a.hasAttribute('download')){
   const save=document.createElement('a')
   save.href=a.href;save.download=a.textContent;save.textContent='Descargar'
   save.style='padding:10px;color:#124361;font-size:14px'
   row.append(save)
  }else a.textContent+=' · Descargar'
  panel.append(row)
 }
 frame.style.cssText='top:46px;height:calc(100% - 46px)'
 show(false)
 form.replaceWith(toggle,panel,frame)
}else form.replaceWith(frame)
}catch(err){msg.textContent=stage===1?'Clave incorrecta o datos dañados. Vuelve a intentarlo.':'No se pudo abrir. Comprueba la conexión y utiliza un navegador actualizado.';btn.disabled=false}
}
</script></html>