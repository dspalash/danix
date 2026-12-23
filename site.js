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
const assetBase=location.pathname.endsWith('/DANIX-mobile.html')?'DANIX/assets/':'assets/';
const feature=$('#feature');
const showreel=$('#showreel');
const startFilm=$('.startFilm');
const conn=navigator.connection;
const handheld=matchMedia('(max-width: 800px)');
function measuredSpeed(){
  const downlink=conn?.downlink;
  return location.protocol!=='file:'&&downlink>0 ? downlink : Infinity;
}
function filmSrc(){
  const speed=measuredSpeed();
  if(conn?.saveData||speed<2)return assetBase+'reel-360.mp4';
  if(speed<5)return assetBase+'reel-540.mp4';
  if(speed<9)return assetBase+'reel-mobile.mp4';
  return assetBase+'film.mp4?v=showreel-web';
}
function startFeature(){
  stopClip();
  const source=filmSrc();
  feature.poster=startFilm.querySelector('img').src||assetBase+'watch.webp';
  if(feature.getAttribute('src')!==source)feature.src=source;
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
const sceneStill=$('.scene-still');
const chapterBtns=$$('.chapters button');
const buffers=[trailer,trailer.cloneNode(false)];
buffers[1].removeAttribute('id');
for(const video of buffers){
  video.className='backdrop';
  video.defaultMuted=true;
  video.muted=true;
  video.playsInline=true;
  video.setAttribute('webkit-playsinline','');
}
trailer.after(buffers[1]);
let active=null,current=-1,list=[],chapter=-1,visible=null,pending=null,raf=0;
let introEnd=0,reduced=motion.matches,reeling=false;
let onScreen=false,paused=motion.matches||!!conn?.saveData||measuredSpeed()<1.25;
let progressPaint=0;
function ui(){
  toggle.innerHTML=paused?icon('play'):'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6zm8 0h4v16h-4z"/></svg>';
  toggle.setAttribute('aria-label',paused?'Запустить фон':'Приостановить фон');
}
function animating(){return !reeling&&feature.paused&&onScreen&&!paused&&!dialog.open&&!document.hidden}
function sceneSrc(index){
  const scene=chapterBtns[index].dataset.scene;
  const speed=measuredSpeed();
  if(index===0){
    if(conn?.saveData||speed<2.5)return assetBase+'opening-lite.mp4';
    return assetBase+(speed<6?'opening-web.mp4':'opening-hd.mp4');
  }
  const suffix=conn?.saveData||speed<2.5?'-mobile':speed<7?'-web':'';
  return assetBase+scene+suffix+'.mp4';
}
function releaseBackdrop(){
  buffers.forEach(video=>{
    if(!video.hasAttribute('src'))return;
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.classList.remove('show');
  });
  visible=null;
  pending=null;
  chapter=-1;
  introEnd=0;
  stage.classList.remove('live','scene-selected');
}
function failClip(video){
  if(video!==pending&&video!==visible)return;
  if(video===pending)pending=null;
  if(sceneStill.complete&&sceneStill.naturalWidth){
    buffers.forEach(layer=>layer.classList.remove('show'));
    stage.classList.remove('live');
    stage.classList.add('scene-selected');
  }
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
    trailer.src=sceneSrc(0);
  }
  if(!raf)raf=requestAnimationFrame(run);
  const video=pending||visible;
  if(video?.paused&&!video.ended)startClip(video);
}
function setChapter(i,pressed=false){
  const video=visible===buffers[0]?buffers[1]:buffers[0];
  pending=video;
  chapter=i;
  chapterBtns.forEach((b,j)=>{
    b.style.setProperty('--p',j<i?1:0);
    b.setAttribute('aria-pressed',String(i===j));
  });
  const scene=chapterBtns[i].dataset.scene;
  const src=sceneSrc(i);
  if(pressed){
    sceneStill.src=chapterBtns[i].querySelector('img').src;
    sceneStill.classList.add('show');
    stage.classList.remove('live');
    stage.classList.add('scene-selected');
    const stillUrl=assetBase+'scenes/'+scene+'.webp';
    const poster=new Image();
    poster.onload=()=>{
      if(chapter===i&&stage.classList.contains('scene-selected'))sceneStill.src=stillUrl;
    };
    poster.src=stillUrl;
  }
  if(video.getAttribute('src')!==src||video.error)video.src=src;
  else if(video.currentTime>0)video.currentTime=0;
  video.playbackRate=scene==='social' ? .72 : scene==='part2' ? 1 : .9;
  video.onerror=()=>failClip(video);
  video.onplaying=()=>{
    if(pending!==video||video.currentSrc!==new URL(src,document.baseURI).href)return;
    if(visible){
      visible.pause();
      visible.classList.remove('show');
      visible.removeAttribute('id');
    }
    visible=video;pending=null;
    video.id='trailer';
    video.classList.add('show');
    stage.classList.remove('scene-selected');
    stage.classList.add('live');
  };
  if(pressed||animating())startClip(video);
}
function run(now){
  if(reduced!==motion.matches)syncPreference();
  if(!animating()){raf=0;return}
  if(!pending){
    if(!visible){
      if(!introEnd)introEnd=now+1000;
      if(now>=introEnd)setChapter(0);
    }else if(visible.ended||visible.duration-visible.currentTime<.075){
      if(!handheld.matches&&chapter<chapterBtns.length-1){
        setChapter(chapter+1);
      }else{
        chapterBtns[chapter].style.setProperty('--p',1);
        paused=true;
        ui();
        syncFilm();
        return;
      }
    }else if(visible.duration&&now-progressPaint>70){
      progressPaint=now;
      chapterBtns[chapter].style.setProperty('--p',visible.currentTime/visible.duration);
    }
  }
  raf=requestAnimationFrame(run);
}
chapterBtns.forEach((b,i)=>{
  b.setAttribute('aria-label','Фон «'+$('span',b).textContent+'»');
  b.onclick=()=>{
    cancelTrip();feature.pause();stopClip();paused=false;ui();
    onScreen=hero.getBoundingClientRect().bottom>0;
    setChapter(i,true);syncFilm();
  };
});
toggle.onclick=()=>{
  paused=!paused;ui();
  if(!paused&&!pending){
    if(visible&&(visible.ended||visible.duration-visible.currentTime<.075)){
      setChapter(handheld.matches?chapter:(chapter+1)%chapterBtns.length);
    }else if(!visible||visible.error){
      setChapter(Math.max(chapter,0));
    }
  }
  syncFilm();
};
function syncPreference(){
  if(reduced===motion.matches)return;
  reduced=motion.matches;
  if(reduced){
    stage.style.removeProperty('--scroll');
  }
  paused=reduced;ui();syncFilm();
}
motion.addEventListener('change',syncPreference);
new IntersectionObserver(([e])=>{
  onScreen=e.intersectionRatio>=.15;
  syncFilm();
  if(!onScreen)releaseBackdrop();
},{threshold:.15}).observe(hero);
document.addEventListener('visibilitychange',syncFilm);

