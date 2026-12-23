import { cases } from './scenes.js?v=a33a305a564e';
import { glyph } from './fields.js?v=bb858b03cd8c';

const root = document.querySelector('#showcase');
const $ = selector => root.querySelector(selector);
const chapterLinks = [...root.querySelectorAll('.demo-nav a[href^="#demo-"]')];
const article = $('.case-study'), strip = $('.filmstrip'), screen = $('.footage');
const surface = $('.play-surface'), seek = $('.seek input'), clock = $('.transport output');
const rail = seek.parentElement, tip = $('.seek .seek-tip');
const guide = $('.cue-list'), reading = $('.reading'), dialog = $('dialog');
const modes = [...root.querySelectorAll('[data-view]')];
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
const easing = 'cubic-bezier(.18,.75,.22,1)';
chapterLinks.forEach(link => link.insertAdjacentHTML('afterbegin',glyph(link.hash.slice(6))));
modes.forEach((button,i)=>button.insertAdjacentHTML('afterbegin',glyph(i ? 'tracking' : 'video')));
function arrive(el,delay=0,shift=9) {
  if (quiet.matches) return;
  el.getAnimations().filter(anim=>anim.id==='arrive').forEach(anim=>anim.cancel());
  el.animate([{opacity:.12,transform:'translateY('+shift+'px)'},{opacity:1,transform:'none'}],
    {id:'arrive',duration:380,delay,easing,fill:'backwards'});
}
const buttons = Object.fromEntries([...root.querySelectorAll('[data-action]')].map(el => [el.dataset.action, el]));
const paths = {
  play: 'M6 3.8 20 12 6 20.2Z', pause: 'M7 5v14M17 5v14',
  restart: 'M3 4v6h6M3 10a9 9 0 1 1 2 8',
  sound: 'M3 9h4l5-4v14l-5-4H3ZM16 9q3 3 0 6M19 6q6 6 0 12',
  muted: 'M3 9h4l5-4v14l-5-4H3ZM16 9l6 6M16 15l6-6',
  full: 'M9 4H4v5M15 4h5v5M4 15v5h5M20 15v5h-5',
  exit: 'M4 9h5V4M15 4v5h5M4 15h5v5M15 20v-5h5',
  back: 'M5 5v14M19 5l-10 7 10 7Z', forward: 'M19 5v14M5 5l10 7-10 7Z',
  close: 'm6 6 12 12M6 18 18 6', next: 'm9 5 7 7-7 7',
};
const icon = name => `<svg class="i-${name}" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
function setIcon(el, name, label) {
  if (el.dataset.icon !== name) {
    el.innerHTML = icon(name);
    el.dataset.icon = name;
  }
  el.title = label;
  el.setAttribute('aria-label', label);
}
for (const key of ['restart', 'back', 'forward', 'close']) setIcon(buttons[key], key, buttons[key].ariaLabel);
const time = t => Math.floor(t/60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
const reel = i => './static/showcase/reels/' + i;
const source = './static/showcase/challenge/';
// Keep the original video filenames and deep links when a task moves between chapters.
const chapters = [[0, 9], [3, 5, 7, 8, 4], [6, 2, 1]];
const chapterOf = i => chapters.findIndex(group => group.includes(i));
const id = i => {
  const chapter = chapterOf(i);
  return chapters[chapter][0] === i ? chapterLinks[chapter].hash : '#demo-' + cases[i].slug;
};
let video = $('video'), current = -1, task, study = false, fps, duration;
let muted = false, captions = false, speed = 1, activeCue, pendingFrame, raf, frame = 0;
let drag, seekRequest, localSource, resumeAfterSeek = false;

function syncControls() {
  const playing = (!video.paused && !video.ended) || resumeAfterSeek;
  const name = playing ? 'pause' : video.ended ? 'restart' : 'play';
  const title = playing ? 'Pause' : video.ended ? 'Replay' : 'Play';
  setIcon(buttons.play, name, title);
  surface.setAttribute('aria-label', title + ' ' + task.title);
  if (surface.dataset.icon !== name) {
    surface.firstChild.innerHTML = icon(name);
    surface.dataset.icon = name;
  }
  screen.classList.toggle('playing', playing);
  setIcon(buttons.audio, muted ? 'muted' : 'sound', muted ? 'Unmute' : 'Mute');
  buttons.captions.setAttribute('aria-pressed', String(captions));
  buttons.captions.title = captions ? 'Hide captions' : 'Show captions';
  buttons.speed.textContent = speed + '×';
  buttons.speed.title = 'Playback speed · ' + speed + '×';
  buttons.speed.setAttribute('aria-label', buttons.speed.title);
  const full = document.fullscreenElement === screen;
  setIcon(buttons.full, full ? 'exit' : 'full', full ? 'Exit full screen' : 'Full screen');
}

// Keep the reference hidden until it appears on screen. Scrubbing backward hides it again.
function describe(t) {
  const n = task.steps.findLastIndex(step => step.at <= t);
  const reveal = t >= task.answerAt;
  const key = reveal ? 'answer' : n;
  if (key === activeCue) return;
  activeCue = key;
  [...guide.children].forEach((button, j) => {
    if (j === n) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  });
  reading.replaceChildren();
  if (reveal) {
    const label = document.createElement('small');
    label.textContent = 'Reference answer';
    reading.append(label);
    const answer = document.createElement('strong');
    answer.textContent = task.answer;
    reading.append(answer);
  }
  const note = document.createElement('p');
  note.textContent = reveal ? task.detail : task.steps[n].text;
  reading.append(note);
  arrive(reading,0,5);
}

function paint(seconds) {
  const last = Number(seek.max);
  const next = Math.min(last, Math.max(0, Math.floor(seconds * fps + .001)));
  if (frame === next && activeCue !== null && !study && !video.ended) return;
  frame = next;
  seek.value = frame;
  rail.style.setProperty('--played', (100 * frame / (last || 1)) + '%');
  const elapsed = time(seconds), total = duration ? time(duration) : '–:––';
  if (clock.firstElementChild.textContent !== elapsed || clock.lastElementChild.textContent !== total) {
    clock.firstElementChild.textContent = elapsed;
    clock.lastElementChild.textContent = total;
    seek.setAttribute('aria-valuetext', elapsed + ' of ' + total);
  }
  if (!study) return describe(frame / fps);
  seek.setAttribute('aria-valuetext', 'Frame ' + (frame + 1) + ' of ' + (last + 1));
  buttons.back.disabled = !frame;
  buttons.forward.disabled = frame >= last;
  $('.stepper output').textContent = duration ? 'Frame ' + (frame + 1) + ' / ' + (last + 1) : 'Loading…';
}

function tick() {
  cancelAnimationFrame(raf);
  if (video.paused) return;
  if (!video.seeking && !drag && pendingFrame === null) paint(video.currentTime);
  raf = requestAnimationFrame(tick);
}
// Static servers without byte ranges can report a fully loaded MP4 with
// seekable.end(0) === 0. Only buffer the active clip when a seek needs it.
async function bufferForSeeking(clip) {
  const request = new AbortController();
  seekRequest = request;
  try {
    const response = await fetch(clip.currentSrc || clip.src, {signal:request.signal, cache:'force-cache'});
    if (!response.ok) throw new Error(response.status);
    const blob = await response.blob();
    if (clip !== video) return;
    localSource = URL.createObjectURL(blob);
    clip.preload = 'auto';
    clip.src = localSource;
    clip.load();
  } catch (error) {
    if (clip !== video || error.name === 'AbortError') return;
    pendingFrame = null;
    resumeAfterSeek = false;
    paint(clip.currentTime);
    syncControls();
    errorMessage('Could not load this frame. Try seeking again.');
  } finally {
    if (request === seekRequest) seekRequest = null;
  }
}
function applySeek() {
  if (pendingFrame === null || seekRequest || !video.readyState) return;
  const ranges = video.seekable;
  if (!localSource && (!ranges.length || ranges.end(ranges.length - 1) === 0)) {
    bufferForSeeking(video);
    return;
  }
  // Seek inside the requested frame, including 59.94 fps source footage.
  const target = Math.min(pendingFrame, Number(seek.max));
  pendingFrame = null;
  video.currentTime = target === 0 ? 0 : (target + .1) / fps;
  $('.player-message').hidden = true;
  if (resumeAfterSeek) play();
}
function jump(n, pause = true) {
  if (pause) pauseMedia();
  pendingFrame = Math.min(Number(seek.max), Math.max(0, n));
  screen.classList.add('started');
  // Show the requested frame immediately, even before metadata arrives.
  paint(pendingFrame / fps);
  if (!video.readyState) video.preload = 'auto';
  applySeek();
}
function pauseMedia() {
  if (drag) drag.resume = false;
  resumeAfterSeek = false;
  video.pause();
  syncControls();
}
function play(fromStart = false) {
  const clip = video;
  if (clip.error) {
    $('.player-message').hidden = true;
    clip.load();
  }
  if (fromStart || (clip.ended && pendingFrame === null)) jump(0);
  resumeAfterSeek = pendingFrame !== null;
  if (resumeAfterSeek) return syncControls();
  clip.play().catch(error => {
    if (clip !== video || error.name === 'AbortError') return;
    syncControls();
    errorMessage('Playback paused. Press play to retry.');
  });
}
function toggle() { if (video.paused && !resumeAfterSeek) play(); else pauseMedia(); }
function errorMessage(message) {
  $('.player-message').textContent = message;
  $('.player-message').hidden = false;
}
function tracks() {
  if (!study && video.textTracks.length) video.textTracks[0].mode = captions ? 'showing' : 'disabled';
}
function openMedia() {
  cancelAnimationFrame(raf);
  stopDrag(false);
  rail.classList.remove('pointer-seek');
  tip.hidden = true;
  seekRequest?.abort();
  seekRequest = null;
  resumeAfterSeek = false;
  video.pause();
  const old = video;
  // Only the new video owns the player. A still of the previous frame bridges
  // the poster swap so a slow decode never exposes a blank flash.
  const pane=old.parentElement;
  pane.querySelector('.afterimage')?.remove();
  let still;
  if (!quiet.matches && old.poster) {
    if (old.readyState>=2 && screen.classList.contains('started')) {
      still=document.createElement('canvas');
      still.width=old.videoWidth;
      still.height=old.videoHeight;
      still.getContext('2d').drawImage(old,0,0);
    } else {
      still=new Image();
      still.src=old.poster;
    }
    still.className='afterimage';
    still.setAttribute('aria-hidden','true');
    old.after(still);
  }
  video = document.createElement('video');
  old.replaceWith(video);
  old.removeAttribute('src');
  old.load();
  if (localSource) URL.revokeObjectURL(localSource);
  localSource = null;
  const v = video;
  fps = study ? task.fps : 30;
  duration = study ? 0 : task.duration;
  frame = 0;
  pendingFrame = activeCue = null;
  seek.disabled = study;
  seek.max = Math.max(0, Math.round(duration * fps) - 1);
  v.playsInline = true;
  v.preload = study ? 'auto' : 'none';
  v.poster = (study ? source + current : reel(current)) + '.webp';
  if (still) {
    const next=new Image();
    next.src=v.poster;
    const fade=()=>{
      if (!still.isConnected) return;
      still.animate([{opacity:1},{opacity:0}],{duration:320,easing}).onfinish=()=>still.remove();
    };
    Promise.race([next.decode(),new Promise(resolve=>setTimeout(resolve,400))]).then(fade,fade);
    v.addEventListener('play',()=>still.remove(),{once:true});
  }
  v.muted = muted || study;
  v.defaultPlaybackRate = v.playbackRate = speed;
  v.setAttribute('aria-label', task.title + (study ? ', silent challenge' : ', narrated walkthrough'));
  if (!study) {
    const track = document.createElement('track');
    Object.assign(track, {kind:'captions', src:reel(current) + '.vtt', srclang:'en', label:'English'});
    v.append(track);
    tracks();
  }
  const on = (event, fn) => v.addEventListener(event, () => { if (v === video) fn(); });
  on('loadedmetadata', () => {
    duration = v.duration;
    seek.max = Math.max(0, Math.round(duration * fps) - 1);
    seek.disabled = false;
    v.playbackRate = speed;
    if (pendingFrame !== null) applySeek();
    else paint(v.currentTime);
    tracks();
  });
  on('play', () => {
    $('.player-message').hidden = true;
    screen.classList.add('started');
    syncControls();
    tick();
  });
  on('pause', () => { cancelAnimationFrame(raf); syncControls(); });
  on('ended', () => { if (!drag && pendingFrame === null) paint(duration); syncControls(); });
  on('seeked', () => {
    if (!drag && pendingFrame === null) paint(v.currentTime);
    syncControls();
  });
  on('error', () => {
    pendingFrame = null;
    resumeAfterSeek = false;
    syncControls();
    errorMessage('Video unavailable. Press play to retry.');
  });
  v.src = study ? source + current + '.mp4' : reel(current) + '.mp4';
  screen.classList.remove('started');
  $('.player-message').hidden = true;
  buttons.audio.hidden = buttons.captions.hidden = study;
  buttons.full.hidden = !screen.requestFullscreen && !v.webkitEnterFullscreen;
  syncControls();
  paint(0);
}

function loadMode(isStudy) {
  study = isStudy;
  article.dataset.mode = study ? 'challenge' : 'film';
  for (const button of modes) button.setAttribute('aria-pressed', String(button.dataset.view === article.dataset.mode));
  guide.hidden = reading.hidden = study;
  $('.study-tools').hidden = !study;
  $('.prompt').textContent = task.prompt;
  $('.reference').hidden = !task.sheet;
  if (study && task.sheet) {
    $('.reference img').src = source + task.sheet + '.webp';
    $('.reference span').textContent = task.sheetTitle;
  }
  guide.innerHTML = task.steps.map(({at, label}, j) => {
    const last = j === task.steps.length - 1;
    return `<button data-step="${j}" aria-label="${last ? 'Play reveal' : 'Inspect'} · ${label} · ${at.toFixed(1)} seconds" title="${last ? 'Play the reveal' : 'Pause here'}">
      <span>${label}</span><small>${at.toFixed(1)}s</small>${icon(last ? 'play' : 'next')}</button>`;
  }).join('');
  $('.seek i').innerHTML = study ? '' : task.steps.slice(1).map(step =>
    `<b style="left:${step.at * 100 / task.duration}%"></b>`).join('');
  openMedia();
  if (study) arrive($('.study-tools'));
  else [...guide.children].forEach((b,j)=>arrive(b,j*45));
}

function choose(index) {
  if (current === index) return;
  const chapter = chapterOf(index);
  if (chapterOf(current) !== chapter) {
    root.style.setProperty('--chapter',chapter);
    root.style.setProperty('--accent','var(--c'+(chapter+1)+')');
    chapterLinks.forEach((link, j) => {
      if (j === chapter) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
    strip.innerHTML = chapters[chapter].map(i => {
      const {title, duration} = cases[i];
      return `<a href="${id(i)}" data-case="${i}">
        <span class="still"><img src="${reel(i)}.webp" width="1600" height="736" alt=""><small>${time(duration)}</small></span>
        <span class="clip-name">${title}</span></a>`;
    }).join('');
    strip.scrollLeft=0;
    [...strip.children].forEach((link,i)=>arrive(link,45*i));
  }
  current = index;
  task = cases[index];
  for (const link of strip.children) {
    if (Number(link.dataset.case) === current) link.setAttribute('aria-current','true');
    else link.removeAttribute('aria-current');
  }
  $('#case-question').textContent = task.question;
  arrive($('#case-question'));
  article.hidden = false;
  const thumb=strip.querySelector('[aria-current]');
  const dx=thumb.getBoundingClientRect().left-strip.getBoundingClientRect().left;
  if (dx<0 || dx+thumb.offsetWidth>strip.clientWidth) {
    strip.scrollBy({left:dx,behavior:quiet.matches?'instant':'smooth'});
  }
  loadMode(study);
}
const find = hash => cases.findIndex((_, i) => id(i) === hash);
function route() {
  const i = find(location.hash);
  if (i !== -1 || location.hash === '#showcase') {
    choose(Math.max(i, 0));
    root.scrollIntoView({block:'start', behavior:'instant'});
  } else if (!task || !location.hash) choose(0);
}
root.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
  const i = find(link.hash);
  if (i === -1) return;
  event.preventDefault();
  if (link.hash !== location.hash) history.pushState(null, '', link.hash);
  choose(i);
});
window.addEventListener('hashchange', route);
for (const button of modes) button.onclick = () => {
  if (button.getAttribute('aria-pressed') === 'false') loadMode(button.dataset.view === 'challenge');
};
guide.onclick = event => {
  const el = event.target.closest('[data-step]');
  if (!el) return;
  const i = Number(el.dataset.step);
  jump(Math.round(task.steps[i].at * fps));
  if (i === task.steps.length - 1) play();
};
$('.reveal').onclick = () => {
  loadMode(false);
  buttons.play.focus({preventScroll:true});
  play();
};
buttons.play.onclick = surface.onclick = toggle;
buttons.restart.onclick = () => play(true);
buttons.audio.onclick = () => { muted = !muted; video.muted = muted; syncControls(); };
buttons.captions.onclick = () => { captions = !captions; tracks(); syncControls(); };
buttons.speed.onclick = () => {
  speed = speed === 1 ? .5 : speed === .5 ? .25 : 1;
  video.defaultPlaybackRate = video.playbackRate = speed;
  syncControls();
};
buttons.full.onclick = async () => {
  try {
    if (document.fullscreenElement === screen) return await document.exitFullscreen();
    if (screen.requestFullscreen) return await screen.requestFullscreen();
    video.webkitEnterFullscreen();
  } catch { errorMessage('Full screen is unavailable in this browser.'); }
};
document.addEventListener('fullscreenchange', syncControls);
buttons.back.onclick = () => jump(frame - 1);
buttons.forward.onclick = () => jump(frame + 1);
// Map the entire visible rail to frames. Capture keeps a finger or mouse in
// control outside the narrow track, including when crossing a cue marker.
function previewFrame(event) {
  const rect = seek.getBoundingClientRect();
  const fraction = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  const target = Math.round(fraction * Number(seek.max));
  rail.style.setProperty('--preview', (fraction * 100) + '%');
  const seconds = target / fps;
  tip.textContent = study ? 'Frame ' + (target + 1) : time(seconds) + '.' + Math.floor(seconds * 10) % 10;
  tip.hidden = false;
  return target;
}
function stopDrag(resume) {
  if (!drag) return;
  const {id, resume:wasPlaying} = drag;
  drag = null;
  if (seek.hasPointerCapture(id)) seek.releasePointerCapture(id);
  rail.classList.remove('scrubbing');
  tip.hidden = true;
  if (resume && wasPlaying) play();
}
seek.onpointerdown = event => {
  if (event.button !== 0 || !event.isPrimary || drag || seek.disabled) return;
  event.preventDefault();
  const resume = !video.paused || resumeAfterSeek;
  pauseMedia();
  drag = {id:event.pointerId, resume};
  seek.setPointerCapture(event.pointerId);
  seek.focus({preventScroll:true});
  rail.classList.add('scrubbing','pointer-seek');
  jump(previewFrame(event), false);
};
seek.onpointermove = event => {
  if (seek.disabled || !event.isPrimary || (drag && event.pointerId !== drag.id)) return;
  const target = previewFrame(event);
  if (drag && target !== frame) jump(target, false);
};
seek.onpointerup = event => {
  if (event.pointerId !== drag?.id) return;
  const target = previewFrame(event);
  if (target !== frame) jump(target, false);
  stopDrag(true);
};
seek.onpointercancel = seek.onlostpointercapture = event => {
  if (event.pointerId === drag?.id) stopDrag(true);
};
seek.onpointerleave = () => { if (!drag) tip.hidden = true; };
seek.onblur = seek.onkeydown = () => {
  rail.classList.remove('pointer-seek');
  tip.hidden = true;
};
seek.oninput = () => { if (!drag) jump(Number(seek.value)); };
screen.onkeydown = event => {
  if (event.target === seek && event.key === ' ') {
    event.preventDefault();
    if (!event.repeat) toggle();
    return;
  }
  if (event.target === seek || event.altKey || event.metaKey || event.ctrlKey) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    jump(frame + (event.key === 'ArrowLeft' ? -1 : 1));
  }
};
$('.reference').onclick = () => {
  pauseMedia();
  $('#reference-title').textContent = task.sheetTitle;
  $('.magnify img').src = $('.reference img').src;
  $('.magnify img').alt = task.sheetTitle;
  $('.magnify').classList.remove('zoomed');
  $('.magnify').setAttribute('aria-label','Zoom in');
  dialog.showModal();
};
$('.magnify').onclick = event => {
  const scroller = $('.sheet-scroll');
  const rect = $('.magnify img').getBoundingClientRect();
  const x = event.detail ? (event.clientX-rect.x)/rect.width : .5;
  const y = event.detail ? (event.clientY-rect.y)/rect.height : .5;
  const zoom = $('.magnify').classList.toggle('zoomed');
  $('.magnify').setAttribute('aria-label', zoom ? 'Zoom out' : 'Zoom in');
  scroller.scrollLeft = x*scroller.scrollWidth - scroller.clientWidth/2;
  scroller.scrollTop = y*scroller.scrollHeight - scroller.clientHeight/2;
};
buttons.close.onclick = () => dialog.close();
dialog.onclick = event => { if (event.target === dialog) dialog.close(); };
new IntersectionObserver(entries => {
  if (!entries.at(-1).isIntersecting) pauseMedia();
}).observe(screen);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseMedia(); });
route();
