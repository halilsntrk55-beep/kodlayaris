const { createHash } = require("node:crypto");
const { createRequire } = require("node:module");
const path = require("node:path");

// Run from a separate folder where firebase-admin is installed. Keep service
// account credentials outside this repository.
const requireFromWorkingDirectory = createRequire(path.resolve(process.cwd(), "package.json"));
const { applicationDefault, initializeApp } = requireFromWorkingDirectory("firebase-admin/app");
const { getAuth } = requireFromWorkingDirectory("firebase-admin/auth");

const username = String(process.argv[2] || "").trim().replace(/\s+/g, " ").normalize("NFC");
const enabled = String(process.argv[3] || "true").toLocaleLowerCase("en-US") !== "false";

if (!username || username.length > 24) {
  console.error('Kullanım: node set-teacher-claim.cjs "Kullanıcı adı" [true|false]');
  process.exit(2);
}

const normalizedUsername = username.toLocaleLowerCase("tr-TR");
const digest = createHash("sha256").update(normalizedUsername, "utf8").digest().subarray(0, 28).toString("hex");
const internalEmail = `p${digest}@kodlayaris.internal`;

initializeApp({ credential: applicationDefault() });

async function main() {
  const auth = getAuth();
  const user = await auth.getUserByEmail(internalEmail);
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
