(function(){
"use strict";
const DATA=window.HAMAHANG_GUITAR_CHORD_DATA;
if(!DATA){console.error("Hamahang chord data missing");return;}
const ROOTS=DATA.roots,QUALITIES=DATA.qualities,NOTE_NAMES=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
const STORAGE_KEY="hamahang_chord_book_v1";
let liveStream=null,liveContext=null,liveAnalyser=null,liveBuffer=null,liveFrame=0,liveLastSample=0,liveStable=[],fileContext=null,fileAnalyser=null,fileBuffer=null,fileFrame=0,fileUrl="",fileEvents=[],fileLastChord="";
let activeRoot="C",activeChordId="C|major";

function esc(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function open(title,html){if(typeof window.openPanel==="function")window.openPanel(title,html);}
function savedChords(){try{const value=JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]");return Array.isArray(value)?value:[]}catch{return[]}}
function saveChords(values){localStorage.setItem(STORAGE_KEY,JSON.stringify([...new Set(values)]));}
function getRoot(name){return ROOTS.find(x=>x.name===name)||ROOTS[0];}
function getQuality(id){return QUALITIES.find(x=>x.id===id)||QUALITIES[0];}
function chordId(root,quality){return root+"|"+quality;}
function parseChordId(id){const parts=String(id||"").split("|");return{root:parts[0],quality:parts[1]};}
function chordName(root,quality){return root+quality.suffix;}
function rootByPc(pc){return NOTE_NAMES[(pc+12)%12];}
function chordNotes(root,quality){const pc=getRoot(root).pc;return quality.intervals.map(i=>rootByPc(pc+i)).join(" · ");}
function fingerFor(base,relative,sourceFinger){
 if(relative<0)return 0;
 if(base===0)return sourceFinger||0;
 if(relative===0)return 1;
 return sourceFinger?Math.min(4,sourceFinger+1):0;
}
function chordDiagram(rootName,quality){
 const root=getRoot(rootName),base=root.transpose,frets=quality.frets.map(v=>v<0?-1:(base===0?v:base+v));
 const startFret=base===0?1:base,strings=["E","A","D","G","B","e"];
 let svg='<svg class="chord-diagram-svg" viewBox="0 0 226 178" role="img" aria-label="نمودار انگشت‌گذاری آکورد '+esc(chordName(rootName,quality))+'">';
 svg+='<text x="113" y="13" text-anchor="middle" class="chord-diagram-meta">'+(base===0?"حالت باز":"فرت "+base)+'</text>';
 for(let i=0;i<6;i++){
  const x=35+i*30;
  svg+='<line x1="'+x+'" y1="31" x2="'+x+'" y2="145" class="chord-string"/>';
  svg+='<text x="'+x+'" y="165" text-anchor="middle" class="chord-string-name">'+strings[i]+'</text>';
 }
 for(let f=0;f<=5;f++){
  const y=31+f*22;
  svg+='<line x1="35" y1="'+y+'" x2="185" y2="'+y+'" class="'+(f===0&&base===0?"chord-nut":"chord-fret")+'"/>';
 }
 if(base>0)svg+='<text x="16" y="54" text-anchor="middle" class="chord-diagram-meta">'+base+'</text>';
 frets.forEach((f,i)=>{
  const x=35+i*30;
  if(f<0){svg+='<text x="'+x+'" y="25" text-anchor="middle" class="chord-open-mark">×</text>';return;}
  if(f===0){svg+='<circle cx="'+x+'" cy="22" r="5" class="chord-open-circle"/>';return;}
  const row=f-startFret;
  if(row<0||row>4)return;
  const y=31+(row+.5)*22;
  const finger=fingerFor(base,quality.frets[i],quality.fingers[i]);
  svg+='<circle cx="'+x+'" cy="'+y+'" r="9" class="chord-finger-dot"/>';
  if(finger)svg+='<text x="'+x+'" y="'+(y+3.5)+'" text-anchor="middle" class="chord-finger-number">'+finger+'</text>';
 });
 svg+='</svg>';
 return svg;
}
function chordCard(root,quality,selected){
 const id=chordId(root,quality),name=chordName(root,quality);
 return '<button type="button" class="chord-library-card '+(selected===id?"is-selected":"")+'" data-chord-choice="'+esc(id)+'"><span class="chord-card-name">'+esc(name)+'</span><span class="chord-card-label">'+esc(quality.label)+'</span><small>'+esc(quality.level)+'</small></button>';
}
function chordDetail(root,quality){
 const id=chordId(root,quality),isSaved=savedChords().includes(id);
 return '<section class="chord-detail-panel"><div class="chord-detail-heading"><div><span class="chord-detail-kicker">آکورد انتخاب‌شده</span><h3>'+esc(chordName(root,quality))+'</h3><p>'+esc(quality.label)+' · نت‌ها: '+esc(chordNotes(root,quality))+'</p></div><button class="chord-save-button '+(isSaved?"is-saved":"")+'" type="button" data-chord-save="'+esc(id)+'">'+(isSaved?"★ ذخیره‌شده":"☆ افزودن به دفترچه")+'</button></div><div class="chord-diagram-wrap">'+chordDiagram(root,quality)+'</div><div class="chord-detail-foot"><span>کوک استاندارد E–A–D–G–B–E</span><span>'+(getRoot(root).transpose===0?"حالت باز":"الگوی متحرک · فرت "+getRoot(root).transpose)+'</span></div></section>';
}
function renderLibrary(){
 const root=getRoot(activeRoot),list=document.getElementById("musicChordLibraryList"),detail=document.getElementById("musicChordDetail"),rootBox=document.getElementById("musicChordRoots");
 if(!list||!detail||!rootBox)return;
 rootBox.innerHTML=ROOTS.map(x=>'<button type="button" class="chord-root-chip '+(x.name===activeRoot?"is-active":"")+'" data-chord-root="'+esc(x.name)+'">'+esc(x.name)+'</button>').join("");
 list.innerHTML=QUALITIES.map(q=>chordCard(root.name,q,activeChordId)).join("");
 const selected=parseChordId(activeChordId),selectedQuality=getQuality(selected.quality);
 detail.innerHTML=selected.root===root.name?chordDetail(root.name,selectedQuality):chordDetail(root.name,QUALITIES[0]);
 }
function filterLibrary(query){
 const raw=String(query||"").trim(),q=raw.toLowerCase();
 const match=raw.match(/^([A-G](?:#|b)?)(.*)$/i);
 if(match){
  const rootToken=match[1].toUpperCase();
  const foundRoot=ROOTS.find(item=>item.name.toUpperCase()===rootToken||(item.aliases||[]).some(alias=>alias.toUpperCase()===rootToken));
  if(foundRoot){
   activeRoot=foundRoot.name;
   const suffix=match[2].trim().toLowerCase();
   const foundQuality=QUALITIES.find(item=>item.suffix.toLowerCase()===suffix||item.id.toLowerCase()===suffix);
   if(foundQuality)activeChordId=chordId(activeRoot,foundQuality.id);
   else if(!suffix)activeChordId=chordId(activeRoot,"major");
   renderLibrary();
   return;
  }
 }
 document.querySelectorAll("[data-chord-choice]").forEach(card=>{
  const id=card.dataset.chordChoice||"",parts=parseChordId(id),root=getRoot(parts.root),quality=getQuality(parts.quality);
  const names=[chordName(parts.root,quality),quality.label,parts.root,...(root.aliases||[])].join(" ").toLowerCase();
  card.hidden=!!q&&!names.includes(q);
 });
}
function libraryPanel(){
 activeRoot="C";activeChordId="C|major";
 open("کتابخانه آکورد گیتار",'<div class="chord-service-page"><div class="chord-page-top"><button type="button" class="chord-back-button" data-chord-home>بازگشت به آکوردیاب</button><span>کتابخانه آفلاین گیتار</span></div><p class="chord-page-intro">نت پایه را انتخاب کن؛ شکل‌های ماژور، مینور، هفت و ترکیب‌های پرکاربرد همان نت نمایش داده می‌شوند.</p><input id="musicChordSearch" class="chord-search" type="search" placeholder="جست‌وجو: C#، Db، Am7 ..." aria-label="جست‌وجوی آکورد"><div class="chord-section-label">انتخاب نت پایه</div><div class="chord-root-grid" id="musicChordRoots"></div><div class="chord-section-label">خانواده‌های آکورد</div><div class="chord-library-grid" id="musicChordLibraryList"></div><div id="musicChordDetail"></div><div class="chord-source-note">شکل‌های آغازین، الگوهای متحرک بر پایهٔ کوک استاندارد EADGBE هستند؛ معادل‌های بمل نیز در جست‌وجو پشتیبانی می‌شوند. منابع مرجع: <a href="https://github.com/tombatossals/chords-db" target="_blank" rel="noopener">chords-db (MIT)</a> برای ساختار داده و <a href="https://www.fender.com/articles/chords/the-sus-piciously-easy-way-to-liven-up-basic-chords" target="_blank" rel="noopener">Fender</a> برای تعریف ماژور و sus2/sus4. این بانک آغازین است و همهٔ وارونگی‌ها و حالت‌های ممکن انگشت‌گذاری را پوشش نمی‌دهد.</div></div>');
 renderLibrary();
}
function homePanel(){
 musicChordFinderStop();
 open("آکوردیاب",'<div class="chord-hub"><div class="chord-hub-hero"><span class="chord-hub-symbol">♫</span><div><h2>آکوردیاب هماهنگ</h2><p>یادگیری، پیدا کردن و نگهداری آکوردهای گیتار در یک جای مستقل</p></div></div><div class="chord-hub-grid">'+
 '<button type="button" class="chord-service-card" data-chord-service="library"><span class="chord-service-icon">🎸</span><strong>کتابخانه آکورد گیتار</strong><small>نت‌های C تا B، دیزها، مینور، هفت و ترکیب‌ها همراه نمودار انگشت‌گذاری</small><span class="chord-service-action">ورود به کتابخانه ←</span></button>'+
 '<button type="button" class="chord-service-card" data-chord-service="live"><span class="chord-service-icon">🎙</span><strong>تشخیص آکورد زنده</strong><small>با میکروفون گوشی یک آکورد بنواز و حدس آکورد را همراه میزان اطمینان ببین</small><span class="chord-service-action">شروع تشخیص ←</span></button>'+
 '<button type="button" class="chord-service-card" data-chord-service="file"><span class="chord-service-icon">🎵</span><strong>استخراج از فایل آهنگ</strong><small>آهنگ را پخش کن تا تغییرات آکوردی احتمالی در خط زمان ثبت شوند</small><span class="chord-service-action">انتخاب فایل آهنگ ←</span></button>'+
 '<button type="button" class="chord-service-card" data-chord-service="book"><span class="chord-service-icon">📚</span><strong>دفترچه آکوردهای من</strong><small>آکوردهای پرکاربردت را ذخیره کن و هر زمان دوباره به نمودارشان دسترسی داشته باش</small><span class="chord-service-action">باز کردن دفترچه ←</span></button>'+
 '</div><p class="chord-hub-foot">کتابخانه آکورد بدون اینترنت هم قابل استفاده است. تشخیص صوتی به اجازه میکروفون نیاز دارد و نتیجهٔ تحلیل فایل ممکن است به‌دلیل صدای خواننده و سازهای هم‌زمان دقیق نباشد.</p></div>');
}
function showChordService(id){
 if(id==="library"){libraryPanel();return}
 if(id==="live"){livePanel();return}
 if(id==="file"){filePanel();return}
 if(id==="book"){bookPanel();return}
}
function livePanel(){
 musicChordFinderStop();
 open("تشخیص آکورد زنده",'<div class="chord-service-page"><div class="chord-page-top"><button type="button" class="chord-back-button" data-chord-home>بازگشت به آکوردیاب</button><span>تشخیص از میکروفون</span></div><p class="chord-page-intro">گیتار را نزدیک میکروفون گوشی قرار بده و یک آکورد را واضح و یک‌بار محکم بنواز. بهتر است در محیط کم‌صدا امتحان کنی.</p><div class="chord-live-status" id="musicChordLiveStatus">میکروفون هنوز فعال نشده است.</div><div class="chord-live-actions"><button type="button" class="chord-primary-button" data-chord-live-start>فعال‌کردن میکروفون</button><button type="button" class="chord-secondary-button" data-chord-live-stop disabled>توقف</button></div><div id="musicChordLiveResult" class="chord-live-result"><strong>—</strong><span>در انتظار نواختن آکورد</span></div><div id="musicChordLiveDiagram"></div><p class="chord-caveat">این ابزار از طیف صدا حدس می‌زند؛ صدای خواننده، نویز و نت‌های اضافی ممکن است نتیجه را تغییر دهند. برای نتیجه بهتر، یک آکورد تمیز و بدون ضربه اضافه بنواز.</p></div>');
}
function filePanel(){
 musicChordFinderStop();fileEvents=[];fileLastChord="";
 open("استخراج آکورد از فایل آهنگ",'<div class="chord-service-page"><div class="chord-page-top"><button type="button" class="chord-back-button" data-chord-home>بازگشت به آکوردیاب</button><span>تحلیل فایل صوتی</span></div><p class="chord-page-intro">فایل آهنگ را انتخاب کن و پخش را شروع کن. برنامه در طول پخش، آکوردهای محتمل و زمان تغییر آن‌ها را ثبت می‌کند.</p><label class="chord-file-picker"><span>انتخاب فایل موسیقی</span><input id="musicChordFileInput" type="file" accept="audio/*"></label><audio id="musicChordFileAudio" controls preload="metadata" class="chord-file-audio"></audio><div class="chord-live-actions"><button type="button" class="chord-primary-button" data-chord-file-start disabled>پخش و تحلیل آکورد</button><button type="button" class="chord-secondary-button" data-chord-file-clear disabled>پاک‌کردن نتایج</button></div><div class="chord-live-status" id="musicChordFileStatus">ابتدا فایل آهنگ را انتخاب کن.</div><div class="chord-timeline-list" id="musicChordFileTimeline"><div class="chord-empty">هنوز آکوردی ثبت نشده است.</div></div><p class="chord-caveat">تحلیل فایل در این نسخه تقریبی است و برای آهنگ‌های دارای خواننده یا چند ساز هم‌زمان ممکن است خطا داشته باشد. صدا فقط روی همین دستگاه پردازش می‌شود.</p></div>');
}
function bookPanel(){
 const saved=savedChords();
 const rows=saved.map(id=>{
  const p=parseChordId(id),root=getRoot(p.root),quality=getQuality(p.quality);
  return '<div class="chord-book-row"><button type="button" class="chord-book-view" data-chord-book-view="'+esc(id)+'"><span><strong>'+esc(chordName(root.name,quality))+'</strong><small>'+esc(quality.label)+'</small></span><span class="chord-book-open">نمایش نمودار ←</span></button><button type="button" class="chord-book-remove" data-chord-remove="'+esc(id)+'" aria-label="حذف '+esc(chordName(root.name,quality))+'">×</button></div>';
 }).join("");
 open("دفترچه آکوردهای من",'<div class="chord-service-page"><div class="chord-page-top"><button type="button" class="chord-back-button" data-chord-home>بازگشت به آکوردیاب</button><span>ذخیره‌های شخصی</span></div><p class="chord-page-intro">آکوردهایی که از کتابخانه ذخیره می‌کنی، روی همین دستگاه باقی می‌مانند.</p><div class="chord-book-list">'+(rows||'<div class="chord-empty">هنوز آکوردی ذخیره نکرده‌ای. از کتابخانه، آکوردهای دلخواهت را به دفترچه اضافه کن.</div>')+'</div><button type="button" class="chord-secondary-button chord-book-library" data-chord-service="library">رفتن به کتابخانه آکورد</button></div>');
}
function saveChord(id){
 const values=savedChords();
 if(values.includes(id)){saveChords(values.filter(x=>x!==id));}
 else{values.push(id);saveChords(values);}
 const p=parseChordId(id),quality=getQuality(p.quality),detail=document.getElementById("musicChordDetail");
 if(detail&&p.root===activeRoot)detail.innerHTML=chordDetail(p.root,quality);
 const button=document.querySelector('[data-chord-save="'+id.replace(/"/g,"\\\"")+'"]');
 if(button){const active=savedChords().includes(id);button.textContent=active?"★ ذخیره‌شده":"☆ افزودن به دفترچه";button.classList.toggle("is-saved",active);}
}
function showBookChord(id){
 const p=parseChordId(id),root=getRoot(p.root),quality=getQuality(p.quality);
 open("نمودار آکورد · "+chordName(root.name,quality),'<div class="chord-service-page"><div class="chord-page-top"><button type="button" class="chord-back-button" data-chord-back>بازگشت به دفترچه</button><span>نمودار انگشت‌گذاری</span></div>'+chordDetail(root.name,quality)+'</div>');
}
function findBestChord(chroma){
 const total=chroma.reduce((a,b)=>a+b,0);if(total<0.0001)return null;
 const norm=chroma.map(v=>v/total),ranked=[];
 for(const root of ROOTS){
  for(const quality of QUALITIES){
   const tones=quality.intervals.map(i=>(root.pc+i)%12);
   const inside=tones.reduce((sum,n)=>sum+norm[n],0);
   const outside=norm.reduce((sum,v,n)=>sum+(tones.includes(n)?0:v),0);
   const coverage=tones.filter(n=>norm[n]>.045).length/tones.length;
   const score=inside-(outside*.34)+(coverage*.12);
   ranked.push({id:chordId(root.name,quality.id),root:root.name,quality:quality.id,score,coverage});
  }
 }
 ranked.sort((a,b)=>b.score-a.score);
 const first=ranked[0],second=ranked[1];
 if(!first)return null;
 return {...first,margin:first.score-(second?.score||0),strength:first.coverage};
}
function readChroma(analyser,buffer,sampleRate){
 analyser.getByteFrequencyData(buffer);
 const chroma=new Array(12).fill(0),fft=analyser.fftSize;
 for(let bin=1;bin<buffer.length;bin++){
  const hz=bin*sampleRate/fft;if(hz<65||hz>1350)continue;
  const magnitude=buffer[bin]/255;if(magnitude<.035)continue;
  const midi=Math.round(69+12*Math.log2(hz/440)),note=(midi%12+12)%12;
  const weight=Math.pow(magnitude,1.55)/Math.pow(hz/100,0.12);
  chroma[note]+=weight;
 }
 return chroma;
}
function renderLiveResult(candidate){
 const result=document.getElementById("musicChordLiveResult"),diagram=document.getElementById("musicChordLiveDiagram");
 if(!result||!diagram)return;
 if(!candidate){result.innerHTML="<strong>—</strong><span>صدای واضحی برای تشخیص دریافت نشد.</span>";diagram.innerHTML="";return}
 const p=parseChordId(candidate.id),quality=getQuality(p.quality);
 result.innerHTML="<strong>"+esc(chordName(p.root,quality))+"</strong><span>قدرت تطبیق تقریبی: "+Math.round(candidate.strength*100)+"٪ · اختلاف با حدس بعدی: "+Math.round(candidate.margin*1000)/10+"</span>";
 diagram.innerHTML=chordDiagram(p.root,quality);
}
async function startLive(){
 if(liveStream)return;
 const status=document.getElementById("musicChordLiveStatus");
 if(!navigator.mediaDevices?.getUserMedia){if(status)status.textContent="دسترسی میکروفون در این محیط وجود ندارد؛ از APK یا پیش‌نمایش امن استفاده کن.";return}
 try{
  if(status)status.textContent="در حال درخواست اجازه میکروفون…";
  liveStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false});
  const AudioContextClass=window.AudioContext||window.webkitAudioContext;
  liveContext=new AudioContextClass();await liveContext.resume();
  liveAnalyser=liveContext.createAnalyser();liveAnalyser.fftSize=8192;liveAnalyser.smoothingTimeConstant=.62;
  liveBuffer=new Uint8Array(liveAnalyser.frequencyBinCount);
  liveContext.createMediaStreamSource(liveStream).connect(liveAnalyser);
  const start=document.querySelector("[data-chord-live-start]"),stop=document.querySelector("[data-chord-live-stop]");
  if(start)start.disabled=true;if(stop)stop.disabled=false;
  if(status)status.textContent="میکروفون فعال است؛ یک آکورد را واضح بنواز.";
  liveStable=[];liveLastSample=0;
  liveFrame=requestAnimationFrame(liveTick);
 }catch(error){
  musicChordFinderStop();
  if(status)status.textContent=error?.name==="NotAllowedError"?"اجازه میکروفون داده نشد. مجوز برنامه را بررسی کن.":"راه‌اندازی میکروفون ناموفق بود.";
 }
}
function liveTick(timestamp){
 if(!liveStream||!liveAnalyser)return;
 if(timestamp-liveLastSample>150){
  liveLastSample=timestamp;
  const candidate=findBestChord(readChroma(liveAnalyser,liveBuffer,liveContext.sampleRate));
  if(candidate&&candidate.strength>.6&&candidate.margin>.002){
   liveStable.push(candidate);if(liveStable.length>5)liveStable.shift();
   const counts={};liveStable.forEach(x=>counts[x.id]=(counts[x.id]||0)+1);
   const stable=Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0];
   if(counts[stable]>=3){
    const status=document.getElementById("musicChordLiveStatus");
    if(status)status.textContent="آکورد محتمل شناسایی شد؛ برای اطمینان یک بار دیگر بنواز.";
    renderLiveResult(liveStable.filter(x=>x.id===stable).slice(-1)[0]);
   }
  }else{
   liveStable=[];
   const status=document.getElementById("musicChordLiveStatus");
   if(status)status.textContent="صدای دریافتی مبهم است؛ یک آکورد را جدا و واضح بنواز.";
  }
 }
 liveFrame=requestAnimationFrame(liveTick);
}
async function startFileAnalysis(){
 const audio=document.getElementById("musicChordFileAudio"),status=document.getElementById("musicChordFileStatus");
 if(!audio||!audio.src){if(status)status.textContent="ابتدا فایل آهنگ را انتخاب کن.";return}
 if(!fileContext){
  try{
   const AudioContextClass=window.AudioContext||window.webkitAudioContext;
   fileContext=new AudioContextClass();await fileContext.resume();
   fileAnalyser=fileContext.createAnalyser();fileAnalyser.fftSize=8192;fileAnalyser.smoothingTimeConstant=.72;
   fileBuffer=new Uint8Array(fileAnalyser.frequencyBinCount);
   const source=fileContext.createMediaElementSource(audio);source.connect(fileAnalyser);fileAnalyser.connect(fileContext.destination);
  }catch(error){if(status)status.textContent="راه‌اندازی تحلیل فایل ممکن نشد: "+(error.message||"");return}
 }
 await fileContext.resume();
 if(status)status.textContent="در حال پخش و تحلیل…";
 audio.play().catch(()=>{if(status)status.textContent="برای شروع تحلیل، دکمه پخش خود فایل را هم امتحان کن."});
 if(!fileFrame)fileFrame=requestAnimationFrame(fileTick);
}
function fileTick(){
 fileFrame=0;
 const audio=document.getElementById("musicChordFileAudio");
 if(!audio||!fileAnalyser||audio.paused||audio.ended)return;
 const candidate=findBestChord(readChroma(fileAnalyser,fileBuffer,fileContext.sampleRate));
 if(candidate&&candidate.strength>.62&&candidate.margin>.002&&candidate.id!==fileLastChord){
  fileLastChord=candidate.id;
  fileEvents.push({time:audio.currentTime,id:candidate.id});
  renderFileEvents();
 }
 fileFrame=requestAnimationFrame(fileTick);
}
function formatTime(seconds){
 const n=Math.max(0,Math.floor(Number(seconds)||0));
 return String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");
}
function renderFileEvents(){
 const host=document.getElementById("musicChordFileTimeline");if(!host)return;
 if(!fileEvents.length){host.innerHTML='<div class="chord-empty">هنوز تغییر آکورد قابل‌اعتمادی ثبت نشده است.</div>';return}
 host.innerHTML=fileEvents.map((event,index)=>{
  const p=parseChordId(event.id),quality=getQuality(p.quality);
  return '<div class="chord-file-event"><time>'+formatTime(event.time)+'</time><strong>'+esc(chordName(p.root,quality))+'</strong><small>'+esc(quality.label)+'</small><button type="button" data-chord-file-jump="'+event.time+'">رفتن به این لحظه</button></div>';
 }).join("");
}
function clearFileEvents(){
 fileEvents=[];fileLastChord="";renderFileEvents();
 const status=document.getElementById("musicChordFileStatus");if(status)status.textContent="نتایج پاک شدند.";
}
function musicChordFinderStop(){
 if(liveFrame){cancelAnimationFrame(liveFrame);liveFrame=0}
 if(liveStream){liveStream.getTracks().forEach(track=>track.stop());liveStream=null}
 if(liveContext){const ctx=liveContext;liveContext=null;liveAnalyser=null;liveBuffer=null;ctx.close().catch(()=>{})}
 const start=document.querySelector("[data-chord-live-start]"),stop=document.querySelector("[data-chord-live-stop]");
 if(start)start.disabled=false;if(stop)stop.disabled=true;
 if(fileFrame){cancelAnimationFrame(fileFrame);fileFrame=0}
 const audio=document.getElementById("musicChordFileAudio");
 if(audio){audio.pause();audio.removeAttribute("src");audio.load()}
 if(fileUrl){URL.revokeObjectURL(fileUrl);fileUrl=""}
 if(fileContext){const ctx=fileContext;fileContext=null;fileAnalyser=null;fileBuffer=null;ctx.close().catch(()=>{})}
 fileEvents=[];fileLastChord="";liveStable=[];
}
window.musicChordFinderStop=musicChordFinderStop;
window.musicChordFinderHome=homePanel;

document.addEventListener("click",function(event){
 const openFinder=event.target.closest("[data-open-chord-finder]");
 if(openFinder){homePanel();return}
 const service=event.target.closest("[data-chord-service]");
 if(service){showChordService(service.dataset.chordService);return}
 const rootButton=event.target.closest("[data-chord-root]");
 if(rootButton){activeRoot=rootButton.dataset.chordRoot;activeChordId=activeRoot+"|major";const search=document.getElementById("musicChordSearch");if(search)search.value="";renderLibrary();return}
 const choice=event.target.closest("[data-chord-choice]");
 if(choice){activeChordId=choice.dataset.chordChoice;const p=parseChordId(activeChordId),q=getQuality(p.quality),detail=document.getElementById("musicChordDetail");if(detail)detail.innerHTML=chordDetail(p.root,q);document.querySelectorAll("[data-chord-choice]").forEach(x=>x.classList.toggle("is-selected",x.dataset.chordChoice===activeChordId));return}
 const save=event.target.closest("[data-chord-save]");
 if(save){saveChord(save.dataset.chordSave);return}
 const home=event.target.closest("[data-chord-home]");
 if(home){musicChordFinderStop();if(typeof window.backPanel==="function")window.backPanel();else homePanel();return}
 const back=event.target.closest("[data-chord-back]");
 if(back){musicChordFinderStop();if(typeof window.backPanel==="function")window.backPanel();return}
 if(event.target.closest("[data-chord-live-start]")){startLive();return}
 if(event.target.closest("[data-chord-live-stop]")){musicChordFinderStop();const status=document.getElementById("musicChordLiveStatus");if(status)status.textContent="میکروفون متوقف شد.";return}
 if(event.target.closest("[data-chord-file-start]")){startFileAnalysis();return}
 if(event.target.closest("[data-chord-file-clear]")){clearFileEvents();return}
 const remove=event.target.closest("[data-chord-remove]");
 if(remove){saveChords(savedChords().filter(x=>x!==remove.dataset.chordRemove));bookPanel();return}
 const view=event.target.closest("[data-chord-book-view]");
 if(view){showBookChord(view.dataset.chordBookView);return}
 const jump=event.target.closest("[data-chord-file-jump]");
 if(jump){const audio=document.getElementById("musicChordFileAudio");if(audio){audio.pause();audio.currentTime=Number(jump.dataset.chordFileJump)||0;}return}
});
document.addEventListener("input",function(event){
 if(event.target.id==="musicChordSearch")filterLibrary(event.target.value);
});
document.addEventListener("change",function(event){
 if(event.target.id!=="musicChordFileInput")return;
 const file=event.target.files?.[0],audio=document.getElementById("musicChordFileAudio");
 if(!file||!audio)return;
 musicChordFinderStop();
 fileUrl=URL.createObjectURL(file);audio.src=fileUrl;audio.load();
 const start=document.querySelector("[data-chord-file-start]"),clear=document.querySelector("[data-chord-file-clear]");
 if(start)start.disabled=false;if(clear)clear.disabled=false;
 const status=document.getElementById("musicChordFileStatus");if(status)status.textContent="فایل آماده است: "+file.name+" · برای تحلیل، پخش و تحلیل آکورد را بزن.";
 const timeline=document.getElementById("musicChordFileTimeline");if(timeline)timeline.innerHTML='<div class="chord-empty">برای دیدن تغییرات آکورد، تحلیل را شروع کن.</div>';
});
document.addEventListener("play",function(event){
 if(event.target?.id==="musicChordFileAudio"&&fileAnalyser&&!fileFrame)fileFrame=requestAnimationFrame(fileTick);
},true);
document.addEventListener("pause",function(event){
 if(event.target?.id==="musicChordFileAudio"){
  if(fileFrame){cancelAnimationFrame(fileFrame);fileFrame=0}
  const status=document.getElementById("musicChordFileStatus"),audio=event.target;
  if(status)status.textContent=audio.ended?"پخش و تحلیل به پایان رسید؛ "+fileEvents.length+" نقطهٔ تغییر آکورد ثبت شد.":"پخش مکث شد؛ برای ادامه، دوباره پخش را بزن.";
 }
},true);
document.addEventListener("ended",function(event){
 if(event.target?.id==="musicChordFileAudio"){
  const status=document.getElementById("musicChordFileStatus");
  if(status)status.textContent="پخش و تحلیل به پایان رسید؛ "+fileEvents.length+" نقطهٔ تغییر آکورد ثبت شد.";
 }
},true);
document.addEventListener("visibilitychange",function(){if(document.hidden)musicChordFinderStop()});
window.addEventListener("pagehide",musicChordFinderStop);
})();