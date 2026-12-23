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

function describe(point) {
  const current = point || points.find(el => el.dataset.model === picker.value)
  detail.textContent = current ? current.dataset.model + ' · ' + current.dataset.detail : initial
}

function highlight() {
  board.classList.toggle('picked', !!picker.value)
  for (const item of board.querySelectorAll('[data-model]')) {
    const selected = item.dataset.model === picker.value
    item.classList.toggle('on', selected)
    if (item.matches('.pt')) item.setAttribute('aria-pressed', String(selected))
  }
  describe()
}

for (const point of points) {
  point.addEventListener('click', () => {
    picker.value = picker.value === point.dataset.model ? '' : point.dataset.model
    highlight()
  })
  for (const event of ['pointerenter', 'focus']) point.addEventListener(event, () => describe(point))
  for (const event of ['pointerleave', 'blur']) point.addEventListener(event, () => describe())
}
picker.addEventListener('change', highlight)

function show(view) {
  for (const button of views) button.setAttribute('aria-pressed', String(button.dataset.view === view))
  for (const table of tables) table.hidden = table.dataset.group !== view
  metric.closest('label').hidden = view === 'overall'
  note.textContent = view === 'overall' ? overallNote :
    'Numbers in parentheses give the task count. Darker cells indicate higher pass rates. Bold marks the highest rate in each group.'
  scroll.scrollLeft = 0
}
for (const button of views) button.addEventListener('click', () => show(button.dataset.view))
function setMetric() {
  scroll.classList.toggle('show-counts', metric.value === 'count')
}
metric.addEventListener('change', setMetric)
highlight()
show('overall')
setMetric()
for (const filter of board.querySelectorAll('.lb-filters')) filter.hidden = false
