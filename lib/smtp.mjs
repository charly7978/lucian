/* ============================================================
   SMTP mínimo sobre TLS para Gmail (smtp.gmail.com:465, TLS implícito).
   Sin dependencias externas: usa node:tls + node:net de Node.js.
   Suficiente para AUTH LOGIN y enviar un mensaje MIME.
   ============================================================ */
import tls from 'node:tls';

const CRLF = '\r\n';

function headerSafe(value) {
  // Un salto de línea dentro de un encabezado permite inyectar cabeceras.
  return String(value ?? '').replace(/[\r\n]+/g, ' ').trim();
}

function encodeMimeWord(value) {
  // Codifica asunto/nombre no ASCII como =?UTF-8?B?...?=
  const str = headerSafe(value);
  if (/^[\x20-\x7E]*$/.test(str)) return str;
  return `=?UTF-8?B?${Buffer.from(str, 'utf8').toString('base64')}?=`;
}

/* RFC 2045: las líneas base64 no pueden superar 76 caracteres. Gmail acepta
   líneas largas, pero otros servidores las rechazan o las cortan. */
export function wrapBase64(value, width = 76) {
  const text = String(value ?? '');
  if (text.length <= width) return text;
  const lines = [];
  for (let index = 0; index < text.length; index += width) lines.push(text.slice(index, index + width));
  return lines.join(CRLF);
}

/* RFC 5321: en el cuerpo DATA una línea que empieza con punto se duplica.
   Sin esto, un párrafo que empieza con "." termina el mensaje antes de tiempo. */
export function dotStuff(raw) {
  return String(raw ?? '').replace(/(^|\r\n)\./g, '$1..');
}

function parseFrom(from) {
  const raw = String(from || '').trim();
  const m = raw.match(/^"?([^"<]*)"?\s*<([^>]+)>$/);
  if (m) return { name: m[1].trim(), email: m[2].trim() };
  return { name: '', email: raw };
}

/**
 * Envía un correo por Gmail SMTP usando una contraseña de aplicación.
 * @param {object} opts { user, appPassword, from, to, subject, text, html, replyTo, messageId, inReplyTo, references }
 */
export async function sendWithGmailSmtp(opts = {}, connect = tls.connect) {
  const user = headerSafe(opts.user || '');
  const fromRaw = headerSafe(opts.from || user);
  const from = parseFrom(fromRaw);
  from.email = headerSafe(from.email).replace(/^<|>$/g, '');
  const to = headerSafe(opts.to || '').replace(/^<|>$/g, '');
  if (!to) throw new Error('Falta el destinatario.');
  if (!/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(to)) throw new Error('El destinatario no es un email válido.');
  if (!/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(from.email)) throw new Error('El remitente no es un email válido.');

  const rawMessage = buildRawMessage({
    from,
    to,
    subject: opts.subject || '',
    text: opts.text || '',
    html: opts.html || '',
    replyTo: opts.replyTo || '',
    messageId: opts.messageId || '',
    inReplyTo: opts.inReplyTo || '',
    references: opts.references || '',
  });

  return gmailSession(opts, { from: from.email, to, rawMessage }, connect);
}

export async function testGmailSmtp(opts = {}, connect = tls.connect) {
  await gmailSession(opts, null, connect);
  return { detail: 'Gmail SMTP autenticado' };
}

