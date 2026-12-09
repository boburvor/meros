const {JSDOM,VirtualConsole}=require('jsdom');const {spawn}=require('child_process');const fs=require('fs');const os=require('os');const path=require('path');
const PORT=3219,BASE=`http://localhost:${PORT}`;
const data=fs.mkdtempSync(path.join(os.tmpdir(),'e2e3-'));
const srv=spawn('node',['--disable-warning=ExperimentalWarning','-r',path.join(__dirname,'mock.js'),path.join(__dirname,'..','..','server','index.js')],
 {env:{...process.env,PORT,DATA_DIR:data,GEMINI_API_KEY:'K1234',QUIET:'1',AUTH_PER_15MIN:'1000',CONTACT_EMAIL:'hello@meros.uz'},stdio:['ignore','inherit','inherit']});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const results=[];const ok=(n,c,x='')=>{results.push(!!c);console.log((c?'✅':'❌')+' '+n+(x?'  '+x:''))};
(async()=>{
 await sleep(1300);
 let cookie='';const errs=[];
 const vc=new VirtualConsole();vc.on('jsdomError',e=>{if(!/Not implemented/.test(e.message))errs.push(e.message)});vc.on('error',()=>{});
 const nodeFetch=async(u,o={})=>{const url=new URL(u,BASE);const r=await fetch(url,{...o,headers:{...(o.headers||{}),cookie}});for(const c of r.headers.getSetCookie?.()||[]){const kv=c.split(';')[0];cookie=kv==='meros_session='?'':kv}return r};
 const until=async(f,ms=5000)=>{const t0=Date.now();while(Date.now()-t0<ms){try{if(f())return true}catch{}await sleep(40)}return false};
 const siteJs=await (await fetch(BASE+'/js/site.js')).text();const wdJs=await (await fetch(BASE+'/js/wikidirect.js')).text();
 async function openSite(pathname,{lang,store}={}){
  const html=await (await fetch(BASE+pathname)).text();
  const dom=new JSDOM(html,{url:BASE+pathname,runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){
   w.fetch=nodeFetch;w.HTMLElement.prototype.scrollIntoView=()=>{};
   if(lang)Object.defineProperty(w.navigator,'language',{value:lang,configurable:true});
   if(store)for(const [k,v] of Object.entries(store))w.localStorage.setItem(k,v)}});
  for(const code of [wdJs,siteJs]){const s=dom.window.document.createElement('script');s.textContent=code;dom.window.document.body.appendChild(s)}
  return dom.window};
 const fillContact=(w,vals)=>{const f=w.document.querySelector('#cform');for(const [k,v] of Object.entries(vals))f.querySelector(`[name=${k}]`).value=v;f.dispatchEvent(new w.Event('submit',{cancelable:true,bubbles:true}))};

 /* ---------- HOME ---------- */
 let w=await openSite('/',{lang:'en-US'});let d=w.document;
 ok('H1 home renders without any login wall',/Scan a monument/.test(d.querySelector('h1').textContent)&&!d.querySelector('#authModal'));
 ok('H2 header button says "Sign in" for visitors, links to /app',d.querySelector('#cta').textContent==='Sign in'&&d.querySelector('#cta').getAttribute('href')==='/app');
 d.querySelector('.lg [data-l=uz]').click();
 ok('H3 switching to UZ translates headline, nav, title and <html lang>',/Obidani skanerlang/.test(d.querySelector('h1').textContent)&&d.querySelector('.nav a').textContent==='Bosh sahifa'&&/Meros-AI — O‘zbekiston/.test(d.title)&&d.documentElement.lang==='uz');
 ok('H4 the choice is stored under the SAME key the app uses',w.localStorage.getItem('lang')==='"uz"');
 d.querySelector('.lg [data-l=ru]').click();
 ok('H5 RU works too',/Сканируйте памятник/.test(d.querySelector('h1').textContent)&&d.querySelector('.lg [data-l=ru]').classList.contains('on'));
 const keys=Object.keys(JSON.parse(siteJs.match(/const I18N = (\{.*\});/)[1]).en);
 const I=JSON.parse(siteJs.match(/const I18N = (\{.*\});/)[1]);
 ok('H6 every text exists in all 3 languages ('+keys.length+' keys)',keys.every(k=>I.uz[k]&&I.ru[k]&&I.en[k]));
 ok('H7 every data-i18n key used in the HTML has a translation',[...d.querySelectorAll('[data-i18n]')].every(e=>I.en[e.dataset.i18n]));
 const w2=await openSite('/',{store:{lang:'"ru"'}});
 ok('H8 a returning visitor gets his saved language at load',/Сканируйте/.test(w2.document.querySelector('h1').textContent));
 const w3=await openSite('/',{lang:'uz-UZ'});
 ok('H9 first-time visitor with an Uzbek browser sees Uzbek',/Obidani/.test(w3.document.querySelector('h1').textContent));
 const imgs=[...d.querySelectorAll('img[data-photo]')];
 ok('H10 eight place photos point at the public photo endpoint',imgs.length===8&&imgs.every(i=>/^\/api\/public\/photo\/[a-z]+\/m$/.test(i.getAttribute('src'))));
 const pr=await Promise.all(imgs.map(i=>nodeFetch(i.getAttribute('src'))));
 ok('H11 photos load WITHOUT being logged in (image/png)',pr.filter(r=>r.status===200&&r.headers.get('content-type')==='image/png').length>=2,pr.map(r=>r.status).join());
 d.querySelector('#burger').click();ok('H12 mobile menu toggles',d.querySelector('#nav').classList.contains('open')&&d.querySelector('#burger').getAttribute('aria-expanded')==='true');
 ok('H13 CTA buttons lead into the app',[...d.querySelectorAll('a.btn')].filter(a=>a.getAttribute('href')==='/app').length>=3);

 /* ---------- ABOUT ---------- */
 w=await openSite('/about',{lang:'en'});d=w.document;
 ok('A1 about page: content + current-page marker',/Privacy/.test(d.body.textContent)&&d.querySelector('.nav a[aria-current=page]').getAttribute('href')==='/about');

 /* ---------- CONTACT ---------- */
 w=await openSite('/contact',{lang:'en'});d=w.document;
 ok('C1 public contact email is shown (from CONTACT_EMAIL)',await until(()=>!!d.querySelector('#cemail a')&&d.querySelector('#cemail a').getAttribute('href')==='mailto:hello@meros.uz'));
 ok('C2 honeypot field is hidden from people',d.querySelector('.hp').getAttribute('aria-hidden')==='true'&&d.querySelector('[name=website]').tabIndex===-1);
 fillContact(w,{name:'',email:'ali@x.uz',message:'Salom, savolim bor.'});
 ok('C3 empty name -> clear message',await until(()=>/enter your name/i.test(d.querySelector('#cmsg').textContent))&&d.querySelector('#cmsg').classList.contains('err'));
 fillContact(w,{name:'Ali',email:'bad',message:'Salom, savolim bor.'});
 ok('C4 bad email -> clear message',await until(()=>/valid email/i.test(d.querySelector('#cmsg').textContent)));
 d.querySelector('.lg [data-l=uz]').click();fillContact(w,{name:'Ali',email:'ali@x.uz',message:'qisqa'});
 ok('C5 errors are shown in the chosen language (UZ)',await until(()=>/juda qisqa/i.test(d.querySelector('#cmsg').textContent)));
 d.querySelector('.lg [data-l=en]').click();
 fillContact(w,{name:'Ali <b>Valiyev</b>',email:'ali@x.uz',message:'<img src=x onerror=alert(1)> Salom, savolim bor.'});
 ok('C6 valid message -> success note and the form is cleared',await until(()=>/Thank you/.test(d.querySelector('#cmsg').textContent)&&d.querySelector('#cmsg').classList.contains('ok'))&&d.querySelector('[name=name]').value==='');
 ok('C7 the button is usable again after sending',d.querySelector('button[type=submit]').disabled===false&&d.querySelector('button[type=submit]').textContent==='Send message');

 /* ---------- ADMIN reads the message in the app ---------- */
 await nodeFetch('/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Ilhom',email:'boss@meros.uz',password:'secret123'})});
 w=await openSite('/',{lang:'en'});d=w.document;
 ok('S1 once signed in, the home page offers "Open app"',await until(()=>d.querySelector('#cta').textContent==='Open app'));
 const html=await (await fetch(BASE+'/app')).text();const appJs=await (await fetch(BASE+'/js/app.js')).text();
 const dom=new JSDOM(html,{url:BASE+'/app',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc});const aw=dom.window,ad=aw.document;
 aw.fetch=nodeFetch;aw.scrollTo=()=>{};aw.Element.prototype.scrollIntoView=()=>{};aw.HTMLCanvasElement.prototype.getContext=()=>({});aw.URL.createObjectURL=()=>'blob:x';
 aw.HTMLMediaElement.prototype.play=function(){return Promise.resolve()};aw.HTMLMediaElement.prototype.pause=function(){};
 aw.speechSynthesis={cancel(){},speak(){},pause(){},resume(){},getVoices(){return[]}};aw.SpeechSynthesisUtterance=function(t){this.text=t};aw.confirm=()=>true;
 {const s=ad.createElement('script');s.textContent=appJs;ad.body.appendChild(s)}
 ok('S2 the app opens straight into the signed-in state (session from the website)',await until(()=>!!ad.querySelector('#side [data-t=admin]')));
 ad.querySelector('#side [data-t=admin]').click();
 ok('S3 admin sees the website message with sender, email and text',await until(()=>/Ali/.test((ad.querySelector('#admMsgs')||{}).textContent||'')&&/Salom, savolim bor/.test(ad.querySelector('#admMsgs').textContent)));
 ok('S4 HTML in the message is shown as text, never executed (no <img>/<b> elements)',!ad.querySelector('#admMsgs img')&&!ad.querySelector('#admMsgs b b')&&/<img src=x/.test(ad.querySelector('#admMsgs').textContent));
 ok('S5 unread counter card shows 1',[...ad.querySelectorAll('#view .glass.pad')].some(c=>/^1/.test(c.textContent.trim())&&/Unread messages/.test(c.textContent)));
 ok('S6 sender email is a mailto link',ad.querySelector('#admMsgs a').getAttribute('href')==='mailto:ali@x.uz');
 ad.querySelector('[data-mr]').click();
 ok('S7 "mark as read" removes the NEW badge',await until(()=>!/new/.test(ad.querySelector('#admMsgs').textContent)&&/Mark as unread/.test(ad.querySelector('#admMsgs').textContent)));
 ad.querySelector('[data-md]').click();
 ok('S8 delete empties the inbox',await until(()=>/No messages yet/.test(ad.querySelector('#admMsgs').textContent)));
 ok('Z no JavaScript errors on any page',errs.length===0,errs.slice(0,3).join(' | '));
 console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
 srv.kill();process.exit(results.every(Boolean)?0:1);
})().catch(e=>{console.error('E2E crashed:',e);srv.kill();process.exit(2)});
