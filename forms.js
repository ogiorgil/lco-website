// Sends the forms on this site to the orchestra's Google Sheets, and tells the
// visitor whether what they sent has arrived. Used by every page that has a form.

// THE GOOGLE SHEET ADDRESSES, one for each kind of form.
// A form in a page says which one it uses, for example data-sheet="rsvp".
// Each address belongs to the script inside one Google Sheet and ends in /exec.
// How to get it is explained at the top of that Sheet's file in google-sheet/.
const SHEET_ADDRESSES = {
  rsvp: 'https://script.google.com/macros/s/AKfycbzp9b_Hwb1Rxrdx72rxhvvWmXqt7GkzbrnAgqRjIqmWk0Yy4qc1DJpSCZ0qN71R8NI1/exec',
  contact: 'https://script.google.com/macros/s/AKfycbwS9_kCd3vui1Pchd2FpE0AzlT21G6iEQntnNSM-l9zVTUsV5EQ7CJuWMYy0lPHFHI/exec',
  auditions: 'https://script.google.com/macros/s/AKfycbx29euaI2hPbRIOZEg9P1dxPCo871dRIRiMNoOq99SVtWzq2JbaUtp0aR7MQEjuLs6n/exec',
};

// How long to wait for Google before telling the visitor to try again.
const WAIT_SECONDS = 30;

for (const form of document.querySelectorAll('form[data-sheet]')) {
  const button = form.querySelector('button');
  const buttonText = button.textContent;
  const thanks = form.parentElement.querySelector('.form-thanks');
  const problem = form.querySelector('.form-problem');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();          // stay on this page instead of loading a new one
    problem.hidden = true;
    button.disabled = true;          // so that a second press cannot send it twice
    button.textContent = 'Sending…';

    const giveUp = new AbortController();
    const timer = setTimeout(() => giveUp.abort(), WAIT_SECONDS * 1000);

    try {
      const response = await fetch(SHEET_ADDRESSES[form.dataset.sheet], {
        method: 'POST',
        body: new URLSearchParams(new FormData(form)),
        signal: giveUp.signal,
      });
      const answer = await response.json();
      if (!answer.ok) throw new Error(answer.error);

      // Saved: show the thank-you message in place of the form.
      form.hidden = true;
      thanks.hidden = false;
      thanks.focus();
    } catch (error) {
      // Not saved: say so, and let the visitor try again.
      problem.hidden = false;
      button.disabled = false;
      button.textContent = buttonText;
    } finally {
      clearTimeout(timer);
    }
  });
}