// Only this decorative layer responds to the pointer.
const cursorMode=matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
let cursorLayer=null,cursorPoint=null,cursorFrame=0,cursorNext=null,lastEmber=null,emberIndex=0;
const cursorEmbers=[];

function createCursorLayer(){
  cursorLayer=document.createElement('div');
  cursorLayer.className='cursor-effects';
  cursorLayer.setAttribute('aria-hidden','true');
  cursorPoint=document.createElement('i');
  cursorPoint.className='cursor-ring';
  cursorLayer.append(cursorPoint);
  for(let i=0;i<5;i++){
    const dot=document.createElement('i');
    dot.className='cursor-ember';
    cursorEmbers.push(dot);
    cursorLayer.append(dot);
  }
  document.body.append(cursorLayer);
}
function hideCursor(){
  cancelAnimationFrame(cursorFrame);
  cursorFrame=0;
  lastEmber=null;
  cursorLayer?.classList.remove('cursor-visible');
}
function paintCursor(time){
  cursorFrame=0;
  const {x,y,interactive}=cursorNext;
  if(!cursorLayer)createCursorLayer();
  cursorPoint.style.translate=x+'px '+y+'px';
  cursorLayer.classList.toggle('over-control',interactive);
  cursorLayer.classList.add('cursor-visible');
  if(!lastEmber){
    lastEmber={x,y,time};
  }else if(!interactive&&time-lastEmber.time>45&&Math.hypot(x-lastEmber.x,y-lastEmber.y)>30){
    const ember=cursorEmbers[emberIndex];
    emberIndex=(emberIndex+1)%cursorEmbers.length;
    ember.getAnimations().forEach(animation=>animation.cancel());
    ember.style.translate=(x+lastEmber.x)*.5+'px '+(y+lastEmber.y)*.5+'px';
    ember.animate([{opacity:.55,transform:'scale(1)'},{opacity:0,transform:'translateY(-8px) scale(.25)'}],
                  {duration:420,easing:'ease-out'});
    lastEmber={x,y,time};
  }
}
window.addEventListener('pointermove',event=>{
  if(event.pointerType!=='mouse'||!cursorMode.matches||dialog.open)return;
  cursorNext={x:event.clientX,y:event.clientY,interactive:!!event.target.closest('a,button,input,video')};
  if(!cursorFrame)cursorFrame=requestAnimationFrame(paintCursor);
},{passive:true});
window.addEventListener('pointerout',event=>{if(!event.relatedTarget)hideCursor()},{passive:true});
window.addEventListener('blur',hideCursor);
cursorMode.addEventListener('change',hideCursor);
document.addEventListener('visibilitychange',()=>{if(document.hidden)hideCursor()});

