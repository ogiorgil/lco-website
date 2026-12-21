/*
  Audition form receiver for the Leonore Chamber Orchestra website.

  This script lives inside the Google Sheet that collects the auditions sent
  through the form on the website's Auditions page. Every audition becomes one
  new row in the tab named "Auditions", and a notice is emailed so that someone
  sees it without having to open the sheet. The script can only touch the sheet
  it lives in, and the only email it sends is that notice.

  WHERE THE NOTICE GOES
  To the Google account that owns this sheet, unless another address is written
  on the line that starts with "const SEND_NOTICES_TO" below. Pressing Reply in
  the notice writes back to the person who auditioned. If a notice cannot be
  sent (Google allows about 100 a day), the audition is still saved in the sheet.

  SETTING IT UP (done once, about five minutes)
  1. Create a new Google Sheet and give it a name, for example "LCO Auditions".
  2. In the sheet's menu choose Extensions > Apps Script.
  3. Delete what is in the editor, paste in this whole file, and press Save.
  4. To try the email: in the bar above the editor choose the function
     "sendTestNotice" and press Run. Google asks you to authorize the script.
     Approve it. Google may first show a warning that it has not verified the
     app. That is expected for a script you made yourself: press Advanced, then
     "Go to ...". A test notice should then arrive in your inbox.
  5. Press Deploy > New deployment. Next to "Select type" press the gear and
     choose "Web app". Set "Execute as" to "Me" and "Who has access" to
     "Anyone". Press Deploy.
  6. Copy the "Web app URL". It ends in /exec. Opening it in a browser should
     show "The audition form receiver is working."
  7. Paste that address into forms.js on the website, on the line that starts
     with "auditions:".

  CHANGING THIS SCRIPT LATER
  After editing it here, press Deploy > Manage deployments, then the pencil,
  set Version to "New version" and press Deploy. The address stays the same.
  Without this step the website keeps using the old version.
*/

/** @OnlyCurrentDoc */

// Leave this empty to send the notices to the Google account that owns this sheet.
// To send them somewhere else, write the address between the quotes.
const SEND_NOTICES_TO = '';

const TAB_NAME = 'Auditions';
const COLUMN_TITLES = ['Received', 'First name', 'Last name', 'Email', 'Link to audition video', 'Anything else'];

// Google runs this each time the website sends an audition.
function doPost(request) {
  try {
    const sent = request.parameter;

    // A hidden box that people never see. Only spam robots fill it in.
    if (sent.extra) return answer({ ok: true });

    const audition = {
      firstName: oneLine(sent.firstName, 200),
      lastName: oneLine(sent.lastName, 200),
      email: oneLine(sent.email, 200),
      videoLink: oneLine(sent.videoLink, 500),
      notes: oneLine(sent.notes, 2000),
    };

    // Without an address nobody could send the result of the audition.
    if (!/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(audition.email)) {
      return answer({ ok: false, error: 'An email address is needed so that we can reply.' });
    }
    // Without a video there is nothing to listen to.
    if (!audition.videoLink) {
      return answer({ ok: false, error: 'A link to the audition video is needed.' });
    }

    // Auditions are written one at a time, so that two arriving in the same
    // moment cannot land on the same row.
    const turn = LockService.getScriptLock();
    turn.waitLock(20000);
    try {
      auditionsTab().appendRow([new Date(), forSheet(audition.firstName), forSheet(audition.lastName),
        forSheet(audition.email), forSheet(audition.videoLink), forSheet(audition.notes)]);
    } finally {
      turn.releaseLock();
    }

    // The audition is saved. If the notice cannot be sent, the visitor is still
    // told that the audition arrived, because it did.
    try {
      sendNotice(audition);
    } catch (problem) {
      console.error(problem);
    }

    return answer({ ok: true });
  } catch (problem) {
    console.error(problem);
    return answer({ ok: false, error: 'The audition could not be saved.' });
  }
}

// Opening the address in a browser shows this, as a quick check that it works.
function doGet() {
  return ContentService.createTextOutput('The audition form receiver is working.');
}

// Emails a notice about one audition.
function sendNotice(audition) {
  const name = (audition.firstName + ' ' + audition.lastName).trim() || 'A visitor';
  const notes = audition.notes ? 'They also wrote:\n' + audition.notes + '\n\n' : '';
  MailApp.sendEmail({
    to: SEND_NOTICES_TO || Session.getEffectiveUser().getEmail(),
    replyTo: audition.email,
    name: 'LCO website',
    subject: 'Audition from ' + name,
    body: name + ' (' + audition.email + ') sent an audition through the website.\n\n'
      + 'Link to the audition video:\n' + audition.videoLink + '\n\n'
      + notes
      + '--\nReply to this email to answer them. The audition is also saved in this Google Sheet:\n'
      + SpreadsheetApp.getActiveSpreadsheet().getUrl(),
  });
}

// Run this by hand from the editor to try the email. It writes nothing into the sheet.
function sendTestNotice() {
  sendNotice({
    firstName: 'Test',
    lastName: 'Notice',
    email: Session.getEffectiveUser().getEmail(),
    videoLink: 'https://www.youtube.com/@leonorechamberorchestra',
    notes: 'This is a test of the notice that is emailed for each audition.',
  });
}

// The tab that holds the auditions. It is created, with its column titles, the first time it is needed.
function auditionsTab() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet();
  const tab = sheet.getSheetByName(TAB_NAME) || sheet.insertSheet(TAB_NAME);
  if (tab.getLastRow() === 0) {
    tab.appendRow(COLUMN_TITLES);
    tab.setFrozenRows(1);
  }
  return tab;
}

// Tidies a short answer: one line, no spaces at the ends, not longer than the limit.
function oneLine(value, limit) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, limit);
}

// Text that starts with = + - or @ would be read by the sheet as a formula.
// A leading apostrophe makes the sheet keep it as plain text.
function forSheet(text) {
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function answer(reply) {
  return ContentService.createTextOutput(JSON.stringify(reply)).setMimeType(ContentService.MimeType.JSON);
}
