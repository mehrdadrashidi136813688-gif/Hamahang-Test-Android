(() => {
'use strict';
if (window.__HamahangMusicStudioLoaded) return;
window.__HamahangMusicStudioLoaded = true;
const $ = id => document.getElementById(id);
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DB = 'HamahangMusicStudioDB', STORE = 'songs';
let dbPromise = null, raf = 0;
const state = {file:null,url:'',buffer:null,duration:0,envelope:[],bpm:0,firstActive:0,artist:'',title:'',key:'',rhythm:'۶/۸',raw:'',lyrics:[],chords:[],timeline:[],events:[],verified:false,active:-1,source:'لامینور'};

const css = [
'#hmusic-overlay{position:fixed;inset:0;z-index:1200;background:radial-gradient(ellipse at 50% 0%,#382346 0%,#171020 60%,#100b17 100%);color:#fff9ef;display:flex;flex-direction:column;font-family:Tahoma,"Vazirmatn",sans-serif;direction:rtl}',
'#hmusic-overlay[hidden]{display:none!important}',
'.hmusic-head{display:flex;align-items:center;gap:12px;padding:calc(12px + env(safe-area-inset-top)) 16px 12px;border-bottom:1px solid #e0bd7248;background:#1b1129ef;flex:none}',
'.hmusic-head h1{font-size:17px;color:#f3d99d;margin:0;line-height:1.6}.hmusic-head p{font-size:10px;color:#cbbbd2;margin:2px 0 0}.hmusic-head button{margin-right:auto;border:1px solid #e0bd72;border-radius:12px;background:#ffffff0a;color:#f4d99c;padding:9px 13px;font-weight:bold}',
'.hmusic-scroll{overflow:auto;min-height:0;flex:1;padding:14px max(12px,calc((100vw - 1100px)/2)) 24px}',
'.hmusic-grid{display:grid;grid-template-columns:minmax(280px,.9fr) minmax(300px,1.1fr);gap:13px;align-items:start;max-width:1100px;margin:0 auto}',
'.hmusic-card{border:1px solid #e0bd724b;border-radius:18px;background:linear-gradient(145deg,#30203d,#1d1428);padding:14px;box-shadow:0 10px 30px #0003;min-width:0}.hmusic-card h2{font-size:14px;color:#f0d99e;margin:0 0 10px}.hmusic-muted{font-size:11px;color:#cbbbd2;line-height:1.9}',
'.hmusic-actions{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}.hmusic-btn{border:1px solid #e0bd7270;border-radius:12px;padding:10px 13px;background:#ffffff0a;color:#ffedbd;font-size:12px;font-weight:bold;min-height:42px}.hmusic-btn.primary{background:linear-gradient(135deg,#f0d99e,#c59a52);color:#241632;border:0}.hmusic-btn:disabled{opacity:.45;cursor:not-allowed}',
'.hmusic-file{display:flex;align-items:center;gap:10px;border:1px dashed #e0bd7280;border-radius:14px;padding:12px;background:#ffffff07}.hmusic-file input{max-width:100%;font-size:11px;color:#fff}',
'.hmusic-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px}.hmusic-fields label,.hmusic-label{display:grid;gap:5px;font-size:10px;color:#eadfcf}.hmusic-fields input,.hmusic-fields select,.hmusic-textarea{width:100%;min-width:0;border:1px solid #ffffff2a;border-radius:10px;background:#120c1a;color:#fff7e8;padding:10px;font:inherit;font-size:12px;outline:none}.hmusic-fields input:focus,.hmusic-fields select:focus,.hmusic-textarea:focus{border-color:#e0bd72}.hmusic-textarea{min-height:160px;resize:vertical;line-height:1.9}',
'.hmusic-audio{width:100%;margin:12px 0 4px;accent-color:#e0bd72}.hmusic-wave-wrap{height:78px;border:1px solid #ffffff1a;border-radius:12px;background:#100b17;overflow:hidden;margin-top:8px}#hmusic-wave{display:block;width:100%;height:100%}',
'.hmusic-status{margin-top:10px;padding:10px 12px;border-radius:12px;background:#ffffff08;border:1px solid #ffffff1c;font-size:11px;line-height:1.8;color:#e9dced}.hmusic-status.ok{border-color:#58c78b66;color:#bcf0d0;background:#16432e55}.hmusic-status.warn{border-color:#e0bd7270;color:#f4dda6;background:#503b1c55}',
'.hmusic-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin-top:10px}.hmusic-metric{border:1px solid #ffffff19;background:#ffffff08;border-radius:11px;padding:8px;text-align:center}.hmusic-metric strong{display:block;font-size:15px;color:#f2d99f}.hmusic-metric small{font-size:9px;color:#cbbbd2}',
'.hmusic-book{max-width:1100px;margin:13px auto 0;border:1px solid #e0bd7255;border-radius:18px;background:linear-gradient(145deg,#2a1b36,#171020);overflow:hidden}.hmusic-book-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:13px 15px;border-bottom:1px solid #ffffff1b;flex-wrap:wrap}.hmusic-book-head h2{font-size:15px;color:#f3d99d;margin:0}.hmusic-book-head small{font-size:10px;color:#cbbbd2}',
'.hmusic-now{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:12px;padding:12px 15px;background:#100b1766;border-bottom:1px solid #ffffff19}.hmusic-now-label{font-size:10px;color:#cbbbd2}.hmusic-current-chord{font-size:clamp(24px,5vw,38px);font-weight:900;color:#f4d99f;direction:ltr;text-align:left;white-space:nowrap}.hmusic-current-section{font-size:12px;color:#fff4d4;margin-top:3px}',
'.hmusic-lines{display:grid;gap:0;padding:5px 12px 14px}.hmusic-line{padding:13px 12px;border-bottom:1px solid #ffffff13;border-radius:10px;transition:background .2s}.hmusic-line.active{background:#59436b88;outline:1px solid #e0bd72}.hmusic-line-chords{display:flex;gap:7px;flex-wrap:wrap;direction:ltr;justify-content:flex-start;min-height:24px;margin-bottom:5px}.hmusic-chord{display:inline-flex;align-items:center;justify-content:center;min-width:42px;padding:4px 9px;border-radius:8px;background:linear-gradient(135deg,#f0d99e,#bd9149);color:#25182f;font-weight:900;font-size:13px}.hmusic-line-text{font-size:15px;line-height:2;color:#fff8ec}.hmusic-line-time{font-size:9px;color:#bbaac6;margin-top:4px;direction:ltr;text-align:right}.hmusic-empty{padding:24px 15px;text-align:center;color:#d2c3da;font-size:12px;line-height:2}',
'.hmusic-meter{display:flex;gap:7px;align-items:center;flex-wrap:wrap;font-size:10px;color:#d6c7de}.hmusic-meter span{border:1px solid #ffffff1a;border-radius:30px;padding:5px 9px;background:#ffffff07}.hmusic-library{display:grid;gap:8px;margin-top:12px}.hmusic-library-item{display:flex;gap:8px;align-items:center;justify-content:space-between;padding:10px;border:1px solid #ffffff1c;border-radius:11px;background:#ffffff07}.hmusic-library-item strong{display:block;font-size:11px;color:#f2d99f}.hmusic-library-item small{font-size:9px;color:#cbbbd2}.hmusic-footer-note{max-width:1100px;margin:10px auto 0;color:#bfaec9;font-size:10px;line-height:1.9;padding:0 4px}',
'@media(max-width:760px){.hmusic-grid{grid-template-columns:1fr}.hmusic-head h1{font-size:15px}.hmusic-line-text{font-size:14px}.hmusic-scroll{padding:10px 10px 24px}}',
'@media(min-width:761px){.hmusic-scroll{padding-top:18px}.hmusic-card{padding:17px}}'
].join('');
const style = document.createElement('style'); style.id = 'hmusic-studio-style'; style.textContent = css; document.head.appendChild(style);

const html = [
'<section id="hmusic-overlay" hidden aria-label="استودیوی موسیقی هماهنگ">',
'<header class="hmusic-head"><div><h1>استودیوی موسیقی هماهنگ</h1><p>آکوردیاب هوشمند · گیتار کلاسیک · پاپ</p></div><button type="button" id="hmusic-close">بازگشت ‹</button></header>',
'<div class="hmusic-scroll"><div class="hmusic-grid">',
'<section class="hmusic-card"><h2>۱. انتخاب فایل موسیقی</h2><div class="hmusic-file"><input id="hmusic-file" type="file" accept="audio/*" aria-label="انتخاب فایل موسیقی"></div>',
'<div id="hmusic-file-name" class="hmusic-muted">هنوز فایلی انتخاب نشده است.</div><audio id="hmusic-audio" class="hmusic-audio" controls preload="metadata"></audio><div class="hmusic-wave-wrap"><canvas id="hmusic-wave"></canvas></div>',
'<div class="hmusic-fields"><label>سرعت پیشنهادی (BPM)<input id="hmusic-bpm" type="number" min="40" max="220" placeholder="تشخیص خودکار"></label><label>میزان موسیقی<select id="hmusic-rhythm"><option value="۴/۴">۴/۴</option><option value="۶/۸" selected>۶/۸</option><option value="۳/۴">۳/۴</option><option value="۲/۴">۲/۴</option></select></label></div>',
'<div class="hmusic-actions"><button class="hmusic-btn primary" id="hmusic-analyze" type="button" disabled>تحلیل کامل آهنگ</button><button class="hmusic-btn" id="hmusic-save" type="button" disabled>ذخیره دفتر آهنگ</button></div>',
'<div id="hmusic-status" class="hmusic-status" aria-live="polite">ابتدا فایل آهنگ را انتخاب کن. سپس متن و آکوردهای منبع مجاز را وارد کن.</div>',
'<div class="hmusic-metrics"><div class="hmusic-metric"><strong id="hmusic-duration">—</strong><small>مدت آهنگ</small></div><div class="hmusic-metric"><strong id="hmusic-tempo">—</strong><small>سرعت تخمینی</small></div><div class="hmusic-metric"><strong id="hmusic-bars">—</strong><small>تعداد میزان</small></div></div></section>',
'<section class="hmusic-card"><h2>۲. واردکردن متن و آکوردها</h2><p class="hmusic-muted">متنی را که خودت از لامینور کپی کرده‌ای اینجا بچسبان. هماهنگ منوها و موارد اضافی را کنار می‌گذارد و متن، خواننده، آهنگ، گام، ریتم و آکوردها را جدا می‌کند.</p>',
'<label class="hmusic-label">متن کپی‌شده از لامینور<textarea id="hmusic-source" class="hmusic-textarea" placeholder="با Ctrl+A و Ctrl+C متن صفحه آهنگ را کپی کن و اینجا بچسبان..."></textarea></label>',
'<div class="hmusic-actions"><button class="hmusic-btn primary" id="hmusic-parse" type="button">استخراج متن و آکورد</button><button class="hmusic-btn" id="hmusic-clear-source" type="button">پاک‌کردن</button></div>',
'<div class="hmusic-fields"><label>خواننده<input id="hmusic-artist" placeholder="نام خواننده"></label><label>نام آهنگ<input id="hmusic-title" placeholder="نام آهنگ"></label><label>گام<input id="hmusic-key" placeholder="مثلاً Bbm"></label><label>منبع آکورد<select id="hmusic-source-name"><option value="لامینور">لامینور</option><option value="ورودی شخصی">ورودی شخصی</option></select></label></div>',
'<div id="hmusic-parse-status" class="hmusic-status">پس از چسباندن متن، استخراج را اجرا کن.</div><div class="hmusic-actions"><button class="hmusic-btn" id="hmusic-library-toggle" type="button">دفتر آهنگ‌های ذخیره‌شده</button><button class="hmusic-btn" id="hmusic-export" type="button">خروجی اطلاعات</button></div><div id="hmusic-library" class="hmusic-library" hidden></div></section>',
'</div>',
'<section class="hmusic-book"><div class="hmusic-book-head"><div><h2 id="hmusic-book-title">دفتر آهنگ</h2><small id="hmusic-book-meta">متن و آکورد پس از پردازش اینجا نمایش داده می‌شوند.</small></div><div class="hmusic-meter"><span id="hmusic-book-key">گام: —</span><span id="hmusic-book-rhythm">ریتم: —</span></div></div>',
'<div class="hmusic-now"><div><div class="hmusic-now-label">بخش در حال پخش</div><div id="hmusic-section" class="hmusic-current-section">هنوز آهنگی تحلیل نشده است.</div></div><div id="hmusic-current-chord" class="hmusic-current-chord">—</div></div>',
'<div id="hmusic-lines" class="hmusic-lines"><div class="hmusic-empty">پس از واردکردن متن و تحلیل آهنگ، خطوط ترانه و آکوردهای همراهی در این قسمت نمایش داده می‌شوند.</div></div></section>',
'<p class="hmusic-footer-note">نسخه فعلی تحلیل پایه فایل صوتی، تخمین سرعت و ساخت شبکه میزان را انجام می‌دهد و آکوردهای واردشده را در تمام آهنگ، از مقدمه تا پایان، نمایش می‌دهد. زمان خطوط ترانه در این نسخه تخمینی است؛ همگام‌سازی دقیق واژه‌به‌واژه و تشخیص قطعی آکورد از صدای چندسازه‌ای به موتور تخصصی تشخیص گفتار و هارمونی نیاز دارد. اتصال خودکار به لامینور نیز فقط پس از مجوز و دسترسی رسمی فعال خواهد شد.</p>',
'</div></section>'
].join('');
document.body.insertAdjacentHTML('beforeend', html);

const overlay = $('hmusic-overlay'), audio = $('hmusic-audio'), canvas = $('hmusic-wave'), linesBox = $('hmusic-lines');
function status(msg, kind) { const e=$('hmusic-status'); e.className='hmusic-status'+(kind?' '+kind:''); e.textContent=msg; }
function parseStatus(msg, kind) { const e=$('hmusic-parse-status'); e.className='hmusic-status'+(kind?' '+kind:''); e.textContent=msg; }
function time(sec) { if(!Number.isFinite(sec)||sec<0)return '00:00'; const n=Math.floor(sec); return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0'); }
function chordOK(s) { return /^[A-G](?:#|b|♯|♭)?(?:m7b5|maj7|m7|sus2|sus4|add9|maj|min|dim|aug|m|7|°|ø)?(?:\/[A-G](?:#|b|♯|♭)?)?$/i.test(s); }
function chordTokens(line) { return (String(line).match(/[A-G](?:#|b|♯|♭)?(?:m7b5|maj7|m7|sus2|sus4|add9|maj|min|dim|aug|m|7|°|ø)?(?:\/[A-G](?:#|b|♯|♭)?)?/g)||[]).filter(chordOK); }
function chordOnly(line) { const clean=line.replace(/[|｜·•,؛;()[\]{}]/g,' ').trim(); if(!clean||clean.length>100)return false; const a=clean.split(/\s+/); return a.length<=12&&a.every(chordOK); }
function meta(raw, regexes) { for(const line of raw.split(/\r?\n/)){for(const re of regexes){const m=line.match(re);if(m&&m[1])return m[1].trim().replace(/[|｜].*$/,'');}} return ''; }
function parseSource(rawText) {
  const raw=String(rawText||'').replace(/\u00a0/g,' ');
  const artist=meta(raw,[/^(?:خواننده|هنرمند|نام خواننده|artist)\s*[:：\-]\s*(.+)$/i]);
  const title=meta(raw,[/^(?:آهنگ|نام آهنگ|عنوان آهنگ|ترانه|song)\s*[:：\-]\s*(.+)$/i]);
  const key=meta(raw,[/^(?:گام|گام آهنگ|key)\s*[:：\-]\s*(.+)$/i]);
  const rhythm=meta(raw,[/^(?:ریتم|وزن|میزان|rhythm|time signature)\s*[:：\-]\s*(.+)$/i]);
  const noise=/(ورود|ثبت.?نام|عضویت|تبلیغات|تبلیغ|دانلود اپلیکیشن|درباره ما|تماس با ما|قوانین و مقررات|حریم خصوصی|صفحه اصلی|جست.?وجو|اشتراک.?گذاری|کپی لینک|آهنگ بعدی|آهنگ قبلی|پیشنهاد آهنگ|دیدگاه|نظرات کاربران|فوتر|footer|navigation)/i;
  const rows=[], all=[]; let pending=[];
  for(const original of raw.split(/\r?\n/)) {
    const line=original.replace(/\s+/g,' ').trim();
    if(!line||line.length<2)continue;
    if(/^(?:خواننده|هنرمند|نام خواننده|آهنگ|نام آهنگ|عنوان آهنگ|ترانه|گام|گام آهنگ|ریتم|وزن|میزان|key|artist|song)\s*[:：\-]/i.test(line))continue;
    if(noise.test(line)&&line.length<90)continue;
    if(/^(?:لامینور|laminor|آکورد گیتار|آکورد آهنگ|آکوردهای آهنگ)/i.test(line)&&line.length<90)continue;
    if(chordOnly(line)){pending=line.split(/\s+/).filter(chordOK);pending.forEach(c=>{if(!all.includes(c))all.push(c);});continue;}
    const inline=chordTokens(line);
    let lyric=line;
    if(inline.length)lyric=line.replace(/[A-G](?:#|b|♯|♭)?(?:m7b5|maj7|m7|sus2|sus4|add9|maj|min|dim|aug|m|7|°|ø)?(?:\/[A-G](?:#|b|♯|♭)?)?/g,' ').replace(/[|｜]+/g,' ').replace(/\s+/g,' ').trim();
    if(lyric.length<2||/^(?:verse|chorus|bridge|intro|outro|بند|ترجیع.?بند|مقدمه|پایان)$/i.test(lyric))continue;
    const chords=pending.length?pending.slice():inline.slice(); pending=[];
    chords.forEach(c=>{if(!all.includes(c))all.push(c);});
    rows.push({text:lyric||line,chords});
  }
  const unique=[]; rows.forEach(r=>r.chords.forEach(c=>{if(!unique.includes(c))unique.push(c);}));
  return {artist,title,key,rhythm,rows,chords:unique.length?unique:all};
}
function drawWave(env) {
  const ctx=canvas.getContext('2d'), rect=canvas.getBoundingClientRect(), dpr=window.devicePixelRatio||1;
  const w=Math.max(300,Math.floor(rect.width*dpr)),h=Math.max(70,Math.floor(rect.height*dpr));
  canvas.width=w; canvas.height=h; ctx.clearRect(0,0,w,h); ctx.strokeStyle='rgba(224,189,114,.85)'; ctx.lineWidth=1.5*dpr; ctx.beginPath();
  if(!env.length){ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);ctx.stroke();return;}
  const mid=h/2,step=Math.max(1,Math.floor(env.length/w));
  for(let x=0;x<w;x++){const v=env[Math.min(env.length-1,x*step)]||0,amp=Math.min(mid-4,v*mid*2.8);ctx.moveTo(x,mid-amp);ctx.lineTo(x,mid+amp);}
  ctx.stroke();
}
function tempoEstimate(env, step) {
  if(!env||env.length<100)return 0;
  const flux=new Float32Array(env.length);let mean=0;
  for(let i=1;i<env.length;i++){flux[i]=Math.max(0,env[i]-env[i-1]);mean+=flux[i];}
  mean/=env.length;for(let i=0;i<flux.length;i++)flux[i]-=mean;
  let bestLag=0,best=-Infinity;
  const min=Math.max(2,Math.floor((60/190)/step)),max=Math.min(Math.floor((60/55)/step),Math.floor(flux.length/3));
  for(let lag=min;lag<=max;lag++){let score=0;for(let i=lag;i<flux.length;i+=2)score+=flux[i]*flux[i-lag];if(score>best){best=score;bestLag=lag;}}
  if(!bestLag||best<=0)return 0;
  let bpm=60/(bestLag*step);while(bpm<70)bpm*=2;while(bpm>180)bpm/=2;return Math.round(bpm);
}
async function decodeAudio(file) {
  const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)throw new Error('تحلیل صوت در این مرورگر در دسترس نیست.');
  const ctx=new Ctx();
  try{
    const buffer=await ctx.decodeAudioData((await file.arrayBuffer()).slice(0)), channel=buffer.getChannelData(0), size=2048, step=size/buffer.sampleRate, env=[];
    for(let i=0;i<channel.length;i+=size){let sum=0,count=Math.min(size,channel.length-i);for(let j=0;j<count;j+=4)sum+=channel[i+j]*channel[i+j];env.push(Math.sqrt(sum/Math.max(1,Math.ceil(count/4))));}
    const bpm=tempoEstimate(env,step);let peak=0;env.forEach(v=>{if(v>peak)peak=v;});const threshold=Math.max(.007,peak*.12);let first=0;
    for(let i=0;i<env.length;i++){if(env[i]>threshold){first=i*step;break;}}
    return {buffer,duration:buffer.duration,envelope:env,bpm,first};
  } finally {try{await ctx.close();}catch(_){}}
}
function beatsPerBar(r) { const v=String(r||'').replace(/\s/g,'');if(v.includes('۶/۸')||v.includes('6/8'))return 6;if(v.includes('۳/۴')||v.includes('3/4'))return 3;if(v.includes('۲/۴')||v.includes('2/4'))return 2;return 4; }
function chordList() { const out=[];state.lyrics.forEach(r=>r.chords.forEach(c=>{if(!out.includes(c))out.push(c);}));if(!out.length)state.chords.forEach(c=>{if(!out.includes(c))out.push(c);});return out; }
function makeTimeline(duration,bpm,first) {
  const beat=60/Math.max(55,Math.min(190,bpm||96)),bar=beat*beatsPerBar(state.rhythm),bars=Math.max(1,Math.ceil(duration/bar)),chords=chordList(),events=[];
  for(let i=0;i<bars;i++)events.push({time:i*bar,end:Math.min(duration,(i+1)*bar),chord:chords.length?chords[i%chords.length]:'—',confidence:'low'});
  const lines=state.lyrics.slice(),start=Math.max(0,Math.min(first||0,duration*.22)),finish=Math.max(start+1,duration*.88);
  const weights=lines.map(r=>Math.max(1,r.text.replace(/\s/g,'').length)),total=weights.reduce((a,b)=>a+b,0)||1;let cursor=start;
  state.timeline=lines.map((r,i)=>{const span=(finish-start)*weights[i]/total;const x={...r,start:cursor,end:Math.min(finish,cursor+span),confidence:'estimated'};cursor+=span;return x;});
  state.events=events;state.verified=false;return {bars,bar};
}
function renderParsed() {
  $('hmusic-artist').value=state.artist;$('hmusic-title').value=state.title;$('hmusic-key').value=state.key;
  $('hmusic-book-title').textContent=state.title||'دفتر آهنگ';
  $('hmusic-book-meta').textContent=(state.artist||'خواننده مشخص نشده')+' · '+state.source+' · '+state.lyrics.length+' خط متن · '+state.chords.length+' آکورد';
  $('hmusic-book-key').textContent='گام: '+(state.key||'نامشخص');$('hmusic-book-rhythm').textContent='ریتم: '+(state.rhythm||'نامشخص');
  if(!state.lyrics.length){linesBox.innerHTML='<div class="hmusic-empty">متن قابل استفاده‌ای پیدا نشد. متن را دوباره کپی کن یا خطوط ترانه را در ورودی مرتب کن.</div>';return;}
  linesBox.innerHTML=state.lyrics.map((r,i)=>'<article class="hmusic-line" data-hmusic-line="'+i+'"><div class="hmusic-line-chords">'+r.chords.map(c=>'<span class="hmusic-chord">'+esc(c)+'</span>').join('')+'</div><div class="hmusic-line-text">'+esc(r.text)+'</div><div class="hmusic-line-time" data-hmusic-time="'+i+'">زمان‌بندی پس از تحلیل</div></article>').join('');
}
function renderTimes() {
  linesBox.querySelectorAll('[data-hmusic-line]').forEach((node,i)=>{const t=state.timeline[i],box=node.querySelector('[data-hmusic-time]');if(box&&t)box.textContent=time(t.start)+' — '+time(t.end)+(state.verified?'':' · تخمینی');});
}
function clearActive(){linesBox.querySelectorAll('.hmusic-line.active').forEach(e=>e.classList.remove('active'));}
function updateDisplay(force) {
  if(!state.timeline.length&&!state.events.length)return;
  const t=audio.currentTime||0, chord=state.events.find(e=>t>=e.time&&t<e.end)||state.events[state.events.length-1];
  $('hmusic-current-chord').textContent=chord?chord.chord:'—';
  const idx=state.timeline.findIndex(r=>t>=r.start&&t<r.end);
  $('hmusic-section').textContent=idx<0?(t<(state.timeline[0]?.start||0)?'مقدمه بی‌کلام · آکورد همراهی':'بخش بی‌کلام یا فاصله بین خطوط · آکورد همراهی'):'خط '+(idx+1)+' از '+state.timeline.length+' · متن و آکورد';
  if(idx!==state.active||force){clearActive();state.active=idx;if(idx>=0){const node=linesBox.querySelector('[data-hmusic-line="'+idx+'"]');if(node){node.classList.add('active');if(force||!audio.paused)node.scrollIntoView({block:'nearest',behavior:'smooth'});}}}
}
async function runAnalysis() {
  if(!state.file||!state.duration){status('ابتدا یک فایل موسیقی انتخاب کن.','warn');return;}
  if(!state.lyrics.length&&!state.chords.length){status('ابتدا متن و آکوردهای آهنگ را وارد کن.','warn');return;}
  const btn=$('hmusic-analyze');btn.disabled=true;btn.textContent='در حال تحلیل کل آهنگ…';status('در حال بررسی سیگنال صوتی، سرعت، ضرب‌ها و ساخت جدول زمان‌بندی…');
  try{
    const entered=Number($('hmusic-bpm').value),bpm=entered>=40&&entered<=220?entered:(state.bpm||96);
    state.rhythm=$('hmusic-rhythm').value;state.key=$('hmusic-key').value.trim()||state.key;state.artist=$('hmusic-artist').value.trim()||state.artist;state.title=$('hmusic-title').value.trim()||state.title;
    const rough=makeTimeline(state.duration,bpm,state.firstActive||0);
    let result=null;const engine=window.HamahangMusicAnalysisEngine;
    if(engine&&typeof engine.analyzeTrack==='function')result=await engine.analyzeTrack({file:state.file,duration:state.duration,bpm,rhythm:state.rhythm,artist:state.artist,title:state.title,key:state.key,lyrics:state.lyrics,chords:state.chords,source:state.source});
    if(result&&result.verified===true){
      if(Array.isArray(result.lyrics))state.timeline=result.lyrics;if(Array.isArray(result.chordEvents))state.events=result.chordEvents;if(Number(result.bpm)>0)state.bpm=Number(result.bpm);
      state.verified=true;status('متن و آکورد با موسیقی هماهنگ شد. زمان‌بندی توسط موتور تحلیل تخصصی تأیید شده است.','ok');
    } else {state.bpm=bpm;status('تحلیل پایه کامل شد و آکوردهای واردشده برای تمام آهنگ، از مقدمه تا پایان، روی میزان‌ها قرار گرفتند. زمان خطوط ترانه در این نسخه تخمینی است؛ برای همگام‌سازی دقیق کلمات باید موتور تشخیص گفتار و هم‌ترازی فارسی متصل شود.','warn');}
    $('hmusic-tempo').textContent=state.bpm+' BPM';$('hmusic-bars').textContent=String(rough.bars);
    $('hmusic-book-title').textContent=state.title||'دفتر آهنگ';$('hmusic-book-meta').textContent=(state.artist||'خواننده مشخص نشده')+' · '+time(state.duration)+' · '+state.lyrics.length+' خط';
    $('hmusic-book-key').textContent='گام: '+(state.key||'نامشخص');$('hmusic-book-rhythm').textContent='ریتم: '+state.rhythm;
    renderTimes();updateDisplay(true);$('hmusic-save').disabled=false;
  } catch(err) {status('تحلیل ناموفق بود: '+(err&&err.message?err.message:'خطای ناشناخته'),'warn');}
  finally {btn.disabled=false;btn.textContent='تحلیل کامل آهنگ';}
}
function openStudio(){overlay.hidden=false;document.body.style.overflow='hidden';window.history.pushState({screen:'music-studio'},'');if(state.lyrics.length)renderParsed();}
function closeStudio(){overlay.hidden=true;document.body.style.overflow='';try{audio.pause();}catch(_){}if(state.url){URL.revokeObjectURL(state.url);state.url='';}}
function importText() {
  state.raw=$('hmusic-source').value;const p=parseSource(state.raw);
  state.artist=p.artist||state.artist;state.title=p.title||state.title;state.key=p.key||state.key;
  if(p.rhythm)state.rhythm=(p.rhythm.includes('۶')||p.rhythm.includes('6'))?'۶/۸':(p.rhythm.includes('۳')||p.rhythm.includes('3'))?'۳/۴':(p.rhythm.includes('۲')||p.rhythm.includes('2'))?'۲/۴':'۴/۴';
  state.lyrics=p.rows;state.chords=p.chords;state.source=$('hmusic-source-name').value;$('hmusic-rhythm').value=state.rhythm;
  renderParsed();parseStatus('استخراج انجام شد: '+state.lyrics.length+' خط متن و '+state.chords.length+' آکورد شناسایی شد. نتیجه را بازبینی کن.',state.lyrics.length||state.chords.length?'ok':'warn');
  $('hmusic-analyze').disabled=!(state.file&&(state.lyrics.length||state.chords.length));
}
async function selectFile(file) {
  if(!file)return;
  if(!file.type.startsWith('audio/')&&!/\.(mp3|wav|m4a|aac|ogg|flac|opus)$/i.test(file.name)){status('این فایل صوتی شناخته نشد. یک فایل صوتی سازگار انتخاب کن.','warn');return;}
  if(file.size>120*1024*1024){status('حجم فایل بیشتر از ۱۲۰ مگابایت است؛ برای تحلیل روی گوشی فایل کوچک‌تری انتخاب کن.','warn');return;}
  if(state.url)URL.revokeObjectURL(state.url);state.file=file;state.url=URL.createObjectURL(file);audio.src=state.url;
  $('hmusic-file-name').textContent=file.name+' · '+(file.size/(1024*1024)).toFixed(1)+' MB';status('فایل انتخاب شد. در حال خواندن مدت و تحلیل سیگنال صوتی…');
  try{
    const a=await decodeAudio(file);state.buffer=a.buffer;state.duration=a.duration;state.envelope=a.envelope;state.bpm=a.bpm;state.firstActive=a.first;
    $('hmusic-duration').textContent=time(state.duration);$('hmusic-tempo').textContent=state.bpm?state.bpm+' BPM':'نامشخص';$('hmusic-bars').textContent='—';$('hmusic-bpm').value=state.bpm||'';drawWave(state.envelope);
    status('فایل صوتی خوانده شد. حالا متن و آکوردها را وارد کن و تحلیل کامل را بزن.','ok');$('hmusic-analyze').disabled=!(state.lyrics.length||state.chords.length);
  }catch(err){state.duration=0;status('فایل انتخاب شد، اما تحلیل سیگنال ممکن نشد: '+(err.message||''),'warn');$('hmusic-analyze').disabled=true;}
}
function openDB() {
  if(!('indexedDB' in window))return Promise.reject(new Error('IndexedDB unavailable'));
  if(dbPromise)return dbPromise;
  dbPromise=new Promise((resolve,reject)=>{const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE,{keyPath:'id'});};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  return dbPromise;
}
async function saveSong() {
  if(!state.title&&!state.artist){status('ابتدا نام آهنگ یا خواننده را وارد کن.','warn');return;}
  const r={id:'song-'+Date.now(),artist:state.artist,title:state.title,key:state.key,rhythm:state.rhythm,bpm:state.bpm,raw:state.raw,lyrics:state.lyrics,chords:state.chords,timeline:state.timeline,events:state.events,verified:state.verified,createdAt:new Date().toISOString(),audioBlob:state.file||null,fileName:state.file?state.file.name:''};
  try{const db=await openDB();await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(r);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});status('دفتر آهنگ و فایل صوتی در حافظه محلی دستگاه ذخیره شد.','ok');}
  catch(_){const list=JSON.parse(localStorage.getItem('hamahang_music_metadata_v1')||'[]');list.unshift({...r,audioBlob:null});localStorage.setItem('hamahang_music_metadata_v1',JSON.stringify(list.slice(0,30)));status('اطلاعات دفتر آهنگ ذخیره شد؛ این مرورگر امکان ذخیره فایل صوتی در کتابخانه محلی را نداد.','warn');}
}
async function listSongs() {
  const box=$('hmusic-library');box.hidden=!box.hidden;if(box.hidden)return;let records=[];
  try{const db=await openDB();records=await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readonly'),req=tx.objectStore(STORE).getAll();req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error);});}
  catch(_){records=JSON.parse(localStorage.getItem('hamahang_music_metadata_v1')||'[]');}
  records.sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
  box.innerHTML=records.length?records.map(x=>'<div class="hmusic-library-item"><div><strong>'+esc(x.title||'بدون عنوان')+'</strong><small>'+esc(x.artist||'خواننده نامشخص')+' · '+esc(x.key||'گام نامشخص')+'</small></div><div class="hmusic-actions"><button class="hmusic-btn" type="button" data-hmusic-load="'+esc(x.id)+'">بازکردن</button><button class="hmusic-btn" type="button" data-hmusic-delete="'+esc(x.id)+'">حذف</button></div></div>').join(''):'<div class="hmusic-empty">هنوز آهنگی ذخیره نشده است.</div>';
}
async function loadSong(id) {
  let r=null;try{const db=await openDB();r=await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readonly'),req=tx.objectStore(STORE).get(id);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);});}
  catch(_){r=JSON.parse(localStorage.getItem('hamahang_music_metadata_v1')||'[]').find(x=>x.id===id);}
  if(!r)return;
  state.artist=r.artist||'';state.title=r.title||'';state.key=r.key||'';state.rhythm=r.rhythm||'۴/۴';state.bpm=r.bpm||0;state.raw=r.raw||'';state.lyrics=r.lyrics||[];state.chords=r.chords||[];state.timeline=r.timeline||[];state.events=r.events||[];state.verified=!!r.verified;
  $('hmusic-source').value=state.raw;$('hmusic-rhythm').value=state.rhythm;renderParsed();renderTimes();$('hmusic-library').hidden=true;
  if(r.audioBlob)await selectFile(r.audioBlob);else status('دفتر آهنگ باز شد؛ فایل صوتی قبلی ذخیره نشده بود و باید دوباره انتخاب شود.','warn');
  $('hmusic-analyze').disabled=!(state.file&&(state.lyrics.length||state.chords.length));
}
async function deleteSong(id) {
  try{const db=await openDB();await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}
  catch(_){const a=JSON.parse(localStorage.getItem('hamahang_music_metadata_v1')||'[]').filter(x=>x.id!==id);localStorage.setItem('hamahang_music_metadata_v1',JSON.stringify(a));}
  await listSongs();$('hmusic-library').hidden=false;
}
function exportSong() {
  const obj={format:'HAMAHANG_SONGBOOK_V1',artist:state.artist,title:state.title,key:state.key,rhythm:state.rhythm,bpm:state.bpm,source:state.source,raw:state.raw,lyrics:state.lyrics,chords:state.chords,timeline:state.timeline,events:state.events,verified:state.verified};
  const blob=new Blob([JSON.stringify(obj,null,2)],{type:'application/json;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='hamahang-songbook.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
}

$('hmusic-close').addEventListener('click',closeStudio);
$('hmusic-file').addEventListener('change',e=>selectFile(e.target.files&&e.target.files[0]));
$('hmusic-parse').addEventListener('click',importText);
$('hmusic-clear-source').addEventListener('click',()=>{$('hmusic-source').value='';state.raw='';state.lyrics=[];state.chords=[];state.timeline=[];renderParsed();parseStatus('متن ورودی پاک شد.');});
$('hmusic-analyze').addEventListener('click',runAnalysis);
$('hmusic-save').addEventListener('click',saveSong);
$('hmusic-library-toggle').addEventListener('click',listSongs);
$('hmusic-export').addEventListener('click',exportSong);
$('hmusic-rhythm').addEventListener('change',e=>state.rhythm=e.target.value);
$('hmusic-source-name').addEventListener('change',e=>state.source=e.target.value);
$('hmusic-artist').addEventListener('change',e=>state.artist=e.target.value.trim());
$('hmusic-title').addEventListener('change',e=>state.title=e.target.value.trim());
$('hmusic-key').addEventListener('change',e=>state.key=e.target.value.trim());
audio.addEventListener('timeupdate',()=>updateDisplay(false));
audio.addEventListener('play',()=>{cancelAnimationFrame(raf);const tick=()=>{updateDisplay(false);if(!audio.paused)raf=requestAnimationFrame(tick);};tick();});
audio.addEventListener('pause',()=>cancelAnimationFrame(raf));
audio.addEventListener('seeked',()=>updateDisplay(true));
audio.addEventListener('loadedmetadata',()=>{if(!state.duration&&Number.isFinite(audio.duration))state.duration=audio.duration;});
window.addEventListener('resize',()=>{if(state.envelope.length)drawWave(state.envelope);});

function addStudioButton() {
  const t=$('featureTitle'),b=$('featureBody');if(!t||!b||!b.children.length)return;
  if(!/(موسیقی|آموزش موسیقی|کنسرت|رویدادهای هنری)/.test(t.textContent||''))return;
  if(b.querySelector('[data-open-music-studio]'))return;
  const button=document.createElement('button');button.type='button';button.className='feature-primary';
  button.style.cssText='width:100%;margin:0 0 12px;padding:15px;font-size:14px';
  button.textContent='🎸 ورود به استودیوی موسیقی و آکوردیاب هوشمند';button.setAttribute('data-open-music-studio','1');b.prepend(button);
}
const featureBody=$('featureBody'),featureTitle=$('featureTitle');
if(featureBody)new MutationObserver(addStudioButton).observe(featureBody,{childList:true,subtree:true});
if(featureTitle)new MutationObserver(addStudioButton).observe(featureTitle,{childList:true,characterData:true,subtree:true});
document.addEventListener('click',e=>{
  if(e.target.closest('[data-open-music-studio]')){e.preventDefault();openStudio();}
  const load=e.target.closest('[data-hmusic-load]');if(load)loadSong(load.getAttribute('data-hmusic-load'));
  const del=e.target.closest('[data-hmusic-delete]');if(del)deleteSong(del.getAttribute('data-hmusic-delete'));
});
const oldBack=window.hamahangHandleBack;
window.hamahangHandleBack=function(){if(!overlay.hidden){closeStudio();return true;}return typeof oldBack==='function'?oldBack():false;};
window.hamahangOpenMusicStudio=openStudio;
drawWave([]);
})();