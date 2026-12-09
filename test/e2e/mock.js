const fs=require('fs'),os=require('os'),path=require('path');const TMP=os.tmpdir();const tp=f=>path.join(TMP,f);const real=global.fetch;
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==','base64');
const PLACES={Registan:[39.6548,66.9753],'Shah-i-Zinda':[39.6637,66.9896],'Po-i-Kalyan':[39.7756,64.4143],Itchan_Kala:[41.3786,60.3592],Samarkand:[39.6542,66.9597],Bukhara:[39.7747,64.4286],Khiva:[41.3783,60.3639],Tashkent:[41.2995,69.2401],Khast_Imam_Complex:[41.3389,69.2381],Ark_of_Bukhara:[39.7761,64.4106],Kalta_Minor_Minaret:[41.3789,60.3563],'Gur-e_Amir':[39.6482,66.9689]};
let qBatch=0;
const DOWN=process.env.MOCK_WIKI_DOWN==='1';   // simulate: this machine cannot reach Wikipedia/Wikimedia
global.fetch=async(url,opt)=>{
  const u=String(url);
  if(DOWN&&(u.includes('wikipedia.org')||u.startsWith('https://upload.wikimedia.org/')||u.startsWith('https://thumb.wikimedia.org/')))return new Response('down',{status:503});
  if(u.includes('en.wikipedia.org/api/rest_v1/page/summary/')){
    const t=decodeURIComponent(u.split('/summary/')[1]);const c=PLACES[t];
    if(!c)return new Response('{}',{status:404});
    const f=t.replace(/[^A-Za-z]/g,'')+'.jpg';
    return new Response(JSON.stringify({title:t.replace(/_/g,' '),extract:'About '+t,coordinates:{lat:c[0],lon:c[1]},thumbnail:{source:`https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/${f}/320px-${f}?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail`},originalimage:{source:`https://upload.wikimedia.org/wikipedia/commons/a/ab/${f}`,width:4000,height:3000}}),{status:200});
  }
  if(u.includes('en.wikipedia.org/w/api.php'))return new Response(JSON.stringify({query:{search:[{title:/gur/i.test(decodeURIComponent(u))?'Gur-e_Amir':'Nothing_Here'}]}}),{status:200});
  if(u.startsWith('https://upload.wikimedia.org/')||u.startsWith('https://thumb.wikimedia.org/'))return new Response(PNG,{status:200,headers:{'content-type':'image/png'}});
  if(!u.includes('generativelanguage'))return real(url,opt);
  if(/-tts/.test(u)){
    if(fs.existsSync(tp('meros-ttsfail')))return new Response(JSON.stringify({error:{message:'models/x is not found'}}),{status:404});
    {const b=JSON.parse(opt.body);fs.appendFileSync(tp('meros-ttslog'),JSON.stringify({model:u.split('models/')[1].split(':')[0],voice:b.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName})+'\n')}
    return new Response(JSON.stringify({candidates:[{content:{parts:[{inlineData:{mimeType:'audio/l16;rate=24000',data:Buffer.alloc(4800).toString('base64')}}]}}]}),{status:200});
  }
  if(u.includes('streamGenerateContent')){const enc=new TextEncoder();return new Response(new ReadableStream({start(c){c.enqueue(enc.encode('data: {"candidates":[{"content":{"parts":[{"text":"Salom"}]}}]}\n\n'));c.close()}}),{status:200});}
  const b=JSON.parse(opt.body),sys=(b.systemInstruction&&b.systemInstruction.parts&&b.systemInstruction.parts[0].text)||'';
  const reply=o=>new Response(JSON.stringify({candidates:[{content:{parts:[{text:typeof o==='string'?o:JSON.stringify(o)}]},finishReason:'STOP'}]}),{status:200});
  if(sys.includes('"questions"')){
    qBatch++;fs.appendFileSync(tp('meros-trivia.log'),JSON.stringify({batch:qBatch,sys})+'\n');
    const mk=i=>({q:`Question number ${i}: which one?`,options:['Alpha','Bravo','Charlie','Delta'],answer:0,fact:`Fact ${i}`});
    const ids=qBatch===1?[1,2,3]:qBatch===2?[1,4,5]:[qBatch*10,qBatch*10+1,qBatch*10+2];   // batch 2 tries to repeat question 1
    return reply({questions:ids.map(mk)});
  }
  if(sys.includes('"stops"'))return reply({title:'Samarkand classics',summary:'A short walk.',totalWalkMinutes:22,stops:[
    {day:1,time:'09:00',name:'Registon',nameEn:'Registan',wiki:'Registan',lat:39.66,lng:66.98,desc:'The square.',walkMinutes:0,tip:'Go early',cost:'~$5'},
    {day:1,time:'11:00',name:'Go‘ri Amir',nameEn:'Gur-e-Amir',wiki:'Gur-e-Amir',lat:39.6481,lng:66.9690,desc:'Mausoleum.',walkMinutes:12,tip:'Look up',cost:'free'},
    {day:1,time:'13:00',name:'Local chaikhana',nameEn:'Some Tea House',wiki:'',lat:39.655,lng:66.97,desc:'Lunch.',walkMinutes:10,tip:'Ask for tea',cost:'~$3'},
    {day:1,time:'15:00',name:'Mystery place',nameEn:'Mystery',wiki:'',lat:0,lng:0,desc:'Bad coords.',walkMinutes:5,tip:'',cost:''}]});
  if(sys.includes('"recognized"'))return reply({recognized:true,name:'Registan Square',location:'Samarkand, Uzbekistan',era:'Timurid, 15th century',style:'Islamic',secrets:['a','b','c'],narration:'Salom, bu Registon.'});
  return reply('OK');
};
