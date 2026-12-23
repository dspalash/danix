'use strict';
const $ = (s,root=document)=>root.querySelector(s);
const $$ = (s,root=document)=>Array.from(root.querySelectorAll(s));
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const header=$('header'), hero=$('.hero'), dialog=$('dialog'), screenArea=$('.screen');
const icon = id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const pad=n=>String(n).padStart(2,'0');
function menu(state) {
  header.classList.toggle('open',state);
  $('.menu').setAttribute('aria-expanded',String(state));
}
$('.menu').onclick=()=>menu(!header.classList.contains('open'));
document.addEventListener('click',e=>{if(!e.target.closest('.menu')) menu(false)});
function swipe(el,callback){
  let point;
  el.addEventListener('touchstart',e=>{point=e.touches.length===1?e.touches[0]:null},{passive:true});
  el.addEventListener('touchend',e=>{
    if(!point)return;
    const {clientX,clientY}=e.changedTouches[0], dx=clientX-point.clientX;
    if(Math.abs(dx)>48&&Math.abs(dx)>1.6*Math.abs(clientY-point.clientY))callback(dx<0?1:-1);
    point=null;
  },{passive:true});
}
const assetBase=location.pathname.endsWith('/DANIX-mobile.html')?'DANIX/assets/':'assets/';
const feature=$('#feature');
const startFilm=$('.startFilm');
const conn=navigator.connection;
function filmSrc(){
  const lite=matchMedia('(max-width: 800px)').matches||conn?.saveData||(location.protocol!=='file:'&&conn?.downlink>0&&conn.downlink<6);
  return assetBase+(lite?'reel-mobile.mp4':'film.mp4');
}
function startFeature(){
  stopClip();
  if(!feature.hasAttribute('src'))feature.src=filmSrc();
  feature.hidden=false;
  startFilm.hidden=true;
  feature.currentTime=0;
  feature.play().catch(e=>{
    if(e.name==='NotAllowedError'){feature.hidden=true;startFilm.hidden=false;startFilm.focus({preventScroll:true})}
  });
}
startFilm.onclick=()=>{cancelTrip();startFeature()};
feature.onplay=()=>{stopClip();syncFilm()};
feature.onended=()=>{feature.hidden=true;startFilm.hidden=false};
feature.onpause=()=>syncFilm();
new IntersectionObserver(([entry])=>{if(!entry.isIntersecting&&!document.fullscreenElement)feature.pause()}).observe($(".cinema"));
const stage=$('.stage'),trailer=$('#trailer'),toggle=$('.toggle'),gallery=$('.gallery');
const chapterBtns=$$('.chapters button');
const buffers=[trailer,trailer.cloneNode(false)];
buffers[1].removeAttribute('id');
for(const video of buffers){video.className='backdrop';video.muted=true}
trailer.after(buffers[1]);
let active=null,current=-1,list=[],chapter=-1,visible=null,pending=null,raf=0;
let introEnd=0,reduced=motion.matches;
let onScreen=false,paused=motion.matches||!!conn?.saveData||(location.protocol!=='file:'&&['slow-2g','2g','3g'].includes(conn?.effectiveType));
let x=0,y=0,tx=0,ty=0;
function ui(){
  toggle.innerHTML=paused?icon('play'):'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6zm8 0h4v16h-4z"/></svg>';
  toggle.setAttribute('aria-label',paused?'Запустить фон':'Приостановить фон');
}
function animating(){return feature.paused&&onScreen&&!paused&&!dialog.open&&!document.hidden}
function failClip(video){
  if(video!==pending&&video!==visible)return;
  if(video===pending)pending=null;
  paused=true;ui();syncFilm();
}
function startClip(video){
  video.play().catch(e=>{if(e.name!=='AbortError'&&animating())failClip(video)});
}
function syncFilm(){
  const play=animating();
  stage.classList.toggle('paused',!play);
  if(!play){buffers.forEach(v=>v.pause());cancelAnimationFrame(raf);raf=0;return}
  if(chapter<0&&!trailer.hasAttribute('src')){
    trailer.preload='auto';
    trailer.src=assetBase+chapterBtns[0].dataset.scene+'.mp4';
  }
  if(!raf)raf=requestAnimationFrame(run);
  const video=pending||visible;
  if(video?.paused&&!video.ended)startClip(video);
}
function setChapter(i){
  const video=visible===buffers[0]?buffers[1]:buffers[0];
  pending=video;
  chapter=i;
  chapterBtns.forEach((b,j)=>{
    b.style.setProperty('--p',j<i?1:0);
    b.setAttribute('aria-pressed',String(i===j));
  });
  const scene=chapterBtns[i].dataset.scene;
  const src=assetBase+scene+'.mp4';
  if(video.getAttribute('src')!==src||video.error)video.src=src;
  else if(video.currentTime>0)video.currentTime=0;
  video.playbackRate=scene==='social' ? .72 : scene==='part2' ? 1 : .9;
  video.onerror=()=>failClip(video);
  video.onplaying=()=>{
    if(pending!==video)return;
    if(visible){
      visible.pause();
      visible.classList.remove('show');
      visible.removeAttribute('id');
    }
    visible=video;pending=null;
    video.id='trailer';
    video.classList.add('show');
    stage.classList.add('live');
  };
  if(animating())startClip(video);
}
function run(now){
  if(reduced!==motion.matches)syncPreference();
  if(!animating()){raf=0;return}
  if(!pending){
    if(!visible){
      if(!introEnd)introEnd=now+1000;
      if(now>=introEnd)setChapter(0);
    }else if(visible.ended||visible.duration-visible.currentTime<.075){
      setChapter((chapter+1)%chapterBtns.length);
    }else if(visible.duration){
      chapterBtns[chapter].style.setProperty('--p',visible.currentTime/visible.duration);
    }
  }
  if(!motion.matches&&(Math.abs(tx-x)>.02||Math.abs(ty-y)>.02)){
    x+=(tx-x)*.075;y+=(ty-y)*.075;
    stage.style.setProperty('--mx',x+'px');stage.style.setProperty('--my',y+'px');
    stage.style.setProperty('--yaw',x*.064+'deg');
    stage.style.setProperty('--pitch',-y*.065+'deg');
  }
  raf=requestAnimationFrame(run);
}
chapterBtns.forEach((b,i)=>{
  b.setAttribute('aria-label','Фон «'+$('span',b).textContent+'»');
  b.onclick=()=>{
    cancelTrip();feature.pause();stopClip();paused=false;ui();
    setChapter(i);syncFilm();
  };
});
toggle.onclick=()=>{
  paused=!paused;ui();
  if(!paused&&(!visible||visible.error)&&!pending)setChapter(Math.max(chapter,0));
  syncFilm();
};
function syncPreference(){
  if(reduced===motion.matches)return;
  reduced=motion.matches;
  if(reduced){
    x=y=tx=ty=0;
    for(const prop of ['--mx','--my','--yaw','--pitch','--scroll'])stage.style.removeProperty(prop);
  }
  paused=reduced;ui();syncFilm();
}
motion.addEventListener('change',syncPreference);
new IntersectionObserver(([e])=>{onScreen=e.isIntersecting;syncFilm()}).observe(hero);
document.addEventListener('visibilitychange',syncFilm);
hero.onpointermove=e=>{
  if(e.pointerType==='mouse'){tx=(.5-e.clientX/innerWidth)*72;ty=(.5-e.clientY/innerHeight)*52}
};
hero.onpointerleave=()=>{tx=ty=0};
for(let i=0;i<68;i++){
  const p=document.createElement('i'),sz=.8+Math.random()*2.3;
  p.style.cssText='width:'+sz+'px;height:'+sz+'px;top:'+Math.random()*100+'%;left:'+Math.random()*99+'%;animation-delay:-'+Math.random()*16+'s;animation-duration:'+(4.5+Math.random()*7)+'s';
  $('.sparks').append(p);
}

