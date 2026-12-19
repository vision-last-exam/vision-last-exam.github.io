// Each time is a zero-based decoded frame. Regions use percentages of the
// uncropped input, independent of the size or aspect ratio of the player.
export const chapters = [
  ['sensing', 'Superhuman Sensory Perception', 'guitar', 'boat'],
  ['tracking', 'Hyper-Capacity Tracking', 'bowls', 'cards', 'cube'],
  ['decoding', 'Superhuman Inverse Decoding', 'pen', 'wake'],
];

export const examples = {
  guitar: {
    unit:'plucks', metric:'Sequence alignment with pitch-set overlap',
    // Observed string vibration peaks. One double stop is one event.
    cues:[5,16,27,39,50,61,72,83,105,116,127,138,151,162,174,196,207,218,229,251,262,273,285,294,306,317,339,350,362],
    name: 'Silent guitar', question: 'Which notes can you recover from the vibrating strings?', emphasis: 'Which notes',
    fps: 179/6,
    frames: [0, 66, 165, 231, 363],
    labels: ['String detail', 'String ripple', 'Short waves', 'Long waves', 'Final vibrations'],
    regions: [[34,13,12,68],[25,11,11,66],[42,9,14,70],[52,9,16,70],[63,12,15,72]],
  },
  boat: {
    unit:'name', metric:'Character accuracy for the complete name',
    name: 'Distant text', question: 'What name is printed on the sailboat’s blue cover?', emphasis: 'What name',
    fps: 30, focus: true,
    // Centres of the same sailboat's side cover in the 1920 x 1080 source.
    track: [[0,975,540],[30,970,540],[60,967,538],[90,969,538],[120,968,540],
      [150,970,539],[180,973,543],[210,977,546],[240,975,548],[255,979,546],[270,982,543]],
    closeup: 269,
    frames: [0,144,210,237,252,269], // Original overview sprite for navigation.
  },
  cards: {
    unit:'cards', metric:'Correct cards in their final positions',
    cues:[840,930,1020], order:[1,0,2], // The middle card lands first.
    name: 'Card shuffle', question: 'Which three cards are face down at the end?', emphasis: 'Which three cards',
    fps: 30,
    frames: [162,490,770,924,1078,1140],
    labels: ['Card faces','Interleaving','The spread','Two cards drawn','Third card drawn','Final positions'],
    regions: [[41,31,47,38],[26,29,57,32],[24,23,58,26],[26,49,38,22],[22,45,60,25],[27,28,56,23]],
  },
  cube: {
    unit:'cells', metric:'Correct bottom-face cells in reading order',
    afterCut:[0,150,300,450,600,750,900,1050,1200], // ms after the final pose
    name: 'Masked cube', question: 'What does the bottom face look like at the end?', emphasis: 'bottom face',
    fps: 30,
    frames: [0,94,235,282,470,716],
    labels: ['White face','Yellow, orange and blue','Starting grip','After masking','Hand position','Final grip'],
    regions: [[24,0,51,69],[24,1,53,72],[19,7,45,67],[0,8,47,69],[0,18,48,61],[55,31,45,64]],
  },
  bowls: {
    unit:'lifts', metric:'Correct counts in lift order',
    name: 'Stacked bowls', question: 'How many new red balls will each bowl reveal, starting with the top one?', emphasis: 'How many new red balls',
    fps: 60,
    frames: [0,180,630,740,810,869],
    labels: ['Starting positions','Right bowl lifted','Ball above the rim','Stacking the bowls','Ball in hand','Final stack'],
    regions: [[19,16,52,26],[45,19,30,34],[13,14,30,30],[50,12,35,50],[8,42,23,35],[55,17,27,45]],
    // The reveal starts on source frame 930. Times below are relative to that cut.
    lifts: [
      {label:'Top bowl', visible:962-930, still:972-930},
      {label:'Bottom bowl', visible:1041-930, still:1054-930},
    ],
  },
  pen: {
    unit:'words', metric:'50% word accuracy + 50% character accuracy',
    cues:[185,366,541,800], // Presentation cues, not word-level ground truth.
    name: 'Hidden handwriting', question: 'What did the writer write?', emphasis: 'write',
    fps: 30,
    frames: [0,159,318,477,636,795],
    labels: ['Initial grip','Barrel angle','Hand movement','Pen position','Grip shift','Final position'],
    regions: [[30,9,24,82],[35,9,24,82],[43,9,24,82],[55,9,24,82],[62,9,24,82],[74,9,24,82]],
  },
  wake: {
    unit:'cases', metric:'Correct flow labels in the six cases',
    cues:[79,159,239,319,399,479], // Last frame of each four-second case.
    name: 'Wind tunnel', question: 'The airfoil on the left is hidden. In each of the six cases, what do the smoke trails on the right reveal about its flap position and flow state?',
    emphasis: 'each of the six cases',
    fps: 20,
    frames: [40,120,200,280,360,440],
    labels: ['Case 1','Case 2','Case 3','Case 4','Case 5','Case 6'],
  },
};