const particles=motion.matches?0:handheld.matches?18:36;
for(let i=0;i<particles;i++){
  const p=document.createElement('i'),sz=.8+Math.random()*2.3;
  p.style.cssText='width:'+sz+'px;height:'+sz+'px;top:'+Math.random()*100+'%;left:'+Math.random()*99+'%;animation-delay:-'+Math.random()*16+'s;animation-duration:'+(4.5+Math.random()*7)+'s';
  $('.sparks').append(p);
}

const links=$$('nav a'),sections=links.map(a=>$(a.getAttribute('href')));
let currentSection=-2,scrollFrame=0;
function scrollEffects(){
  const position=scrollY;
  const showParallax=position<hero.offsetHeight&&!motion.matches;
  let index=sections.findLastIndex(el=>el.getBoundingClientRect().top<innerHeight*.42);
  if(innerHeight+position>=document.body.scrollHeight-5)index=sections.length-1;
  header.classList.toggle('scrolled',position>90);
  if(showParallax)stage.style.setProperty('--scroll',position*.3+'px');
  if(currentSection===index)return;
  currentSection=index;
  links.forEach((a,j)=>{
    a.classList.toggle('current',index===j);
    if(index===j)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
  });
}
function queueScrollEffects(){
  if(scrollFrame)return;
  scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;scrollEffects()});
}
addEventListener('scroll',queueScrollEffects,{passive:true});
addEventListener('resize',queueScrollEffects);
ui();scrollEffects();

const revealObserver=new IntersectionObserver(entries=>{
  for(const entry of entries){
    if(!entry.isIntersecting)continue;
    entry.target.classList.add('in-view');
    revealObserver.unobserve(entry.target);
  }
},{threshold:.15});
$$('#about .text,#about .skills,.workhead,#contact .reach').forEach(el=>revealObserver.observe(el));
document.addEventListener('visibilitychange',()=>{
  document.documentElement.classList.toggle('page-hidden',document.hidden);
});
const dateText=w=>w.date?new Intl.DateTimeFormat('ru',{month:'long',year:'numeric'}).format(new Date(w.date+'-12')).replace(/\s*г\.$/,''):'';
function stopClip(){if(active){active.pause();active=null}}

