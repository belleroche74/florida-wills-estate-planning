// Serves the static site and receives inquiry form submissions.
// Inquiries are emailed to INQUIRY_TO using SMTP settings from environment variables.
const http = require('http');
const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.txt': 'text/plain', '.xml': 'application/xml' };

const mailer = process.env.SMTP_HOST ? nodemailer.createTransport({
  host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587),
  secure: process.env.SMTP_PORT === '465',
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
}) : null;

const recent = new Map(); // simple rate limit: ip -> timestamps
function limited(ip) {
  const now = Date.now();
  const list = (recent.get(ip) || []).filter(t => now - t < 10 * 60 * 1000);
  list.push(now); recent.set(ip, list);
  return list.length > 5;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', c => { data += c; if (data.length > 20000) { reject(new Error('too large')); req.destroy(); } });
    req.on('end', () => resolve(data));
  });
}

const clean = v => String(v || '').trim().slice(0, 2000);

async function handleInquiry(req, res) {
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0];
  let f;
  try { f = Object.fromEntries(new URLSearchParams(await readBody(req))); } catch { f = {}; }
  const back = (q) => { res.writeHead(303, { Location: '/thank-you.html' + q }); res.end(); };
  if (f.website) return back(''); // honeypot field filled = bot
  const name = clean(f.name), email = clean(f.email), phone = clean(f.phone),
    pkg = clean(f.package), message = clean(f.message), contact = clean(f.contact_pref);
  if (!name || !email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || f.ack !== 'yes') {
    res.writeHead(303, { Location: '/#inquire?error=1' }); return res.end();
  }
  if (limited(ip)) return back('?r=1');
  const text = `New website inquiry\n\nName: ${name}\nEmail: ${email}\nPhone: ${phone}\nPreferred contact: ${contact}\nInterested in: ${pkg}\n\nMessage:\n${message}\n\nSubmitted: ${new Date().toISOString()}`;
  console.log('INQUIRY', JSON.stringify({ name, email, phone, pkg, at: new Date().toISOString() }));
  if (mailer && process.env.INQUIRY_TO) {
    try {
      await mailer.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to: process.env.INQUIRY_TO,
        replyTo: email, subject: `Website inquiry: ${pkg || 'General'} (${name})`, text });
    } catch (e) { console.error('Mail failed', e.message); }
  }
  back('');
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'POST' && url.pathname === '/api/inquiry') return handleInquiry(req, res);
  if (url.pathname === '/healthz') { res.writeHead(200); return res.end('ok'); }
  let p = path.normalize(path.join(PUBLIC, decodeURIComponent(url.pathname)));
  if (!p.startsWith(PUBLIC)) { res.writeHead(400); return res.end(); }
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!fs.existsSync(p) && fs.existsSync(p + '.html')) p += '.html';
  fs.readFile(p, (err, buf) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/html' }); return fs.createReadStream(path.join(PUBLIC, '404.html')).pipe(res); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' });
    res.end(buf);
  });
}).listen(PORT, () => console.log('Listening on', PORT));