// Do not interpolate identities between observations or across occlusions.
export function observation(key, frame) {
  const spec = examples[key];
  if (spec.focus) {
    const j = spec.track.findIndex(([f]) => f >= frame);
    const end = j < 0 ? spec.track.length-1 : Math.max(1,j);
    const [a,x,y] = spec.track[end-1], [b,u,v] = spec.track[end];
    const t = Math.min(1, Math.max(0, (frame-a)/(b-a)));
    const cx = (x+(u-x)*t)/19.2, cy = (y+(v-y)*t)/10.8;
    const region = [cx-2.3,cy-2.45,4.6,4.9];
    return {region, boxes:[region]};
  }
  if (key === 'wake') {
    const i = Math.min(spec.frames.length-1, Math.floor(frame/(4*spec.fps)));
    return {i, boxes:[]};
  }
  const i = spec.frames.reduce((best, f, j) =>
    Math.abs(frame - f) < Math.abs(frame - spec.frames[best]) ? j : best, 0);
  const distance = Math.abs(frame - spec.frames[i]);
  const region = spec.regions[i];
  let boxes = [];
  if (key === 'bowls' && i > 0 && distance <= 8) boxes = [region];
  return {i, region, boxes};
}

const suits = {D:'♦', S:'♠', H:'♥', C:'♣'};
const colors = {R:'red', W:'white', Y:'yellow', G:'green', B:'blue', O:'orange'};
const flows = {
  high_lift_flap: ['Deflected', 'High lift'],
  stalled_plain: ['Retracted', 'Stalled'],
  zero_lift_flap: ['Deflected', 'Zero lift'],
  attached_lift_plain: ['Retracted', 'Attached lift'],
  zero_lift_plain: ['Retracted', 'Zero lift'],
};

function wakeTable(cases, count, current) {
  const rows = Object.entries(cases).map(([number,label],i) => {
    const active = i === current ? ' aria-current="true"' : '';
    const cells = i < count
      ? flows[label].map(value => `<td>${value}</td>`).join('')
      : '<td colspan="2"><span class="wake-wait" role="img" aria-label="Awaiting result"></span></td>';
    return `<tr${active}><th scope="row">${number.padStart(2,'0')}</th>${cells}</tr>`;
  }).join('');
  return `<table class="wake-grid" aria-label="Wind tunnel ground truth">
    <thead><tr><th scope="col">Case</th><th scope="col">Flap position</th><th scope="col">Flow state</th></tr></thead>
    <tbody>${rows}</tbody></table>`;
}

const escapeText = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

export function still(key, i) {
  const last = examples[key].frames.length - 1;
  return '<span aria-hidden="true" class="shot" style="background-image:url(./static/samples/'+key+'.jpg);--rows:'+(last+1)+';--y:'+100*i/last+'%"></span>';
}

// Crops come from the same decoded frames as the full-size video.
export function detailStill(key, i) {
  const count = key==='bowls-reveal' ? 2 : examples[key].frames.length;
  return `<span aria-hidden="true" class="detail-shot" style="background-image:url(./static/samples/${key}-details.jpg);background-size:100% ${100*count}%;background-position:center ${100*i/(count-1)}%"></span>`;
}

