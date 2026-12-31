// Siteyi Firebase'e bağlar: isimsiz giriş, grup kurma, linkle katılma
import {initializeApp} from 'firebase/app';
import {initializeAuth,indexedDBLocalPersistence,browserLocalPersistence,signInAnonymously,connectAuthEmulator} from 'firebase/auth';
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,connectFirestoreEmulator,doc,collection,query,limit,orderBy,setDoc,deleteDoc,getDoc,onSnapshot,writeBatch} from 'firebase/firestore';
const $=i=>document.getElementById(i),CFG=window.IBADET_FIREBASE,ls={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch{}}};
const adim=()=>{try{return JSON.parse(ls.get('ibadet-gunlugu'))||{}}catch{return{}}},adYaz=name=>ls.set('ibadet-gunlugu',JSON.stringify({...adim(),name}));
const temiz=s=>String(s??'').replace(/\s+/g,' ').trim().slice(0,40),IG=window.IG={grup:null,link:''};
let fs,uid,gid;
const linkOf=g=>location.origin+location.pathname+'?g='+g;
const yeniId=()=>{const A='abcdefghjkmnpqrstuvwxyz23456789';return[...crypto.getRandomValues(new Uint8Array(16))].map(x=>A[x%A.length]).join('')};
// sayfanın kullandığı yollar -> Firestore yolları
const yol=p=>{const s=p.split('/');if(s[0]!=='data')return'groups/'+gid+'/'+p;return s[3]==='ben'?'users/'+s[2]+'/ayar/'+s[5]:'users/'+s[2]+'/gunler'+(s[3]?'/'+s[3]:'')};
const hata=e=>{throw Object.assign(new Error(e.message),{code:e.code==='permission-denied'?'denied':e.code})};
const snap=s=>({id:s.id,exists:s.exists(),data:()=>s.data(),metadata:{fromCache:s.metadata.fromCache}});
const docApi=p=>{const r=doc(fs,yol(p));return{set:d=>setDoc(r,d).catch(hata),update:d=>setDoc(r,d,{merge:true}).catch(hata),delete:()=>deleteDoc(r).catch(hata),get:async()=>snap(await getDoc(r)),onSnapshot:(f,e)=>onSnapshot(r,{includeMetadataChanges:true},s=>f(snap(s)),e)}};
const colApi=(p,c=[])=>({limit:n=>colApi(p,[...c,limit(n)]),orderBy:(k,y)=>colApi(p,[...c,orderBy(k,y)]),onSnapshot:(f,e)=>onSnapshot(query(collection(fs,yol(p)),...c),{includeMetadataChanges:true},s=>f({docs:s.docs.map(snap),metadata:{fromCache:s.metadata.fromCache}}),e)});

function ekran(html){const k=$('kapi');k.innerHTML='<div class="kart">'+html+'</div>';k.hidden=false;document.body.style.overflow='hidden';return k}
function kapat(){$('kapi').hidden=true;document.body.style.overflow=''}
const yaz=(i,t)=>{$(i).textContent=t};
const bekle=(p,ms=15000)=>Promise.race([p,new Promise((_,n)=>setTimeout(()=>n(new Error('zaman')),ms))]);
const form=(is)=>new Promise(ok=>{const f=$('kf');f.onsubmit=async e=>{e.preventDefault();const b=f.querySelector('button');for(const i of f.querySelectorAll('input'))if(!temiz(i.value)){i.focus();return yaz('kh','Bu alanı doldur.')}
  b.disabled=true;yaz('kh','');try{ok(await bekle(is()))}catch{yaz('kh','Olmadı. İnternet bağlantını kontrol edip yeniden dene.');b.disabled=false}}});
const gir=(g,o)=>{gid=g;IG.grup=o;IG.link=linkOf(g);IG.kurucu=o.owner===uid;ls.set('ig-grup',g);const u=new URL(location.href);u.searchParams.set('g',g);history.replaceState(null,'',u);kapat();document.title=o.name+' · İbadet günlüğü'};
const puanDoc=g=>doc(fs,'groups/'+g+'/scores/'+uid);