const links=$$('nav a'),sections=links.map(a=>$(a.getAttribute('href')));
function scrollEffects(){
  header.classList.toggle('scrolled',scrollY>90);
  if(scrollY<hero.offsetHeight&&!motion.matches)stage.style.setProperty('--scroll',scrollY*.3+'px');
  let index=sections.findLastIndex(el=>el.getBoundingClientRect().top<innerHeight*.42);
  if(innerHeight+scrollY>=document.body.scrollHeight-5)index=sections.length-1;
  links.forEach((a,j)=>{
    a.classList.toggle('current',index===j);
    if(index===j)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
  });
  $('.quick').classList.toggle('current',index===0);
}
addEventListener('scroll',scrollEffects,{passive:true});
addEventListener('resize',scrollEffects);
ui();scrollEffects();
const dateText=w=>w.date?new Intl.DateTimeFormat('ru',{month:'long',year:'numeric'}).format(new Date(w.date+'-12')).replace(/\s*г\.$/,''):'';
function stopClip(){if(active){active.pause();active=null}}

const lazyMedia=new IntersectionObserver(entries=>{
 for(const e of entries)if(e.isIntersecting){
   const img=e.target;img.src=img.dataset.src;lazyMedia.unobserve(img);
 }
},{rootMargin:'320px 0px'});
const watcher=new IntersectionObserver(events=>{
  for(const e of events)if(!e.isIntersecting&&e.target===active){stopClip();syncFilm()}
});
function renderCard(w,i){
  const tile=document.createElement('div');
  tile.className='tile';
  tile.dataset.work=w.id;
  tile.style.setProperty('--ratio',w.w+'/'+w.h);
  const preview=assetBase+w.id+(w.cat<=2?'.jpg':'.webp');
  const btn=document.createElement('button');
  btn.className='frame';
  btn.setAttribute('aria-label',(w.cat<=2?'Воспроизвести видео ':'Открыть изображение ')+w.note);
  const img=new Image();
  img.alt=w.note;img.loading='lazy';img.decoding='async';img.dataset.src=w.cat===3?assetBase+'small/'+w.id+'.webp':preview;lazyMedia.observe(img);
  btn.append(img);
  if(w.cat<=2){
    btn.insertAdjacentHTML('beforeend','<span class="watch">'+icon('play')+'</span>');
    btn.onclick=()=>{
      const wrap=document.createElement('div');
      wrap.className='frame';
      const clip=document.createElement('video');
      clip.src=assetBase+w.id+'.mp4';
      clip.playsInline=true;clip.controls=true;clip.poster=preview;
      clip.setAttribute('aria-label','Видео '+(i+1));
      clip.onplay=()=>{
        feature.pause();if(active!==clip)stopClip();
        
        active=clip;
      };
      clip.onpause=()=>{if(active===clip)active=null};
      clip.onended=()=>{watcher.unobserve(clip);wrap.replaceWith(btn);syncFilm()};
      clip.onerror=()=>{
        watcher.unobserve(clip);
        const retry=document.createElement('button');
        retry.className='retry';retry.textContent='Повторить';
        retry.onclick=()=>{wrap.replaceWith(btn);btn.click()};
        wrap.replaceChildren(retry);
      };
      wrap.append(clip);btn.replaceWith(wrap);watcher.observe(clip);
      clip.play().catch(()=>{});
    };
  }else btn.onclick=()=>showPicture(i);
  const stamp=document.createElement('time');
  stamp.className='stamp';stamp.textContent=dateText(w);
  if(w.date)stamp.dateTime=w.date;
  const line=document.createElement('div');
  line.className='cardline';
  const note=document.createElement('span');
  note.textContent=w.note;
  line.append(note,stamp);
  tile.append(btn,line);
  return tile;
}
const categories=['AI-креатор','Моушн','Постеры','Обложки'];
const filterOrder=[2,3,0,1];
const limits=[6,6,12,8], increments=[6,7,12,8];
function nextCount(){
  const left=list.length-shown;
  return left<=increments[cat]+(cat===2?2:1)?left:increments[cat];
}
let cat=0,shown=0;
const more=$('.more'),collapse=$('.collapse');
function appendBatch(n){
  const start=shown;
  shown=Math.min(list.length,start+n);
  for(let i=start;i<shown;i++){
    const w=list[i];
    const mode=w.cat<3?w.w<w.h?'tall':'wide':w.cat===3?'pictures':'covers';
    let block=gallery.lastElementChild;
    if(!block||!block.classList.contains(mode)){
      block=document.createElement('div');
      block.className='block '+mode;
      gallery.append(block);
    }
    const tile=renderCard(w,i);
    tile.style.animationDelay=(i-start)%4*.045+'s';
    block.append(tile);
  }
  more.hidden=shown===list.length;
  more.textContent='Показать ещё '+nextCount();
  collapse.hidden=shown<=limits[cat];
}
function filter(i){
  stopClip();watcher.disconnect();lazyMedia.disconnect();
  cat=i;shown=0;
  list=works.filter(w=>w.cat===i+1);
  gallery.replaceChildren();
  $$('.filters button').forEach((b,j)=>b.setAttribute('aria-pressed',+b.dataset.filter===i));
  appendBatch(limits[i]);
}
filterOrder.forEach(i=>{
  const title=categories[i];
  const b=document.createElement('button');
  b.dataset.filter=i;
  b.innerHTML=title+'<sup>'+works.filter(w=>w.cat===i+1).length+'</sup>';
  b.onclick=()=>{
    const pinned=$('.filters').classList.contains('docked');
    filter(i);
    if(pinned)$('#works').scrollIntoView({behavior:'instant'});
    scrollEffects();
  };$('.filters').append(b);
});
more.onclick=()=>{
  const n=shown;
  appendBatch(nextCount());
  const target=$$('.tile',gallery)[n];
  target?.querySelector('button')?.focus({preventScroll:true});
  target?.scrollIntoView({block:'nearest'});
};
collapse.onclick=()=>{filter(cat);$('#works').scrollIntoView();$('.filters button[aria-pressed=true]').focus({preventScroll:true})};
filter(filterOrder[0]);
function openDialog(index){
  feature.pause();current=index;stopClip();screenArea.replaceChildren();
  if(!dialog.open)dialog.showModal();
  syncFilm();
}
let trip=0;
function cancelTrip(){
  cancelAnimationFrame(trip);trip=0;
}
for(const event of ['wheel','touchstart','keydown','pointerdown'])window.addEventListener(event,cancelTrip,{passive:true});
function goToFilm(){
  menu(false);cancelTrip();stopClip();feature.pause();
  const cinema=$('.cinema'),section=$('#showreel');
  const bar=innerWidth<=800?70:76;
  const room=innerHeight-bar;
  const top=cinema.getBoundingClientRect().top+scrollY;
  const start=section.getBoundingClientRect().top+scrollY;
  const height=cinema.offsetHeight;
  const target=top-bar-Math.max(0,Math.min(top-start+10,(room-height)*.60));
  if(motion.matches||Math.abs(scrollY-target)<2){
    window.scrollTo({top:target,behavior:'instant'});
    startFeature();return;
  }
  const from=scrollY,begin=performance.now();
  const ms=Math.min(1050,520+Math.abs(target-from)*.135);
  function tick(now){
    const t=Math.min(1,Math.max(0,(now-begin)/ms));
    const ease=t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
    window.scrollTo({top:from+(target-from)*ease,behavior:'instant'});
    if(t<1)trip=requestAnimationFrame(tick);
    else trip=requestAnimationFrame(()=>{
      trip=0;
      const r=cinema.getBoundingClientRect();
      if(r.top<innerHeight&&r.bottom>bar)startFeature();
    });
  }
  trip=requestAnimationFrame(tick);
}

