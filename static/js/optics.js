import {glyph,icons,domains} from './fields.js?v=vle10m341870'
// Draw the diagrams in page coordinates so they stay sharp at every zoom level.
const ns = 'http://www.w3.org/2000/svg'
const still = matchMedia('(prefers-reduced-motion: reduce)')
const ease = 'cubic-bezier(.19,.77,.24,1)'
function svg(target, tag, attrs) {
  const el = document.createElementNS(ns, tag)
  for (const [key, val] of Object.entries(attrs)) el.setAttribute(key, val)
  target.append(el)
  return el
}

// Two bundles of light, with a clear area for the title. Scroll moves the bundles
// at different speeds. The animation only changes their composite transforms.
for (const field of document.querySelectorAll('.light-field')) {
  const end = field.closest('.signoff')
  const cover = field.classList.contains('cover-light')
  const art = svg(field, 'svg', {viewBox:'0 0 1600 464', preserveAspectRatio:'none'})
  for (let side = 0; side < 2; side++) {
    const wing = svg(art,'g',{class:'wing'})
    const lines = svg(wing,'g', {transform:side ? 'translate(1600 0) scale(-1 1)' : ''})
    for (let i=0; i<65; i++) {
      const t = i/64
      const y = (end ? 124 : 38) + t * 367
      const sweep = side ? 36 : 0
      const d = cover
        ? 'M-12 '+(410-350*t)+' Q110 '+(48+280*t)+' 280 '+(155+98*t)+' T695 '+(-110+470*t)
        : end
        ? 'M-32 '+y+' C200 '+(470-240*t)+' 400 '+(35+380*t)+' 800 '+(322+72*t)+' S1260 300 1632 '+(242+150*t)
        : 'M-32 '+y+' C214 '+(y-14-sweep)+' 280 '+(462-320*t)+' 512 '+(340-80*t+sweep)+' S840 '+(262+75*t)+' 1070 '+(204+150*t)
      svg(lines,'path',{d, opacity: .16 + .49 * Math.sin(t*Math.PI), 'stroke-width':i%8 ? 1 : 1.6})
    }
  }
}

