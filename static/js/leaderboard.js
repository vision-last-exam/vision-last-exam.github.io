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
  trace(cell ? cell.closest('table').tHead.rows[0].cells[cell.cellIndex] : initialColumn)
})
scroll.addEventListener('pointerleave',()=>trace(initialColumn))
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
const logos = { gpt: 'openai', deepseek: 'deepseek-color', minimax: 'minimax-color' }
for (const cell of board.querySelectorAll('tr[data-model] th.model, thead th[data-model]')) {
  const {model, family} = cell.closest('[data-model]').dataset
  const button = document.createElement('button')
  button.className = 'model-pick'
  button.type = 'button'
  button.title = 'Highlight ' + model
  if (logos[family]) {
    const logo = new Image(18, 18)
    logo.src = '../static/icons/lobe/' + logos[family] + '.svg'
    logo.alt = ''
    if (family === 'gpt') logo.className = 'mono'
    button.append(logo)
  }
  button.append(model)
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
  board.classList.toggle('picked', !!picker.value)
  for (const item of board.querySelectorAll('[data-model]')) {
    const selected = item.dataset.model === picker.value
    item.classList.toggle('on', selected)
    if (item.matches('.pt')) item.setAttribute('aria-pressed', String(selected))
    item.querySelector('.model-pick')?.setAttribute('aria-pressed', String(selected))
  }
  describe()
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
  trace(initialColumn)
  for (const button of views) button.setAttribute('aria-pressed', String(button.dataset.view === view))
  for (const table of tables) table.hidden = table.dataset.group !== view
  metric.closest('label').hidden = view === 'overall'
  note.textContent = view === 'overall' ? overallNote :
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
show(initialColumn ? 'capabilities' : 'overall')
setMetric()
for (const filter of board.querySelectorAll('.lb-filters')) filter.hidden = false
