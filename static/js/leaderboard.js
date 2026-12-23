import {domains,glyph} from './fields.js?v=vle10m341870'

const board = document.querySelector('#leaderboard')
const picker = board.querySelector('[data-model-picker]')
const detail = board.querySelector('[data-detail-line]')
const initial = detail.textContent
const points = [...board.querySelectorAll('.pt')]
const tables = [...board.querySelectorAll('[data-group]')]
const views = [...board.querySelectorAll('[data-view]')]
const metric = board.querySelector('[data-metric]')
const scroll = board.querySelector('.lb-scroll')
const note = board.querySelector('[data-explain]')
const overallNote = note.textContent
const query = new URLSearchParams(location.search)
const requested = query.get('model')
if ([...picker.options].some(option => option.value === requested)) picker.value = requested
const ability = ['perception','tracking','decoding'].indexOf(query.get('capability'))
const breakdown = board.querySelector('[data-group=capabilities]')
const initialColumn = ability < 0 ? null : breakdown.tHead.rows[0].cells[ability+2]
const matrix=board.querySelector('[data-group=domains]')
const domainInfo=document.createElement('div')
domainInfo.className='matrix-info'
domainInfo.hidden=true
scroll.before(domainInfo)
const initialDomain=domains.find(d=>d.id===query.get('domain'))
const matrixRows=[...matrix.tBodies[0].rows]
let pinned
let cursor=matrixRows[0].cells[1]
cursor.tabIndex=0
for (const [i,row] of matrixRows.entries()) {
  const d=domains[i]
  const th=row.cells[0]
  const name=th.textContent.replace(/ \(\d+\)$/,'')
  const link=document.createElement('a')
  link.href='../tasks/#'+d.id
  link.title='View '+d.size+' tasks in '+name
  link.setAttribute('aria-label',link.title)
  link.innerHTML=glyph(d.id)+'<span></span><small></small>'
  link.querySelector('span').textContent=d.name
  link.querySelector('small').textContent=d.size
  th.replaceChildren(link)
  row.classList.toggle('chosen-domain',d===initialDomain)
  if (d===initialDomain && picker.value) {
    pinned=[...row.cells].find(c=>c.dataset.model===picker.value)
    pinned?.classList.add('pinned')
  }
}
function explain(cell) {
  cell=cell || pinned
  const domain=cell ? domains[matrixRows.indexOf(cell.parentElement)] : initialDomain
  const model=cell?.dataset.model || picker.value
  domainInfo.replaceChildren()
  if (domain && model) {
    const result=domain.passed[model]
    const strong=document.createElement('strong')
    strong.textContent=domain.name+' · '+model
    domainInfo.append(strong,' ',result+' of '+domain.size+' passed ('+(100*result/domain.size).toFixed(1)+'%)')
  } else {
    domainInfo.textContent='Select a score for details or a domain to preview its tasks.'
  }
}

// Stagger by data position, independent of the number of models or groups.
for (const table of tables) {
  for (const [r,row] of [...table.tBodies[0].rows].entries()) {
    row.style.setProperty('--stagger',Math.min(r*42,340)+'ms')
    for (const [c,cell] of [...row.cells].entries()) {
      cell.style.setProperty('--offset',Math.min(c*29,174)+'ms')
      if (cell.matches('.heat')) {
        cell.dataset.count=cell.querySelector('.v-count').textContent
        cell.dataset.rate=cell.querySelector('.v-rate').textContent
      }
    }
  }
}

