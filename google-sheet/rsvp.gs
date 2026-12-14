/*
  RSVP receiver for the Leonore Chamber Orchestra website.

  This script lives inside the Google Sheet that collects the RSVPs. Each concert
  has its own tab in that sheet, and every RSVP sent from the website becomes one
  new row in its concert's tab. The script sends no email, and it can only touch
  the sheet it lives in.

  FOR EACH NEW CONCERT
  Add a tab to the sheet and name it after the concert, for example
  "November 14, 2026". The name must be the same as the concert name written in
  that concert's RSVP page (the line marked CONCERT NAME). Capital letters do not
  matter. Leave the tab empty: the script writes the column titles itself.
  The script never creates a tab. An RSVP for a concert that has no tab is
  refused, so renaming or deleting a tab also closes that concert's RSVPs.

  SETTING IT UP (done once, about five minutes)
  1. Create a new Google Sheet and give it a name, for example "LCO RSVPs".
  2. In the sheet's menu choose Extensions > Apps Script.
  3. Delete what is in the editor, paste in this whole file, and press Save.
  4. Press Deploy > New deployment. Next to "Select type" press the gear and
     choose "Web app". Set "Execute as" to "Me" and "Who has access" to
     "Anyone". Press Deploy.
  5. Google asks you to authorize the script. Approve it. Google may first show
     a warning that it has not verified the app. That is expected for a script
     you made yourself: press Advanced, then "Go to ...".
  6. Copy the "Web app URL". It ends in /exec. Opening it in a browser should
     show "The RSVP receiver is working."
  7. Paste that address into rsvp.js on the website, on the line that starts
     with "const RSVP_ADDRESS".

  CHANGING THIS SCRIPT LATER
  After editing it here, press Deploy > Manage deployments, then the pencil,
  set Version to "New version" and press Deploy. The address stays the same.
  Without this step the website keeps using the old version.
*/

/** @OnlyCurrentDoc */

const COLUMN_TITLES = ['Received', 'First name', 'Last name', 'Email', 'Seats'];

// Google runs this each time the website sends an RSVP.
function doPost(request) {
  try {
    const sent = request.parameter;

    // The form has a box that visitors cannot see. Only spam robots fill it in,
    // so anything that arrives with that box filled is dropped quietly.
    if (sent.extra) return answer({ ok: true });

    const seats = Number(sent.seats);
    if (!Number.isInteger(seats) || seats < 1 || seats > 999) {
      return answer({ ok: false, error: 'The number of seats must be a whole number of 1 or more.' });
    }

    const tab = concertTab(sent.concert);
    if (!tab) return answer({ ok: false, error: 'RSVPs are not open for this concert.' });

    // Only one RSVP is written at a time. If two people send at the same
    // moment, the second waits its turn, so no row can overwrite another.
    const turn = LockService.getScriptLock();
    turn.waitLock(20000);
    try {
      if (tab.getLastRow() === 0) {      // a brand-new tab: write the column titles first
        tab.appendRow(COLUMN_TITLES);
        tab.setFrozenRows(1);
      }
      tab.appendRow([
        new Date(),
        text(sent.firstName),
        text(sent.lastName),
        text(sent.email),
        seats,
      ]);
    } finally {
      turn.releaseLock();
    }
    return answer({ ok: true });
  } catch (problem) {
    console.error(problem);
    return answer({ ok: false, error: 'The RSVP could not be saved.' });
  }
}

// Google runs this when someone opens the web app address in a browser.
function doGet() {
  return ContentService.createTextOutput('The RSVP receiver is working.');
}

// Finds the tab whose name is the concert name sent by the website. Capital
// letters and spaces at the ends are ignored. Gives back nothing if no tab matches.
function concertTab(concert) {
  const wanted = String(concert || '').trim().toLowerCase();
  if (!wanted) return null;
  const tabs = SpreadsheetApp.getActiveSpreadsheet().getSheets();
  return tabs.find(tab => tab.getName().trim().toLowerCase() === wanted) || null;
}

// Tidies one piece of text from the form: trims it, limits its length, and
// makes sure the sheet treats it as plain text and never as a formula.
function text(value) {
  const tidy = String(value || '').trim().slice(0, 200);
  return /^[=+\-@]/.test(tidy) ? "'" + tidy : tidy;
}

// Sends a short reply back to the website.
function answer(reply) {
  return ContentService.createTextOutput(JSON.stringify(reply))
    .setMimeType(ContentService.MimeType.JSON);
}
