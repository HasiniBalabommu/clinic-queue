# Clinic Queue

A clinic queue website. Patients book a token from home, watch the queue live, get told when to leave based on how far they live, and receive their prescription online. English and Hindi.

**Live site:** https://clinic-queue-chennai.vercel.app

**Try it without signing up:** press **Try the demo** on the front page. You get your own private sample clinic and can switch between patient, reception and doctor.

## What each person can do

| Person | Can do |
|---|---|
| Patient | Sign up once with an email, password and their details, add family members, book several people at once, see the live queue and waiting time, say "I'm at the clinic", get alerts, open and print prescriptions, download or delete their data |
| Reception | Confirm that a patient is there, call the next one, mark the visit over, add walk-ins, mark no-shows, announce a delay |
| Doctor | See the reason for the visit and earlier visits, write a prescription, attach a signed copy. Also runs the clinic: hours, location and alert rules, staff logins, forgotten patient passwords, the day's numbers and the activity record. Can stand in for reception |
| Waiting room | `/board` shows token numbers only, for a TV |

## Run it on your PC

Needs Node.js 20.9 or newer. From this folder:

```powershell
npm install
```

```powershell
npm run dev
```

Open http://localhost:3000. The first start makes test keys and its own PostgreSQL database in `.data`, so there is nothing else to install. Clinic usernames and passwords for your PC are in `.data/clinic-logins.txt`.

To put it online, follow [DEPLOY.md](DEPLOY.md).

## How it is built

| Part | Choice |
|---|---|
| Website and server | Next.js, React, TypeScript |
| Database | PostgreSQL with Drizzle ORM |
| Login | Better Auth, with passwords stored as scrypt hashes |
| Alerts | Inside the site, plus browser notifications (Web Push) |
| Map | Leaflet with OpenStreetMap |
| Tests | Vitest and Playwright |

### Decisions worth knowing

- **Two doors.** Patients sign up with their email. Clinic staff get a username from the doctor and can't sign up, because an open staff sign-up would show patient details to anyone.
- **No email service.** Nothing depends on codes arriving. The price is that an email isn't proven to be the patient's, and a forgotten password is replaced by the doctor after checking who they are. That is recorded.
- **The clinic has the last word on arrival.** A patient can say they are there, but only a confirmed patient can be called.
- **No two patients get the same token.** Booking locks that session's row in the database, and a unique rule backs it up. A test has 50 families book at the same moment.
- **Absent patients don't block the queue.** Only people the clinic has confirmed are called. Others keep their token.
- **Alerts depend on distance.** "Leave now" goes out when the expected wait is no longer than the trip plus a margin, or when 4 people are ahead. Each alert is stored once per token, so it can't repeat.
- **No always-on worker.** Open pages trigger the queue check, at most once every 20 seconds per session. That keeps hosting free.
- **Sensitive data is encrypted** (AES-256-GCM): address, reason for visit, prescriptions and files. Each value is tied to its own record, so it can't be copied to another one.
- **Least access.** Reception never receives the reason or prescription. Patients see others only as token numbers. Error logs leave out personal details.

### Known limits

- Travel time is worked out from distance, not live traffic.
- Online patients all join one clinic. The database has room for more, but there is no clinic picker yet.
- Clinics are kept apart by checks in the server code, with tests, not by database row rules.
- The page asks for updates every 10 seconds. That suits one clinic, not thousands of people at once.

## Tests

```powershell
npm test
```

Booking, alert and privacy rules on a real PostgreSQL server.

```powershell
npm run build
```

```powershell
npm run test:e2e
```

A full day at the clinic in a real browser against the production build: sign up, book, arrive, call, prescribe, and attempts to open other people's records or become staff. It uses Edge or Chrome already on the PC.

This is a student project, not a medical service.
