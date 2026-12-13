# Clinic Token App

> **The full website is in [web/](web/README.md)**: login, database, live queue, alerts and prescriptions. What follows is the first, simpler version that works through WhatsApp links.

A token and queue app for clinics, dentists, physios, skin clinics and CA offices. Patients book from home on WhatsApp. The receptionist gives token numbers and sends "your turn is close" updates in one tap. It's one static web page with no server and no monthly hosting bill, and it installs on the receptionist's phone like an app.

```
clinic-token-app/
  app/          the app itself (template, with a sample clinic)
  generator/    form that makes a ready-to-deploy copy for each clinic
```

## Make an app for a new clinic

1. Start the generator. In this folder run:
   ```powershell
   python -m http.server 8765
   ```
   then open <http://localhost:8765/generator/>. The generator has to be opened through this local server; double-clicking the file won't work.
2. Fill in the clinic name, doctor name, type of business, the clinic's WhatsApp number, timings, average minutes per visit, the desk PIN and the colour. The phone preview on the right updates as you type.
3. Use the **Desk with demo patients** tab to show the doctor how it works.
4. Click **Download ZIP for this clinic** and unzip it. You get a folder such as `sharma-clinic/`.
5. Open <https://app.netlify.com/drop> and drag the folder onto it. You get a live `https://….netlify.app` link. Sign in to Netlify (free) to keep the site and give it a nicer name. Sites created without signing in are deleted after a while.
6. **Patients:** share the link as it is, for example in the clinic's WhatsApp status or as a QR code at the counter.
7. **Receptionist:** on their phone, open the link with `#desk` at the end (for example `https://sharma-clinic.netlify.app/#desk`), enter the PIN, then use Chrome's **⋮ → Add to Home screen**. It now opens straight to the desk.

To change something later (for example new timings), make a new ZIP in the generator and drag the folder onto the same site in Netlify (**Deploys** tab). The receptionist's phone picks up the change the next time it's online.

## How it works day to day

**Patient**
1. Opens the link, enters name and number, and picks a time.
2. Taps **Book on WhatsApp**. WhatsApp opens with the booking message ready, and the patient taps Send.

**Receptionist**
1. Copies the booking message from WhatsApp and pastes it into the desk. Name and number fill in automatically.
2. Taps **Give token #N**, then the green button. WhatsApp opens with "Your token is #N, X people before you…", and the receptionist taps Send.
3. Taps **Next** when the doctor is ready for the next patient. The desk then shows up to two ready-made messages, each sent with one tap:
   - **Your turn** for the patient being called in
   - **N people before you, come in ~M minutes** for the patient who is N places away (N is set in the generator)
4. Also available:
   - **No-show** for the current patient, or ✕ on anyone waiting
   - **↑ / ↓** to change order
   - **Undo** for the last action
   - **Bring back** for a late patient (puts them at the front of the queue)
   - Walk-ins without a phone can be added with just a name.
5. End of day: **Day tools → Export CSV** downloads the day's list. Data from previous days is deleted automatically.

## Limits to know (and to tell the clinic)

- **Messages are not automatic.** Each WhatsApp message opens ready to send, and someone taps Send. Fully automatic messages need the WhatsApp Business API (Meta approval, cost per message, a server). That's a later phase.
- **The queue lives on one phone.** It's stored in that phone's browser. Clearing the browser's data, or using a different phone, starts an empty queue for the day. Phase 2 (below) syncs it across phones.
- **The PIN is a convenience, not security.** It keeps patients from wandering into the desk screen. It doesn't protect against someone technical. Don't store anything sensitive in the Note field.
- **Privacy.** The app keeps only name, phone and an optional note, only for the current day, and only on the receptionist's phone. The booking page tells patients that the clinic will message them. Patient chats stay in the clinic's WhatsApp as usual.

## Developing

- The app is `app/index.html`: plain HTML, CSS and JS, with no build step and no libraries.
- The clinic settings are the `CONFIG` object between `/*CONFIG_START*/` and `/*CONFIG_END*/`. The generator replaces exactly that block, so keep the markers.
- All text, including WhatsApp messages, is in the `S` object, in `en` and `hi`. Wording for each business type ("patient" or "client") is in `TYPES`.
- `app/sw.js` makes the app work offline. It fetches from the network first, so new deploys show up without clearing anything.
- The generator reads `app/index.html`, `app/sw.js` and `app/icon.svg` at runtime. Changes to the app reach the next ZIP automatically.

## Phase 2 (planned, not built yet)

A free Firebase backend (`mode: "firebase"` in CONFIG) that adds:
- Bookings arrive in the desk directly, with no copy-paste.
- A live status page where patients watch their position.
- The same queue on the receptionist's and the doctor's phones.

Build this after Phase 1 has been used in a real clinic.
