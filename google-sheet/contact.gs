/*
  Contact form receiver for the Leonore Chamber Orchestra website.

  This script lives inside the Google Sheet that collects the messages sent
  through the website's contact forms. Every message becomes one new row in the
  tab named "Messages", and a notice is emailed so that someone sees the message
  without having to open the sheet. The script can only touch the sheet it
  lives in, and the only email it sends is that notice.

  WHERE THE NOTICE GOES
  To the Google account that owns this sheet, unless another address is written
  on the line that starts with "const SEND_NOTICES_TO" below. Pressing Reply in
  the notice writes back to the person who sent the message. If a notice cannot
  be sent (Google allows about 100 a day), the message is still saved in the sheet.

  SETTING IT UP (done once, about five minutes)
  1. Create a new Google Sheet and give it a name, for example "LCO Contact".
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
     show "The contact form receiver is working."
  7. Paste that address into forms.js on the website, on the line that starts
     with "contact:".

  CHANGING THIS SCRIPT LATER
  After editing it here, press Deploy > Manage deployments, then the pencil,
  set Version to "New version" and press Deploy. The address stays the same.
  Without this step the website keeps using the old version.
*/

/** @OnlyCurrentDoc */

// Leave this empty to send the notices to the Google account that owns this sheet.
// To send them somewhere else, write the address between the quotes.
const SEND_NOTICES_TO = '';

const TAB_NAME = 'Messages';
const COLUMN_TITLES = ['Received', 'First name', 'Last name', 'Email', 'Phone', 'Message'];

// Google runs this each time the website sends a message.
function doPost(request) {
  try {
    const sent = request.parameter;

    // A hidden box that people never see. Only spam robots fill it in.
    if (sent.extra) return answer({ ok: true });

    const message = {
      firstName: oneLine(sent.firstName, 200),
      lastName: oneLine(sent.lastName, 200),
      email: oneLine(sent.email, 200),
      phone: oneLine(sent.phone, 50),
      text: String(sent.message || '').trim().slice(0, 5000),
    };

    // Without an address nobody could answer the message.
    if (!/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(message.email)) {
      return answer({ ok: false, error: 'An email address is needed so that we can reply.' });
    }

    // Messages are written one at a time, so that two arriving in the same
    // moment cannot land on the same row.
    const turn = LockService.getScriptLock();
    turn.waitLock(20000);
    try {
      messagesTab().appendRow([new Date(), forSheet(message.firstName), forSheet(message.lastName),
        forSheet(message.email), forSheet(message.phone), forSheet(message.text)]);
    } finally {
      turn.releaseLock();
    }

    // The message is saved. If the notice cannot be sent, the visitor is still
    // told that the message arrived, because it did.
    try {
      sendNotice(message);
    } catch (problem) {
      console.error(problem);
    }

    return answer({ ok: true });
  } catch (problem) {
    console.error(problem);
    return answer({ ok: false, error: 'The message could not be saved.' });
  }
}

// Opening the address in a browser shows this, as a quick check that it works.
function doGet() {
  return ContentService.createTextOutput('The contact form receiver is working.');
}

// Emails a notice about one message.
function sendNotice(message) {
  const name = (message.firstName + ' ' + message.lastName).trim() || 'A visitor';
  const phone = message.phone ? ', phone ' + message.phone : '';
  MailApp.sendEmail({
    to: SEND_NOTICES_TO || Session.getEffectiveUser().getEmail(),
    replyTo: message.email,
    name: 'LCO website',
    subject: 'Website message from ' + name,
    body: name + ' (' + message.email + phone + ') wrote through the website:\n\n'
      + message.text + '\n\n'
      + '--\nReply to this email to answer them. The message is also saved in this Google Sheet:\n'
      + SpreadsheetApp.getActiveSpreadsheet().getUrl(),
  });
}

// Run this by hand from the editor to try the email. It writes nothing into the sheet.
function sendTestNotice() {
  sendNotice({
    firstName: 'Test',
    lastName: 'Notice',
    email: Session.getEffectiveUser().getEmail(),
    phone: '',
    text: 'This is a test of the notice that is emailed for each website message.',
  });
}

// The tab that holds the messages. It is created, with its column titles, the first time it is needed.
function messagesTab() {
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
