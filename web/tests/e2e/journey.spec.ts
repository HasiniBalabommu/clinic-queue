import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';

const HELP = 'http://localhost:3199', ORIGIN = { Origin: 'http://localhost:3100' };
const codeFor = async (email: string, not = '') => { let c = ''; await expect.poll(async () => { c = await (await fetch(`${HELP}/code?to=${email}`)).text(); return Boolean(c) && c !== not; }).toBe(true); return c; };
const post = (r: APIRequestContext, url: string, data: object) => r.post(url, { data, headers: ORIGIN });

let browser: Browser; test.beforeAll(({ browser: b }) => { browser = b; });
async function newPage(phone = false) {
  const ctx = await browser.newContext({ baseURL: 'http://localhost:3100', viewport: phone ? { width: 375, height: 812 } : { width: 1280, height: 900 }, geolocation: { latitude: 28.70, longitude: 77.10 }, permissions: ['geolocation'] });
  const p = await ctx.newPage(); p.on('pageerror', e => problems.push(String(e)));
  p.on('console', m => { if (m.type() === 'error' && !/status of 4\d\d|tile\.openstreetmap|ERR_(CONNECTION|NAME|INTERNET|NETWORK|TIMED)/.test(m.text() + m.location().url)) problems.push(m.text()); });
  return p;
}
const problems: string[] = [];
async function login(p: Page, email: string, door = '/login') {
  await p.goto(door); await p.getByLabel('Email address').fill(email); await p.getByRole('button', { name: 'Send me a code' }).click();
  await p.getByLabel('6-digit code').fill(await codeFor(email)); await p.getByRole('button', { name: 'Continue' }).click(); await p.waitForURL(u => !/(login|signup)$/.test(u.pathname));
}
async function signUp(p: Page, email: string, name: string, mobile: string) {
  await login(p, email); await expect(p).toHaveURL(/welcome/);
  await p.getByLabel('Your full name').fill(name); await p.getByLabel('Mobile number').fill(mobile); await p.getByLabel('Your age').fill('34'); await p.getByLabel('Home address').fill('12 Secret Lane, Rohini');
  await p.getByRole('button', { name: 'Use my location' }).click(); await expect(p.getByText('Pin placed')).toBeVisible();
  await p.getByRole('checkbox').check(); await p.getByRole('button', { name: 'Finish signing up' }).click();
}

