const {JSDOM,VirtualConsole}=require('jsdom');const {spawn}=require('child_process');const fs=require('fs');const os=require('os');const path=require('path');const tp=f=>path.join(os.tmpdir(),f);
const PORT=3218,BASE=`http://localhost:${PORT}`;
const data=fs.mkdtempSync(path.join(os.tmpdir(),'e2e2-'));fs.rmSync(tp('meros-trivia.log'),{force:true});
const srv=spawn('node',['--disable-warning=ExperimentalWarning','-r',path.join(__dirname,'mock.js'),path.join(__dirname,'..','..','server','index.js')],{env:{...process.env,PORT,DATA_DIR:data,GEMINI_API_KEY:'K1234',QUIET:'1',AUTH_PER_15MIN:'1000'},stdio:['ignore','inherit','inherit']});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const results=[];const ok=(n,c,x='')=>{results.push(!!c);console.log((c?'✅':'❌')+' '+n+(x?'  '+x:''))};
(async()=>{
 await sleep(1300);
 let cookie='';const errs=[];
 const vc=new VirtualConsole();vc.on('jsdomError',e=>{if(!/Not implemented/.test(e.message))errs.push(e.message)});vc.on('error',()=>{});
 const nodeFetch=async(u,o={})=>{const url=new URL(u,BASE);const r=await fetch(url,{...o,headers:{...(o.headers||{}),cookie}});for(const c of r.headers.getSetCookie?.()||[]){const kv=c.split(';')[0];cookie=kv==='meros_session='?'':kv}return r};
 const html=await (await fetch(BASE+'/app')).text();const appJs=await (await fetch(BASE+'/js/app.js')).text();const leaflet=await (await fetch(BASE+'/vendor/leaflet/leaflet.js')).text();
 const dom=new JSDOM(html,{url:BASE+'/app',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc});
 const w=dom.window,d=w.document;
 w.fetch=nodeFetch;w.scrollTo=()=>{};w.Element.prototype.scrollIntoView=()=>{};w.HTMLCanvasElement.prototype.getContext=()=>({});
 w.URL.createObjectURL=()=>'blob:x';w.HTMLMediaElement.prototype.play=function(){return Promise.resolve()};w.HTMLMediaElement.prototype.pause=function(){};
 w.speechSynthesis={cancel(){},speak(){},pause(){},resume(){},getVoices(){return[]},paused:false,speaking:false};w.SpeechSynthesisUtterance=function(t){this.text=t};
 w.confirm=()=>true;w.prompt=()=>'x';
 for(const k of ['clientWidth','offsetWidth'])Object.defineProperty(w.HTMLElement.prototype,k,{get(){return 800},configurable:true});
 for(const k of ['clientHeight','offsetHeight'])Object.defineProperty(w.HTMLElement.prototype,k,{get(){return 380},configurable:true});
 w.SVGSVGElement.prototype.createSVGRect=function(){return{}};
 {const s=d.createElement('script');s.textContent=leaflet;d.body.appendChild(s)}     // real Leaflet
 {const s=d.createElement('script');s.textContent=appJs;d.body.appendChild(s)}        // real app
 const until=async(f,ms=5000)=>{const t0=Date.now();while(Date.now()-t0<ms){try{if(f())return true}catch{}await sleep(40)}return false};
 const fill=(form,vals)=>{for(const [k,v] of Object.entries(vals))form.querySelector(`[name=${k}]`).value=v;form.dispatchEvent(new w.Event('submit',{cancelable:true,bubbles:true}))};
 const ev=c=>w.eval(c);

 await until(()=>d.querySelector('#authModal').classList.contains('show'));
 d.querySelector('#authSwitch').click();fill(d.querySelector('#authForm'),{name:'Ilhom',email:'boss@meros.uz',password:'secret123'});
 await until(()=>!d.querySelector('#authModal').classList.contains('show'));

 /* ================= A. photos ================= */
 ok('A1 startup resolves all demo/city photos in ONE batch',await until(()=>Object.keys(ev('PL')).length>=11));
 ok('A2 place has sized photos + coordinates',/\/500px-Registan\.jpg$/.test(ev("PL['Registan'].img.m"))&&ev("PL['Registan'].lat")===39.6548);
 const u500=await ev("cityImg('registan',500)"),u960=await ev("cityImg('registan',960)"),u250=await ev("cityImg('registan',250)");
 ok('A3 cityImg returns same-origin proxied URLs for each size',u500.startsWith('/api/img?u=')&&/500px/.test(decodeURIComponent(u500))&&/960px/.test(decodeURIComponent(u960))&&/250px/.test(decodeURIComponent(u250)));
 const im=await nodeFetch(u500);ok('A4 proxied image is served (image/png) via our server',im.status===200&&im.headers.get('content-type')==='image/png'&&im.headers.get('cache-control').includes('immutable'));
 const t0=Date.now();await ev("cityImg('shah',500)");ok('A5 repeat lookups are instant (memory cache)',Date.now()-t0<25,(Date.now()-t0)+'ms');
 ok('A6 demo tiles request photos for every monument',d.querySelectorAll('.demo .ph').length===4);

 /* ================= B. language switching ================= */
 d.querySelector('[data-m=registan]').click();
 ok('B1 demo scan shows the card',await until(()=>!!d.querySelector('#result .disc')&&/Registan Square/.test(d.querySelector('#result').textContent)));
 let tt=Date.now();d.querySelector('#lang [data-l=uz]').click();const dt=Date.now()-tt;
 ok('B2 switching language is instant (no full re-render lag)',dt<150,dt+'ms');
 ok('B3 the discovery card is KEPT after switching (with a translate button)',!!d.querySelector('#result .disc')&&!!d.querySelector('#trBtn'));
 d.querySelector('#trBtn').click();
 ok('B4 translate button rebuilds the card in the new language',await until(()=>!d.querySelector('#trBtn')&&/Registan Square/.test(d.querySelector('#result').textContent)&&ev('lastDisc.lang')==='uz'));
 d.querySelector('#lang [data-l=en]').click();
 ok('B5 switching back finds the earlier translation instantly (no button)',!!d.querySelector('#result .disc')&&!d.querySelector('#trBtn'));
 d.querySelector('#side [data-t=chat]').click();
 ok('B6 chat greeting is re-translated when nothing was said yet',ev('chatMsgs.length')===1);
 await ev("sendChat('Hello there')");await until(()=>ev('chatMsgs.length')>=3);
 d.querySelector('#lang [data-l=ru]').click();
 ok('B7 a real chat conversation survives a language switch',ev('chatMsgs.length')>=3&&/Hello there/.test(d.querySelector('#box').textContent));
 d.querySelector('#lang [data-l=en]').click();

 /* ================= C. route + real map ================= */
 d.querySelector('#side [data-t=route]').click();
 ok('C1 route tab shows 8 city tiles (photos)',d.querySelectorAll('[data-city]').length===8);
 d.querySelector('#gen').click();
 ok('C2 REAL Leaflet map is created (tile pane present)',await until(()=>!!d.querySelector('#rmap .leaflet-tile-pane')&&!!d.querySelector('#rmap .leaflet-map-pane')));
 ok('C3 map has numbered markers for stops with valid coordinates (3 of 4)',await until(()=>d.querySelectorAll('#rmap .mk').length===3),'found '+d.querySelectorAll('#rmap .mk').length);
 ok('C4 first marker is orange "first", numbers are 1..3',d.querySelector('#rmap .mk.first')?.textContent==='1'&&[...d.querySelectorAll('#rmap .mk')].map(x=>x.textContent).join()==='1,2,3');
 ok('C5 route line is drawn on the map',d.querySelectorAll('#rmap path.leaflet-interactive').length>=1);
 const geo=await ev('resolveRoute(route)');
 ok('C6 title match uses Wikipedia coordinates (Registan)',geo[0].pos[0]===39.6548&&geo[0].pos[1]===66.9753);
 ok('C7 search-fallback match keeps the model’s own coordinates',geo[1].pos[0]===39.6481&&geo[1].pos[1]===66.969);
 ok('C8 stop without article keeps model coordinates; invalid coordinates (0,0) are rejected',geo[2].pos[0]===39.655&&geo[3].pos===null);
 ok('C9 stops with an article get a photo',!!geo[0].img&&!!geo[1].img&&!geo[2].img);
 const link=d.querySelector('#rlinks a');
 ok('C10 "Open in Google Maps" walking link with waypoints',!!link&&/maps\/dir\/\?api=1&travelmode=walking&origin=39\.6548,66\.9753&destination=39\.655,66\.97&waypoints=39\.6481,66\.969/.test(link.href),link&&link.href.slice(0,120));
 ok('C11 "On map" buttons appear only for placeable stops',[...d.querySelectorAll('[data-loc]')].map(b=>b.style.display==='none'?0:1).join('')==='1110');
 d.querySelector('[data-loc="1"]').click();
 ok('C12 clicking a stop flies to its marker and opens the popup',await until(()=>!!d.querySelector('.leaflet-popup .mp b'),3000)&&/Go‘ri Amir/.test(d.querySelector('.leaflet-popup .mp').textContent));
 d.querySelector('#lang [data-l=uz]').click();
 ok('C13 route is kept after a language switch, with a "rebuild" button',!!d.querySelector('#rmap')&&!!d.querySelector('#rbBtn'));
 d.querySelector('#lang [data-l=en]').click();

 /* ================= D. trivia ================= */
 d.querySelector('#side [data-t=pass]').click();
 const shown=[];
 const readQ=()=>(d.querySelector('#trv b')||{}).textContent;
 d.querySelector('#newq').click();
 ok('D1 first question appears',await until(()=>!!d.querySelector('#trv .opt')));
 shown.push(readQ());
 let instant=0;
 for(let k=0;k<8;k++){
   d.querySelector('#trv .opt').click();                       // answer
   await until(()=>!!d.querySelector('#nq2'));
   d.querySelector('#nq2').click();
   if(d.querySelector('#trv .opt')){instant++}else await until(()=>!!d.querySelector('#trv .opt'));
   shown.push(readQ());
 }
 ok('D2 nine questions shown, ALL different (a question never comes back)',new Set(shown).size===shown.length&&shown.length===9,shown.length+' shown, '+new Set(shown).size+' unique');
 ok('D3 the repeat the model tried to sneak into batch 2 was dropped',shown.filter(q=>/number 1:/.test(q)).length===1);
 ok('D4 next questions are instant (prefetched in background)',instant>=5,instant+'/8 instant');
 const prompts=fs.readFileSync(tp('meros-trivia.log'),'utf8').trim().split('\n').map(JSON.parse);
 ok('D5 later requests send an "already asked" list to the model',prompts.length>=2&&/Question number 1: which one\?/.test(prompts[1].sys)&&/Question number 2/.test(prompts[1].sys));
 ok('D6 each batch gets 3 different topics picked by the app',(prompts[0].sys.match(/\d\) /g)||[]).length>=3&&prompts[0].sys!==prompts[1].sys);
 await sleep(700);
 const pp=await (await nodeFetch('/api/passport')).json();
 ok('D7 history is stored in the account (seen hashes + recent texts)',pp.passport.seen.length===9&&pp.passport.recent.length>=9,pp.passport.seen.length+' seen');
 w.localStorage.setItem('trq:en',JSON.stringify([{q:'Question number 1: which one?',options:['a','b','c','d'],answer:0,fact:'old'},{q:'Brand new stale question?',options:['a','b','c','d'],answer:1,fact:'f'}]));
 await ev('triviaQ=[]');d.querySelector('#trv .opt')?.click();await until(()=>!!d.querySelector('#nq2'));
 // drain the live queue so the stale one is read
 await ev("store.set('trq:en',[{q:'Question number 1: which one?',options:['a','b','c','d'],answer:0,fact:'old'},{q:'Brand new stale question?',options:['a','b','c','d'],answer:1,fact:'f'}])");
 d.querySelector('#nq2').click();await until(()=>!!d.querySelector('#trv .opt'));
 ok('D8 an already-seen question found in a stale saved queue is skipped',/Brand new stale question/.test(readQ()),readQ());
 const pos=new Set();for(let i=0;i<300;i++){const q=ev("shuffleQ({q:'x',options:['a','b','c','d'],answer:0,fact:'f'})");pos.add(q.answer);if(q.options[q.answer]!=='a'){pos.add('BROKEN')}}
 ok('D9 the correct answer moves around (all 4 positions) and stays correct',pos.size===4&&!pos.has('BROKEN'),[...pos].join());

 /* ================= E. admin cache panel ================= */
 d.querySelector('#side [data-t=admin]').click();
 ok('E1 admin shows cache stats + "Cache hits" counter',await until(()=>/Wikipedia \d+/.test(d.querySelector('#view').textContent)&&/Cache hits|Keshdan/.test(d.querySelector('#view').textContent)));
 d.querySelector('#admClr').click();
 ok('E2 admin can clear the cache from the panel',await until(()=>/AI 0 \(0 hits\)/.test(d.querySelector('#view').textContent)));

 ok('F no JavaScript errors in the page',errs.length===0,errs.slice(0,3).join(' | '));
 console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
 srv.kill();process.exit(results.every(Boolean)?0:1);
})().catch(e=>{console.error('E2E crashed:',e);srv.kill();process.exit(2)});
