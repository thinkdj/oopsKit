// Run: node test.mjs
// Tests the pure core of index.html (the <script id="oops-core"> block) without a browser.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const src = html.match(/<script id="oops-core">([\s\S]*?)<\/script>/)[1];
const win = {};
new Function('window', src)(win);
const K = win.OopsKit;

const cfg = (search, defaults = {}, here = { protocol: 'https:', host: 'thinkdj.github.io', pathname: '/oopsKit/', search: '' }) =>
    K.parseConfig({ retry: true, retrySeconds: 30, ...defaults }, search, here);

// --- site: hostnames only ---
const hosts = {
    'Example.com': 'example.com',
    'https://example.com/some/path?x=1': 'example.com',
    'example.com.': 'example.com',
    'example.com:8443': 'example.com:8443',
    'example.com:443': 'example.com',
    'bücher.de': 'xn--bcher-kva.de',
    'localhost': 'localhost',
    'user@evil.com': 'evil.com',
    'javascript:alert(1)': '',
    '<script>': '',
    'nodot': '',
    '.example.com': '',
    'a..b.com': '',
    '': '',
};
for (const [input, want] of Object.entries(hosts)) assert.equal(K.parseHost(input), want, `parseHost(${input})`);

// --- links: https only, email or https for contact ---
assert.equal(cfg('?status=https://status.example.com').status, 'https://status.example.com');
assert.equal(cfg('?status=http://status.example.com').status, '');
assert.equal(cfg('?status=javascript:alert(1)').status, '');
assert.equal(cfg('?status=https://x.com/"onmouseover=alert(1)').status, '');
assert.equal(cfg('?contact=hello@example.com').contact, 'mailto:hello@example.com');
assert.equal(cfg('?site=example.com&contact=hello@example.com').contact,
    'mailto:hello@example.com?subject=Question%20about%20example.com');
assert.equal(cfg('?contact=a@b.com?bcc=spy@evil.com').contact, '', 'no header injection through mailto');
assert.equal(cfg('?contact=https://example.com/contact').contact, 'https://example.com/contact');
assert.equal(cfg('?contact=nope').contact, '');
assert.ok(cfg('?contact=nope').warnings.some(w => w.includes('contact')), 'invalid values are reported');

// --- empty params don't wipe file defaults ---
assert.equal(cfg('?status=', { status: 'https://s.example.com' }).status, 'https://s.example.com');
assert.equal(cfg('?msg=%20', { message: 'From the file.' }).message, 'From the file.');

// --- text: plain, trimmed, capped ---
assert.equal(cfg('?msg=' + 'x'.repeat(500)).message.length, 280);
assert.equal(cfg('?title=' + 'y'.repeat(500)).title.length, 120);
assert.equal(cfg('?msg=a%0Ab%00c').message, 'a b c', 'control characters become spaces');
assert.equal(cfg('').title, "We're making improvements.");

// --- site pinning: a self-hosted copy can't be turned into a redirector ---
const pinned = cfg('?site=evil.com', { site: 'example.com' });
assert.equal(pinned.site, 'example.com');
assert.ok(pinned.warnings.some(w => w.includes('pinned')));
assert.ok(cfg('', { site: 'not a host' }).warnings.some(w => w.includes('site in the file')), 'a bad site in the file is reported');
assert.ok(cfg('?site=nope').warnings.some(w => w.includes('invalid site')), 'a bad ?site= is reported');

// --- targets and deep links stay on the configured site ---
assert.equal(cfg('?site=example.com').target, 'https://example.com/');
assert.equal(cfg('?site=example.com&from=/pricing?plan=pro').target, 'https://example.com/pricing?plan=pro');
assert.equal(cfg('?site=example.com&from=//evil.com/x').target, 'https://example.com/');
assert.equal(cfg('?site=example.com&from=/\\evil.com').target, 'https://example.com/');
assert.equal(cfg('?site=example.com&from=https://evil.com').target, 'https://example.com/');
assert.equal(cfg('?from=/x').target, '', 'no site, no target');
assert.equal(cfg('?site=example.com').probeUrl, 'https://example.com/favicon.ico');
assert.equal(cfg('?site=example.com&probe=/img/logo.png').probeUrl, 'https://example.com/img/logo.png');
assert.equal(cfg('?site=example.com&probe=//evil.com/a.png').probeUrl, 'https://example.com/favicon.ico');

// Self-hosted: served at the real URL with a 503, so return to that exact URL.
const self = cfg('', { site: 'example.com' }, { protocol: 'https:', host: 'example.com', pathname: '/blog/post', search: '?ref=x' });
assert.equal(self.target, 'https://example.com/blog/post?ref=x');
const local = cfg('', { site: 'localhost:8080' }, { protocol: 'http:', host: 'localhost:8080', pathname: '/', search: '' });
assert.equal(local.target, 'http://localhost:8080/');

