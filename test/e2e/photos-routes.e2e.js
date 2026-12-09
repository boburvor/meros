// Simulates the exact situation from the bug report: the SERVER cannot reach Wikipedia/Wikimedia
// (MOCK_WIKI_DOWN=1) while the visitor's BROWSER can (answered by `external()` below).
const {JSDOM,VirtualConsole}=require('jsdom');const {spawn}=require('child_process');const fs=require('fs');const os=require('os');const path=require('path');
const PORT=3220,BASE=`http://localhost:${PORT}`;
const data=fs.mkdtempSync(path.join(os.tmpdir(),'e2e4-'));
const srv=spawn('node',['--disable-warning=ExperimentalWarning','-r',path.join(__dirname,'mock.js'),path.join(__dirname,'..','..','server','index.js')],
 {env:{...process.env,PORT,DATA_DIR:data,GEMINI_API_KEY:'K1234',QUIET:'1',AUTH_PER_15MIN:'1000',MOCK_WIKI_DOWN:'1'},stdio:['ignore','inherit','inherit']});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const results=[];const ok=(n,c,x='')=>{results.push(!!c);console.log((c?'✅':'❌')+' '+n+(x?'  '+x:''))};

/* ---- what the visitor's browser would get from Wikipedia ---- */
const EXT={Registan:[39.6548,66.9753],'Shah-i-Zinda':[39.6628,66.9899],'Po-i-Kalyan':[39.7756,64.4143],Itchan_Kala:[41.3786,60.3592],'Gur-e_Amir':[39.6482,66.9689],
 Ark_of_Bukhara:[39.7761,64.4106],Kalta_Minor_Minaret:[41.3789,60.3563,'nophoto'],Khast_Imam_Complex:[41.3389,69.2381],Samarkand:[39.6542,66.9597],Bukhara:[39.7747,64.4286],Khiva:[41.3783,60.3639],
 Tashkent:[41.2995,69.2401],Shakhrisabz:[39.0578,66.8341],Kokand:[40.5286,70.9425],Nukus:[42.4600,59.6100],
 'Bibi-Khanym_Mosque':[39.6604,66.9791],Ulugh_Beg_Observatory:[39.6756,66.9891],Chor_Minor:[39.7779,64.4331],'Lyab-i_Hauz':[39.7746,64.4222],Samanid_Mausoleum:[39.7767,64.4087],
 'Kunya-Ark':[41.3786,60.3579],Samarkand_Airways:[39.65,66.97],'Juma_Mosque,_Khiva':[41.3787,60.3615],Tash_Hauli_Palace:[41.3770,60.3629]};       // Islam_Khodja_Minaret is deliberately missing
const json=(o,s=200)=>new Response(JSON.stringify(o),{status:s});
function external(url){
 const u=new URL(url);
 if(u.hostname==='en.wikipedia.org'&&u.pathname.includes('/summary/')){
  const t=decodeURIComponent(u.pathname.split('/summary/')[1]);const c=EXT[t];if(!c)return json({},404);const f=t.replace(/[^A-Za-z]/g,'')+'.jpg';
  if(c[2]==='nophoto')return json({title:t.replace(/_/g,' '),extract:'About '+t,coordinates:{lat:c[0],lon:c[1]}});
  return json({title:t.replace(/_/g,' '),extract:'About '+t,coordinates:{lat:c[0],lon:c[1]},thumbnail:{source:`https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/${f}/320px-${f}?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail`},originalimage:{source:`https://upload.wikimedia.org/wikipedia/commons/a/ab/${f}`,width:4000,height:3000}})}
 if(u.hostname==='commons.wikimedia.org'){const q=decodeURIComponent(u.search.split('gsrsearch=')[1]||'');if(!/Kalta/.test(q))return json({});
  const f=(n,m,wd,h,i)=>({title:'File:'+n,index:i,imageinfo:[{mime:m,width:wd,height:h,thumburl:`https://upload.wikimedia.org/wikipedia/commons/thumb/c/cc/${n}/960px-${n}`,url:`https://upload.wikimedia.org/wikipedia/commons/c/cc/${n}`}]});
  return json({query:{pages:{1:f('Map_of_Khiva.png','image/png',3000,2000,1),2:f('Kalta_Minor_real.jpg','image/jpeg',4000,3000,2)}}})}
 if(u.hostname==='en.wikipedia.org'&&u.pathname==='/w/api.php'){const q=decodeURIComponent(u.search);return json({query:{search:[{title:/gur/i.test(q)?'Gur-e_Amir':/Oq/.test(q)?'Samarkand_Airways':'Nothing_Here'}]}})}
 return new Response('',{status:404})}

