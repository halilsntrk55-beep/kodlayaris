#!/usr/bin/env node
/*
  Kodla Yarış — öğretmen aracı (ek kurulum gerektirmez, Node.js 18+ yeterli)

  Kullanım:
    node tools/sifre-sifirla.js list
    node tools/sifre-sifirla.js email "Kullanıcı Adı"
    node tools/sifre-sifirla.js reset "Kullanıcı Adı" "YeniSifre123"

  Servis hesabı anahtarı gerekir:
    tools/service-account.json  (veya FIREBASE_SERVICE_ACCOUNT=/yol/anahtar.json)
  Anahtar: Firebase Konsolu → Proje ayarları → Servis hesapları → Yeni özel anahtar.
  Bu dosyayı kimseyle paylaşmayın ve git'e eklemeyin.
*/
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const KEY_FILE = process.env.FIREBASE_SERVICE_ACCOUNT || path.join(__dirname, 'service-account.json');
const SCOPE = 'https://www.googleapis.com/auth/identitytoolkit https://www.googleapis.com/auth/cloud-platform';
const DOMAIN = '@kodlayaris.internal';

const normalizeUsername = (name) =>
  String(name || '').trim().replace(/\s+/g, ' ').normalize('NFC').toLocaleLowerCase('tr-TR');

// index.html içindeki authEmail() ile birebir aynı olmalı.
function authEmail(name) {
  const digest = crypto.createHash('sha256').update(normalizeUsername(name), 'utf8').digest();
  return 'p' + digest.subarray(0, 28).toString('hex') + DOMAIN;
}

function usage() {
  console.log(`Kodla Yarış — öğretmen aracı

  node tools/sifre-sifirla.js list
      Kayıtlı öğrenci hesaplarını listeler (kullanıcı adı + kayıt e-postası).

  node tools/sifre-sifirla.js email "Kullanıcı Adı"
      Kullanıcı adının Firebase'deki karşılığı olan e-postayı yazar.

  node tools/sifre-sifirla.js reset "Kullanıcı Adı" "YeniSifre123"
      Öğrencinin şifresini değiştirir (en az 8 karakter).

Servis hesabı anahtarı: tools/service-account.json
Ya da FIREBASE_SERVICE_ACCOUNT ortam değişkeniyle başka bir yol verin.`);
}

async function getAccessToken() {
  let key;
  try {
    key = JSON.parse(fs.readFileSync(KEY_FILE, 'utf8'));
  } catch {
    throw new Error(
      `Servis hesabı anahtarı okunamadı: ${KEY_FILE}\n` +
        'Firebase Konsolu → ⚙ Proje ayarları → Servis hesapları → "Yeni özel anahtar oluştur" ve\n' +
        'indirilen JSON dosyasını tools/service-account.json olarak kaydedin.'
    );
  }
  if (!key.client_email || !key.private_key) {
    throw new Error('Servis hesabı dosyası geçersiz: client_email veya private_key yok.');
  }

  const now = Math.floor(Date.now() / 1000);
  const enc = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
  const unsigned =
    enc({ alg: 'RS256', typ: 'JWT' }) +
    '.' +
    enc({
      iss: key.client_email,
      scope: SCOPE,
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600
    });
  const jwt = unsigned + '.' + crypto.createSign('RSA-SHA256').update(unsigned).sign(key.private_key, 'base64url');

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    throw new Error('Google kimlik doğrulaması başarısız: ' + (data.error_description || data.error || res.status));
  }
  return { token: data.access_token, projectId: key.project_id };
}

async function listAccounts(projectId, token) {
  const users = [];
  let pageToken = '';
  do {
    const url =
      `https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:batchGet` +
      `?maxResults=1000${pageToken ? '&nextPageToken=' + encodeURIComponent(pageToken) : ''}`;
    const res = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error('Kullanıcılar alınamadı: ' + (data.error?.message || res.status));
    users.push(...(data.users || []));
    pageToken = data.nextPageToken || '';
  } while (pageToken);

  return users
    .filter((u) => (u.email || '').endsWith(DOMAIN))
    .sort((a, b) => (a.displayName || a.email).localeCompare(b.displayName || b.email, 'tr'));
}

async function lookupByEmail(projectId, token, email) {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:lookup`,
    {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: [email] })
    }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error('Hesap aranamadı: ' + (data.error?.message || res.status));
  return data.users?.[0] || null;
}

async function setPassword(projectId, token, localId, password) {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:update`,
    {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ localId, password })
    }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error('Şifre değiştirilemedi: ' + (data.error?.message || res.status));
  return data;
}

async function main() {
  const [command, ...args] = process.argv.slice(2);

  if (!command || command === 'help' || command === '--help' || command === '-h') {
    usage();
    return;
  }

  if (command === 'email') {
    const name = args.join(' ').trim();
    if (!name) throw new Error('Kullanıcı adı gerekli. Örnek: node tools/sifre-sifirla.js email "Ahmet Yılmaz"');
    console.log(`${name} → ${authEmail(name)}`);
    return;
  }

  if (command === 'list') {
    const { token, projectId } = await getAccessToken();
    const users = await listAccounts(projectId, token);
    if (!users.length) {
      console.log('Bu projede @kodlayaris.internal uzantılı kayıtlı hesap yok.');
      return;
    }
    console.log(`Toplam ${users.length} öğrenci hesabı:\n`);
    console.log('Kullanıcı adı'.padEnd(24) + 'Kayıt e-postası');
    console.log('-'.repeat(72));
    for (const u of users) {
      const name = u.displayName || '(görünen ad yok)';
      console.log(name.padEnd(24) + (u.email || ''));
    }
    return;
  }

  if (command === 'reset') {
    const name = args[0];
    const password = args[1];
    if (!name || !password) {
      throw new Error('Kullanım: node tools/sifre-sifirla.js reset "Kullanıcı Adı" "YeniSifre123"');
    }
    if (password.length < 8) throw new Error('Şifre en az 8 karakter olmalı (oyun da en az 8 kabul ediyor).');

    const { token, projectId } = await getAccessToken();
    const email = authEmail(name);
    const user = await lookupByEmail(projectId, token, email);
    if (!user) {
      throw new Error(
        `"${name}" için hesap bulunamadı.\n` +
          'Kullanıcı adının yazılışını kontrol edin (boşluklar ve Türkçe harfler önemlidir);\n' +
          'hesap hiç oluşturulmamışsa öğrenci oyunda "Hesap oluştur" ile yeniden kayıt olabilir.'
      );
    }
    await setPassword(projectId, token, user.localId, password);
    console.log(`✔ ${user.displayName || name} için şifre değiştirildi.`);
    console.log(`  Kullanıcı adı: ${user.displayName || name}`);
    console.log(`  Yeni şifre:    ${password}`);
    console.log(`  UID:           ${user.localId}`);
    return;
  }

  throw new Error(`Bilinmeyen komut: ${command}\n\n${usage()}`);
}

main().catch((err) => {
  console.error('\nHATA: ' + err.message);
  process.exit(1);
});