// Follow a value up to its heading. Keep the original capability highlighted
// when the pointer leaves a table opened from the home chart.
let guide
function trace(column) {
  if (column===guide) return
  guide?.classList.remove('reading')
  guide=column
  guide?.classList.add('reading')
}
scroll.addEventListener('pointerover',e=>{
  if (e.pointerType==='touch') return
  const cell=e.target.closest('.heat')
  if (!matrix.hidden) explain(cell)
  trace(cell ? cell.closest('table').tHead.rows[0].cells[cell.cellIndex] : initialColumn)
})
function resetGuide() {
  trace(!matrix.hidden && pinned ? matrix.tHead.rows[0].cells[pinned.cellIndex] : initialColumn)
  explain()
}
scroll.addEventListener('pointerleave',resetGuide)
function selectCell(e) {
  const cell=e.target.closest('.heat')
  if (!cell) return
  const row=cell.parentElement
  pinned?.classList.remove('pinned')
  pinned=cell
  pinned.classList.add('pinned')
  cursor.tabIndex=-1
  cursor=cell
  cursor.tabIndex=0
  matrixRows.forEach(r=>r.classList.toggle('chosen-domain',r===row))
  trace(matrix.tHead.rows[0].cells[cell.cellIndex])
  explain(cell)
}
matrix.addEventListener('click',selectCell)
matrix.addEventListener('focusin',selectCell)
matrix.addEventListener('keydown',e=>{
  if (!e.target.matches('.heat')) return
  const direction={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[e.key]
  if (!direction) return
  e.preventDefault()
  const row=cursor.parentElement.sectionRowIndex+direction[0]
  const col=cursor.cellIndex+direction[1]
  const target=matrixRows[row]?.cells[col]
  if (!target || col===0) return
  target.tabIndex=0
  target.focus()
})
const rangeRows = [...board.querySelectorAll('.spread-row')]
for (const items of [points,rangeRows]) {
  items.forEach((item,i) => item.style.setProperty('--stagger', (i*76)+'ms'))
}

// Keep the selected column visible next to the pinned domain names on small screens.
function revealColumn() {
  const table = board.querySelector('table[data-group]:not([hidden])')
  const column = table===breakdown ? initialColumn : table.querySelector('thead th.on')
  if (!column || scroll.scrollWidth <= scroll.clientWidth) return
  const start = table.querySelector('thead th.model').getBoundingClientRect().right
  const end = scroll.getBoundingClientRect().right
  const box = column.getBoundingClientRect()
  if (box.left < start || box.right > end - 22) scroll.scrollLeft += box.left - start
}

function edge() {
  scroll.classList.toggle('more-right', scroll.scrollWidth - scroll.clientWidth - scroll.scrollLeft > 2)
}
scroll.addEventListener('scroll', edge, {passive:true})
const resize = new ResizeObserver(edge)
resize.observe(scroll)
tables.forEach(table => resize.observe(table))

// Selecting a model works from a row heading, a domain column, or a plot point.
const logos = { gpt: 'openai', deepseek: 'deepseek-color', gemini: 'gemini-color', kimi: 'kimi-color', minimax: 'minimax-color', claude: 'claude-color', qwen: 'qwen-color' }
function modelLogo(family) {
  const logo = new Image(18, 18)
  logo.src = '../static/icons/lobe/' + logos[family] + '.svg'
  logo.alt = ''
  if (family === 'gpt') logo.className = 'mono'
  return logo
}
for (const row of rangeRows) {
  const family = row.dataset.family
  if (logos[family]) row.querySelector('.spread-name .fam')?.replaceWith(modelLogo(family))
}
for (const cell of board.querySelectorAll('tr[data-model] th.model, thead th[data-model]')) {
  const {model, family} = cell.closest('[data-model]').dataset
  const button = document.createElement('button')
  button.className = 'model-pick'
  button.type = 'button'
  button.title = 'Highlight ' + model
  if (logos[family]) button.append(modelLogo(family))
  const label = cell.textContent.trim()
  if (label.endsWith('*')) button.setAttribute('aria-describedby','claude-note')
  if (matrix.contains(cell)) {
    const compact=document.createElement('span')
    compact.className='short-name'
    compact.textContent=family==='claude' ? 'Opus' : family==='qwen' ? 'Qwen4' : family==='gemini' ? 'Neon' : family==='kimi' ? 'K3.2' : model.includes('1017') ? 'V4.1-1017' : model.split('-')[1]?.split(' ')[0] || model
    const full=document.createElement('span')
    full.className='long-name'
    full.textContent=label
    button.append(full,compact)
    button.setAttribute('aria-label',button.title)
  } else button.append(label)
  button.addEventListener('click', () => pick(model))
  cell.replaceChildren(button)
}

function pick(model) {
  picker.value = picker.value === model ? '' : model
  highlight()
}

function describe(point) {
  const current = point || points.find(el => el.dataset.model === picker.value)
  detail.textContent = current ? current.dataset.model + ' · ' + current.dataset.detail : initial
  const area = board.querySelector('.scatter-area')
  area.classList.toggle('locating', !!current)
  if (current) {
    area.style.setProperty('--cx',current.style.getPropertyValue('--x'))
    area.style.setProperty('--cy',current.style.getPropertyValue('--y'))
    area.style.setProperty('--guide',getComputedStyle(current).getPropertyValue('--fam'))
  }
}

function highlight() {
  if (pinned && pinned.dataset.model!==picker.value) {
    const row=pinned.parentElement
    pinned.classList.remove('pinned')
    pinned=[...row.cells].find(c=>c.dataset.model===picker.value)
    pinned?.classList.add('pinned')
    if (!pinned) matrixRows.forEach((r,i)=>r.classList.toggle('chosen-domain',domains[i]===initialDomain))
  }
  board.classList.toggle('picked', !!picker.value)
  for (const item of board.querySelectorAll('[data-model]')) {
    const selected = item.dataset.model === picker.value
    item.classList.toggle('on', selected)
    if (item.matches('.pt')) item.setAttribute('aria-pressed', String(selected))
    item.querySelector('.model-pick')?.setAttribute('aria-pressed', String(selected))
  }
  describe()
  resetGuide()
  revealColumn()
  edge()
}

for (const point of points) {
  point.addEventListener('click', () => pick(point.dataset.model))
  for (const event of ['pointerenter', 'focus']) point.addEventListener(event, () => describe(point))
  for (const event of ['pointerleave', 'blur']) point.addEventListener(event, () => describe())
}
picker.addEventListener('change', highlight)

function show(view) {
  for (const button of views) button.setAttribute('aria-pressed', String(button.dataset.view === view))
  for (const table of tables) table.hidden = table.dataset.group !== view
  domainInfo.hidden=matrix.hidden
  resetGuide()
  metric.closest('label').hidden = view === 'overall'
  note.textContent = view === 'overall' ? overallNote : view === 'domains' ?
    'Bold scores mark the highest pass rate in each domain, including ties. Select a score to see the full model name and task count.' :
    'Numbers in parentheses give the task count. Darker cells indicate higher pass rates. Bold marks the highest rate in each group.'
  scroll.scrollLeft = 0
  revealColumn()
  edge()
}
for (const button of views) button.addEventListener('click', () => show(button.dataset.view))
function setMetric() {
  scroll.classList.toggle('show-counts', metric.value === 'count')
  revealColumn()
  edge()
}
metric.addEventListener('change', setMetric)
highlight()
show(initialDomain ? 'domains' : initialColumn ? 'capabilities' : 'overall')
setMetric()
for (const filter of board.querySelectorAll('.lb-filters')) filter.hidden = false
if (initialDomain) requestAnimationFrame(()=>{
  const target=matrixRows[domains.indexOf(initialDomain)]
  if (target.getBoundingClientRect().bottom>innerHeight-20) target.scrollIntoView({block:'nearest',behavior:'instant'})
})