// One long mark for every task. The three sectors and numbers come from the
// accessible directory, which still works without this drawing.
const rows = [...document.querySelectorAll('.vle-domains li')]
const counts = rows.map(el => +el.querySelector('.count b').textContent)
const total = counts.reduce((a,b)=>a+b,0)
const dial = document.querySelector('.iris-dial')
const readout = document.querySelector('.iris-key')
const polar = (r,u) => [r*Math.cos(u),r*Math.sin(u)].map(n=>n.toFixed(2)).join(' ')
const tau = Math.PI*2
const start = -Math.PI/2
const step = tau/total
const sector = (r,a,b) => 'M'+polar(r,a)+' A'+r+' '+r+' 0 '+(b-a>Math.PI?1:0)+' 1 '+polar(r,b)
const engraving = svg(dial,'g',{class:'engraving'})
for (const r of [88,98,193,236]) svg(engraving,'circle',{r})
for (let i=0;i<60;i++) {
  const u = i*tau/60
  svg(engraving,'path',{d:'M'+polar(239,u)+'L'+polar(i%5?242:250,u)})
}
const types=['sensing','tracking','decoding']
const names=['Micro-Perception','Hyper-Capacity','Super-Decoding']
const filaments=svg(dial,'g',{class:'filaments'})
// Twelve overlapping shutter blades underneath the three calibrated arcs.
for (let i=0;i<12;i++) {
  const blade=svg(filaments,'g',{transform:'rotate('+i*30+')'})
  svg(blade,'path',{class:'blade',d:'M0 -99 Q109 -105 166 -91 A189 189 0 0 0 98 -162 Q-22 -149 -49.5 -85.74 A99 99 0 0 1 0 -99Z'})
}
let n=0
const slices=rows.map((row,i) => {
  const group=svg(dial,'g',{class:'sector'})
  const a=start+n*step, b=a+step*counts[i]
  const middle=(a+b)/2
  svg(group,'path',{class:'band',d:sector(147,a+.018,b-.018)})
  svg(group,'path',{class:'arc',d:sector(196,a+.018,b-.018),pathLength:1})
  for (let k=0;k<counts[i];k++,n++) {
    const u=(n+.5)*step+start
    const mark=svg(group,'path',{class:'mark',d:'M'+polar(207,u)+'L'+polar(227,u)})
    mark.style.setProperty('--lag',Math.round(n/total*750)+'ms')
    svg(group,'path',{class:'fiber',d:'M'+polar(102,u-.44)+' Q'+polar(128,u-.06)+' '+polar(187,u)})
  }
  const point=svg(group,'g',{class:'iris-symbol',transform:'translate('+polar(151,middle)+')'})
  svg(point,'circle',{r:25})
  svg(point,'path',{d:icons[types[i]],transform:'translate(-14 -14) scale(1.1667)'})
  const hit=svg(group,'path',{class:'hit',d:sector(164,a,b)})
  const link=row.querySelector('a')
  const thumb=link.querySelector('.thumb')
  thumb.innerHTML=glyph(types[i])
  const show=e=>{if(e.pointerType!=='touch') focusGroup(i)}
  for (const el of [hit,row]) {
    el.addEventListener('pointerenter',show)
    el.addEventListener('pointerleave',()=>focusGroup(-1))
  }
  hit.addEventListener('click',()=>link.click())
  row.addEventListener('focusin',()=>focusGroup(i))
  row.addEventListener('focusout',()=>focusGroup(-1))
  return group
})
function focusGroup(i) {
  dial.classList.toggle('selected',i!==-1)
  slices.forEach((el,j)=>{
    el.classList.toggle('active',i===j)
    rows[j].classList.toggle('active',i===j)
  })
  readout.querySelector('strong').textContent=counts[i] ?? total
  readout.querySelector('span').textContent=names[i] ?? 'tasks'
  readout.style.color=i<0?'':'var(--c'+(i+1)+')'
  if (!still.matches) readout.animate([{opacity:.52,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:360,easing:ease})
}
dial.parentElement.classList.add('drawn')

const track = document.querySelector('.media-track')
for (const term of document.querySelectorAll('.media-mix dd')) {
  const segment = document.createElement('i')
  segment.style.flexGrow = term.textContent
  track.append(segment)
}

// A diagram of the verification step. Separate media planes feed the same lens.
const plate = document.querySelector('.verifier')
const rays = svg(plate,'g',{class:'rays'})
for (let i=0; i<=24;i++) {
  const y=60+i*4.8
  svg(rays,'path',{pathLength:1,d:'M128 '+y+' L260 '+y+' L440 118 L526 '+(78+3.33*i)})
}
for (let i=0;i<3;i++) {
  const p=svg(plate,'g',{class:'plane',transform:'translate('+(13+33*i)+' 0)'})
  svg(p,'path',{d:'M0 35 L70 65 L70 201 L0 171 Z'})
  for(let k=1;k<7;k++) {
    svg(p,'path',{d:'M'+k*10+' '+(35+4.285*k)+'v136 M0 '+(35+k*19.43)+' l70 30'})
  }
}
const glass=svg(plate,'g',{class:'glass'})
for (let k=-20;k<=20;k++) {
  const shift=45*Math.sin(k/20*Math.PI*.5)
  svg(glass,'ellipse',{cx:260+shift,cy:118,rx:27*Math.cos(k/20*Math.PI*.5)+.1,ry:99*Math.cos(k/20*Math.PI*.5)+.1})
}
for(const r of [22,9,3]) svg(plate,'circle',{class:'focus',cx:440,cy:118,r})
svg(plate,'path',{class:'cross',d:'M440 30v64 M440 142v64'})

// Re-rank the same DOM links when changing the denominator. The values stay
// exact throughout, only positions and the length of the ink are interpolated.
const plot=document.querySelector('.performance')
const controls=plot.querySelector('.chart-filters')
const models = [...plot.querySelectorAll('li')].map(li => ({
  li, successes:[parseInt(li.querySelector('.passed').textContent), ...li.dataset.passed.split(' ').map(Number)]
}))
const groups=[total,...counts,...domains.map(d=>d.size)]
for (const model of models) {
  const name=model.li.querySelector('.model-label').textContent
  model.successes.push(...domains.map(domain=>domain.passed[name]))
}
const choice=plot.querySelector('.domain-choice select')
domains.forEach(domain=>choice.add(new Option(domain.name,domain.id)))
choice.onchange=()=>compare(choice.selectedIndex ? choice.selectedIndex+3 : 0)
choice.parentElement.hidden=false
const title=plot.querySelector('#rate-title')
const buttons=[...controls.querySelectorAll('button')]

// Each ray is one unit of the denominator. The illuminated portion shows a
// count, not the identities or order of individual tasks.
const exposure=plot.querySelector('.exposure')
const field=exposure.querySelector('svg')
const raysBySize=new Map()
function bundle(size) {
  if (raysBySize.has(size)) return raysBySize.get(size)
  const wrap=svg(field,'g',{})
  // Keep small domains readable while preserving the same left-to-right scale.
  const weight=Math.max(1.3,Math.min(24,160/size))
  const amplitude=Math.min(1,size/25)
  wrap.style.setProperty('--weight',weight)
  const rays=[]
  for (let k=0;k<size;k++) {
    const t=(k+.5)/size
    const wave=Math.sin(Math.PI*t)
    const x=16+448*t
    const y=140-35*amplitude*Math.cos(2*Math.PI*(t-.22))
    const lean=70*amplitude*Math.sin(2*Math.PI*t)
    const h=66+amplitude*(Math.pow(Math.sin(Math.PI*(2.05*t+.025)),2)*73-42)
    const ray=svg(wrap,'path',{class:'ray',d:'M'+x+' '+(y-h)+' Q'+(x+lean*.65)+' '+(y+wave*18)+' '+(x+lean*.40)+' '+(y+h)})
    ray.style.setProperty('--delay',Math.round(t*440)+'ms')
    rays.push(ray)
  }
  const group={wrap,rays}
  raysBySize.set(size,group)
  return group
}
let selected=0
let activeModel
function inspect(model) {
  const count=model.successes[selected]
  const size=groups[selected]
  const {wrap,rays}=bundle(size)
  if (activeModel===model && wrap.classList.contains('shown')) return
  activeModel=model
  for (const group of raysBySize.values()) group.wrap.classList.toggle('shown',group.wrap===wrap)
  exposure.dataset.family=model.li.dataset.family
  exposure.querySelector('strong').textContent=count
  exposure.querySelector('.exposure-total span').textContent=' / '+size
  exposure.querySelector('b').textContent=model.li.querySelector('.model-label').textContent
  rays.forEach((path,k)=>path.classList.toggle('lit',k<count))
  if (!still.matches) exposure.querySelector('.exposure-caption').animate(
    [{opacity:.64,transform:'translateY(4px)'},{opacity:1,transform:'none'}],
    {duration:330,easing:ease})
}
let leader=models[0]
for (const model of models) {
  model.li.addEventListener('pointerenter',e=>{ if(e.pointerType!=='touch') inspect(model) })
  model.li.addEventListener('focusin',()=>inspect(model))
}
const list=plot.querySelector('ol')
list.addEventListener('pointerleave',()=>inspect(models.find(m=>m.li.contains(document.activeElement)) || leader))
list.addEventListener('focusout',e=>{ if (!list.contains(e.relatedTarget)) inspect(leader) })
exposure.hidden=false
inspect(leader)

// A model click should open the breakdown the reader just compared.
const resultLinks=[...document.querySelectorAll('.lb-preview a')].map(a=>[a,a.getAttribute('href')])
const capabilityKeys=['','perception','tracking','decoding']
function compare(index) {
  if (selected===index) return
  const size=groups[index]
  const sorted=[...models].sort((a,b)=>b.successes[index]-a.successes[index])
  selected=index
  const domain=domains[index-4]
  choice.value=domain?.id ?? ''
  choice.parentElement.classList.toggle('chosen',!!domain)
  for (const [link,base] of resultLinks) {
    const join=base.includes('?') ? '&' : '?'
    link.setAttribute('href', domain ? base+join+'domain='+domain.id : index ? base+join+'capability='+capabilityKeys[index] : base)
  }
  leader=sorted[0]
  inspect(leader)
  const before=sorted.map(({li})=>[li,li.querySelector('i'),li.querySelector('.rate-plot b')].map(el=>el.getBoundingClientRect()))
  plot.classList.add('compared')
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed', i===index))
  const maxRate=Math.max(...sorted.map(m=>m.successes[index]/size))
  const ceiling=domain ? 1 : (maxRate>.4 ? .6 : .4)
  plot.style.setProperty('--max',ceiling)
  plot.querySelectorAll('.rate-axis div span').forEach((tick,n)=>tick.textContent=Math.round(n*ceiling*25)+'%')
  title.textContent=domain ? domain.name+' · '+size+' tasks' : index ? 'Pass rate across '+size+' tasks' : 'Pass rate across all '+size+' tasks'
  let rank=0
  sorted.forEach(({li,successes},i)=>{
    if (!i || successes[index]!==sorted[i-1].successes[index]) rank=i+1
    const rate=successes[index]/size
    li.style.setProperty('--s',rate)
    li.classList.toggle('inside',rate/ceiling>.86)
    li.querySelector('.place').textContent=rank
    li.querySelector('.rate-plot b').textContent=(rate*100).toFixed(1)+'%'
    li.querySelector('.passed').firstChild.data=successes[index]+'/'+size
    li.parentElement.append(li)
  })
  if(still.matches) return
  const parts=sorted.map(({li})=>[li,li.querySelector('i'),li.querySelector('.rate-plot b')])
  for(const list of parts) for(const el of list) el.getAnimations().forEach(animation=>animation.cancel())
  const after=parts.map(list=>list.map(el=>el.getBoundingClientRect()))
  parts.forEach(([row,bar,label],i)=>{
    const [r0,b0,l0]=before[i], [r1,b1,l1]=after[i]
    const timing={duration:640,easing:ease}
    row.animate([{transform:'translateY('+(r0.top-r1.top)+'px)'},{transform:'none'}],timing)
    if (b1.width) bar.animate([{transform:'scaleX('+(b0.width/b1.width)+')'},{transform:'none'}],timing)
    label.animate([{transform:'translateX('+(l0.left-l1.left)+'px)',opacity:.35},{transform:'none',opacity:1}],timing)
  })
}
buttons.forEach((b,i)=>b.addEventListener('click',()=>compare(i)))
controls.hidden=false