// Scores are exported from the original graders. The binary reward applies
// only to an exact answer. Screen readers can access continuous_score.
function scoreView(spec, result, count) {
  const total = result.scores.length-1;
  const exact = count === total ? result.reward : 0;
  const score = result.scores[count];
  const percent = Number((score*100).toFixed(2))+'%';
  const check = '<span class="verified"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="m6.6 12.2 3.6 3.6 7.3-7.6" pathLength="1"/></svg></span>';
  let units = count+'/'+total+' '+spec.unit;
  if (spec.unit === 'words') {
    const text = result.answer.text;
    const prefix = text.split(' ').slice(0,count).join(' ');
    units += ' · '+prefix.length+'/'+text.length+' chars';
  }
  const clock = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>';
  return `<strong class="task-label">${exact ? check : clock}Ground Truth</strong>
    <span class="visually-hidden">${spec.metric}. ${units}, score ${percent}.</span>`;
}

export const liftPlayer = '<div class="lift-player"><video class="lift-video" src="./static/samples/bowls-reveal.mp4" preload="auto" muted playsinline aria-label="Both bowls lifted in sequence"></video></div>'+
  '<div class="transport"><button aria-label="Play reveal"></button>'+
  '<input type="range" min="0" max="148" step="1" value="0" aria-label="Reveal frame"><output>0.5×</output><button class="back-to-task">Back to task</button></div>';

// A decorative pick and six strings, independent of the reference pitches.
function guitarStrings(count) {
  if (count > 1) return '';
  return `<svg class="strings${count ? ' leaving' : ''}" viewBox="0 0 300 144" aria-hidden="true">
    <defs>
      <linearGradient id="guitar-ink" x2="1" y2=".65">
        <stop stop-color="var(--accent)"/><stop offset="1" stop-color="var(--label-color)"/>
      </linearGradient>
      <path id="guitar-pick" d="M150 110C140 110 114 74 114 57C114 43 131 36 150 36S186 43 186 57C186 74 160 110 150 110Z"/>
    </defs>
    <g stroke="url(#guitar-ink)" stroke-width="1.35">
      <path opacity=".4" d="M0 44C55 44 62 39 96 53S173 61 202 43S251 44 300 44"/>
      <path opacity=".55" d="M0 55C46 55 56 30 103 60S181 73 212 50S255 55 300 55"/>
      <path opacity=".8" d="M0 66C52 66 68 24 115 66S187 102 219 69S261 66 300 66"/>
      <path opacity=".7" d="M0 78C43 78 62 117 111 77S178 41 216 76S260 78 300 78"/>
      <path opacity=".5" d="M0 89C45 89 62 114 106 88S175 72 206 93S263 89 300 89"/>
      <path opacity=".35" d="M0 100C57 100 65 108 99 94S172 82 203 101S251 100 300 100"/>
    </g>
    <use class="pick" href="#guitar-pick"/>
    <use class="pick-tint" href="#guitar-pick"/>
    <g class="pick-note">
      <path d="M141 79V58L163 53V74M141 64L163 59"/>
      <ellipse cx="136" cy="79" rx="5" ry="3.7" transform="rotate(-22 136 79)"/>
      <ellipse cx="158" cy="74" rx="5" ry="3.7" transform="rotate(-22 158 74)"/>
    </g>
  </svg>`;
}