function showPicture(i){
  const w=list[i];openDialog(i);
  $('.caption').textContent=w.note+' · '+dateText(w);
  $('.position').textContent=pad(i+1)+' / '+pad(list.length);
  const img=new Image();img.src=assetBase+w.id+'.webp';img.alt=w.note;
  screenArea.append(img);
}
function move(d){if(current>=0)showPicture((current+d+list.length)%list.length)}
$$('[data-reel]').forEach(btn=>btn.onclick=goToFilm);
$('.prev').onclick=()=>move(-1);
$('.next').onclick=()=>move(1);
$('.close').onclick=()=>dialog.close();
dialog.onclose=()=>{screenArea.replaceChildren();current=-1;syncFilm()};
swipe(screenArea,move);
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')menu(false);
  if(dialog.open&&current>=0&&['ArrowLeft','ArrowRight'].includes(e.key)&&!e.altKey&&!e.metaKey)move(e.key==='ArrowLeft'?-1:1);
});
const filters=$('.filters');
function dock(){
  filters.classList.toggle('docked',filters.getBoundingClientRect().top<=header.offsetHeight+1&&filters.getBoundingClientRect().bottom>0);
}
window.addEventListener('scroll',dock,{passive:true});
window.addEventListener('resize',dock);
dock();

$$('[data-category]').forEach(b=>b.onclick=()=>{
  filter(+b.dataset.category);
  $('#works').scrollIntoView({block:'start'});
});

const posterWatcher=new IntersectionObserver(entries=>{
 if(entries[0].isIntersecting){const img=$('.startFilm img');img.src=img.dataset.src;posterWatcher.disconnect()}
},{rootMargin:'24px 0px'});
posterWatcher.observe($('.cinema'));
