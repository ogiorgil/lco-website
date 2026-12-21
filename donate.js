// Works out the amounts shown in the donation box on the Donate page, and decides
// what happens when the Donate button is pressed. Used only by donate.html.

const box = document.querySelector('.donation-box');
const customAmount = box.querySelector('.custom-amount');

// The share added when "covering the fees" is ticked: 0.03 means 3%.
const FEE_SHARE = 0.03;

// The words in front of the total, for each choice in the frequency menu.
const TOTAL_WORDS = {
  once: 'Total',
  month: 'Total per month',
  quarter: 'Total per quarter',
  year: 'Total per year',
};

// Writes a number as money, for example 1800 as $1,800.00.
function asDollars(amount) {
  return '$' + amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function showAmounts() {
  const choice = box.elements.amount.value;
  const custom = choice === 'custom';
  customAmount.hidden = !custom;
  box.elements.customAmount.required = custom;

  const amount = custom ? Math.max(0, Number(box.elements.customAmount.value) || 0) : Number(choice);
  const coverFees = box.elements.coverFees.checked;
  const fee = coverFees ? amount * FEE_SHARE : 0;

  box.querySelector('.fee-line').hidden = !coverFees;
  box.querySelector('.fee').textContent = asDollars(fee);
  box.querySelector('.total-label').textContent = TOTAL_WORDS[box.elements.frequency.value];
  box.querySelector('.total').textContent = asDollars(amount + fee);
}

box.addEventListener('input', showAmounts);
showAmounts();

// TRIAL ONLY: no payment page is connected yet, so pressing Donate shows a note
// instead of taking a payment. When a payment page exists, send the visitor
// there from here and remove the note from donate.html.
box.addEventListener('submit', (event) => {
  event.preventDefault();
  const note = box.querySelector('.donation-note');
  note.hidden = false;
  note.focus();
});