// The illustration follows the zoom without spelling the answer before the cut.
function boatView(name) {
  const subject = name ? '' : `<g class="sailboat" stroke="var(--accent)" stroke-width="1.8">
    <path d="M150 92V30M150 31l-13 4 13 4" />
    <path fill="var(--accent)" fill-opacity=".1" d="M144 44Q119 64 118 83L144 78Z"/>
    <path fill="var(--accent)" fill-opacity=".18" d="M156 39Q177 56 183 85L156 79Z"/>
    <path fill="var(--accent)" fill-opacity=".13" d="M111 91Q150 94 189 89L179 101H121Z"/>
  </g>`;
  const corners = name
    ? 'M66 55v-7q0-5 5-5h8M221 43h8q5 0 5 5v7M66 87v7q0 5 5 5h8M221 99h8q5 0 5-5v-7'
    : 'M94 36v-8q0-5 5-5h8M193 23h8q5 0 5 5v8M94 114v8q0 5 5 5h8M193 127h8q5 0 5-5v-8';
  return `<div class="boat-view">
    <svg viewBox="0 0 300 150" aria-hidden="true">
      <defs>
        <linearGradient id="sea-ink">
          <stop stop-color="var(--accent)" stop-opacity="0"/>
          <stop offset=".35" stop-color="var(--accent)"/>
          <stop offset=".65" stop-color="var(--label-color)"/>
          <stop offset="1" stop-color="var(--label-color)" stop-opacity="0"/>
        </linearGradient>
      </defs>
      ${subject}
      <g stroke="url(#sea-ink)" stroke-width="1.4">
        <path opacity=".7" d="M0 105Q15 99 30 105T60 105T90 105T120 105T150 105T180 105T210 105T240 105T270 105T300 105"/>
        <path opacity=".35" d="M0 113Q15 107 30 113T60 113T90 113T120 113T150 113T180 113T210 113T240 113T270 113T300 113"/>
      </g>
      <path stroke="var(--label-color)" stroke-width="2" d="${corners}"/>
    </svg>
    ${name ? `<p class="transcript">${escapeText(name)}</p>` : ''}
  </div>`;
}

// Task-specific line art for the empty answer area. No reference values here.
const illustrations = {
  bowls: `<path d="M103 83Q107 119 150 119T197 83Q150 99 103 83Z"/>
    <ellipse cx="150" cy="83" rx="47" ry="8"/>
    <path d="M111 49Q116 82 150 82T189 49Q150 63 111 49Z" style="fill:var(--sheet);fill-opacity:1"/>
    <ellipse cx="150" cy="49" rx="39" ry="7"/>
    <path d="M134 121v3h32v-3M119 92q6 12 19 15M127 60q6 9 15 11" fill="none"/>`,
  cards: `<g transform="rotate(-22 150 110)"><rect x="121" y="33" width="54" height="78" rx="6"/>
    <path d="M129 44v23M135 44v9"/></g>
    <g transform="rotate(22 150 110)"><rect x="125" y="33" width="54" height="78" rx="6"/>
    <path d="M171 44v23M165 44v9"/></g>
    <rect x="123" y="37" width="54" height="80" rx="6" style="fill:var(--sheet);fill-opacity:1"/>
    <rect x="128" y="42" width="44" height="70" rx="3"/>
    <path d="M150 55l15 22-15 22-15-22zM150 66l7 11-7 11-7-11z"/>`,
  cube: `<path d="M150 24l45 24v54l-45 24-45-24V48Z"/>
    <path d="M105 48l45 24 45-24v54l-45 24V72M120 40l45 24v54M135 32l45 24v54M165 32l-45 24v54M180 40l-45 24v54M105 66l45 24 45-24M105 84l45 24 45-24" fill="none"/>
    <path d="M150 72v54l45-24V48Z" stroke="none" fill-opacity=".12"/>`,
  pen: `<g transform="rotate(42 153 72)">
    <path d="M140 56V25q0-10 13-10t13 10v31zM140 56h26v7h-26zM140 63l-6 23 19 27 19-27-6-23Z"/>
    <path d="M146 29v19M153 113V87" fill="none"/><circle cx="153" cy="83" r="4"/></g>
    <path d="M126 103c-27 12-12 23 11 10s38-15 27-3 16 6 34-5" fill="none"/>`,
  wake: `<path d="M102 81C82 72 117 53 152 62L207 77Q149 74 102 81Z"/>
    <path d="M78 64c39-32 77-14 118-5M83 49c34-21 83-9 109-5M83 86c34 18 74 2 113 2M95 105q33 7 93-3" fill="none"/>
    <path d="M205 64c21 8 29-6 18-9-6-2-11 4-6 6M208 88c25-7 30 8 20 10-7 1-10-5-5-7" fill="none"/>`,
};

