import { readFileSync } from 'node:fs';
import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';

const HELP = 'http://localhost:3199', ORIGIN = { Origin: 'http://localhost:3100' };
const PASS = 'correct horse 7', firstPass = (u: string) => readFileSync('.data/e2e/clinic-logins.txt', 'utf8').split(`Username: ${u}\n  Password: `)[1].split('\n')[0];
const post = (r: APIRequestContext, url: string, data: object) => r.post(url, { data, headers: ORIGIN });

let browser: Browser; test.beforeAll(({ browser: b }) => { browser = b; });
async function newPage(phone = false) {
  const ctx = await browser.newContext({ baseURL: 'http://localhost:3100', viewport: phone ? { width: 375, height: 812 } : { width: 1280, height: 900 }, geolocation: { latitude: 28.70, longitude: 77.10 }, permissions: ['geolocation'] });
  const p = await ctx.newPage(); p.on('pageerror', e => problems.push(String(e)));
  p.on('console', m => { if (m.type() === 'error' && !/status of 4\d\d|tile\.openstreetmap|ERR_(CONNECTION|NAME|INTERNET|NETWORK|TIMED)/.test(m.text() + m.location().url)) problems.push(m.text()); });
  return p;
}
const problems: string[] = [];
async function login(p: Page, email: string, password = PASS) {
  await p.goto('/login'); await p.getByLabel('Email address').fill(email); await p.getByLabel('Password', { exact: true }).fill(password); await p.locator('form').getByRole('button', { name: 'Log in' }).click();
}
async function staffLogin(p: Page, username: string, password = firstPass(username)) {
  await p.goto('/clinic/login'); await p.getByLabel('Username').fill(username); await p.getByLabel('Password', { exact: true }).fill(password); await p.locator('form').getByRole('button', { name: 'Log in' }).click();
}
async function signUp(p: Page, email: string, name: string, mobile: string) {
  await p.goto('/signup'); await p.getByLabel('Email address').fill(email); await p.getByRole('textbox', { name: /^Create a password/ }).fill(PASS);
  await p.getByLabel('Your full name').fill(name); await p.getByLabel('Mobile number').fill(mobile); await p.getByLabel('Your age').fill('34'); await p.getByLabel('Home address').fill('12 Secret Lane, Rohini');
  await p.getByRole('button', { name: 'Use my location' }).click(); await expect(p.getByText('Pin placed')).toBeVisible();
  await p.getByRole('checkbox').check(); await p.getByRole('button', { name: 'Sign up' }).click();
}

