// Serialized as a worker so the same page also runs from file://.
function reader() {
  const base = 'district_ai_codes_2013_2019'
  const hashes = [
    '69c612b62eb75187e60d2f5897dcad8d05a960b27517749313ca13d62265a778',
    '818f03e828830e3c24f4430ebdddb10483208eed0d384e20982c70525912c5b3'
  ]
  const decoder = new TextDecoder('utf-8', {fatal:true})
  let bytes, header, columns, matches
  const rows = []
  const fields = ['year','court_id','judge_name','ai_category','casetype','judge_match_status']

  // Codebook §4. A review row can carry the very same name and person ID
  // as an accepted match. Keep the status group in the filter key.
  const accepted = new Set(['exact','first_name','concat','national','fuzzy'])

  async function source(file, i, url) {
    if (!file) {
      const response = await fetch(new URL('../data/' + base + (i ? '_dictionary.json' : '.csv'), url))
      if (!response.ok) throw Error('Release file unavailable')
      file = await response.blob()
    }
    const data = new Uint8Array(await file.arrayBuffer())
    const digest = await crypto.subtle.digest('SHA-256', data)
    if (Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2,'0')).join('') !== hashes[i])
      throw Error('Expected the original 0.3.2 ' + (i ? 'dictionary' : 'CSV') + ' with LF endings')
    return data
  }

  // Delimiters are ASCII bytes. Keep the exact record boundaries for lossless export.
  function scan(data, visit) {
    let start = 0, cell = 0, quoted = false, values = []
    for (let i = 0; i <= data.length; i++) {
      const c = data[i]
      if (c === 34) quoted = !quoted
      if (quoted || (c !== 44 && c !== 10 && i !== data.length)) continue
      if (i === data.length && start === i) break
      let value = decoder.decode(data.subarray(cell, c !== 44 && data[i-1] === 13 ? i-1 : i))
      if (value.startsWith('"')) value = value.slice(1,-1).replaceAll('""','"')
      values.push(value)
      cell = i+1
      if (c !== 44) {
        visit(values, start, Math.min(cell, data.length))
        values = []
        start = cell
      }
    }
    if (quoted) throw Error('Unclosed field')
  }

  async function load({files,url}) {
    postMessage({status:'Checking the release files…'})
    const dictionary = JSON.parse(decoder.decode(await source(files[1],1,url)))
    bytes = await source(files[0],0,url)
    const options = fields.map(() => new Set())
    const judges = new Map()
    let indices, person, status
    scan(bytes,(values,start,end) => {
      if (!columns) {
        header = end
        columns = values
        indices = fields.map(name => columns.indexOf(name))
        person = columns.indexOf('cl_person_id')
        status = columns.indexOf('judge_match_status')
        return
      }
      if (values.length !== columns.length) throw Error('Unexpected row width')
      const keys = indices.map((index,i) => {
        let key = values[index]
        if (fields[i] === 'judge_name' && key) {
          const group = accepted.has(values[status]) ? 'accepted' : 'review'
          key = group + ':' + values[person]
          judges.set(key,values[index])
        }
        options[i].add(key)
        return key
      })
      rows.push({keys,start,end})
      if (rows.length % 2000 === 0) postMessage({status:'Reading opinions… ' + rows.length})
    })
    if (rows.length !== 44275) throw Error('Unexpected release length')
    postMessage({dictionary,fields,judges,options:options.map(set => [...set])})
  }

  onmessage = async ({data}) => {
    try {
      if (data.files) return await load(data)
      if (data.export) {
        const parts = [bytes.subarray(0,header)]
        for (const row of matches) parts.push(bytes.subarray(row.start,row.end))
        return postMessage({blob:new Blob(parts,{type:'text/csv;charset=utf-8'})})
      }
      matches = rows.filter(row => data.filters.every((v,i) => v === null || v === row.keys[i]))
      const page = matches.slice(data.offset,data.offset+data.limit).map(({start,end}) => {
        let record
        scan(bytes.subarray(start,end), values => {
          record = Object.fromEntries(columns.map((key,i) => [key,values[i]]))
        })
        return record
      })
      postMessage({page,total:matches.length,id:data.id})
    } catch (e) { postMessage({error:e.message}) }
  }
}
