const {JSDOM,VirtualConsole}=require('jsdom');const {spawn}=require('child_process');const fs=require('fs');const os=require('os');const path=require('path');const tp=f=>path.join(os.tmpdir(),f);
const PORT=3217,BASE=`http://localhost:${PORT}`;
const data=fs.mkdtempSync(path.join(os.tmpdir(),'e2e-'));fs.rmSync(tp('meros-ttsfail'),{force:true});fs.rmSync(tp('meros-ttslog'),{force:true});
const srv=spawn('node',['--disable-warning=ExperimentalWarning','-r',path.join(__dirname,'mock.js'),path.join(__dirname,'..','..','server','index.js')],{env:{...process.env,PORT,DATA_DIR:data,GEMINI_API_KEY:'K1234',QUIET:'1',AUTH_PER_15MIN:'1000'},stdio:['ignore','inherit','inherit']});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const results=[];const ok=(n,c,x='')=>{results.push(c);console.log((c?'✅':'❌')+' '+n+(x?'  '+x:''))};
(async()=>{
 await sleep(1200);
 let cookie='';const errs=[];
 const vc=new VirtualConsole();vc.on('jsdomError',e=>{if(!/Not implemented/.test(e.message))errs.push(e.message)});vc.on('error',()=>{});
 const nodeFetch=async(u,o={})=>{const url=new URL(u,BASE);const r=await fetch(url,{...o,headers:{...(o.headers||{}),cookie}});for(const c of r.headers.getSetCookie?.()||[]){const kv=c.split(';')[0];cookie=kv==='meros_session='?'':kv}return r};
 const html=await (await fetch(BASE+'/app')).text();const appJs=await (await fetch(BASE+'/js/app.js')).text();
 const dom=new JSDOM(html,{url:BASE+'/app',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc});
 {const w=dom.window;w.fetch=nodeFetch;w.scrollTo=()=>{};w.Element.prototype.scrollIntoView=()=>{};w.HTMLCanvasElement.prototype.getContext=()=>({});
  w.URL.createObjectURL=()=>'blob:test-audio';w.HTMLMediaElement.prototype.play=function(){return Promise.resolve()};w.HTMLMediaElement.prototype.pause=function(){};
  w.speechSynthesis={cancel(){},speak(u){w.__spoken=u.text},pause(){},resume(){},getVoices(){return[]},paused:false,speaking:false};w.SpeechSynthesisUtterance=function(t){this.text=t};w.confirm=()=>true;w.prompt=()=>'resetpw123';const sc=w.document.createElement('script');sc.textContent=appJs;w.document.body.appendChild(sc)}
 const w=dom.window,d=w.document;
 const until=async(f,ms=4000)=>{const t0=Date.now();while(Date.now()-t0<ms){try{if(f())return true}catch{}await sleep(60)}return false};
 const fill=(form,vals)=>{for(const [k,v] of Object.entries(vals))form.querySelector(`[name=${k}]`).value=v;form.dispatchEvent(new w.Event('submit',{cancelable:true,bubbles:true}))};

 ok('page is split into html + css + js (no inline script)',html.includes('href="/css/app.css"')&&html.includes('src="/js/app.js"')&&!/<script>/.test(html)&&!/<style>/.test(html));
 ok('login modal shows on first visit',await until(()=>d.querySelector('#authModal').classList.contains('show')));

 d.querySelector('#authSwitch').click();fill(d.querySelector('#authForm'),{name:'Ilhom',email:'boss@meros.uz',password:'secret123'});
 ok('register works; modal closes',await until(()=>!d.querySelector('#authModal').classList.contains('show')));
 ok('first account is admin -> Admin tab visible',await until(()=>!!d.querySelector('#side [data-t=admin]')));

 // a second, normal user (separate session)
 const other=await fetch(BASE+'/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Ali',email:'ali@x.uz',password:'secret123'})});
 ok('second user is a normal user',(await other.json()).user.role==='user');

 d.querySelector('#side [data-t=admin]').click();
 ok('admin panel renders stats + server panel',await until(()=>/K1234|••••/.test(d.querySelector('#view').textContent)&&d.querySelectorAll('#admList .glass').length>=2));
 ok('Gemini key is shown masked (…1234)',/••••1234/.test(d.querySelector('#view').textContent));

 d.querySelector('[data-test=text]').click();
 ok('"Test Gemini" button reports success',await until(()=>/Works — gemini-3\.5-flash-lite/.test(d.querySelector('#toasts').textContent)));
 d.querySelector('[data-test=voice]').click();
 ok('"Test voice" button reports success',await until(()=>/Works — gemini-3\.8-flash-tts/.test(d.querySelector('#toasts').textContent)));

 const q=d.querySelector('#admQ');q.value='ali@';q.dispatchEvent(new w.Event('input',{bubbles:true}));
 ok('search filters the user list',await until(()=>d.querySelectorAll('#admList .glass').length===1&&/Ali/.test(d.querySelector('#admList').textContent)));
 d.querySelector('[data-a=block]').click();
 ok('block button -> user shows as blocked',await until(()=>/blocked|bloklangan/i.test(d.querySelector('#admList').textContent)));
 const tryLogin=await fetch(BASE+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'ali@x.uz',password:'secret123'})});
 ok('blocked user cannot log in',tryLogin.status===403);
 d.querySelector('[data-a=block]').click();await sleep(400);
 ok('unblock works',(await fetch(BASE+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'ali@x.uz',password:'secret123'})})).status===200);
 d.querySelector('[data-a=reset]').click();await sleep(500);
 ok('admin resets password (prompt) -> new password works',(await fetch(BASE+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'ali@x.uz',password:'resetpw123'})})).status===200);

 // ---- natural voice ----
 w.eval("speak('Registon maydoni Samarqandning yuragi.','Alisher')");
 ok('voice: player shows loading spinner first',await until(()=>w.eval('sp.loading')===true||w.eval('sp.mode')==='ai',1500));
 ok('voice: Gemini TTS audio is loaded into the player',await until(()=>w.eval('AUD.src').includes('blob:test-audio')&&w.eval('sp.loading')===false&&w.eval('sp.playing')===true));
 const log=fs.readFileSync(tp('meros-ttslog'),'utf8').trim().split('\n').map(JSON.parse);
 ok('voice: used flagship TTS model with the guide\'s own voice',log[log.length-1].model==='gemini-3.8-flash-tts'&&log[log.length-1].voice==='Algieba',JSON.stringify(log[log.length-1]));
 w.eval("speak('Registon maydoni Samarqandning yuragi.','Alisher')");await sleep(400);
 ok('voice: replay of same text is served from cache (no 2nd request)',fs.readFileSync(tp('meros-ttslog'),'utf8').trim().split('\n').length===log.length);
 d.querySelector('#spdBtn').click();ok('voice: speed button switches 1x -> 1.25x',w.eval('AUD.playbackRate')===1.25&&d.querySelector('#spdBtn').textContent==='1.25x');
 d.querySelector('#plClose').click();ok('voice: stop hides player',!d.querySelector('#player').classList.contains('show'));
 fs.writeFileSync(tp('meros-ttsfail'),'1');d.querySelector('#toasts').innerHTML='';
 w.eval("speak('Boshqa matn, kesh yo‘q.','Alisher')");
 ok('voice: when AI voice fails -> clear toast + device-voice fallback',await until(()=>/AI voice unavailable/.test(d.querySelector('#toasts').textContent)&&w.eval('sp.mode')==='browser'&&w.__spoken&&w.__spoken.length>0));
 fs.rmSync(tp('meros-ttsfail'));

 // ---- account modal: change password ----
 d.querySelector('#userBtn').click();
 ok('account modal shows admin badge + password form',await until(()=>!!d.querySelector('#pwForm')&&/admin/.test(d.querySelector('#authBox').textContent)));
 fill(d.querySelector('#pwForm'),{current:'wrong',password:'brandnew1'});
 ok('wrong current password -> error shown',await until(()=>!d.querySelector('#authErr').classList.contains('hide')));
 fill(d.querySelector('#pwForm'),{current:'secret123',password:'brandnew1'});
 ok('correct current password -> changed, stays signed in',await until(()=>/Password changed|Parol o/.test(d.querySelector('#toasts').textContent))&&(await nodeFetch('/api/auth/me')).status===200);
 ok('old password no longer works',(await fetch(BASE+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'boss@meros.uz',password:'secret123'})})).status===401);

 ok('no JavaScript errors in the page',errs.length===0,errs.slice(0,2).join(' | '));
 console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
 srv.kill();process.exit(results.every(Boolean)?0:1);
})().catch(e=>{console.error('E2E crashed:',e);srv.kill();process.exit(2)});