test.describe.serial('a day at the clinic', () => {
  let asha: Page, ravi: Page, boss: Page, desk: Page, doc: Page, rxId = '', booking = '';

  test('a patient signs up, adds a child and books both', async () => {
    asha = await newPage(true); await asha.goto('/'); await asha.getByRole('link', { name: 'Sign up: Patients' }).click(); await expect(asha.getByRole('heading', { name: 'Patient sign-up' })).toBeVisible();
    await asha.getByRole('button', { name: 'Sign up' }).click(); await expect(asha.getByText('Please agree to the privacy notice')).toBeVisible();
    await signUp(asha, 'Asha@test.dev', 'Asha Verma', '+91 98111 22233'); await expect(asha).toHaveURL(/home/); await asha.getByRole('link', { name: 'Book a visit' }).first().click(); await expect(asha).toHaveURL(/book/);
    await asha.getByRole('button', { name: 'Add a family member' }).click(); await asha.getByLabel('Full name').fill('Kabir Verma'); await asha.getByLabel('Age').fill('6'); await asha.getByRole('button', { name: 'Add', exact: true }).click();
    await asha.getByLabel('Why does Kabir need the doctor?').fill('Zebra fever');
    await asha.getByRole('checkbox', { name: /Asha Verma/ }).check(); await asha.getByLabel('Why does Asha need the doctor?').fill('Back pain');
    await asha.getByRole('radio', { name: /Today/ }).check(); await asha.getByRole('button', { name: 'Get 2 tokens' }).click(); await expect(asha).toHaveURL(/home/);
    await expect(asha.locator('.ticket .no')).toHaveText(['1token', '2token']);
    booking = (await (await asha.request.get('/api/bookings')).json())[0].mine[0].id;
  });
  test('the same person cannot book or register twice', async () => {
    const me = await (await asha.request.get('/api/me')).json(), slot = (await (await asha.request.get('/api/slots')).json())[0];
    const again = await post(asha.request, '/api/bookings', { day: slot.day, fromMin: slot.fromMin, people: [{ patientId: me.people[0].id, reason: 'again' }] });
    expect(again.status()).toBe(409);
    expect((await post(asha.request, '/api/people', { name: ' kabir  VERMA', age: 6, relation: 'child' })).status()).toBe(409);
    ravi = await newPage(); await signUp(ravi, 'ravi@test.dev', 'Ravi Kumar', '9811122233');
    await expect(ravi.getByText('This mobile number already has an account')).toBeVisible();
    await ravi.getByLabel('Mobile number').fill('9811122244'); await ravi.getByLabel('Email address').fill('asha@test.dev'); await ravi.getByRole('button', { name: 'Sign up' }).click(); await expect(ravi.getByText('This email already has an account')).toBeVisible();
    await ravi.getByLabel('Email address').fill('ravi@test.dev'); await ravi.getByRole('button', { name: 'Sign up' }).click(); await expect(ravi).toHaveURL(/home/); await ravi.goto('/book');
    await ravi.getByRole('checkbox', { name: /Ravi/ }).check(); await ravi.getByLabel(/Why does Ravi/).fill('Cough'); await ravi.getByRole('radio', { name: /Today/ }).check(); await ravi.getByRole('button', { name: 'Get token' }).click();
    await expect(ravi.locator('.ticket .no')).toHaveText('3token');
    await expect(ravi.getByText('Verma')).toHaveCount(0);
  });
  test('a returning patient finds everything remembered', async () => {
    await asha.getByRole('button', { name: 'Menu' }).click(); const side = asha.locator('aside');
    await expect(side.getByText('Anna Nagar, Chennai')).toBeVisible(); await expect(side.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
    await asha.keyboard.press('Escape'); await expect(side).toBeHidden(); await asha.getByRole('button', { name: 'Menu' }).click(); await side.getByRole('link', { name: 'Visits', exact: true }).click(); await expect(asha).toHaveURL(/visits/); await expect(side).toBeHidden();
    await asha.getByRole('button', { name: 'Menu' }).click(); await side.getByRole('button', { name: 'Log out' }).click(); await expect(asha.getByRole('link', { name: 'Log in: Patients' })).toBeVisible();
    await login(asha, 'asha@test.dev', 'wrong password'); await expect(asha.getByText('That login or password is not right')).toBeVisible();
    await login(asha, 'ASHA@test.dev'); await expect(asha).toHaveURL(/home/);
    await asha.goto('/account'); await expect(asha.getByLabel('Home address')).toHaveValue('12 Secret Lane, Rohini'); await expect(asha.getByText('Kabir Verma')).toBeVisible(); await asha.goto('/home');
  });
  test('the doctor adds staff', async () => {
    boss = await newPage(); await staffLogin(boss, 'doctor'); await expect(boss).toHaveURL(/doctor/);
    await boss.getByRole('link', { name: 'Clinic settings' }).click(); await boss.getByLabel('Phone', { exact: true }).fill('044 1111 0000'); await boss.getByRole('button', { name: 'Save settings' }).click(); await expect(boss.getByText('Saved.')).toBeVisible();
    await expect(boss.locator('aside').getByText('044 1111 0000')).toBeVisible();
    const f = boss.locator('form', { hasText: 'Add staff' }), add = async () => { await f.getByLabel('Name', { exact: true }).fill('Dr. Sen'); await f.getByRole('textbox', { name: /^Password/ }).fill(PASS); await f.getByLabel('Job').selectOption('doctor'); await f.getByRole('button', { name: 'Add' }).click(); };
    await f.getByLabel('Username').fill('doctor'); await add(); await expect(boss.getByText('This username is already taken')).toBeVisible();
    await f.getByLabel('Username').fill('Dr.Sen'); await add(); await expect(boss.getByText('Username: dr.sen')).toBeVisible();
    expect((await post(boss.request, '/api/clinic/staff', { name: 'Old Role', username: 'owner', password: PASS, role: 'admin' })).status()).toBe(400); // there is no owner any more
  });
  test('the doctor changes and stops a staff login', async () => {
    doc = await newPage(); await staffLogin(doc, 'dr.sen', PASS); await expect(doc).toHaveURL(/doctor/);
    const row = boss.locator('li', { hasText: 'dr.sen' });
    await row.getByRole('button', { name: 'Stop access' }).click(); await row.getByRole('button', { name: 'Yes, stop access' }).click(); await expect(row.getByText('no access')).toBeVisible();
    expect((await doc.request.get('/api/desk')).status()).toBe(401); await staffLogin(doc, 'dr.sen', PASS); await expect(doc.getByText('This login has been switched off')).toBeVisible(); expect((await doc.request.get('/api/desk')).status()).toBe(401);
    await row.getByRole('button', { name: 'Give access' }).click(); await expect(row.getByText('no access')).toHaveCount(0);
    await row.getByRole('button', { name: 'New password' }).click(); await row.getByRole('textbox', { name: /^New password for/ }).fill('a brand new one'); await row.getByRole('button', { name: 'Save password' }).click(); await expect(boss.getByText('Dr. Sen has a new password')).toBeVisible();
    await staffLogin(doc, 'dr.sen', PASS); await expect(doc.getByText('That login or password is not right')).toBeVisible(); await staffLogin(doc, 'dr.sen', 'a brand new one'); await expect(doc).toHaveURL(/doctor/);
  });
  test('nobody can make themselves clinic staff', async () => {
    const r = (await newPage()).request, details = { password: PASS, name: 'Cheat', mobile: '9811122299', age: 30, address: 'Somewhere far', lat: 13, lng: 80, consent: true };
    for (const email of ['owner@clinic.invalid', 'new@clinic.invalid', 'x@demo.invalid']) expect((await post(r, '/api/signup', { ...details, email })).status(), email).toBe(400);
    expect((await post(r, '/api/signup', { ...details, email: 'cheat@test.dev', password: 'short' })).status()).toBe(400);
    expect((await post(r, '/api/auth/sign-up/email', { email: 'cheat@test.dev', password: PASS, name: 'Cheat' })).status()).toBe(404);
    expect((await post(r, '/api/signup', { ...details, email: 'cheat@test.dev', role: 'admin', staff: true })).status()).toBe(200);
    for (const u of ['/api/desk', '/api/clinic']) expect((await r.get(u)).status(), u).toBe(403);
    expect((await post(r, '/api/clinic/patient-password', { email: 'asha@test.dev' })).status()).toBe(403);
  });
  test('a patient who forgot the password gets a new one from the doctor', async () => {
    const f = boss.locator('form', { hasText: 'forgot their password' }); await f.getByLabel("Patient's email").fill('nobody@test.dev'); await f.getByRole('button', { name: 'Make a new password' }).click(); await expect(f.getByText('No patient account uses this email')).toBeVisible();
    await f.getByLabel("Patient's email").fill('ravi@test.dev'); await f.getByRole('button', { name: 'Make a new password' }).click(); const fresh = (await f.locator('.code').textContent())!;
    expect((await ravi.request.get('/api/bookings')).status()).toBe(401); // logged out everywhere
    await login(ravi, 'ravi@test.dev'); await expect(ravi.getByText('That login or password is not right')).toBeVisible(); await login(ravi, 'ravi@test.dev', fresh); await expect(ravi).toHaveURL(/home/);
    await ravi.goto('/account'); await ravi.getByRole('textbox', { name: 'Password now' }).fill('not this'); await ravi.getByRole('textbox', { name: /^New password/ }).fill('my own password'); await ravi.getByRole('button', { name: 'Change password' }).click(); await expect(ravi.getByText('Your password now is not right')).toBeVisible();
    await ravi.getByRole('textbox', { name: 'Password now' }).fill(fresh); await ravi.getByRole('button', { name: 'Change password' }).click(); await expect(ravi.getByText('Password changed.')).toBeVisible();
    await ravi.getByRole('button', { name: 'Log out', exact: true }).click(); await expect(ravi.getByRole('link', { name: 'Log in: Patients' })).toBeVisible(); await login(ravi, 'ravi@test.dev', 'my own password'); await expect(ravi).toHaveURL(/home/);
    expect((await (await boss.request.get('/api/clinic')).text())).toContain('gave a patient a new password');
  });
  test('reception marks arrivals and calls, and the patient sees it live', async () => {
    desk = await newPage(true); await staffLogin(desk, 'reception'); await expect(desk).toHaveURL(/desk/); expect((await post(desk.request, '/api/auth/change-password', { currentPassword: firstPass('reception'), newPassword: 'taken over now' })).status()).toBe(403); await expect(desk).toHaveURL(/desk/);
    const list = await (await desk.request.get('/api/desk')).text(); expect(list).toContain('Kabir'); expect(list).not.toContain('Zebra'); expect(list).not.toContain('Secret Lane');
    await expect(desk.getByText('Say they are here')).toHaveCount(0); await ravi.getByRole('button', { name: "I'm at the clinic" }).click(); await expect(ravi.getByText('Waiting for reception to confirm')).toBeVisible();
    expect((await ravi.request.patch('/api/bookings/' + booking, { data: {}, headers: ORIGIN })).status()).toBe(409); // not his token
    await expect(desk.getByText('Say they are here (1)')).toBeVisible(); await expect(desk.getByRole('button', { name: /^Call/ })).toBeDisabled(); // saying it is not enough
    await desk.locator('li', { hasText: 'Ravi Kumar' }).getByRole('button', { name: 'Confirm arrival' }).click();
    await desk.getByRole('button', { name: 'Call token 3' }).click(); // tokens 1 and 2 are not here yet, and do not block
    await expect(ravi.getByText("It's your turn")).toHaveCount(2);
    for (const n of ['Asha Verma', 'Kabir Verma']) await desk.locator('li', { hasText: n }).getByRole('button', { name: 'Confirm arrival' }).click();
    await desk.getByRole('button', { name: 'Visit over' }).click(); await expect(ravi.getByRole('heading', { name: 'Visit over today' })).toBeVisible(); await expect(ravi.locator('.ticket')).toHaveCount(0);
    const w = desk.locator('form', { hasText: 'Walk-in patient' }); await w.getByLabel('Full name').fill('Walk Person'); await w.getByLabel('Age').fill('50'); await w.getByLabel('Reason').fill('Ear ache'); await w.getByRole('button', { name: 'Give token' }).click();
    await expect(desk.getByText('Walk Person is in the queue.')).toBeVisible();
    await desk.getByRole('button', { name: 'Call token 1' }).click(); await expect(desk.getByText('With the doctor').locator('..').getByText(/Verma/)).toBeVisible();
    await desk.getByLabel('Tell waiting patients').selectOption('20'); await desk.getByRole('button', { name: 'Update' }).click(); await expect(asha.getByText('running about 20 min late')).toBeVisible();
    const tv = await newPage(); await tv.goto('/board'); await expect(tv.locator('.num')).toHaveText('1'); await expect(tv.getByText('Verma')).toHaveCount(0);
  });
  test('the doctor writes a prescription with a file', async () => {
    await doc.goto('/doctor'); await expect(doc.getByText(/Zebra fever|Back pain/)).toBeVisible();
    await doc.getByLabel('Diagnosis').fill('Viral fever xyz'); await doc.getByLabel('Medicine', { exact: true }).fill('Paracetamol'); await doc.getByLabel('Dose').fill('250 mg'); await doc.getByLabel('When').fill('After food'); await doc.getByLabel('How long').fill('3 days');
    const file = doc.locator('input[type=file]');
    await file.setInputFiles({ name: 'bad.pdf', mimeType: 'application/pdf', buffer: Buffer.from('<script>alert(1)</script>') }); await doc.getByRole('button', { name: 'Save only' }).click(); await expect(doc.locator('form .err')).toBeVisible();
    await file.setInputFiles({ name: 'rx.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 signed copy') }); await doc.getByRole('button', { name: 'Save and finish visit' }).click(); await expect(doc.getByText('Seen today (2)')).toBeVisible();
    await asha.goto('/visits'); await asha.getByRole('link', { name: 'Open prescription' }).click(); await expect(asha.getByText('Viral fever xyz')).toBeVisible(); await expect(asha.getByText('Paracetamol')).toBeVisible();
    rxId = asha.url().split('/').pop()!;
    const f = await asha.request.get(`/api/rx/${rxId}/file`); expect(f.status()).toBe(200); expect((await f.body()).toString()).toBe('%PDF-1.4 signed copy'); expect(f.headers()['content-disposition']).toContain('attachment');
  });
  test('nobody can open what is not theirs', async () => {
    const guest = await newPage();
    for (const [who, r] of [['other patient', ravi.request], ['reception', desk.request], ['guest', guest.request]] as const) {
      for (const u of [`/api/rx/${rxId}`, `/api/rx/${rxId}/file`]) expect([401, 403, 404], `${who} ${u}`).toContain((await r.get(u)).status());
      expect([401, 403, 404], who + ' cancel').toContain((await r.delete('/api/bookings/' + booking, { data: {}, headers: ORIGIN })).status());
    }
    for (const u of ['/api/desk', '/api/doctor?id=' + booking, '/api/clinic']) for (const r of [ravi.request, guest.request]) expect([401, 403]).toContain((await r.get(u)).status());
    expect((await desk.request.get('/api/clinic')).status()).toBe(403); expect((await desk.request.get('/api/doctor?id=' + booking)).status()).toBe(403);
    expect((await post(ravi.request, '/api/clinic/staff', { name: 'xx', username: 'sneaky', password: PASS, role: 'admin' })).status()).toBe(403);
  });
  test('the live build is locked down', async () => {
    const r = (await newPage()).request;
    expect((await r.get('/api/tick')).status()).toBe(404); expect((await r.get('/api/tick', { headers: { Authorization: 'Bearer e2e-cron-secret' } })).status()).toBe(200);
    expect((await asha.request.post('/api/people', { data: { name: 'Evil', age: 5, relation: 'child' }, headers: { Origin: 'https://evil.com' } })).status()).toBe(403);
    const h = (await r.get('/')).headers(); expect(h['content-security-policy']).toContain("'nonce-"); expect(h['content-security-policy']).not.toContain('unsafe-eval'); expect(h['x-frame-options']).toBe('DENY');
    const cookie = (await asha.context().cookies()).find(c => c.name.includes('session_token'))!; expect(cookie.httpOnly).toBe(true); expect(cookie.sameSite).toBe('Lax');
    const tries = []; for (let i = 0; i < 12; i++) tries.push((await post(r, '/api/auth/sign-in/email', { email: 'reception@clinic.invalid', password: 'guess' + i })).status()); expect(tries).toContain(429); expect(tries).not.toContain(200);
    const dump = await (await fetch(HELP + '/dump')).text(); for (const s of ['Zebra', 'Secret Lane', 'Viral fever xyz', 'signed copy', 'Paracetamol', PASS, 'my own password', firstPass('doctor')]) expect(dump, s).not.toContain(s);
    const logs = await (await fetch(HELP + '/logs')).text(); for (const s of ['@test.dev', 'Verma', '9811122', PASS]) expect(logs, s).not.toContain(s);
  });
  test('a patient can take their data and then delete it all', async () => {
    const x = await (await asha.request.get('/api/me/export')).text(); for (const s of ['Zebra fever', 'Secret Lane', 'Kabir Verma']) expect(x).toContain(s); expect(x).not.toContain('Ravi');
    await asha.goto('/account'); await asha.getByRole('button', { name: 'Delete my account' }).click(); await asha.getByRole('button', { name: 'Yes, delete everything for good' }).click(); await expect(asha.getByRole('link', { name: 'Sign up: Patients' })).toBeVisible();
    const left = await (await desk.request.get('/api/desk')).text(); expect(left).not.toContain('Kabir Verma'); expect((await doc.request.get('/api/rx/' + rxId)).status()).toBe(404);
  });
});

