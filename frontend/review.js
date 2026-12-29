const $ = id => document.getElementById(id)
const form = document.querySelector('form')
const submit = form.querySelector('[type=submit]')
const assessment = document.querySelector('aside')

// Fine interlocking lines like the engraving on a banknote.
for (let i = 0; i < 52; i++) {
  const x = (i - 25.5) * 3.4
  const angle = 42 * Math.sin(i / 9)
  $('engraving').innerHTML += `<ellipse transform="translate(${x} 0) rotate(${angle})"
    rx="86" ry="45" stroke="currentColor" stroke-width=".8" fill="none"/>`
}
for (let i = 0; i <= 50; i++) {
  $('ticks').innerHTML += `<path d="M37 161h${i % 5 ? 6 : 14}" stroke="#19191e"
    transform="rotate(${i * 3.6} 170 161)"/>`
}
function setCutoff(value) {
  $('zone').setAttribute('stroke-dasharray', `0 ${100 * value} 100 0`)
  $('cutoff').textContent = value.toFixed(4)
}

setCutoff(0.8308)
let revision = 0
let rates = { USD:1, INR:93.58, EUR:0.93791 }
let date = '2026-12-29'
let currency = 'INR'

function updateCurrency() {
  for (const id of ['amount', 'average']) {
    if ($(id).value && currency !== $('currency').value) {
      $(id).value = ($(id).valueAsNumber / rates[currency] * rates[$('currency').value]).toFixed(2)
    }
  }
  currency = $('currency').value
  $('conversion').textContent = currency === 'USD' ? '' :
    `Both amounts convert at $1 = ${rates[currency]} ${currency} · ${date}`
}
async function loadRates() {
  try {
    const data = await (await fetch('/usd-rate')).json()
    if (revision || !(data.rates.INR > 0 && data.rates.EUR > 0)) return
    rates = { USD:1, INR:data.rates.INR, EUR:data.rates.EUR }
    date = data.date
    updateCurrency()
  } catch {
    // Keep the dated fallback if the feed is unavailable.
  }
}
function updateChannel() {
  const separate = ['grocery','shopping','misc'].includes($('category').value)
  $('channel').disabled = !separate
  $('channel').options[0].text = separate ? 'Select type' : 'Not specified'
  if (!separate) $('channel').value = ''
}
function resetResult() {
  revision++
  assessment.classList.remove('flagged')
  $('needle').setAttribute('visibility','hidden')
  $('score').textContent = '—'
  $('decision').textContent = 'Ready to check'
  $('note').textContent = 'Scores in the red zone trigger manual review.'
}
form.oninput = event => {
  if (event.target === $('currency')) updateCurrency()
  if (event.target === $('category')) updateChannel()
  resetResult()
}
form.onreset = event => {
  event.preventDefault()
  resetResult()
  for (const input of form.querySelectorAll('input,select')) input.value = ''
  $('currency').value = currency
  updateCurrency()
  updateChannel()
}
updateCurrency()
updateChannel()
loadRates()

function example(amount, category, channel, time, km, average, recent) {
  resetResult()
  $('amount').value = (amount * rates[currency]).toFixed(2)
  $('average').value = (average * rates[currency]).toFixed(2)
  $('category').value = category
  updateChannel()
  $('channel').value = channel
  $('time').value = time
  $('km').value = km
  $('recent').value = recent
  form.requestSubmit()
}
$('usual').onclick = () => example(25,'grocery','_pos','16:00',4,40,2)
$('unusual').onclick = () => example(990,'shopping','_net','23:00',75,180,7)

form.onsubmit = async event => {
  event.preventDefault()
  resetResult()
  const current = revision
  const transaction = {
    amount: $('amount').valueAsNumber / rates[currency],
    average: $('average').valueAsNumber / rates[currency],
    hour: Number($('time').value.slice(0,2)),
    category: $('category').value + $('channel').value,
    km: $('km').valueAsNumber,
    recent: $('recent').valueAsNumber
  }
  form.querySelectorAll('button').forEach(button => button.disabled = true)
  submit.firstChild.textContent = 'Checking…'
  try {
    const response = await fetch('/predict', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify(transaction)
    })
    if (!response.ok) throw Error()
    const {score, threshold, review} = await response.json()
    if (current !== revision) return
    setCutoff(threshold)
    $('score').textContent = score.toFixed(4)
    $('needle').setAttribute('transform', `rotate(${score * 180} 170 161)`)
    $('needle').setAttribute('visibility', 'visible')
    assessment.classList.toggle('flagged', review)
    $('decision').textContent = review ? 'Review flagged' : 'Below threshold'
    $('note').textContent = review ? 'The model flagged this purchase for manual review.' : 'The model did not flag this transaction. Fraud is still possible.'
  } catch {
    if (current !== revision) return
    $('decision').textContent = 'Check unavailable'
    $('note').textContent = 'Check the entered values and try again.'
  } finally {
    form.querySelectorAll('button').forEach(button => button.disabled = false)
    submit.firstChild.textContent = 'Check transaction '
    if (current === revision && matchMedia('(max-width:780px)').matches) {
      assessment.scrollIntoView({block:'nearest'})
    }
  }
}
