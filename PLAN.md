# Clinic Queue: plan

**Status: the website is built and tested on this PC. It is not online yet.** Next is deployment, then the mobile app.

- 🔴 **PRODUCTION**: needed before real patients use it
- 🟡 **SCALE**: needed only for many clinics or very many patients

## 1. What changed, and why

This is a student project with no funding, so everything now runs on free services.

| Earlier plan | Now | Why |
|---|---|---|
| WhatsApp messages | Alerts inside the website, plus browser notifications | WhatsApp charges per message |
| Login code on WhatsApp or SMS | Login code by email | SMS costs money, email is free |
| Staff password and authenticator app | Same email code for staff | One login to build and protect |
| Google travel time | Our own estimate from distance | Google Maps needs a billing account |
| Supabase | Neon for the database | Supabase's free database pauses after a week unused, which would break a resume link |
| Prescription files in cloud storage | Encrypted in the database | One less service to set up |
| PGlite on this PC | Real PostgreSQL on this PC | It can truly test many bookings at once |

## 2. Flow

1. **Sign up, once:** email and code, then name, mobile, age, address with a map pin, and consent. The address is remembered.
2. **Family:** children, parents and others are added to the same account.
3. **Book:** choose one or more people, a reason for each, and a session. Two children get tokens one after the other.
4. **Wait at home:** the page shows the token inside, how many are ahead, the likely time and when to leave.
5. **Alerts:** booked, leave now, you're next, your turn, doctor is late, prescription ready.
6. **Arrive:** reception marks the patient as arrived. Only arrived patients are called, and absent ones keep their token.
7. **Doctor:** writes the prescription, and the patient opens or prints it from the site.

"Leave now" goes out at whichever comes first: the wait is no longer than the trip plus 15 minutes, or 4 people are ahead.

## 3. What is done

| Part | State |
|---|---|
| Login, sign up, saved address, family | ✅ Done |
| Booking, tokens, live queue, time estimate | ✅ Done |
| Alerts inside the site | ✅ Done |
| Browser notifications when the site is closed | ✅ Built. ⏳ Try on a real phone after deployment |
| Reception, doctor and owner pages, TV screen | ✅ Done |
| Prescriptions, written or uploaded | ✅ Done |
| Demo without signup | ✅ Done |
| English and Hindi | ✅ Done. ⏳ Ask a Hindi speaker to check the wording |
| Email through a real Gmail account | ✅ Built, tested with a stand-in. ⏳ Needs your Gmail app password |
| Online deployment | ⏳ Needs your accounts, see `web/DEPLOY.md` |
| Mobile app | ⏳ After deployment |

## 4. No double registration

The database itself refuses these, even if two people tap at the same moment:

- Two accounts with one email or one mobile number
- The same person (name and birth year) twice in one family
- One person with two open tokens in the same session
- Two people with the same token number

Two accounts at one address are allowed.

## 5. Keeping data safe

- Address, reason for visit, prescriptions and files are encrypted. The key is kept outside the database.
- Reception sees name, age, mobile and trip time. Only the doctor sees the reason and prescriptions.
- Other patients see token numbers only.
- Login codes are stored scrambled, last 5 minutes and allow 5 tries.
- Opening a prescription is recorded.
- Patients can download or delete all their data.
- Address and map pin stay on our server. OpenStreetMap supplies the map pictures, so it can see which area is viewed.

## 6. Next: the mobile app

It will use the same server and database, so accounts and bookings carry over. The site can already be added to a phone's home screen.

## 7. 🔴 Before real patients use it

| Item | Now | 🔴 Needed |
|---|---|---|
| Hosting | Vercel free plan, non-commercial use only | Paid plan or another host |
| Database | Neon free plan, 1 GB | Paid plan, daily backups, one tested restore |
| Login codes | Gmail, about 500 a day | Email service with the clinic's own domain, perhaps SMS too |
| Staff login | Email code | Add an authenticator app as a second step |
| Alerts | Checked while someone has the site open, or by a free timer | Always-on timer, plus WhatsApp or SMS for people who miss browser notifications |
| Travel time | From distance | Live traffic from a maps service |
| Security | Our own tests | Independent security test |
| Law | Draft privacy notice | Lawyer's check: DPDP Act, children's data, how long to keep records |
| Watching for problems | None | Alerts for errors and downtime |
| If it goes down | None | Paper tokens at reception |

## 8. 🟡 For large numbers of users

| Sign | Change |
|---|---|
| More than one clinic wants to join | Clinic picker at signup, and database row rules that keep clinics apart |
| Queue pages slow at busy times | Send changes to phones instead of checking every 10 seconds, shared queue cache |
| Alerts go out late | Separate alert worker |
| Database runs out of connections | Bigger plan, read copy for reports |
| Many prescription files | Move files to private cloud storage |