function waitingArt(key) {
  const ink = 'ink-'+key;
  return `<svg class="task-art" viewBox="0 0 300 150" aria-hidden="true">
    <defs>
      <linearGradient id="${ink}" gradientUnits="userSpaceOnUse" x1="90" y1="35" x2="205" y2="112">
        <stop stop-color="var(--accent)"/><stop offset="1" stop-color="var(--label-color)"/>
      </linearGradient>
    </defs>
    <g class="guides" stroke="url(#${ink})" opacity=".42" stroke-width="1.2">
      <path d="M0 75H75M225 75H300M30 66H62M238 66H270M30 84H62M238 84H270"/>
    </g>
    <g stroke="url(#${ink})" fill="url(#${ink})" fill-opacity=".09" stroke-width="1.85">${illustrations[key]}</g>
  </svg>`;
}

export function answerView(key, result, count, currentCase = -1) {
  const {answer} = result;
  const spec = examples[key];
  let visual;
  if (key === 'wake' && currentCase >= 0) {
    visual = wakeTable(answer.cases,count,currentCase);
  } else if (!count && illustrations[key]) {
    visual = waitingArt(key);
  } else if (key === 'bowls') {
    const stills = spec.lifts.map(({label},i) => i >= count ? '' :
      `<button data-lift="${i}" title="View the ${label.toLowerCase()} lift">
        ${detailStill('bowls-reveal',i)}<span>${label}</span>
        <strong>${escapeText(answer.counts[i])} new red balls</strong></button>`).join('');
    visual = `<div class="lift-results"><div class="lifts" role="group" aria-label="Inspect each lift">${stills}</div>
      ${count===spec.lifts.length ? '<button class="watch-lifts">Replay lifts</button>' : ''}</div>`;
  } else if (key === 'cards') {
    const positions = ['Left','Middle','Right'];
    visual = '<div class="faces" aria-label="Left to right">'+answer.cards.map((c,i) => {
      if (spec.order.indexOf(i) >= count) return '<span class="card-back" aria-hidden="true"></span>';
      const rank = escapeText(c.slice(0,-1)), suit = suits[c.at(-1)];
      const tone = /[DH]$/.test(c) ? 'red-suit' : 'black-suit';
      return `<span class="${tone}" aria-label="${positions[i]} ${escapeText(c)}"><b>${rank}</b>${suit}</span>`;
    }).join('')+'</div>';
  } else if (key === 'cube') {
    visual = '<div class="orientation"><div>Bottom face · D<small>Front edge at the top</small></div><div class="matrix">'+
      answer.grid.flat().map((c,i)=> i<count ? '<b class="'+colors[c]+'">'+escapeText(c)+'</b>' : '<b class="pending"></b>').join('')+'</div></div>';
  } else if (key === 'guitar') {
    // Reserve empty grid cells so the card stays the same height at every width.
    const notes = answer.events.map((event,i) => {
      if (i >= count) return '<li aria-hidden="true"></li>';
      const pitches = event.map(note=>escapeText(note).replace('b','♭')).join('<br>');
      return `<li${i===count-1 ? ' aria-current="true"' : ''}><small>${String(i+1).padStart(2,'0')}</small><span>${pitches}</span></li>`;
    }).join('');
    visual = `<div class="note-sequence">${guitarStrings(count)}<ol class="notes" aria-label="Plucks in chronological order">${notes}</ol></div>`;
  } else if (key === 'boat') {
    visual = boatView(count ? answer.text : '');
  } else if (key === 'pen') {
    const words = answer.text.split(' ').slice(0,count).map((word,i) =>
      `<button data-word="${i}" title="Replay this motion" aria-label="Replay motion for ${escapeText(word)}">${escapeText(word)}</button>`);
    visual = `<p class="transcript">${words.join(' ')}</p>`;
  }
  if (illustrations[key]) visual = `<div class="answer-stage">${visual}</div>`;
  return scoreView(spec,result,count)+visual;
}
