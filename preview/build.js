// Makes preview/index.html, a viewable online copy of app/index.html.
// Same app; only these differ: sample patients are loaded, WhatsApp messages
// are shown on the page instead of being opened, and CSV download is hidden.
// Run from clinic-token-app:  node preview/build.js
const fs = require('fs'), path = require('path');
let h = fs.readFileSync(path.join(__dirname, '../app/index.html'), 'utf8');
const swap = (re, to) => { if (!re.test(h)) throw new Error('not found: ' + re); h = h.replace(re, () => to); };
swap(/, viewport-fit=cover/, '');
swap(/<title>[^<]*<\/title>/, `<title>Sharma Clinic token app</title>
<meta name="claude:search" content="A phone-first clinic token and queue app in Hindi and English, with a sample clinic. Patients fill a booking form; the PIN-protected reception desk gives token numbers, calls the next patient and prepares WhatsApp updates. Teal header, white cards. Also: queue management, appointment token system.">`);
swap(/<link rel="manifest"[^>]*>\s*<link rel="icon"[^>]*>\s*<link rel="apple-touch-icon"[^>]*>/, `<style>
[data-a=csv]{display:none!important}
#waPrev{position:fixed;left:50%;transform:translateX(-50%);bottom:16px;width:min(488px,calc(100% - 32px));background:#dcf8c6;color:#14251a;border-radius:14px;padding:12px 14px 14px;box-shadow:0 8px 30px rgba(0,0,0,.3);z-index:9}
#waPrev[hidden]{display:none}
#waPrev div{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:14px;font-weight:700}
#waPrev p{margin:4px 0 0;white-space:pre-line;overflow-wrap:anywhere}
#waPrev button{border:0;background:#14251a;color:#fff;border-radius:8px;min-height:44px;padding:0 16px;font-weight:700;cursor:pointer}
</style>`);
swap(/"whatsapp": "\d+"/, '"whatsapp": "915550100100"');
swap(/"mode": "local"/, '"mode": "local",\n  "__preview": true');
swap(/<div id="app"><\/div>/, `<div id="app"></div>
<div id="waPrev" role="status" hidden><div><span>WhatsApp message (preview, not sent)</span><button type="button" id="waClose">Close</button></div><p id="waText"></p></div>
<script>
{
try { localStorage.setItem('tokprev:test', '1'); localStorage.removeItem('tokprev:test'); }
catch (e) {
  const m = new Map();
  Object.defineProperty(window, 'localStorage', { value: {
    getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k),
    key: i => [...m.keys()][i] ?? null, get length() { return m.size; } } });
}
const box = document.getElementById('waPrev');
const say = url => { document.getElementById('waText').textContent = new URL(url).searchParams.get('text'); box.hidden = false; };
document.getElementById('waClose').onclick = () => { box.hidden = true; };
window.open = url => { say(url); return {}; };
window.confirm = () => true;
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="https://wa.me/"]');
  if (a) { e.preventDefault(); say(a.href); }
}, true);
addEventListener('hashchange', () => { box.hidden = true; scrollTo(0, 0); });
}
</script>`);
swap(/<\/body>/, `<script>
{
let saved = false;
for (let i = 0; i < localStorage.length; i++) if ((localStorage.key(i) || '').startsWith('tokprev:sharma-clinic:day:')) saved = true;
if (!saved) TokenApp.loadDemo();
}
</script>
</body>`);
fs.writeFileSync(path.join(__dirname, 'index.html'), h);
console.log('preview/index.html written');