const lazyMedia=new IntersectionObserver(entries=>{
 for(const e of entries)if(e.isIntersecting){
   const img=e.target;img.src=img.dataset.src;lazyMedia.unobserve(img);
 }
},{rootMargin:'600px 0px'});
const watcher=new IntersectionObserver(events=>{
  for(const e of events)if(!e.isIntersecting&&e.target===active){stopClip();syncFilm()}
});
const picturePreview=w=>assetBase+(handheld.matches?'pocket/':'small/')+w.id+'.webp?v=3';
function preparePoster(surface,work){
  work.tones?.forEach((tone,index)=>surface.style.setProperty('--poster-'+index,tone));
  surface.classList.add('poster-surface','poster-pending');
}
function showDecodedPoster(surface,image){
  image.onload=async()=>{
    try{await image.decode()}catch{}
    if(image.parentNode!==surface)return;
    image.classList.add('poster-visible');
    surface.classList.remove('poster-pending');
  };
}
function renderCard(w,i){
  const tile=document.createElement('div');
  tile.className='tile';
  tile.dataset.work=w.id;
  tile.style.setProperty('--ratio',w.w+'/'+w.h);
  const preview=assetBase+'video-preview/'+w.id+'.webp';
  const btn=document.createElement('button');
  btn.className='frame';
  preparePoster(btn,w);
  btn.setAttribute('aria-label',(w.cat<=2?'Воспроизвести видео ':'Открыть изображение ')+w.note);
  const img=new Image();
  img.className='poster-img';
  img.alt=w.note;
  img.decoding='async';
  img.dataset.src=w.cat<=2?preview:picturePreview(w);
  showDecodedPoster(btn,img);
  lazyMedia.observe(img);
  btn.append(img);
  if(w.cat<=2){
    btn.insertAdjacentHTML('beforeend','<span class="watch">'+icon('play')+'</span>');
    btn.onclick=()=>{
      const wrap=document.createElement('div');
      wrap.className='frame';
      preparePoster(wrap,w);
      const clip=document.createElement('video');
      const lighter=(measuredSpeed()<5||conn?.saveData)&&window.liteVideos?.has(w.id);
      clip.src=assetBase+(lighter?'video-lite/':'')+w.id+'.mp4';
      clip.playsInline=true;clip.controls=true;clip.poster=preview;
      clip.onloadeddata=()=>wrap.classList.remove('poster-pending');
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
  }else btn.onclick=()=>showPicture(i,img.complete&&img.naturalWidth?img.currentSrc:'');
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
    block.append(renderCard(w,i));
  }
  more.hidden=shown===list.length;
  more.textContent='Показать ещё '+nextCount();
  collapse.hidden=shown<=limits[cat];
}
function filter(i){
  stopClip();watcher.disconnect();lazyMedia.disconnect();
  if(i!==0)feature.pause();
  showreel.hidden=i!==0;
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
  b.onclick=()=>{filter(i);scrollEffects()};
  $('.filters').append(b);
});
more.onclick=()=>{
  const n=shown;
  appendBatch(nextCount());
  const target=$$('.tile',gallery)[n];
  target?.querySelector('button')?.focus({preventScroll:true});
  target?.scrollIntoView({block:'nearest'});
};
collapse.onclick=()=>{filter(cat);$('#works').scrollIntoView();$('.filters button[aria-pressed=true]').focus({preventScroll:true})};
function revealReelAnchor(){
  if(location.hash!=='#showreel')return;
  if(cat!==0)filter(0);
  showreel.scrollIntoView({block:'start'});
}
filter(location.hash==='#showreel'?0:filterOrder[0]);
addEventListener('hashchange',revealReelAnchor);
if(location.hash==='#showreel')requestAnimationFrame(revealReelAnchor);
function openDialog(index){
  feature.pause();current=index;stopClip();screenArea.replaceChildren();
  if(!dialog.open)dialog.showModal();
  syncFilm();
}
let trip=0;
function cancelTrip(){
  cancelAnimationFrame(trip);trip=0;
  if(reeling){reeling=false;syncFilm()}
}
for(const event of ['wheel','touchstart','keydown','pointerdown'])window.addEventListener(event,cancelTrip,{passive:true});
function goToFilm(){
  menu(false);cancelTrip();stopClip();feature.pause();
  if(cat!==0)filter(0);
  reeling=true;
  syncFilm();
  releaseBackdrop();
  const cinema=$('.cinema'),heading=$('.reelHeader');
  const bar=header.offsetHeight;
  const top=heading.getBoundingClientRect().top+scrollY;
  const groupHeight=cinema.getBoundingClientRect().bottom+scrollY-top;
  const breathingRoom=Math.max(10,(innerHeight-bar-groupHeight)/2);
  const target=top-bar-breathingRoom;
  if(motion.matches||Math.abs(scrollY-target)<2){
    window.scrollTo({top:target,behavior:'instant'});
    reeling=false;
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
      reeling=false;
      const r=cinema.getBoundingClientRect();
      if(r.top<innerHeight&&r.bottom>bar)startFeature();else syncFilm();
    });
  }
  trip=requestAnimationFrame(tick);
}