test('the demo works in every role, on phone and computer, in both languages', async () => {
  test.setTimeout(240_000);
  for (const phone of [true, false]) for (const hi of [false, true]) {
    const p = await newPage(phone); await p.goto('/'); if (hi) await p.getByRole('button', { name: 'हिंदी' }).click();
    const fits = async (n: string) => { await p.waitForTimeout(400); expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${n} too wide, phone ${phone}, Hindi ${hi}`).toBeLessThanOrEqual(0); };
    await fits('landing'); for (const u of ['/signup', '/login', '/clinic/login']) { await p.goto(u); await expect(p.locator('h1')).toBeVisible(); await fits(u); } await p.goto('/'); await p.getByRole('button', { name: hi ? 'डेमो देखें' : 'Try the demo' }).click(); await expect(p.locator('.ticket')).toHaveCount(2); await fits('home');
    for (const u of ['/book', '/alerts', '/visits', '/account', '/privacy']) { await p.goto(u); await expect(p.locator('h1').first()).toBeVisible(); await fits(u); }
    for (const [i, u] of [[1, '/desk'], [2, '/doctor']] as const) { await p.locator('.demo button').nth(i).click(); await p.waitForURL('**' + u); await expect(p.locator('h1').first()).toBeVisible(); await fits(u); }
    await p.goto('/today'); await expect(p.locator('h1')).toBeVisible(); await fits('today'); await p.goto('/settings'); await expect(p.locator('.map')).toBeVisible(); await fits('settings');
    await p.context().close();
  }
});
test('no page reported an error', () => expect(problems).toEqual([]));