async function gmailSession(opts, message, connect) {
  const user = String(opts.user || '').trim();
  const pass = String(opts.appPassword || '').replace(/\s/g, '');
  if (!user || !pass) throw new Error('Falta el usuario o la contraseña de aplicación de Gmail.');
  const host = 'smtp.gmail.com';

  return await new Promise((resolve, reject) => {
    const socket = connect({ host, port: 465, servername: host });
    socket.setEncoding('utf8');
    let buffer = '';
    let phase = 'greeting';
    let finished = false;

    const done = (err, id) => {
      if (finished) return;
      finished = true;
      try { socket.end(); } catch { /* noop */ }
      if (err) reject(err); else resolve({ id: id || '', provider: 'gmail' });
    };

    socket.on('error', err => done(new Error(`SMTP Gmail: ${err.code || err.errors?.[0]?.code || err.message}`)));
    socket.once('close', () => done(new Error('SMTP Gmail cerró la conexión.')));

    socket.setTimeout(20000, () => done(new Error('SMTP Gmail: timeout de conexión.')));

    const send = (line) => socket.write(line + CRLF);

    socket.on('data', (chunk) => {
      buffer += chunk;
      let idx;
      while ((idx = buffer.indexOf(CRLF)) !== -1) {
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + CRLF.length);
        handleLine(line);
      }
    });

    function expect(line, codes) {
      const code = String(line).slice(0, 3);
      if (!codes.includes(code)) {
        done(new Error(`SMTP Gmail (${phase}): ${line}`));
        return false;
      }
      return true;
    }

    function handleLine(line) {
      if (phase === 'greeting') {
        if (!expect(line, ['220'])) return;
        phase = 'ehlo1';
        send('EHLO localhost');
        return;
      }
      if (phase === 'ehlo1') {
        if (!expect(line, ['250'])) return;
        // Gmail responde EHLO con varias líneas (250-SIZE..., 250-AUTH...).
        // Solo la última línea "250 " (con espacio, sin guion) marca el final.
        if (/^250-/.test(line)) return; // sigue la lista de capacidades
        phase = 'auth';
        send('AUTH LOGIN');
        return;
      }
      if (phase === 'auth') {
        if (!expect(line, ['334'])) return;
        phase = 'user';
        send(Buffer.from(user, 'utf8').toString('base64'));
        return;
      }
      if (phase === 'user') {
        if (!expect(line, ['334'])) return;
        phase = 'pass';
        send(Buffer.from(pass, 'utf8').toString('base64'));
        return;
      }
      if (phase === 'pass') {
        if (!expect(line, ['235'])) return;
        if (!message) {
          send('QUIT');
          done();
          return;
        }
        phase = 'mailfrom';
        send(`MAIL FROM:<${message.from}>`);
        return;
      }
      if (phase === 'mailfrom') {
        if (!expect(line, ['250'])) return;
        phase = 'rcptto';
        send(`RCPT TO:<${message.to}>`);
        return;
      }
      if (phase === 'rcptto') {
        if (!expect(line, ['250', '251'])) return;
        phase = 'data';
        send('DATA');
        return;
      }
      if (phase === 'data') {
        if (!expect(line, ['354'])) return;
        phase = 'body';
        const payload = dotStuff(message.rawMessage.replace(/\r?\n/g, CRLF));
        socket.write(payload);
        if (!payload.endsWith(CRLF)) socket.write(CRLF);
        socket.write('.' + CRLF);
        return;
      }
      if (phase === 'body') {
        if (!expect(line, ['250'])) return;
        phase = 'quit';
        send('QUIT');
        done(null, String(line).slice(4).trim());
        return;
      }
    }
  });
}

export function buildRawMessage({ from, to, subject, text, html, replyTo, messageId, inReplyTo, references }) {
  const boundary = `lumbre_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  const fromEmail = headerSafe(from.email);
  const domain = (fromEmail || '').split('@')[1] || 'gmail.com';
  const id = headerSafe(messageId) || `<${Date.now()}.${Math.random().toString(36).slice(2)}@${domain}>`;
  const date = new Date().toUTCString();
  const encSubject = encodeMimeWord(subject);
  const fromHeader = from.name ? `${encodeMimeWord(from.name)} <${fromEmail}>` : `<${fromEmail}>`;
  const headers = [
    `From: ${fromHeader}`,
    `To: ${headerSafe(to)}`,
    `Subject: ${encSubject}`,
    `Date: ${date}`,
    `Message-ID: ${id}`,
    'MIME-Version: 1.0',
  ];
  if (replyTo) headers.push(`Reply-To: ${headerSafe(replyTo)}`);
  if (inReplyTo) headers.push(`In-Reply-To: ${headerSafe(inReplyTo)}`);
  if (references) headers.push(`References: ${headerSafe(references)}`);
  headers.push(`Content-Type: multipart/alternative; boundary="${boundary}"`);

  const textPart = wrapBase64(Buffer.from(String(text || ''), 'utf8').toString('base64'));
  const htmlPart = wrapBase64(Buffer.from(String(html || text || ''), 'utf8').toString('base64'));
  return headers.join(CRLF) + CRLF + CRLF
    + `--${boundary}${CRLF}Content-Type: text/plain; charset="UTF-8"${CRLF}Content-Transfer-Encoding: base64${CRLF}${CRLF}${textPart}${CRLF}`
    + `--${boundary}${CRLF}Content-Type: text/html; charset="UTF-8"${CRLF}Content-Transfer-Encoding: base64${CRLF}${CRLF}${htmlPart}${CRLF}`
    + `--${boundary}--${CRLF}`;
}