const artworkOrigin=location.hostname.endsWith('.github.io')?location.origin:'https://dspalash.github.io';
const fullArtwork=artworkOrigin+'/artwork/';
let pendingPicture=null;
function cancelPictureLoad(){
  if(!pendingPicture)return;
  pendingPicture.onload=null;
  pendingPicture.onerror=null;
  pendingPicture.removeAttribute('src');
  pendingPicture=null;
}
function showPicture(i,readyPreview){
  cancelPictureLoad();
  const w=list[i];openDialog(i);
  preparePoster(screenArea,w);
  $('.caption').textContent=w.note+' · '+dateText(w);
  $('.position').textContent=pad(i+1)+' / '+pad(list.length);
  const preview=new Image();
  preview.className='poster-img';
  if(readyPreview)preview.classList.add('poster-visible');
  preview.alt=w.note;
  preview.draggable=false;
  showDecodedPoster(screenArea,preview);
  preview.src=readyPreview||picturePreview(w);
  screenArea.append(preview);
  updatePicture(1,0,0);

  const image=new Image();
  pendingPicture=image;
  image.alt=w.note;
  image.draggable=false;
  image.className='picture-full';
  image.decoding='async';
  image.fetchPriority='high';
  image.onload=async()=>{
    try{await image.decode()}catch{}
    if(pendingPicture!==image)return;
    if(preview.parentNode!==screenArea)return;
    screenArea.append(image);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(pendingPicture!==image||image.parentNode!==screenArea)return;
      image.classList.add('picture-ready');
      screenArea.classList.remove('poster-pending');
      pendingPicture=null;
      setTimeout(()=>preview.remove(),180);
    }));
  };
  image.onerror=()=>{
    if(pendingPicture!==image)return;
    if(!image.dataset.fallback){
      image.dataset.fallback='true';
      image.src=assetBase+w.id+'.webp';
      return;
    }
    pendingPicture=null;
    if(preview.naturalWidth||preview.parentNode!==screenArea)return;
    const retry=document.createElement('button');
    const errorPanel=document.createElement('div');
    errorPanel.className='picture-status';
    retry.textContent='Повторить загрузку';
    retry.onclick=()=>showPicture(i);
    errorPanel.append(retry);
    preview.replaceWith(errorPanel);
  };
  image.src=(location.protocol==='file:'?assetBase:fullArtwork)+w.id+'.webp';
}
function move(d){if(current>=0)showPicture((current+d+list.length)%list.length)}
$$('[data-reel]').forEach(btn=>btn.onclick=goToFilm);
$('.prev').onclick=()=>move(-1);
$('.next').onclick=()=>move(1);
$('.close').onclick=()=>dialog.close();
dialog.onclose=()=>{
  cancelPictureLoad();
  screenArea.replaceChildren();
  screenArea.classList.remove('poster-pending');
  current=-1;
  syncFilm();
};

const picturesPointers=new Map();
let pictureScale=1,pictureX=0,pictureY=0,swipeStart=null;

