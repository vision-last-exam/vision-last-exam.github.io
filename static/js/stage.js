import {chapters, examples, observation, still, detailStill, liftPlayer, answerView} from './scenes.js?v=d05123ea32bc';

const root = document.querySelector('#showcase');
const icons = {
  play:'M7 5L18 12L7 19Z', pause:'M8 5V19M16 5V19',
  replay:'M4 4V10H10M4 10A8 8 0 1 1 5 17',
};
const icon = name => '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="'+icons[name]+'"/></svg>';
const time = seconds => Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');
const media = key => './static/samples/'+key+'.mp4';
let references;
const stamp = (spec, i) => (spec.frames[i]/spec.fps).toFixed(2)+'s';
function answers() {
  return references ??= fetch('./static/samples/answers.json?v=fa3416204522').then(response => {
    if (!response.ok) throw Error('No answer file');
    return response.json();
  }).catch(error => { references = null; throw error; });
}

// Sample the current displayed image only. Preserve the aspect ratio of the selected region.
function crop(canvas, video, region) {
  const [x,y,w,h] = region;
  const width = video.videoWidth, height = video.videoHeight;
  if (!width || !canvas.clientWidth || video.readyState < 2) return;
  const scale = Math.min(devicePixelRatio,2);
  const cw = Math.round(canvas.clientWidth*scale), ch = Math.round(canvas.clientHeight*scale);
  if (!cw || !ch) return;
  if (canvas.width !== cw || canvas.height !== ch) {canvas.width = cw; canvas.height = ch;}
  const factor = Math.min(width/cw, height/ch, Math.max(w*width/cw,h*height/ch)/100);
  const sw = cw*factor, sh = ch*factor;
  const sx = Math.max(0, Math.min(width-sw, (x+w/2)*width/100-sw/2));
  const sy = Math.max(0, Math.min(height-sh, (y+h/2)*height/100-sh/2));
  canvas.getContext('2d').drawImage(video,sx,sy,sw,sh,0,0,cw,ch);
}

// One thumbnail from each task's film strip. Durations match the player clock.
const previews = {
  guitar:[2,12], boat:[4,9], cards:[0,39], cube:[1,23], bowls:[0,14], pen:[1,26], wake:[1,24],
};
function taskButton(key) {
  const [index, duration] = previews[key];
  return `<button data-key="${key}">
    <span class="task-thumb">${still(key,index)}</span>
    <span>${examples[key].name}<small>${time(duration)}</small></span>
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="m7 4 6 6-6 6"/></svg>
  </button>`;
}

