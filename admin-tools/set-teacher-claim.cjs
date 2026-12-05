const { createHash } = require("node:crypto");
const { createRequire } = require("node:module");
const path = require("node:path");

// Run from a separate folder where firebase-admin is installed. Keep service
// account credentials outside this repository.
const requireFromWorkingDirectory = createRequire(path.resolve(process.cwd(), "package.json"));
const { applicationDefault, initializeApp } = requireFromWorkingDirectory("firebase-admin/app");
const { getAuth } = requireFromWorkingDirectory("firebase-admin/auth");

const args = process.argv.slice(2);
const byEmail = args[0] === "--email";
const identifier = String(args[byEmail ? 1 : 0] || "").trim();
const enabled = String(args[byEmail ? 2 : 1] || "true").toLocaleLowerCase("en-US") !== "false";
const projectId = "ubilsem-kds";

if (!identifier || (byEmail ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier) : identifier.length > 24)) {
  console.error('Kullanım: node set-teacher-claim.cjs --email "adres@example.com" [true|false]');
  console.error('     veya node set-teacher-claim.cjs "OyunKullaniciAdi" [true|false]');
  process.exit(2);
}

const email = byEmail
  ? identifier.toLocaleLowerCase("en-US")
  : (() => {
      const username = identifier.replace(/\s+/g, " ").normalize("NFC");
      const normalizedUsername = username.toLocaleLowerCase("tr-TR");
      const digest = createHash("sha256").update(normalizedUsername, "utf8").digest().subarray(0, 28).toString("hex");
      return `p${digest}@kodlayaris.internal`;
    })();

initializeApp({ credential: applicationDefault(), projectId });

async function main() {
  const auth = getAuth();
  const user = await auth.getUserByEmail(email);
  const claims = { ...(user.customClaims || {}) };

  if (enabled) claims.teacher = true;
  else delete claims.teacher;

  await auth.setCustomUserClaims(user.uid, claims);
  console.log(enabled ? "Öğretmen yetkisi verildi." : "Öğretmen yetkisi kaldırıldı.");
  console.log(`Firebase UID: ${user.uid}`);
  console.log("Değişikliğin oturuma yansıması için kullanıcı yeniden giriş yapmalı.");
}

main().catch((error) => {
  console.error("Öğretmen yetkisi güncellenemedi:", error.message);
  process.exitCode = 1;
});