// --- retry ---
assert.equal(cfg('').retry, true);
for (const off of ['0', 'false', 'off', 'no']) assert.equal(cfg('?retry=' + off).retry, false, off);
assert.equal(cfg('', { retry: false }).retry, false);
assert.equal(cfg('', { retrySeconds: 1 }).retrySeconds, 10);
assert.equal(cfg('', { retrySeconds: 99999 }).retrySeconds, 3600);
assert.equal(cfg('', { retrySeconds: 'abc' }).retrySeconds, 30);

// --- eta parsing ---
assert.equal(cfg('?eta=2026-10-24T03:00:00Z').eta.toISOString(), '2026-10-24T03:00:00.000Z');
assert.equal(cfg('?eta=1792800000').eta.getTime(), 1792800000000, 'unix seconds');
assert.equal(cfg('?eta=1792800000000').eta.getTime(), 1792800000000, 'unix ms');
assert.equal(cfg('?eta=soon').eta, null);
const demo = cfg('?demo=true&eta=2026-10-24T03:00:00Z').eta - Date.now();
assert.ok(Math.abs(demo - 2.5 * 3600e3) < 1000, 'demo: eta is 2h 30m from now, overriding eta');
assert.ok(cfg('?eta=2026-10-24T03:00').warnings.some(w => w.includes('timezone')));
assert.ok(!cfg('?eta=2026-10-24T03:00+05:30').warnings.some(w => w.includes('timezone')));

// --- eta state ---
const now = Date.UTC(2026, 9, 24, 0, 0, 0);
const min = 60e3;
assert.deepEqual(K.etaState(null, now), { kind: 'none' });
assert.deepEqual(K.etaState(new Date(now + 90 * min), now), { kind: 'ahead', text: '1h 30m' });
assert.deepEqual(K.etaState(new Date(now + 30e3), now), { kind: 'ahead', text: '1m' }, 'never shows 0m');
assert.deepEqual(K.etaState(new Date(now + 59.5 * min), now), { kind: 'ahead', text: '1h 0m' });
assert.deepEqual(K.etaState(new Date(now + (2 * 1440 + 185) * min), now), { kind: 'ahead', text: '2d 3h' });
assert.deepEqual(K.etaState(new Date(now - 5 * min), now), { kind: 'late', text: '5m' });
assert.deepEqual(K.etaState(new Date(now - 5.9 * min), now), { kind: 'late', text: '5m' }, 'lateness rounds down');
assert.deepEqual(K.etaState(new Date(now - 10e3), now), { kind: 'late', text: '1m' }, 'never shows 0m late');
assert.deepEqual(K.etaState(new Date(now - 25 * 60 * min), now), { kind: 'none', stale: true });

// --- dial: hands at the ETA, sector between now and then on the hour scale (local time, so no TZ dependence) ---
const at = (h, m) => new Date(2026, 9, 24, h, m);
assert.deepEqual(K.dial(at(3, 0), +at(1, 30)), { hour: 90, minute: 0, from: 45, sweep: 45 }, 'time left runs from now to the ETA');
assert.deepEqual(K.dial(at(3, 0), +at(3, 20)), { hour: 90, minute: 0, from: 90, sweep: 10 }, 'overdue runs from the ETA to now');
assert.deepEqual(K.dial(at(15, 45), +at(15, 0)), { hour: 112.5, minute: 270, from: 90, sweep: 22.5 }, 'afternoon wraps to the 12h dial');
assert.equal(K.dial(at(23, 0), +at(10, 0)).sweep, 0, 'more than 12 hours: no sector');

// --- formatting ---
const today = K.formatWhen(new Date(now + 60 * min), now, 'en-US');
assert.ok(!/Oct/.test(today), 'same day omits the date: ' + today);
assert.match(K.formatWhen(at(15, 0), +at(9, 0), 'en-US'), /^3:00 PM today, your time \(.+\)$/);
assert.match(K.formatWhen(new Date(2026, 9, 25, 9, 0), +at(22, 0), 'en-US'), /^9:00 AM tomorrow, your time/);
assert.match(K.formatWhen(new Date(2026, 9, 27, 9, 0), +at(22, 0), 'en-US'), /^Tue, Oct 27, 9:00 AM, your time/);
assert.ok(/Oct/.test(K.formatWhen(new Date(now + 3 * 1440 * min), now, 'en-US')));
assert.ok(/2027/.test(K.formatWhen(new Date(Date.UTC(2027, 1, 1)), now, 'en-US')));
assert.equal(K.ago(2), 'just now');
assert.equal(K.ago(30), '30 seconds ago');
assert.equal(K.ago(65), '1 minute ago');
assert.equal(K.ago(600), '10 minutes ago');

console.log('ok');