function chapter([id, title, ...keys]) {
  const progressive = id === 'tracking';
  const el = document.createElement('article');
  el.hidden = true;
  el.id = 'demo-'+id;
  el.setAttribute('aria-label',title);
  el.innerHTML = `
    <div class="choices" role="group" aria-label="${title}">
      ${keys.map(taskButton).join('')}
    </div>
    <div class="footage">
      <h3 class="task-question">
        <span class="task-label question-label">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path class="bubble" d="M12 1a10.6 10.6 0 0 0-9 16.2L2 23l5.8-1.9A10.6 10.6 0 1 0 12 1Z"/>
            <path class="query" d="M9.1 8.5a3 3 0 1 1 4.3 2.7c-1.1.55-1.4 1-1.4 2M12 16.9v.1"/>
          </svg>Question
        </span>
        <span class="question-text" aria-live="polite"></span>
      </h3>
      <div class="screen">
        <div class="source"><div class="marks" aria-hidden="true"></div></div>
        <div class="preview-frame"></div>
      </div>
      <div class="transport">
        <button class="toggle" aria-label="Play">${icon('play')}</button>
        <button class="replay" aria-label="Replay" title="Replay">${icon('replay')}</button>
        <input type="range" min="0" max="1" step="1" value="0" aria-label="Video position">
        <output aria-live="off"></output>
        <button class="speed" aria-label="Playback speed" title="Playback speed">1×</button>
      </div>
      <div class="lift-replay" hidden></div>
      <div class="strip-head"><strong>Keyframes</strong><span></span></div>
      <div class="film" role="group" aria-label="Jump to a keyframe"></div>
      <div class="focus-detail" hidden>
        <canvas aria-label="Magnified final view of the sailboat’s blue cover"></canvas>
        <div><strong>Blue cover</strong><button aria-expanded="false">View close-up</button></div>
      </div>
      <button class="segment" hidden></button>
    </div>
    <div class="solution" id="answer-${id}" aria-live="polite" hidden></div>
    <p class="problem" role="status" hidden></p>`;
  const $ = s => el.querySelector(s);
  const slider = $('input'), screen = $('.screen'), film = $('.film');
  const focus = $('.focus-detail'), solution = $('.solution'), segment = $('.segment');
  const reveal = $('.lift-replay');
  const question = $('.question-text'), problem = $('.problem'), nav = root.querySelector('a[href="#'+el.id+'"]');
  let key, spec, video, active = false, raf, frameHandle, selected = -1;
  let segmentEnd = null, pending = null, lastMarks = '', lastFrame = -1, answerVersion = 0;

  let reference, revealed = -1, displayedCase = -1, revealTimer, usingClip = false;
  // Both highlights use the same cue from the decoded frame.
  let cueGlow;
  function highlightAnswer(count) {
    cueGlow?.cancel();
    if (!count || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const position = key === 'cards' ? spec.order[count-1]+1 : 0;
    const target = {
      guitar:'.notes [aria-current]', pen:'[data-word]:last-child',
      cards:'.faces span:nth-child('+position+')',
      bowls:'.lifts button:last-child', cube:'.matrix b:nth-child('+count+')',
      wake:'.wake-grid tbody tr[aria-current]'
    }[key];
    if (!target) return;
    const item = solution.querySelector(target);
    const timing = {duration:440, easing:'ease-out'};
    const ring = '0 0 0 3px var(--cue), 0 0 20px color-mix(in srgb,var(--cue) 58%,transparent)';
    // The cube is a single final pose. Avoid flashing the entire video nine times.
    if (key !== 'cube' || count === 1) {
      const frame = usingClip ? $('.lift-player') : screen;
      cueGlow = frame.animate([
        {boxShadow:ring}, {boxShadow:ring, offset:.36}, {boxShadow:'none'}
      ],timing);
    }
    if (key === 'guitar' || key === 'pen') {
      const ink = {backgroundColor:'var(--cue)', color:'var(--on-blueline)'};
      item.animate([
        {...ink, boxShadow:'0 0 12px color-mix(in srgb,var(--cue) 48%,transparent)'},
        {...ink, boxShadow:'none'}
      ],timing);
    } else {
      item.animate([{boxShadow:'0 0 0 2px var(--cue)'},{boxShadow:'none'}],timing);
    }
  }
  function resetAnswer() {
    cueGlow?.cancel();
    ++answerVersion;
    stopReveal();
    reference = null;
    revealed = displayedCase = -1;
    usingClip = false;
    solution.hidden = true;
    solution.removeAttribute('aria-busy');
    reveal.querySelector('video')?.pause();
    reveal.hidden = true;
    reveal.replaceChildren();
    solution.replaceChildren();
  }
  function stopReveal() {
    clearTimeout(revealTimer);
    revealTimer = null;
  }
  function renderStep(count, currentCase = -1) {
    if (!reference || (revealed === count && displayedCase === currentCase)) return;
    displayedCase = currentCase;
    revealed = count;
    const card = $('.scorecard');
    card.innerHTML = answerView(key,reference,count,currentCase);
    if (key !== 'wake' || currentCase === count-1) highlightAnswer(count);
    else cueGlow?.cancel();
    if (key === 'boat' && !count) solution.setAttribute('aria-busy','true');
    else solution.removeAttribute('aria-busy');
  }
  // These answers describe the final state. Only reveal them once the input
  // has stopped. Timers advance stills, never start another video.
  function afterCut() {
    if (revealTimer != null || !active) return;
    const times = spec.afterCut || spec.lifts.map(lift => 1000*lift.visible/spec.fps);
    const n = Math.max(0,revealed);
    if (n >= times.length) return;
    const delay = times[n] - (n ? times[n-1] : 0);
    revealTimer = setTimeout(() => {
      revealTimer = null;
      renderStep(n+1);
      afterCut();
    },delay);
  }
  // Gate the box, crop and answer on the same stopped frame.
  function atCloseup() {
    return !video.seeking && (video.ended || (video.paused && lastFrame >= spec.closeup));
  }
  const zoomButton = focus.querySelector('button');
  function setZoom(expanded) {
    focus.classList.toggle('expanded',expanded);
    zoomButton.setAttribute('aria-expanded',String(expanded));
    zoomButton.textContent = expanded ? 'Show less' : 'View close-up';
  }
  zoomButton.onclick = () => setZoom(!focus.classList.contains('expanded'));
  function clearFocus() {
    if (focus.hidden) return;
    focus.hidden = true;
    setZoom(false);
    $('.marks').replaceChildren();
    lastMarks = '';
  }
  function syncScore() {
    if (!reference || usingClip) return;
    if (key === 'boat') {
      const close = atCloseup();
      renderStep(close ? 1 : 0);
      if (!close) {
        const zoom = Math.max(0,Math.min(1,lastFrame/spec.closeup));
        $('.boat-view').style.setProperty('--boat-scale',.76+.28*zoom);
      }
    } else if (spec.cues) {
      // The active clip changes at its start. Its answer is only earned at its end.
      const currentCase = key === 'wake' && (lastFrame > 0 || !video.paused)
        ? observation(key,Math.max(0,lastFrame)).i : -1;
      renderStep(spec.cues.filter(frame => frame <= lastFrame).length,currentCase);
    } else if (lastFrame >= Number(slider.max) && video.readyState >= 2) {
      afterCut();
    } else {
      stopReveal();
      renderStep(0);
    }
  }
  function useInput() {
    if (!usingClip) return;
    usingClip = false;
    const clip = $('.lift-video');
    clip.pause();
    clip.currentTime = 0;
    reveal.hidden = true;
    reveal.querySelector('input').value = 0;
    revealed = -1;
    renderStep(0);
  }
  function showError(message) { problem.textContent = message; problem.hidden = false; }
  function controls() {
    const playing = !video.paused && !video.ended;
    $('.toggle').innerHTML = icon(playing?'pause':'play');
    $('.toggle').setAttribute('aria-label',playing?'Pause':'Play');
  }
  function stopTicks() {
    cancelAnimationFrame(raf);
    if (frameHandle != null) video.cancelVideoFrameCallback?.(frameHandle);
    frameHandle = null;
  }
  function update(seconds) {
    if (video.readyState >= 2 && $('.preview-frame').hidden === false) $('.preview-frame').hidden = true;
    const frame = Math.min(Number(slider.max), Math.floor(seconds*spec.fps + .001));
    if (segmentEnd !== null && seconds >= segmentEnd) {
      const end = Math.round(segmentEnd*spec.fps)-1;
      segmentEnd = null;
      seek(end);
      return;
    }
    lastFrame = frame;
    syncScore();
    slider.value = frame;
    const now = time(seconds)+' / '+time(video.duration || 0);
    if ($('output').textContent !== now) {
      $('output').textContent = now;
      slider.setAttribute('aria-valuetext',now);
    }
    if (key === 'guitar' || key === 'pen') return;
    if (spec.focus && !atCloseup()) {
      clearFocus();
      return;
    }
    const {i, boxes, region} = observation(key,frame);
    const marks = JSON.stringify(boxes);
    if (marks !== lastMarks) {
      $('.marks').innerHTML = boxes.map(([x,y,w,h],j) =>
        `<span style="left:${x}%;top:${y}%;width:${w}%;height:${h}%">${boxes.length>1?'<b>'+(j+1)+'</b>':''}</span>`).join('');
      lastMarks = marks;
    }
    if (spec.focus) {
      focus.hidden = false;
      const [x,y,w,h] = region;
      crop(focus.querySelector('canvas'),video,[x+w/2-2,y+h/2-1.15,4,2.3]);
      return;
    }
    // Tracking thumbnails unlock at their own timestamps, not halfway between frames.
    const current = progressive ? spec.frames.findLastIndex(start => start <= frame) : i;
    if (progressive) {
      $('.strip-head').hidden = film.hidden = current < 0 || (frame === 0 && video.paused);
    }
    if (current !== selected) {
      selected = current;
      for (const [j,button] of [...film.children].entries()) {
        if (progressive) button.inert = j > current;
        button.setAttribute('aria-current',String(j===current));
      }
    }
    const label = spec.labels[current] ?? '';
    const caption = $('.strip-head span');
    if (caption.textContent !== label) caption.textContent = label;
  }
  function tick() {
    stopTicks();
    if (!active || video.paused) return;
    if (video.requestVideoFrameCallback) {
      frameHandle = video.requestVideoFrameCallback((_,meta) => {
        frameHandle = null;
        if (!video.seeking) update(meta.mediaTime);
        tick();
      });
    } else {
      raf = requestAnimationFrame(() => { if (!video.seeking) update(video.currentTime); tick(); });
    }
  }
  function load() {
    if (!video.hasAttribute('src') || video.error) {
      problem.hidden = true;
      video.src = media(key);
    }
  }
  function play() {
    clearFocus();
    useInput();
    if (!active) activate();
    load();
    const current = video;
    current.play().catch(() => { if (current === video) controls(); });
  }
  function pause() {
    video.pause();
    stopTicks();
    controls();
  }
  function seek(frame) {
    if (!active) activate();
    pause();
    reveal.querySelector('video')?.pause();
    load();
    useInput();
    if (spec.focus && frame < spec.closeup) {
      clearFocus();
      renderStep(0);
    }
    pending = frame;
    if (!video.readyState) return;
    video.currentTime = (frame+.25)/spec.fps;
    pending = null;
  }
  function clearInspection() {
    segment.hidden = true;
    segmentEnd = null;
  }
  function inspect() {
    if (key !== 'wake' || !video.paused) return;
    const i = spec.frames.indexOf(lastFrame);
    if (i < 0) return;
    segment.hidden = false;
    segment.textContent = 'Play case '+(i+1);
    segment.onclick = () => {
      segmentEnd = (i+1)*4;
      video.currentTime = i*4+1;
      play();
    };
  }
  // A replay can be requested from below the video on a narrow screen.
  function showFrame() {
    if (usingClip) return;
    const bounds = screen.getBoundingClientRect();
    if (bounds.bottom < 80 || bounds.top > innerHeight) {
      screen.scrollIntoView({block:'center',behavior:'instant'});
    }
  }
  function replayWord(index) {
    showFrame();
    clearInspection();
    const start = index ? spec.cues[index-1]+1 : 0;
    segmentEnd = (spec.cues[index]+1)/spec.fps;
    video.currentTime = start/spec.fps;
    play();
  }
  function toggle() {
    if (!video.paused) return pause();
    if (video.ended) return replay();
    clearInspection();
    play();
  }
  function replay() {
    clearInspection();
    load();
    stopReveal();
    useInput();
    renderStep(0);
    video.currentTime = 0;
    if (screen.getBoundingClientRect().top < 0) root.scrollIntoView({block:'start', behavior:'instant'});
    play();
  }
  function choose(next) {
    if (key===next) return;
    if (video) {
      stopTicks();
      video.pause();
      video.remove();
      video.removeAttribute('src');
      video.load();
    }
    key = next; spec = examples[key];
    $('.preview-frame').innerHTML = still(key,key==='guitar'?2:0);
    $('.preview-frame').hidden = false;
    el.dataset.example = key;
    selected = lastFrame = -1;
    lastMarks = '';
    pending = null;
    problem.hidden = true;
    resetAnswer();
    clearInspection();
    const offset = spec.emphasis ? spec.question.lastIndexOf(spec.emphasis) : -1;
    if (offset < 0) question.textContent = spec.question;
    else {
      const mark = document.createElement('mark');
      mark.textContent = spec.emphasis;
      question.replaceChildren(spec.question.slice(0,offset), mark, spec.question.slice(offset+spec.emphasis.length));
    }
    for (const button of el.querySelectorAll('[data-key]')) button.setAttribute('aria-pressed',String(button.dataset.key===key));
    clearFocus();
    const hasStrip = progressive || key === 'wake';
    $('.strip-head strong').textContent = key === 'wake' ? 'Cases' : 'Keyframes';
    $('.strip-head').hidden = film.hidden = key !== 'wake';
    film.innerHTML = !hasStrip ? '' : spec.frames.map((frame,i) =>
      `<button aria-label="${spec.labels[i]}, frame ${frame}" title="${spec.labels[i]}">${detailStill(key,i)}<small>${key === 'wake' ? spec.labels[i] : stamp(spec,i)}</small></button>`).join('');
    for (const [i,button] of [...film.children].entries()) button.onclick = () => {
      showFrame();
      clearInspection(); seek(spec.frames[i]);
    };
    $('.marks').replaceChildren();
    $('.strip-head span').textContent = '';
    $('.speed').textContent = '1×';
    $('output').textContent = '0:00 / –:––';
    slider.value = 0;
    slider.disabled = true;
    const v = video = document.createElement('video');
    v.playsInline = v.muted = true;
    v.setAttribute('aria-label',spec.name);
    $('.source').prepend(v);
    const on = (event,fn) => v.addEventListener(event, () => { if (video===v) fn(); });
    on('loadedmetadata', () => {
      slider.disabled = false;
      slider.max = Math.round(v.duration * spec.fps)-1;
      if (pending!==null) seek(pending);
    });
    // The decoder may fire loadeddata before the first drawable frame reaches the canvas.
    const paintStill = () => {
      if (video === v && v.paused && !v.seeking) update(v.currentTime);
    };
    on('loadeddata', paintStill);
    on('canplay', paintStill);
    v.requestVideoFrameCallback?.(paintStill);
    on('play', () => { controls(); tick(); });
    on('pause', () => { controls(); stopTicks(); });
    on('seeking', () => {
      clearFocus();
      $('.marks').replaceChildren();
      lastMarks = '';
      stopReveal();
    });
    on('seeked', () => {
      if (v.seeking) return;
      update(v.currentTime);
      inspect();
      controls();
      tick();
    });
    on('ended', () => {
      update(Number(slider.max)/spec.fps);
      controls();
    });
    on('error', () => {
      clearFocus();
      controls();
      stopReveal();
      renderStep(0);
      showError('Video unavailable. Press play to retry.');
    });
    controls();
    if (active) activate();
  }
  function showLifts() {
    reveal.innerHTML = liftPlayer;
    const clip = $('.lift-video');
    const scorecard = $('.scorecard');
    function useReveal() {
      if (!usingClip) showFrame();
      pause();
      stopReveal();
      usingClip = true;
      reveal.hidden = false;
    }
    const {fps,lifts} = spec;
    const toggleClip = reveal.querySelector('.transport button');
    const position = reveal.querySelector('input');
    const toggleReveal = () => clip.paused ? playClip() : clip.pause();
    function clipControls() {
      const action = clip.ended ? 'replay' : clip.paused ? 'play' : 'pause';
      toggleClip.innerHTML = icon(action);
      toggleClip.setAttribute('aria-label', action[0].toUpperCase()+action.slice(1)+' reveal');
    }
    function playClip() {
      clip.play().catch(clipControls);
    }
    clipControls();
    $('.lift-player').onclick = toggleClip.onclick = toggleReveal;
    position.oninput = () => {
      clip.pause();
      useReveal();
      clip.currentTime = (Number(position.value)+.25)/fps;
    };
    function highlight(seconds) {
      if (!usingClip || !clip.isConnected) return;
      const frame = Math.floor(seconds*fps+.001);
      position.value = frame;
      const step = lifts[1].visible <= frame ? 1 : lifts[0].visible <= frame ? 0 : -1;
      renderStep(step+1);
      scorecard.querySelectorAll('.lifts button').forEach((button,i) => button.setAttribute('aria-current',String(i===step)));
    }
    $('.back-to-task').onclick = () => {
      useInput();
      renderStep(lifts.length);
      $('.toggle').focus({preventScroll:true});
    };
    scorecard.onclick = event => {
      if (event.target.closest('.watch-lifts')) {
        useReveal();
        clip.currentTime = 0;
        playClip();
        toggleClip.focus({preventScroll:true});
        return;
      }
      const button = event.target.closest('.lifts button');
      if (!button) return;
      const index = Number(button.dataset.lift);
      useReveal();
      clip.pause();
      clip.currentTime = (lifts[index].still + .25)/fps;
      toggleClip.focus({preventScroll:true});
    };
    clip.onplay = () => {
      if (!usingClip || !clip.isConnected) { clip.pause(); return; }
      highlight(clip.currentTime);
      clipControls();
    };
    clip.onpause = clip.onended = clipControls;
    clip.onerror = () => { if (clip.isConnected) showError('The reveal video is unavailable.'); };
    clip.onseeked = () => { highlight(clip.currentTime); clipControls(); };
    if (clip.requestVideoFrameCallback) {
      const sync = (_,meta) => {
        if (!clip.isConnected) return;
        if (!clip.seeking) highlight(meta.mediaTime);
        clip.requestVideoFrameCallback(sync);
      };
      clip.requestVideoFrameCallback(sync);
    } else clip.ontimeupdate = () => highlight(clip.currentTime);
    clip.defaultPlaybackRate = clip.playbackRate = .5;
  }
  async function showAnswer() {
    if (reference) { syncScore(); return; }
    const token = ++answerVersion;
    try {
      const result = (await answers())[key];
      if (answerVersion!==token) return;
      const total = spec.cues?.length ?? spec.lifts?.length ?? spec.afterCut?.length ?? 1;
      if (result?.reward!==1 || result.scores?.length!==total+1 ||
          result.scores[0]!==0 || result.scores[total]!==1) throw Error('Unverified scores');
      reference = result;
      solution.innerHTML = '<div class="scorecard"></div>';
      if (key === 'pen') $('.scorecard').onclick = event => {
        const word = event.target.closest('[data-word]');
        if (word) replayWord(Number(word.dataset.word));
      };
      solution.hidden = false;
      renderStep(0);
      if (key === 'bowls') showLifts();
      syncScore();
    } catch {
      if (token !== answerVersion) return;
      resetAnswer();
      showError('The verified answer is unavailable. Please try again.');
    }
  }

  function activate() {
    active = true;
    load();
    showAnswer();
  }
  function deactivate() {
    active = false;
    stopReveal();
    reveal.querySelector('video')?.pause();
    video.pause();
    stopTicks();
  }
  $('.replay').onclick = replay;
  screen.onclick = $('.toggle').onclick = toggle;
  $('.speed').onclick = event => {
    video.playbackRate = video.playbackRate === 1 ? .5 : video.playbackRate === .5 ? .25 : 1;
    event.currentTarget.textContent = video.playbackRate+'×';
  };
  slider.oninput = () => {clearInspection(); seek(Number(slider.value));};
  for (const tab of el.querySelectorAll('[data-key]')) tab.onclick = () => {
    choose(tab.dataset.key);
    if (!active) activate();
  };
  choose(keys[0]);
  root.querySelector('.players').append(el);
  return {el, nav, activate, deactivate, resetAnswer};
}

const players = chapters.map(chapter);
let selected;
let inView = false;
function select(player) {
  if (selected === player) return;
  if (selected) {
    selected.deactivate();
    selected.resetAnswer();
    selected.el.hidden = true;
    selected.nav.removeAttribute('aria-current');
  }
  selected = player;
  selected.el.hidden = false;
  selected.nav.setAttribute('aria-current','true');
  if (inView && !document.hidden) selected.activate();
}

// Keep category URLs shareable, without jumping down to the video on each click.
for (const player of players) {
  player.nav.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button) return;
    event.preventDefault();
    if (location.hash !== player.nav.hash) history.pushState(null, '', player.nav.hash);
    select(player);
  });
}
function fromHash() {
  const match = players.find(player => player.nav.hash === location.hash);
  if (match) {
    select(match);
    root.scrollIntoView({block:'start',behavior:'instant'});
  } else if (!selected || !location.hash || location.hash === '#showcase') select(players[0]);
}
fromHash();
window.addEventListener('hashchange', fromHash);

function syncPlayback() {
  if (inView && !document.hidden) selected.activate();
  else selected.deactivate();
}
new IntersectionObserver(entries => {
  inView = entries.at(-1).isIntersecting;
  syncPlayback();
}).observe(root);
document.addEventListener('visibilitychange',syncPlayback);
