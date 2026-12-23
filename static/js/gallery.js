import {glyph,domains as fields} from './fields.js?v=bb858b03cd8c'

const [abilities,domains]=document.querySelectorAll('.vle-bank')
const dialog=document.querySelector('.preview')
const screen=dialog.querySelector('.screen')
const directory=new Map()
const labels={sensing:'Micro-Perception', tracking:'Hyper-Capacity', decoding:'Super-Decoding'}
const still=matchMedia('(prefers-reduced-motion: reduce)')
const asset=key=>'../static/previews/'+key
const selectedSamples={
  sensing:['med-brain-mri-tumor-001','ind-pcb-defect-001','sport-tt-spin-001'],
  tracking:['art-origami-crease-001','game-rubik-blind-001','bio-cell-tracking-001'],
  decoding:['music-piano-silent-001','trans-f1-speed-001','phys-chladni-video-001']
}

for (const a of document.querySelectorAll('.vle-bank nav a')) {
  a.insertAdjacentHTML('afterbegin',glyph(a.hash.slice(1)))
}

for (const li of domains.querySelectorAll('.task-names li')) {
  const a=li.querySelector('a')
  const key=a.href.split('/').pop()
  const domain=li.closest('.domain')
  const capability=li.dataset.capability
  const images=a.hasAttribute('data-images')
  const item={li,key,title:a.textContent,href:a.href,domain:domain.id,name:domain.querySelector('h2').textContent,capability,images}
  directory.set(key,item)
  li.dataset.key=key
  const button=document.createElement('button')
  button.type='button'
  button.className='teaser'
  button.setAttribute('aria-haspopup','dialog')
  button.setAttribute('aria-label','Preview '+item.title)
  button.innerHTML='<img loading="lazy" decoding="async" alt=""><span>'+glyph(images?'images':'video')+'</span>'
  button.firstChild.src=asset(key)+'.webp'
  li.prepend(button)
  const caption=document.createElement('small')
  caption.innerHTML=glyph(capability)+labels[capability]
  li.append(caption)
  a.title='View '+item.title+' on GitHub'
}
for (const sec of domains.querySelectorAll('.domain')) {
  sec.querySelector('h2').insertAdjacentHTML('afterbegin',glyph(sec.id))
  const scores=document.createElement('a')
  scores.href='../leaderboard/?domain='+sec.id
  scores.textContent='View scores →'
  scores.setAttribute('aria-label','View scores for '+sec.querySelector('h2').textContent)
  sec.querySelector('.counts').append(scores)
}

for (const sec of abilities.querySelectorAll('.domain')) {
  const toggle=sec.querySelector('button')
  const group=document.getElementById(toggle.getAttribute('aria-controls'))
  const samples=document.createElement('ul')
  samples.className='task-names samples'
  samples.setAttribute('aria-label','Featured tasks')
  for (const key of selectedSamples[sec.id]) samples.append(directory.get(key).li.cloneNode(true))
  group.before(samples)
  const quantity=toggle.textContent.trim()
  function update() {
    for (const tile of sec.querySelectorAll('[data-key]:not([data-labeled])')) {
      const item=directory.get(tile.dataset.key)
      const field=fields.find(d=>d.id===item.domain)
      tile.querySelector('small').innerHTML=glyph(field.id)+field.name
      tile.dataset.labeled=''
    }
    samples.hidden=!group.hidden
    toggle.textContent=group.hidden?'Show all '+quantity:'Show fewer'
  }
  toggle.addEventListener('click',update)
  update()
}

// One decoder shared across the entire grid. Nothing is played on scroll.
let hovered, timer
const clip=document.createElement('video')
clip.playsInline=clip.muted=clip.loop=true
clip.disablePictureInPicture=true
clip.addEventListener('playing',()=>clip.classList.add('visible'))
function release() {
  clearTimeout(timer)
  hovered=null
  if (!clip.parentElement) return
  clip.classList.remove('visible')
  clip.pause()
  clip.remove()
  clip.removeAttribute('src')
  clip.load()
}
function enter(button) {
  release()
  if (still.matches || navigator.connection?.saveData || dialog.open) return
  const item=directory.get(button.closest('li').dataset.key)
  if (item.images) return
  hovered=button
  timer=setTimeout(()=>{
    button.append(clip)
    clip.src=asset(item.key)+'.mp4'
    clip.play().catch(()=>{})
  },200)
}
document.addEventListener('pointerover',e=>{
  const next=e.target.closest('.teaser')
  if (next===hovered || e.pointerType==='touch') return
  if (next) enter(next)
  else release()
})
document.addEventListener('pointerout',e=>{ if (!e.relatedTarget) release() })
document.addEventListener('visibilitychange',release)
window.addEventListener('pagehide',release)
window.addEventListener('scroll',release,{passive:true})
still.addEventListener('change',release)

