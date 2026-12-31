'use strict'
const el = id => document.getElementById(id)
const make = (tag,text) => {
  const node = document.createElement(tag)
  node.textContent = text
  return node
}
const limit = 20
let worker, dictionary, offset, request = 0
let chosen = [], controls = []
const titles = ['Decision year','Docket court','Judge or review candidate','Issue area','Case type','Judge match status']

function stop(message) {
  worker?.terminate()
  chosen = []
  el('files').value = ''
  for (const id of ['csv','dict']) el(id).textContent = el(id).textContent.replace(' ✓','')
  el('start').hidden = false
  el('app').hidden = el('cancel').hidden = true
  el('status').textContent = message
}
function begin() {
  if (!window.crypto?.subtle) return stop('Open locally or use HTTPS for release verification.')
  el('start').hidden = true
  el('cancel').hidden = false
  const url = URL.createObjectURL(new Blob(['(',reader.toString(),')()'],{type:'text/javascript'}))
  worker = new Worker(url)
  URL.revokeObjectURL(url)
  worker.onerror = () => stop('Reader failed. Check browser support for local workers.')
  worker.onmessage = event => receive(event.data)
  worker.postMessage({files:chosen,url:location.href})
}
el('cancel').onclick = () => stop('Loading cancelled.')
el('load').hidden = location.protocol === 'file:'
el('load').onclick = () => { chosen = []; begin() }
el('files').onchange = event => {
  for (const file of event.target.files) {
    const index = ['csv','json'].indexOf(file.name.split('.').pop().toLowerCase())
    if (index < 0) continue
    chosen[index] = file
    const item = el(index ? 'dict' : 'csv')
    if (!item.textContent.endsWith(' ✓')) item.append(' ✓')
  }
  if (chosen[0] && chosen[1]) begin()
  else el('status').textContent = 'Choose the remaining release file.'
}

function meaning(field,value) {
  if (value === '') return 'Missing'
  if (field === 'cm_statdist' && value === '61') return 'District of Colorado · 61 (release README)'
  const v = dictionary[field]
  const labels = Object.keys(v.enum_labels).length ? v.enum_labels : v.value_labels
  if (Object.hasOwn(labels,value) && labels[value] !== value)
    return labels[value] + ' · ' + value
  if (Object.keys(v.enum_labels).length && !Object.hasOwn(v.enum_labels,value))
    return value + ' (unlabelled)'
  return value
}
function query(start = 0) {
  offset = start
  const judge = el('judge_name')
  const choice = judge.selectedOptions[0]
  el('selection').textContent = judge.value && judge.selectedIndex
    ? choice.parentElement.label + ' · ' + choice.textContent : ''
  // The old page controls refer to the previous filter until the reply arrives.
  el('prev').disabled = el('next').disabled = el('save').disabled = true
  worker.postMessage({id:++request,offset,limit,filters:controls.map(s => s.selectedIndex ? s.value : null)})
}
function judgeOptions(select,keys,judges) {
  for (const [group,title] of [['accepted','Accepted matches'],['review','Review candidates']]) {
    const list = make('optgroup','')
    list.label = title
    keys.filter(key => key.startsWith(group + ':'))
      .sort((a,b) => judges.get(a).localeCompare(judges.get(b),'en'))
      .forEach(key => list.append(new Option(judges.get(key) + ' · ID ' + key.split(':')[1],key)))
    select.append(list)
  }
  if (keys.includes('')) select.add(new Option('No named judge or candidate',''))
}
function setup({dictionary:dict,fields,judges,options}) {
  dictionary = Object.fromEntries(dict.variables.map(v => [v.name,v]))
  el('filters').replaceChildren()
  controls = fields.map((field,i) => {
    const label = make('label',titles[i])
    const select = make('select','')
    select.id = field
    select.add(new Option('All','*'))
    if (field === 'judge_name') judgeOptions(select,options[i],judges)
    else options[i].map(v => [meaning(field,v),v])
      .sort(([a],[b]) => a.localeCompare(b,'en'))
      .forEach(([name,value]) => select.add(new Option(name,value)))
    select.onchange = () => query()
    label.append(select)
    el('filters').append(label)
    return select
  })
  el('cancel').hidden = true
  el('status').textContent = ''
  el('app').hidden = false
  controls[0].focus()
  query()
}
function opinion(row) {
  const card = make('details','')
  const title = make('summary',row.case_name)
  const show = key => meaning(key,row[key])
  const role = row.judge_match_status === 'review' ? 'Review candidate' : 'Accepted judge'
  const judge = row.judge_name ? role + ': ' + row.judge_name + ' · ID ' + row.cl_person_id
    : 'No named judge or candidate'
  title.append(make('small',[row.date_decided,show('court_id'),show('casetype')].join('  /  ')),
    make('small',judge + ' · Match: ' + show('judge_match_status')))
  card.append(title)
  card.ontoggle = () => {
    if (!card.open || card.children.length > 1) return
    const list = make('dl','')
    for (const key of Object.keys(row)) {
      list.append(make('dt',dictionary[key].label + ' (' + key + ')'),make('dd',show(key)))
      list.lastChild.append(make('small',dictionary[key].definition + ' ' + dictionary[key].missing))
    }
    card.append(list)
  }
  return card
}
function receive(data) {
  if (data.error) return stop(data.error + '. Please choose both files again.')
  if (data.status) return el('status').textContent = data.status
  if (data.dictionary) return setup(data)
  if (data.blob) {
    const link = make('a','')
    link.href = URL.createObjectURL(data.blob)
    link.download = 'opinions-0.3.2.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href),30000)
    return
  }
  if (data.id !== request) return
  const {page,total} = data
  el('count').textContent = total.toLocaleString('en-US') + (total === 1 ? ' opinion' : ' opinions')
  el('range').textContent = total ? 'Showing ' + (offset+1) + '–' + (offset+page.length) + ' in release order. Expand for all fields.' : 'No matches. Try clearing a filter.'
  el('results').replaceChildren(...page.map(opinion))
  el('prev').disabled = !offset
  el('next').disabled = offset+limit >= total
  el('save').disabled = !total
}
el('reset').onclick = () => { controls.forEach(s => s.selectedIndex = 0); query() }
el('save').onclick = () => worker.postMessage({export:true})
for (const [id,step] of [['prev',-limit],['next',limit]]) {
  el(id).onclick = () => {
    query(offset+step)
    el('count').tabIndex = -1
    el('count').focus()
  }
}