test.describe.serial('a day at the clinic', () => {
  let asha: Page, ravi: Page, owner: Page, desk: Page, doc: Page, rxId = '', booking = '';

  test('a patient signs up, adds a child and books both', async () => {
    asha = await newPage(true); await asha.goto('/'); await asha.getByRole('link', { name: 'Sign up: Patients' }).click(); await expect(asha.getByRole('heading', { name: 'Patient sign-up' })).toBeVisible();
    await asha.getByLabel('Email address').fill('asha@test.dev'); await asha.getByRole('button', { name: 'Send me a code' }).click();
    const code = await codeFor('asha@test.dev');
    await asha.getByLabel('6-digit code').fill(code === '111111' ? '222222' : '111111'); await asha.getByRole('button', { name: 'Continue' }).click(); await expect(asha.getByText('That code is not right')).toBeVisible();
    await asha.getByLabel('6-digit code').fill(code); await asha.getByRole('button', { name: 'Continue' }).click(); await expect(asha).toHaveURL(/welcome/);
    await asha.getByRole('button', { name: 'Finish signing up' }).click(); await expect(asha.getByText('Please agree to the privacy notice')).toBeVisible();
    await asha.getByLabel('Your full name').fill('Asha Verma'); await asha.getByLabel('Mobile number').fill('+91 98111 22233'); await asha.getByLabel('Your age').fill('34'); await asha.getByLabel('Home address').fill('12 Secret Lane, Rohini');
    await asha.getByRole('button', { name: 'Use my location' }).click(); await asha.getByRole('checkbox').check(); await asha.getByRole('button', { name: 'Finish signing up' }).click(); await expect(asha).toHaveURL(/book/);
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
    await expect(ravi.locator('form .err')).toBeVisible(); // same mobile as Asha
    await ravi.getByLabel('Mobile number').fill('9811122244'); await ravi.getByRole('button', { name: 'Finish signing up' }).click(); await expect(ravi).toHaveURL(/book/);
    await ravi.getByRole('checkbox', { name: /Ravi/ }).check(); await ravi.getByLabel(/Why does Ravi/).fill('Cough'); await ravi.getByRole('radio', { name: /Today/ }).check(); await ravi.getByRole('button', { name: 'Get token' }).click();
    await expect(ravi.locator('.ticket .no')).toHaveText('3token');
    await expect(ravi.getByText('Verma')).toHaveCount(0);
  });
  test('a returning patient finds everything remembered', async () => {
    await asha.getByRole('button', { name: 'Menu' }).click(); const side = asha.locator('aside');
    await expect(side.getByText('Anna Nagar, Chennai')).toBeVisible(); await expect(side.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
    await asha.keyboard.press('Escape'); await expect(side).toBeHidden(); await asha.getByRole('button', { name: 'Menu' }).click(); await side.getByRole('link', { name: 'Visits', exact: true }).click(); await expect(asha).toHaveURL(/visits/); await expect(side).toBeHidden();
    await asha.getByRole('button', { name: 'Menu' }).click(); await side.getByRole('button', { name: 'Log out' }).click(); await expect(asha.getByRole('link', { name: 'Log in: Patients' })).toBeVisible();
    const old = await codeFor('asha@test.dev');
    await asha.goto('/login'); await asha.getByLabel('Email address').fill('Asha@Test.dev'); await asha.getByRole('button', { name: 'Send me a code' }).click();
    await asha.getByLabel('6-digit code').fill(await codeFor('asha@test.dev', old)); await asha.getByRole('button', { name: 'Continue' }).click(); await expect(asha).toHaveURL(/home/);
    await asha.goto('/account'); await expect(asha.getByLabel('Home address')).toHaveValue('12 Secret Lane, Rohini'); await expect(asha.getByText('Kabir Verma')).toBeVisible(); await asha.goto('/home');
  });
  test('the owner adds staff', async () => {
    owner = await newPage(); await login(owner, 'owner@test.dev', '/clinic/login'); await expect(owner).toHaveURL(/admin/);
    await owner.getByRole('link', { name: 'Clinic settings' }).click(); await owner.getByLabel('Phone', { exact: true }).fill('044 1111 0000'); await owner.getByRole('button', { name: 'Save settings' }).click(); await expect(owner.getByText('Saved.')).toBeVisible();
    await expect(owner.locator('aside').getByText('044 1111 0000')).toBeVisible();
    const f = owner.locator('form', { hasText: 'Add staff' }); await f.getByLabel('Name').fill('Meena'); await f.getByLabel('Email').fill('desk@test.dev'); await f.getByLabel('Job').selectOption('reception'); await f.getByRole('button', { name: 'Add' }).click();
    await expect(owner.getByText('desk@test.dev')).toBeVisible();
  });
  test('a doctor signs up at the clinic door and sees nothing until the owner approves', async () => {
    doc = await newPage(); await login(doc, 'doc@test.dev', '/clinic/signup'); await expect(doc).toHaveURL(/clinic\/join/);
    await doc.getByLabel('Your full name').fill('Dr. Sen'); await doc.getByLabel('Your job').selectOption('doctor'); await doc.getByLabel('Doctor registration number').fill('TN 12345'); await doc.getByRole('button', { name: 'Send request' }).click();
    await expect(doc.getByRole('heading', { name: 'Waiting for approval' })).toBeVisible();
    for (const u of ['/api/desk', '/api/doctor?id=' + booking, '/api/admin']) expect((await doc.request.get(u)).status(), u).toBe(403);
    expect((await post(doc.request, '/api/staff-request', { name: 'Dr. Sen', role: 'doctor' })).status()).toBe(409); expect((await doc.request.put('/api/me', { data: { name: 'Dr. Sen', mobile: '9811122255', age: 40, address: 'Somewhere', lat: 13, lng: 80, consent: true }, headers: ORIGIN })).status()).toBe(409);
    await doc.goto('/desk'); await expect(doc).toHaveURL(/clinic\/join/);
    const cheat = await newPage(); await login(cheat, 'cheat@test.dev', '/clinic/signup'); expect((await post(cheat.request, '/api/staff-request', { name: 'Cheat', role: 'admin' })).status()).toBe(400);
    expect((await post(cheat.request, '/api/staff-request', { name: 'Cheat', role: 'reception', active: true, pending: false })).status()).toBe(200); expect((await cheat.request.get('/api/desk')).status()).toBe(403);
    await owner.goto('/admin'); await expect(owner.getByText('2 waiting for your approval')).toBeVisible(); await owner.getByRole('link', { name: 'Check requests' }).click();
    const row = (e: string) => owner.locator('li', { hasText: e }); await expect(row('doc@test.dev')).toContainText('TN 12345');
    await row('cheat@test.dev').getByRole('button', { name: 'Turn down' }).click(); await row('cheat@test.dev').getByRole('button', { name: 'Yes, turn down' }).click(); await expect(row('cheat@test.dev')).toHaveCount(0);
    await row('doc@test.dev').getByRole('button', { name: 'Approve' }).click(); await expect(owner.getByText('Asking to join')).toHaveCount(0);
    expect((await cheat.request.get('/api/desk')).status()).toBe(403); await doc.reload(); await expect(doc).toHaveURL(/doctor/);
  });
  test('a patient at the clinic door gets no clinic pages', async () => {
    await ravi.goto('/clinic/login'); await expect(ravi.getByRole('heading', { name: 'This is a patient account' })).toBeVisible();
    expect((await post(ravi.request, '/api/staff-request', { name: 'Ravi Kumar', role: 'reception' })).status()).toBe(409); await ravi.goto('/home');
  });
  test('reception marks arrivals and calls, and the patient sees it live', async () => {
    desk = await newPage(true); await login(desk, 'desk@test.dev', '/clinic/login'); await expect(desk).toHaveURL(/desk/);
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
    for (const [who, r] of [['other patient', ravi.request], ['reception', desk.request], ['owner', owner.request], ['guest', guest.request]] as const) {
      for (const u of [`/api/rx/${rxId}`, `/api/rx/${rxId}/file`]) expect([401, 403, 404], `${who} ${u}`).toContain((await r.get(u)).status());
      expect([401, 403, 404], who + ' cancel').toContain((await r.delete('/api/bookings/' + booking, { data: {}, headers: ORIGIN })).status());
    }
    for (const u of ['/api/desk', '/api/doctor?id=' + booking, '/api/admin']) for (const r of [ravi.request, guest.request]) expect([401, 403]).toContain((await r.get(u)).status());
    expect((await desk.request.get('/api/admin')).status()).toBe(403); expect((await desk.request.get('/api/doctor?id=' + booking)).status()).toBe(403);
    expect((await post(ravi.request, '/api/admin/staff', { name: 'x', email: 'ravi@test.dev', role: 'admin' })).status()).toBe(403);
  });
  test('the live build is locked down', async () => {
    const r = (await newPage()).request;
    expect((await r.get('/api/dev/code?email=asha@test.dev')).status()).toBe(404);
    expect((await r.get('/api/tick')).status()).toBe(404); expect((await r.get('/api/tick', { headers: { Authorization: 'Bearer e2e-cron-secret' } })).status()).toBe(200);
    expect((await asha.request.post('/api/people', { data: { name: 'Evil', age: 5, relation: 'child' }, headers: { Origin: 'https://evil.com' } })).status()).toBe(403);
    const h = (await r.get('/')).headers(); expect(h['content-security-policy']).toContain("'nonce-"); expect(h['content-security-policy']).not.toContain('unsafe-eval'); expect(h['x-frame-options']).toBe('DENY');
    const cookie = (await asha.context().cookies()).find(c => c.name.includes('session_token'))!; expect(cookie.httpOnly).toBe(true); expect(cookie.sameSite).toBe('Lax');
    const broken = await post(r, '/api/auth/email-otp/send-verification-otp', { email: 'broken@test.dev', type: 'sign-in' }); expect(broken.status()).toBe(502); expect((await broken.json()).en).toContain('could not send');
    const tries = []; for (let i = 0; i < 7; i++) tries.push((await post(r, '/api/auth/email-otp/send-verification-otp', { email: 'spam@test.dev', type: 'sign-in' })).status()); expect(tries).toContain(429);
    const dump = await (await fetch(HELP + '/dump')).text(); for (const s of ['Zebra', 'Secret Lane', 'Viral fever xyz', 'signed copy', 'Paracetamol', await codeFor('asha@test.dev')]) expect(dump, s).not.toContain(s);
    const logs = await (await fetch(HELP + '/logs')).text(); for (const s of ['@test.dev', 'Verma', '9811122']) expect(logs, s).not.toContain(s);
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
    await fits('landing'); for (const u of ['/signup', '/clinic/login', '/clinic/signup']) { await p.goto(u); await expect(p.locator('h1')).toBeVisible(); await fits(u); } await p.goto('/'); await p.getByRole('button', { name: hi ? 'डेमो देखें' : 'Try the demo' }).click(); await expect(p.locator('.ticket')).toHaveCount(2); await fits('home');
    for (const u of ['/book', '/alerts', '/visits', '/account', '/privacy']) { await p.goto(u); await expect(p.locator('h1').first()).toBeVisible(); await fits(u); }
    for (const [i, u] of [[1, '/desk'], [2, '/doctor'], [3, '/admin']] as const) { await p.locator('.demo button').nth(i).click(); await p.waitForURL('**' + u); await expect(p.locator('h1').first()).toBeVisible(); await fits(u); }
    await p.goto('/settings'); await expect(p.locator('.map')).toBeVisible(); await fits('settings');
    await p.context().close();
  }
});
test('no page reported an error', () => expect(problems).toEqual([]));