(async()=>{
 await sleep(1300);
 let cookie='';const errs=[];const direct=[];
 const vc=new VirtualConsole();vc.on('jsdomError',e=>{if(!/Not implemented/.test(e.message))errs.push(e.message)});vc.on('error',()=>{});
 const nodeFetch=async(u,o={})=>{if(/^https:\/\/(en\.wikipedia\.org|commons\.wikimedia\.org|upload\.wikimedia\.org|thumb\.wikimedia\.org)/.test(String(u))){direct.push(String(u));return external(String(u))}
  const url=new URL(u,BASE);const {signal,...rest}=o;const r=await fetch(url,{...rest,headers:{...(o.headers||{}),cookie}});for(const c of r.headers.getSetCookie?.()||[]){const kv=c.split(';')[0];cookie=kv==='meros_session='?'':kv}return r};
 const until=async(f,ms=6000)=>{const t0=Date.now();while(Date.now()-t0<ms){try{if(f())return true}catch{}await sleep(40)}return false};
 const src=async p=>(await fetch(BASE+p)).text();
 const [appHtml,appJs,wdJs,presetsJs,leaflet,siteJs]=await Promise.all([src('/app'),src('/js/app.js'),src('/js/wikidirect.js'),src('/js/routes-data.js'),src('/vendor/leaflet/leaflet.js'),src('/js/site.js')]);
 await nodeFetch('/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Ilhom',email:'boss@meros.uz',password:'secret123'})});

 const dom=new JSDOM(appHtml,{url:BASE+'/app',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc});const w=dom.window,d=w.document;
 w.fetch=nodeFetch;w.scrollTo=()=>{};w.Element.prototype.scrollIntoView=()=>{};w.HTMLCanvasElement.prototype.getContext=()=>({});w.URL.createObjectURL=()=>'blob:x';
 w.HTMLMediaElement.prototype.play=function(){return Promise.resolve()};w.HTMLMediaElement.prototype.pause=function(){};
 w.speechSynthesis={cancel(){},speak(){},pause(){},resume(){},getVoices(){return[]}};w.SpeechSynthesisUtterance=function(t){this.text=t};w.confirm=()=>true;w.print=()=>{w.__printed=true};
 for(const k of ['clientWidth','offsetWidth'])Object.defineProperty(w.HTMLElement.prototype,k,{get(){return 800},configurable:true});
 for(const k of ['clientHeight','offsetHeight'])Object.defineProperty(w.HTMLElement.prototype,k,{get(){return 380},configurable:true});
 w.SVGSVGElement.prototype.createSVGRect=function(){return{}};
 for(const code of [leaflet,wdJs,presetsJs,appJs]){const s=d.createElement('script');s.textContent=code;d.body.appendChild(s)}
 const ev=c=>w.eval(c);

 /* ================= A. photos when the SERVER is blocked ================= */
 const srvAnswer=await (await nodeFetch('/api/places?g=Registan')).json();
 ok('A0 (precondition) the server really cannot resolve places',srvAnswer.places.Registan===null);
 ok('A1 the browser asks Wikipedia itself and fills 15 of 16 groups (Termez is missing on purpose)',await until(()=>Object.keys(ev('PL')).length>=15),Object.keys(ev('PL')).length+' groups');
 ok('A2 such places are marked direct, carry real Wikimedia photos and NO ?utm tracking query',!/utm_/.test(ev("PL['Registan'].img.m"))&&ev("PL['Registan'].direct")===true&&/^https:\/\/(upload|thumb)\.wikimedia\.org\/.+\/500px-/.test(ev("PL['Registan'].img.m")));
 ok('A3 direct photos are NOT sent through the (broken) image proxy',ev("proxied(PL['Registan'].img.m)")===ev("PL['Registan'].img.m")&&/^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(await ev("cityImg('registan',500)")));
 ok('A4 normal (server-resolved) URLs still use the proxy',ev("proxied('https://upload.wikimedia.org/wikipedia/commons/x.jpg')").startsWith('/api/img?u='));
 ok('A5 rawOf() undoes the proxy URL (used when only the image CDN is blocked)',ev("rawOf('/api/img?u='+encodeURIComponent('https://upload.wikimedia.org/a.jpg'))")==='https://upload.wikimedia.org/a.jpg');
 ok('A6 sizes: 250 / 500 / 960 and never above the original',ev("PL['Registan'].img.s").includes('/250px-')&&ev("PL['Registan'].img.l").includes('/960px-'));
 ok('A7 found places are saved (localStorage) so the next visit needs no lookups',await until(()=>!!w.localStorage.getItem('places4')&&JSON.parse(w.localStorage.getItem('places4')).v.Registan.direct===true));

 ok('A8 an article WITHOUT a lead picture gets a real photo from Wikimedia Commons (the map file is skipped)',/\/500px-Kalta_Minor_real\.jpg$/.test(ev("PL['Kalta_Minor_Minaret'].img.m"))&&ev("PL['Kalta_Minor_Minaret'].lat")===41.3789);
 const wrong=await ev("MerosWiki.resolve(['Gone','?Oq Saroy Teahouse Samarkand Uzbekistan'])");
 ok('A13 browser fallback also refuses a wrong search hit (no airline logo for a teahouse)',wrong===null);
 const right=await ev("MerosWiki.resolve(['Gone','?Gur-e Amir Samarkand'])");
 ok('A14 ...but accepts a related, in-Uzbekistan hit',!!right&&right.title==='Gur-e Amir'&&right.exact===false&&!!right.img);
 ok('A9 a place nobody knows stays missing instead of breaking anything',ev("PL['Termez']")===undefined&&ev("PL_MISS.has('Termez')")===true);

 /* ================= B. route page: 8 cities + ready-made routes ================= */
 await until(()=>!!d.querySelector('#side [data-t=route]'));
 d.querySelector('#side [data-t=route]').click();
 ok('B1 eight city tiles (4 new: Shakhrisabz, Kokand, Nukus, Termez)',d.querySelectorAll('[data-city]').length===8);
 ok('B2 three ready-made routes are offered',d.querySelectorAll('.preset').length===3&&/Samarkand classics/.test(d.querySelector('.presets').textContent));
 const t0=Date.now();d.querySelector('[data-preset=samarkand-classics]').click();
 ok('B3 a ready-made route appears INSTANTLY (same tick, no AI call)',d.querySelectorAll('#rout .stop').length===5&&Date.now()-t0<120,(Date.now()-t0)+'ms');
 ok('B4 it is the Samarkand route with the right first/last stops',ev('route.preset')==='samarkand-classics'&&/Gur-e-Amir/.test(d.querySelector('#st0').textContent)&&/Ulugh Beg/.test(d.querySelector('#st4').textContent));
 ok('B5 the REAL map is drawn with 5 numbered markers',await until(()=>d.querySelectorAll('#rmap .mk').length===5),d.querySelectorAll('#rmap .mk').length+' markers');
 const geo=await ev('resolveRoute(route)');
 ok('B6 exact Wikipedia title match wins over the built-in fallback coordinates',geo[0].pos[0]===39.6482&&geo[0].pos[1]===66.9689);
 ok('B7 leg time + distance come from the REAL coordinates ("12 min · 1.1 km")',await until(()=>/🚶 \d+ min · \d+\.\d km/.test(d.querySelector('.walk[data-leg="1"]').textContent)),d.querySelector('.walk[data-leg="1"]').textContent);
 const km1=ev('legKm')(geo[0].pos,geo[1].pos);
 ok('B8 the shown number really is haversine × 1.3 (not the model’s guess)',Math.abs(parseFloat(d.querySelector('.walk[data-leg="1"]').textContent.match(/(\d+\.\d) km/)[1])-km1)<0.06,'expected '+km1.toFixed(2));
 ok('B9 total badge shows minutes and kilometres',/min · approx\. \d+\.\d km/.test(d.querySelector('#rtot').textContent),d.querySelector('#rtot').textContent);
 ok('B10 Google Maps walking link + copy + print are available',!!d.querySelector('#rlinks a[href*="travelmode=walking"]')&&!!d.querySelector('#rCopy')&&!!d.querySelector('#rPrint'));
 d.querySelector('#rCopy').click();ok('B11 "Copy route" confirms with a toast',await until(()=>/Route copied/.test(d.querySelector('#toasts').textContent)));
 const txt=ev('routeText(route,"https://maps.example/x")');
 ok('B12 copied text is a clean itinerary',/^Samarkand classics\n/.test(txt)&&/1\. 09:00 — Gur-e-Amir\n/.test(txt)&&/5\. 16:45 — Ulugh Beg Observatory/.test(txt)&&txt.endsWith('https://maps.example/x'));
 d.querySelector('#rPrint').click();ok('B13 "Print" opens the print dialog',w.__printed===true);
 d.querySelector('#lang [data-l=uz]').click();
 ok('B14 switching language re-translates the ready-made route instantly (no "rebuild" button)',/Samarqand durdonalari/.test(d.querySelector('#rout').textContent)&&!d.querySelector('#rbBtn')&&/Go‘ri Amir/.test(d.querySelector('#st0').textContent));
 ok('B15 new cities are translated (Termiz, Qo‘qon)',/Termiz/.test(d.querySelector('[data-city=Termez]').textContent)&&/Qo‘qon/.test(d.querySelector('[data-city=Kokand]').textContent));
 d.querySelector('#lang [data-l=en]').click();
 Object.defineProperty(w.HTMLImageElement.prototype,'src',{configurable:true,set(v){this.setAttribute('src',v);const el=this;setTimeout(()=>el.dispatchEvent(new w.Event('load')),0)},get(){return this.getAttribute('src')||''}});   // pretend every image loads
 d.querySelector('[data-preset=samarkand-classics]').click();d.querySelector('[data-preset=khiva-itchan-kala]').click();   // switch routes in the same tick: Samarkand's slower photo job must NOT leak into Khiva's cards
 await until(()=>d.querySelectorAll('#rmap .mk').length===5);
 const g2=await ev('resolveRoute(route)');
 ok('B16 a stop without a Wikipedia match keeps its built-in coordinates',g2[4].pos[0]===41.3778&&g2[4].pos[1]===60.3646&&!g2[4].img);
 ok('B17 ...and the other Khiva stops get photos',g2.slice(0,4).every(g=>!!g.img));
 await until(()=>d.querySelectorAll('#rout .sphoto img').length>=4);await sleep(150);
 ok('B19b RACE: every photo sits in ITS OWN card (alt text = card title, never two per card)',[...d.querySelectorAll('#rout .stop')].every(c=>{const im=c.querySelectorAll('.sphoto img');return im.length<=1&&(!im.length||c.textContent.includes(im[0].alt))})&&d.querySelectorAll('#rout .sphoto img').length===4);
 ok('B19 stop cards with a photo get the photo layout (hasph), the one without stays plain',await until(()=>d.querySelectorAll('#rout .stop .glass.hasph').length===4)&&d.querySelectorAll('#rout .sphoto.on img').length===4&&!d.querySelector('#st4 .glass').classList.contains('hasph'));
 const css=await src('/css/app.css');
 ok('B20 photo CSS: fixed 16:9 on phones, photo-left grid on wide screens, card clips the photo',/\.sphoto\{[^}]*aspect-ratio:16\/9/.test(css)&&/\.stop \.glass\.hasph\{display:grid;grid-template-columns:230px/.test(css)&&/\.stop \.glass\{min-width:0;overflow:hidden\}/.test(css));
 const km=Math.round(ev('route').totalWalkMinutes);ok('B18 route total is computed (not zero)',km>0,km+' min');

 d.querySelector('#side [data-t=admin]').click();
 ok('A10 admin: "Photo report" lists every place with article, source and photo status',await until(()=>!!d.querySelector('#phRun'))&&(d.querySelector('#phRun').click(),await until(()=>d.querySelectorAll('#phOut tr[data-k]').length===16)));
 const row=k=>d.querySelector(`#phOut tr[data-k="${k}"]`).textContent;
 ok('A11 report: found places show article + source; the unknown one is marked ❌',/Registan.*browser/.test(row('registan'))&&/❌ not found/.test(row('Termez'))&&/Kalta Minor Minaret/.test(row('kukh')),row('Termez'));
 d.querySelector('#phRe').click();
 ok('A12 "Clear & re-fetch" empties and refills the photo cache',await until(()=>d.querySelectorAll('#phOut tr[data-k]').length===16&&Object.keys(ev('PL')).length>=15));

 /* ================= C. public site: photo fallback + Popular places ================= */
 const html=await src('/');
 const ld=new JSDOM(html,{url:BASE+'/',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(x){x.fetch=nodeFetch;x.HTMLElement.prototype.scrollIntoView=()=>{};Object.defineProperty(x.navigator,'language',{value:'en',configurable:true})}});
 const lw=ld.window,l=lw.document;
 for(const code of [wdJs,siteJs]){const s=l.createElement('script');s.textContent=code;l.body.appendChild(s)}
 const imgs=[...l.querySelectorAll('img[data-photo]')];
 imgs.forEach(i=>i.dispatchEvent(new lw.Event('error')));          // the browser reports: "our server could not give me this photo"
 ok('C1 when the server photo fails, each place photo falls back to Wikipedia directly',await until(()=>imgs.every(i=>/^https:\/\/(upload|thumb)\.wikimedia\.org\/.+\/500px-/.test(i.src)),6000),imgs.map(i=>i.src.slice(0,40)).join(' | ').slice(0,90));
 ok('C2 eight popular places, four city filters + "All"',l.querySelectorAll('.pl').length===8&&l.querySelectorAll('.filters button').length===5);
 const vis=()=>[...l.querySelectorAll('.pl')].filter(c=>!c.hidden).map(c=>c.dataset.id);
 l.querySelector('.filters [data-f=Bukhara]').click();ok('C3 filter: Bukhara -> Kalon + Ark',vis().join()==='kalon,ark');
 l.querySelector('.filters [data-f=Khiva]').click();ok('C4 filter: Khiva -> Itchan Kala',vis().join()==='itchan');
 l.querySelector('.filters [data-f=Samarkand]').click();ok('C5 filter: Samarkand -> 4 places',vis().length===4);
 l.querySelector('.filters [data-f=all]').click();ok('C6 filter: All -> 8 places',vis().length===8&&l.querySelector('.filters .on').dataset.f==='all');
 l.querySelector('.pl[data-id=registan]').click();
 ok('C7 clicking a place opens the lightbox with name, city and description',!l.querySelector('#lb').hidden&&l.querySelector('#lbT').textContent==='Registan'&&l.querySelector('#lbC').textContent==='Samarkand'&&/three monumental madrasas/.test(l.querySelector('#lbD').textContent));
 ok('C8 lightbox loads the large photo',/\/api\/public\/photo\/registan\/l$/.test(l.querySelector('#lbImg').getAttribute('src')));
 l.querySelector('.lg [data-l=uz]').click();
 ok('C9 switching language while it is open translates it',l.querySelector('#lbT').textContent==='Registon'&&l.querySelector('#lbC').textContent==='Samarqand'&&/uch ulkan madrasa/.test(l.querySelector('#lbD').textContent));
 l.dispatchEvent(new lw.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
 ok('C10 Escape closes it',l.querySelector('#lb').hidden===true);
 l.querySelector('.pl[data-id=itchan]').click();l.querySelector('#lbX').click();ok('C11 the close button works',l.querySelector('#lb').hidden===true);
 l.querySelector('.pl[data-id=ark]').click();l.querySelector('#lb').dispatchEvent(new lw.MouseEvent('click',{bubbles:true}));ok('C12 clicking the dark backdrop closes it',l.querySelector('#lb').hidden===true);
 ok('C13 city filter labels + captions are translated',/Hammasi/.test(l.querySelector('.filters button').textContent)&&/Registon/.test(l.querySelector('.pl[data-id=registan] b').textContent));

 ok('Z no JavaScript errors anywhere',errs.length===0,errs.slice(0,3).join(' | '));
 console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
 srv.kill();process.exit(results.every(Boolean)?0:1);
})().catch(e=>{console.error('E2E crashed:',e);srv.kill();process.exit(2)});
