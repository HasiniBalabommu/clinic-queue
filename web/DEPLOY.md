# Put the site online for free

You need three free accounts. Create them yourself, and type every key straight into the website that needs it. Never put keys in chat, in the code or on GitHub.

| Account | What it does | Cost |
|---|---|---|
| GitHub | Keeps the code | Free |
| Neon | The database | Free plan, no card. 1 GB, and it sleeps when nobody is using it |
| Vercel | Runs the website | Hobby plan, free for personal, non-commercial projects |

## 1. Database (Neon)

1. Create a project at neon.com. Choose the region **AWS Asia Pacific (Singapore)**. Neon has no Mumbai region.
2. Press **Connect**, keep **Connection pooling** on, and copy the connection string. This is `DATABASE_URL`.

## 2. Clinic logins

In the `web` folder, delete `scripts/first-logins.json` if it came with the code, because those logins belong to someone else's clinic. Then run:

```powershell
npm run logins
```

It makes usernames and strong passwords for the owner, reception and the doctor, and saves them in `clinic-logins.txt`, two folders up, outside the project. `scripts/first-logins.json` gets only scrypt hashes, which can't be turned back into passwords. The first deployment adds these logins to the database. After that, change passwords on the site.

## 3. Keys

In the `web` folder, run:

```powershell
npm run keys
```

It prints five lines. Save them in a password manager. If you lose `DATA_KEY`, saved addresses, visit reasons and prescriptions can never be read again.

## 4. Code (GitHub)

Create a repository and push the project. `.env.local` and `.data` are already left out by `.gitignore`.

## 5. Website (Vercel)

1. Choose **Add New, Project** and pick the repository.
2. Set **Root Directory** to the folder that holds this file (`web`, or `clinic-token-app/web` if you pushed the whole project).
3. Under **Environment Variables**, add everything listed in `.env.example`:

| Name | Value |
|---|---|
| `DATABASE_URL` | From step 1 |
| `BETTER_AUTH_URL` | The site's address, such as `https://your-project.vercel.app` |
| The five keys | From step 3 |

4. Press **Deploy**. The build creates the database tables and the clinic logins by itself.
5. If Vercel gives a different address from the one you typed, correct `BETTER_AUTH_URL` and deploy again. Login fails if the two don't match.

`vercel.json` already runs the site in Singapore, next to the database.

## 6. First login

1. Open the site, choose **Clinic staff**, then **Log in**, and use the owner's username and password from step 2. You land on the Dashboard.
2. Open **Clinic settings**. Change the sample name, address, phone, email, map pin and hours. The phone and email there are placeholders.
3. Give reception and the doctor their usernames and passwords. Add more staff, or change any password, in **Clinic settings**.
4. From a phone, sign up under **Patients**, book, and turn on notifications.

## 7. Alerts when nobody has the site open (optional)

The queue is checked whenever a patient, receptionist or doctor has the site open. During clinic hours reception always has it open, so alerts go out. To cover the time before reception opens it, use a free timer service such as cron-job.org:

- Address: `https://your-project.vercel.app/api/tick`
- Every 5 minutes, in clinic hours only. All-day checks keep the database awake and use up its free hours.
- Header: `Authorization` with the value `Bearer ` followed by your `CRON_SECRET`

Vercel's own free timer can't do this: it runs only once a day.

## Before real patients use it

This is a resume project on free plans. For a real clinic you would also need:

- Paid hosting, because Vercel's free plan doesn't allow commercial use, and a paid database with backups and a tested restore
- An independent security test and a lawyer's check of the privacy notice (India's DPDP Act, and children's data)
- An email service, so patients can prove their email is theirs and reset a password by themselves
- One login per staff member, with a second step such as an authenticator app
- Alerts for errors and downtime, and paper tokens ready for when the internet is down
