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
setCutoff(0.8687)

let revision = 0
let selected
function resetResult() {
  revision++
  for (const button of form.querySelectorAll('[type=button]')) {
    button.setAttribute('aria-pressed', button === selected)
  }
  assessment.classList.remove('flagged')
  $('needle').setAttribute('visibility', 'hidden')
  $('score').textContent = '—'
  $('decision').textContent = 'Ready to check'
  $('note').textContent = 'Scores in the red zone trigger manual review.'
  $('context').textContent = selected ? 'Change the amount to test the same simulated purchase.' : 'Using custom features. Check the amount before scoring.'
  submit.firstChild.textContent = selected ? 'Check example ' : 'Check row '
}
// Keep the training currency across switches to avoid repeated rounding.
let rate = 99.767
let rateDate = '2026-12-29'
let euros
const inRupees = () => $('currency').value === 'INR'
function showConversion() {
  $('conversion').hidden = !inRupees()
  $('conversion').textContent = Number.isFinite(euros)
    ? `Model input €${euros.toFixed(2)} · €1 = ₹${rate} · ${rateDate}`
    : ''
}
function displayAmount() {
  $('amount').max = 1e9 * (inRupees() ? rate : 1)
  $('amount').value = Number.isFinite(euros) ? (inRupees() ? euros * rate : euros).toFixed(2) : ''
  showConversion()
}
$('currency').onchange = displayAmount
$('amount').oninput = () => {
  euros = $('amount').valueAsNumber / (inRupees() ? rate : 1)
  showConversion()
}
async function loadRate() {
  try {
    const response = await fetch('/rate')
    const { rates, date } = await response.json()
    if (inRupees() || !Number.isFinite(rates.INR) || rates.INR <= 0) return
    rate = rates.INR
    rateDate = date
  } catch {
    // The dated reference rate remains available offline.
  }
}
loadRate()

function example(button, amount, values) {
  selected = button
  euros = amount
  displayAmount()
  $('values').value = values.join(', ')
  $('advanced').open = false
  resetResult()
}
$('usual').onclick = event => example(event.currentTarget, 24.95, [1.2,0.1,0.3,0.5,-0.2,0,0.1,0,0.2,-0.1,0.4,0.3,0,0.1,0.2,0,0.1,0,0,0,0,0,0,0,0,0,0,0])
$('unusual').onclick = event => example(event.currentTarget, 50, [-5,4,-7,6,-2,-2,-6,2,-4,-7,5,-9,0,-10,0,-6,-9,-4,1,0,1,0,0,0,0,0,0,0])
$('usual').click()
for (const button of form.querySelectorAll('.samples button')) {
  button.addEventListener('click', () => form.requestSubmit())
}
$('values').onpaste = event => {
  const row = event.clipboardData.getData('text').trim()
  if (/[\r\n]/.test(row)) return
  const fields = row.split(',').map(v => v.trim().replace(/^"|"$/g, ''))
  if (![28, 30, 31].includes(fields.length) || fields.some(v => !v || !Number.isFinite(Number(v)))) return
  event.preventDefault()
  if (fields.length > 28) {
    euros = Number(fields[29])
    displayAmount()
  }
  $('values').value = (fields.length === 28 ? fields : fields.slice(1, 29)).join(', ')
  selected = null
  resetResult()
}
form.oninput = event => {
  if (event.target === $('values')) selected = null
  if (event.target !== $('currency')) resetResult()
}
form.onsubmit = async event => {
  event.preventDefault()
  const current = revision
  const components = $('values').value.split(',').map(v => v.trim() ? Number(v) : NaN)
  if (components.length !== 28 || components.some(v => !Number.isFinite(v) || Math.abs(v) > 1000)) {
    $('advanced').open = true
    $('values').setCustomValidity('Enter exactly 28 numbers between −1000 and 1000.')
    $('values').reportValidity()
    $('values').setCustomValidity('')
    return
  }
  form.querySelectorAll('button').forEach(button => button.disabled = true)
  submit.firstChild.textContent = 'Checking…'
  try {
    const response = await fetch('/predict', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({amount:euros, components})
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
    $('note').textContent = review ? 'The score meets the cutoff for manual review.' : 'The model did not flag this transaction. Fraud is still possible.'
  } catch {
    if (current !== revision) return
    resetResult()
    $('decision').textContent = 'Check unavailable'
    $('note').textContent = 'Please try again in a moment.'
  } finally {
    form.querySelectorAll('button').forEach(button => button.disabled = false)
    submit.firstChild.textContent = selected ? 'Check example ' : 'Check row '
    if (current === revision && matchMedia('(max-width:780px)').matches) {
      assessment.scrollIntoView({block:'nearest'})
    }
  }
}