function updatePicture(scale,x,y){
  const work=list[current];
  const width=screenArea.clientWidth,height=screenArea.clientHeight;
  const fit=work?Math.min(width/work.w,height/work.h):0;
  const maxX=work?Math.max(0,(work.w*fit*scale-width)/2):0;
  const maxY=work?Math.max(0,(work.h*fit*scale-height)/2):0;
  pictureScale=scale;
  pictureX=Math.max(-maxX,Math.min(maxX,x));
  pictureY=Math.max(-maxY,Math.min(maxY,y));
  screenArea.style.setProperty('--picture-scale',pictureScale);
  screenArea.style.setProperty('--picture-x',pictureX+'px');
  screenArea.style.setProperty('--picture-y',pictureY+'px');
  const zoomed=scale>1;
  screenArea.toggleAttribute('data-zoomed',zoomed);
}
screenArea.addEventListener('dblclick',()=>updatePicture(pictureScale>1?1:2.5,0,0));
new ResizeObserver(()=>{if(dialog.open)updatePicture(pictureScale,pictureX,pictureY)}).observe(screenArea);

screenArea.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  picturesPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  swipeStart=picturesPointers.size===1&&pictureScale===1&&e.pointerType==='touch'
    ?{x:e.clientX,y:e.clientY}:null;
  screenArea.setPointerCapture(e.pointerId);
});
screenArea.addEventListener('pointermove',e=>{
  const point=picturesPointers.get(e.pointerId);
  if(!point)return;
  const next={x:e.clientX,y:e.clientY};
  if(picturesPointers.size===2){
    const other=[...picturesPointers.entries()].find(([id])=>id!==e.pointerId)[1];
    const distance=Math.hypot(point.x-other.x,point.y-other.y);
    const nextDistance=Math.hypot(next.x-other.x,next.y-other.y);
    if(distance>1){
      const rect=screenArea.getBoundingClientRect();
      const scale=Math.max(1,Math.min(4,pictureScale*nextDistance/distance));
      const ratio=scale/pictureScale;
      const anchorX=(point.x+other.x)/2-rect.left-rect.width/2;
      const anchorY=(point.y+other.y)/2-rect.top-rect.height/2;
      updatePicture(scale,anchorX+(pictureX-anchorX)*ratio+(next.x-point.x)/2,
                          anchorY+(pictureY-anchorY)*ratio+(next.y-point.y)/2);
    }
  }else if(picturesPointers.size===1&&pictureScale>1){
    updatePicture(pictureScale,pictureX+next.x-point.x,pictureY+next.y-point.y);
  }
  picturesPointers.set(e.pointerId,next);
});
function endPictureGesture(e){
  picturesPointers.delete(e.pointerId);
  if(e.type==='pointerup'&&swipeStart&&pictureScale===1){
    const dx=e.clientX-swipeStart.x,dy=e.clientY-swipeStart.y;
    if(Math.abs(dx)>48&&Math.abs(dx)>1.6*Math.abs(dy))move(dx<0?1:-1);
  }
  swipeStart=null;
}
screenArea.addEventListener('pointerup',endPictureGesture);
screenArea.addEventListener('pointercancel',endPictureGesture);
screenArea.addEventListener('lostpointercapture',endPictureGesture);
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')menu(false);
  if(dialog.open&&current>=0&&['ArrowLeft','ArrowRight'].includes(e.key)&&!e.altKey&&!e.metaKey)move(e.key==='ArrowLeft'?-1:1);
});
$$('[data-category]').forEach(b=>b.onclick=()=>{
  const category=+b.dataset.category;
  if(cat!==category)filter(category);
  $('#works').scrollIntoView({block:'start'});
});

const posterWatcher=new IntersectionObserver(entries=>{
 if(entries[0].isIntersecting){
   const img=$('.startFilm img');
   startFilm.classList.add('poster-surface','poster-pending');
   img.classList.add('poster-img');
   showDecodedPoster(startFilm,img);
   img.src=img.dataset.src;
   posterWatcher.disconnect();
 }
},{rootMargin:'24px 0px'});
posterWatcher.observe($('.cinema'));