async function kur(not){
  ekran(`<h1>Grubunu kur</h1><p id="kn"></p><form id="kf"><label>Grubun adı<input type="text" id="kg" maxlength="40" autocomplete="off" placeholder="Örneğin: Ailemiz"></label><label>Senin adın<input type="text" id="ka" maxlength="40" autocomplete="given-name"></label><p id="kh" role="alert"></p><button class="btn main">Grubu kur</button></form>`);
  yaz('kn',not||'Sonra WhatsApp\'tan link gönderirsin, linke dokunan sıralamaya girer.');$('ka').value=temiz(adim().name);
  const[g,o]=await form(async()=>{const g=yeniId(),by=temiz($('ka').value),o={name:temiz($('kg').value),owner:uid,by,at:Date.now()};await setDoc(doc(fs,'groups/'+g),o);
    const b=writeBatch(fs);b.set(puanDoc(g),{name:by,days:{},total:0,lid:''});b.set(doc(fs,'groups/'+g+'/group/chat'),{on:true,o:uid});await b.commit();adYaz(by);return[g,o]});
  gir(g,o);location.hash='siralama'}
async function katil(g,o){
  ekran(`<h1 id="kb"></h1><p id="kn"></p><form id="kf"><label>Senin adın<input type="text" id="ka" maxlength="40" autocomplete="given-name"></label><p id="kh" role="alert"></p><button class="btn main">Sıralamaya gir</button></form><p class="k2">Gruptakiler yalnızca adını ve puanını görür. Hangi ibadeti yaptığını kimse görmez.</p>`);
  yaz('kb',o.name);yaz('kn',o.by+' seni bu gruba davet etti.');$('ka').value=temiz(adim().name);
  await form(async()=>{const n=temiz($('ka').value);await setDoc(puanDoc(g),{name:n,days:{},total:0,lid:''});adYaz(n)});gir(g,o);location.hash='siralama'}
async function basla(){
  if(!CFG?.apiKey)return false;
  const app=initializeApp(CFG),auth=initializeAuth(app,{persistence:[indexedDBLocalPersistence,browserLocalPersistence]});
  fs=initializeFirestore(app,{ignoreUndefinedProperties:true,localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})});
  if(CFG.emu){connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});connectFirestoreEmulator(fs,'127.0.0.1',8080)}
  const q=new URLSearchParams(location.search).get('g'),eski=ls.get('ig-grup'),g=[q,eski].find(x=>/^[a-z0-9]{12,40}$/.test(x||''));
  for(;;)try{await auth.authStateReady();uid=(auth.currentUser||(await bekle(signInAnonymously(auth))).user).uid;
    if(!g){await kur();return true}
    const s=await bekle(getDoc(doc(fs,'groups/'+g)));if(!s.exists()){if(s.metadata.fromCache)throw 0;await kur('Bu davetin grubu bulunamadı. İstersen kendi grubunu kur.');return true}
    const m=await bekle(getDoc(puanDoc(g)));if(m.exists())gir(g,s.data());else await katil(g,s.data());return true}
  catch(e){console.warn('baglan',e?.code||e?.message||e);await new Promise(ok=>{ekran('<h1>Bağlanılamadı</h1><p>İnternet bağlantını kontrol et.</p><button class="btn main" id="ky">Yeniden dene</button>');$('ky').onclick=()=>{kapat();ok()}})}}
let hazir;
window.claude={use:async n=>{if(!await(hazir||=basla()))return null;return n==='db'?{doc:docApi,collection:p=>colApi(p)}:n==='user'?{isOwner:async()=>IG.kurucu,id:async()=>uid,can:async()=>true}:null}};
IG.yeni=()=>{ls.set('ig-grup','');location.href=location.pathname};