const jump=document.querySelector('.jump-to')
function groupMenu(){
  release()
  const bank=abilities.hidden ? domains : abilities
  jump.replaceChildren()
  for (const section of bank.querySelectorAll('.domain')) {
    jump.add(new Option(labels[section.id] || fields.find(d=>d.id===section.id).name,section.id))
  }
  jump.hidden=false
  if (bank.querySelector('section:target')) jump.value=location.hash.slice(1)
  requestAnimationFrame(()=>{
    const target=document.querySelector('.task-index section:target')
    if (target) target.scrollIntoView({block:'start',behavior:'instant'})
    else if (['#domains','#categories'].includes(location.hash)) bank.scrollIntoView({block:'start',behavior:'instant'})
  })
}
groupMenu()
jump.onchange=()=>{ location.hash=jump.value }
window.addEventListener('hashchange',groupMenu)
new MutationObserver(()=>{
  const active=document.querySelector('.vle-bank:not([hidden]) nav a[aria-current]')
  if (active) jump.value=active.hash.slice(1)
}).observe(document.querySelector('.task-index'),{attributes:true,subtree:true,attributeFilter:['aria-current']})

let position,items
const title=dialog.querySelector('h2')
const link=dialog.querySelector('a')
for (const key of ['prev','next','close']) dialog.querySelector('[data-'+key+']').innerHTML=glyph(key)
function clearScreen() {
  const video=screen.querySelector('video')
  if (video) { video.pause(); video.removeAttribute('src'); video.load() }
  screen.replaceChildren()
}
function openAt(index) {
  release()
  clearScreen()
  position=(index+items.length)%items.length
  const task=items[position]
  title.textContent=task.title
  link.href=task.href
  dialog.querySelector('.preview-head span').innerHTML=glyph(task.domain)
  dialog.querySelector('.preview-head span').append(task.name)
  dialog.querySelector('p').textContent=labels[task.capability]+' · '+(task.images?'Image samples':'Silent preview')
  dialog.querySelector('output').textContent=(position+1)+' / '+items.length
  if (!dialog.open) dialog.showModal()
  if (task.images) {
    const primary=new Image()
    primary.alt=task.title
    const strip=document.createElement('div')
    strip.className='image-strip'
    for (let i=0;i<3;i++) {
      const url=asset(task.key)+(i?'-'+i:'')+'.webp'
      const b=document.createElement('button')
      b.type='button'
      b.setAttribute('aria-label','Sample '+(i+1))
      const img=new Image()
      img.alt=''
      img.src=url
      b.append(img)
      strip.append(b)
      b.onclick=()=>{
        primary.src=url
        for (const el of strip.children) el.setAttribute('aria-pressed',String(el===b))
      }
    }
    screen.append(primary,strip)
    strip.firstChild.click()
  } else {
    const video=document.createElement('video')
    video.controls=video.muted=video.playsInline=video.loop=true
    video.setAttribute('aria-label',task.title)
    video.poster=asset(task.key)+'.webp'
    video.src=asset(task.key)+'.mp4'
    screen.append(video)
    if (!still.matches) video.play().catch(()=>{})
  }
}
document.addEventListener('click',e=>{
  const button=e.target.closest('.teaser')
  if (!button) return
  const li=button.closest('li')
  const nodes=[...li.closest('.domain').querySelectorAll('.task-names li')].filter(el=>!el.closest('[hidden]'))
  items=nodes.map(node=>directory.get(node.dataset.key))
  openAt(nodes.indexOf(li))
})
dialog.querySelector('[data-prev]').onclick=()=>openAt(position-1)
dialog.querySelector('[data-next]').onclick=()=>openAt(position+1)
dialog.querySelector('[data-close]').onclick=()=>dialog.close()
dialog.addEventListener('click',e=>{ if(e.target===dialog) dialog.close() })
dialog.addEventListener('close',clearScreen)
dialog.addEventListener('keydown',e=>{
  if (e.target.matches('video')) return
  if (e.key==='ArrowLeft') openAt(position-1)
  if (e.key==='ArrowRight') openAt(position+1)
})
