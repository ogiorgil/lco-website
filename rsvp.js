// Sends an RSVP form to the orchestra's Google Sheet, and tells the visitor
// whether it arrived. Used by every RSVP page.

// The address of the script inside the Google Sheet. It ends in /exec.
// How to get it is explained at the top of google-sheet/rsvp.gs.
const RSVP_ADDRESS = 'https://script.google.com/macros/s/AKfycbzp9b_Hwb1Rxrdx72rxhvvWmXqt7GkzbrnAgqRjIqmWk0Yy4qc1DJpSCZ0qN71R8NI1/exec';

// How long to wait for Google before telling the visitor to try again.
const WAIT_SECONDS = 30;

const form = document.querySelector('.rsvp-form');
const button = form.querySelector('button');
const buttonText = button.textContent;
const thanks = document.querySelector('.form-thanks');
const problem = document.querySelector('.form-problem');

form.addEventListener('submit', async (event) => {
	event.preventDefault();

	// While the RSVP is on its way the button is switched off, so that an
	// impatient second press cannot send it twice.
	problem.hidden = true;
	button.disabled = true;
	button.textContent = 'Sending…';

	const giveUp = new AbortController();
	const timer = setTimeout(() => giveUp.abort(), WAIT_SECONDS * 1000);

	try {
		const response = await fetch(RSVP_ADDRESS, {
			method: 'POST',
			body: new URLSearchParams(new FormData(form)),
			signal: giveUp.signal,
		});
		const answer = await response.json();
		if (!answer.ok) throw new Error(answer.error);

		// Saved. Replace the form with the thank-you message.
		form.hidden = true;
		thanks.hidden = false;
		thanks.focus();
	} catch (error) {
		// Not saved. Say so, and let the visitor try again.
		problem.hidden = false;
		button.disabled = false;
		button.textContent = buttonText;
	} finally {
		clearTimeout(timer);
	}
});
