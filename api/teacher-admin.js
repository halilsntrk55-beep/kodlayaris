const { cert, getApps, initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getDatabase } = require("firebase-admin/database");

const PROJECT_ID = "ubilsem-kds";
const DATABASE_URL = process.env.FIREBASE_DATABASE_URL || "https://ubilsem-kds-default-rtdb.firebaseio.com";
const ADMIN_EMAIL = "halilsenturk411@gmail.com";
const LEGACY_TEACHER_EMAILS = new Set(["yunustevek@gmail.com", ADMIN_EMAIL]);
const ROOT = "kodlayaris_v1";
const TEACHERS_PATH = `${ROOT}/teacher_emails`;

function send(res, status, payload) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  return res.end(JSON.stringify(payload));
}

function services() {
  const existing = getApps().find((app) => app.name === "kodlayaris-teacher-admin");
  if (existing) return { auth: getAuth(existing), db: getDatabase(existing) };

  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error("Vercel FIREBASE_SERVICE_ACCOUNT_JSON ayarı eksik.");
  let account;
  try {
    account = JSON.parse(raw);
  } catch {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON geçerli JSON değil.");
  }
  const app = initializeApp({ credential: cert(account), projectId: PROJECT_ID, databaseURL: DATABASE_URL }, "kodlayaris-teacher-admin");
  return { auth: getAuth(app), db: getDatabase(app) };
}

function bodyOf(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body);
  return {};
}

function emailKey(email) {
  return Buffer.from(String(email || "").trim().toLowerCase()).toString("base64url");
}

function isManager(token) {
  return token.email_verified === true && String(token.email || "").trim().toLowerCase() === ADMIN_EMAIL;
}

async function teacherAuthorized(token, db) {
  const email = String(token.email || "").trim().toLowerCase();
  if (token.teacher === true || isManager(token) || (token.email_verified === true && LEGACY_TEACHER_EMAILS.has(email))) return true;
  if (!email || token.email_verified !== true) return false;
  const approved = (await db.ref(`${TEACHERS_PATH}/${emailKey(email)}`).get()).val();
  return approved?.email === email;
}

async function studentRecord(db, uid) {
  const snapshot = await db.ref(`${ROOT}/teacher_progress`).get();
  const entry = Object.entries(snapshot.val() || {}).find(([, row]) => row?.ownerUid === uid);
  return entry ? entry[1] : null;
}

async function studentAccount(auth, uid) {
  const user = await auth.getUser(uid);
  if (!String(user.email || "").toLowerCase().endsWith("@kodlayaris.internal")) {
    const error = new Error("Seçilen hesap Kodla Yarış öğrencisi değil.");
    error.statusCode = 403;
    throw error;
  }
  return user;
}

async function handle(req, res) {
  if (req.method !== "POST") return send(res, 405, { message: "Yalnızca POST istekleri kullanılabilir." });

  const authorization = req.headers.authorization || req.headers.Authorization || "";
  const idToken = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  let body;
  try {
    body = bodyOf(req);
  } catch {
    return send(res, 400, { message: "İstek gövdesi okunamadı." });
  }

  if (!idToken && body.action !== "check-teacher-email") return send(res, 401, { message: "Öğretmen oturumu gerekli." });

  let auth, db, decoded;
  try {
    ({ auth, db } = services());
    if (body.action === "check-teacher-email") {
      const email = String(body.email || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return send(res, 400, { message: "Geçerli bir e-posta adresi girin." });
      const approved = LEGACY_TEACHER_EMAILS.has(email) || (await db.ref(`${TEACHERS_PATH}/${emailKey(email)}`).get()).val()?.email === email;
      return send(res, 200, { allowed: approved });
    }
    decoded = await auth.verifyIdToken(idToken, true);
  } catch (error) {
    return send(res, error.message?.includes("FIREBASE_SERVICE_ACCOUNT_JSON") ? 503 : 401, { message: error.message || "Öğretmen oturumu doğrulanamadı." });
  }

  if (body.action === "activate-teacher") {
    const email = String(decoded.email || "").trim().toLowerCase();
    if (decoded.email_verified !== true) return send(res, 403, { message: "Öğretmen e-postasını doğrulayın." });
    if (!LEGACY_TEACHER_EMAILS.has(email) && (await db.ref(`${TEACHERS_PATH}/${emailKey(email)}`).get()).val()?.email !== email) {
      return send(res, 403, { message: "Bu e-posta yönetici tarafından tanımlanmamış." });
    }
    const user = await auth.getUser(decoded.uid);
    await auth.setCustomUserClaims(decoded.uid, { ...(user.customClaims || {}), teacher: true });
    return send(res, 200, { message: "Öğretmen erişimi etkinleştirildi." });
  }

  if (!await teacherAuthorized(decoded, db)) return send(res, 403, { message: "Öğretmen yetkisi doğrulanamadı." });

  if (["list-teachers", "add-teacher", "remove-teacher"].includes(body.action) && !isManager(decoded)) {
    return send(res, 403, { message: "Öğretmen e-postalarını yalnızca yönetici yönetebilir." });
  }

  try {
    if (body.action === "list-teachers") {
      const snapshot = await db.ref(TEACHERS_PATH).get();
      const teachers = Object.values(snapshot.val() || {}).filter((item) => item?.email).map((item) => ({ email: item.email, addedAt: Number(item.addedAt) || 0 }));
      return send(res, 200, { adminEmail: ADMIN_EMAIL, legacyEmails: [...LEGACY_TEACHER_EMAILS], teachers: teachers.sort((a, b) => a.email.localeCompare(b.email)) });
    }

    if (body.action === "add-teacher") {
      const email = String(body.email || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return send(res, 400, { message: "Geçerli bir e-posta adresi girin." });
      if (email === ADMIN_EMAIL || LEGACY_TEACHER_EMAILS.has(email)) return send(res, 409, { message: "Bu e-posta zaten öğretmen olarak tanımlı." });
      const ref = db.ref(`${TEACHERS_PATH}/${emailKey(email)}`);
      if ((await ref.get()).exists()) return send(res, 409, { message: "Bu e-posta zaten tanımlı." });
      await ref.set({ email, addedAt: Date.now(), addedBy: decoded.uid });
      return send(res, 201, { email, message: email + " öğretmen olarak tanımlandı." });
    }

    if (body.action === "remove-teacher") {
      const email = String(body.email || "").trim().toLowerCase();
      if (!email || email === ADMIN_EMAIL || LEGACY_TEACHER_EMAILS.has(email)) return send(res, 400, { message: "Yönetici ve sabit öğretmen hesapları kaldırılamaz." });
      const ref = db.ref(`${TEACHERS_PATH}/${emailKey(email)}`);
      const current = (await ref.get()).val();
      if (!current || current.email !== email) return send(res, 404, { message: "Tanımlı öğretmen bulunamadı." });
      await ref.remove();
      try {
        const user = await auth.getUserByEmail(email);
        await auth.setCustomUserClaims(user.uid, { ...(user.customClaims || {}), teacher: false });
        await auth.revokeRefreshTokens(user.uid);
      } catch (error) {
        if (error.code !== "auth/user-not-found") throw error;
      }
      return send(res, 200, { message: email + " öğretmen listesinden kaldırıldı." });
    }

    if (body.action === "list-classes") {
      const [classSnapshot, assignmentSnapshot] = await Promise.all([
        db.ref(`${ROOT}/teacher_classes`).get(),
        db.ref(`${ROOT}/teacher_class_assignments/${decoded.uid}`).get(),
      ]);
      const classes = Object.entries(classSnapshot.val() || {})
        .filter(([, item]) => item?.teacherUid === decoded.uid)
        .map(([id, item]) => ({ id, name: item.name, createdAt: Number(item.createdAt) || 0, studentCount: Object.keys(item.students || {}).length }))
        .sort((a, b) => a.name.localeCompare(b.name, "tr"));
      return send(res, 200, { classes, assignments: assignmentSnapshot.val() || {} });
    }

    if (body.action === "create-class") {
      const name = String(body.name || "").trim().replace(/\s+/g, " ");
      if (name.length < 2 || name.length > 40) return send(res, 400, { message: "Sınıf adı 2–40 karakter olmalı." });
      const classesRef = db.ref(`${ROOT}/teacher_classes`);
      const snapshot = await classesRef.get();
      const duplicate = Object.values(snapshot.val() || {}).some((item) => item?.teacherUid === decoded.uid && item.name?.toLocaleLowerCase("tr-TR") === name.toLocaleLowerCase("tr-TR"));
      if (duplicate) return send(res, 409, { message: "Bu sınıf adı zaten mevcut." });
      const classRef = classesRef.push();
      await classRef.set({ name, teacherUid: decoded.uid, createdAt: Date.now(), students: {} });
      return send(res, 201, { id: classRef.key, name, studentCount: 0 });
    }

    if (body.action === "assign-class") {
      const uid = String(body.studentUid || "");
      const classId = String(body.classId || "");
      if (!uid) return send(res, 400, { message: "Öğrenci hesabı seçilmedi." });
      if (classId && !/^[A-Za-z0-9_-]{1,64}$/.test(classId)) return send(res, 400, { message: "Sınıf kimliği geçersiz." });
      const progress = await studentRecord(db, uid);
      if (!progress) return send(res, 404, { message: "Bu öğrenci için ilerleme kaydı bulunamadı." });
      await studentAccount(auth, uid);

      const assignmentRef = db.ref(`${ROOT}/teacher_class_assignments/${decoded.uid}/${uid}`);
      const current = (await assignmentRef.get()).val();
      const changes = {};
      if (current?.classId && current.classId !== classId) changes[`${ROOT}/teacher_classes/${current.classId}/students/${uid}`] = null;

      if (!classId) {
        if (current?.classId) await db.ref().update({ ...changes, [`${ROOT}/teacher_class_assignments/${decoded.uid}/${uid}`]: null });
        return send(res, 200, { message: "Öğrencinin sınıf ataması kaldırıldı." });
      }

      const targetRef = db.ref(`${ROOT}/teacher_classes/${classId}`);
      const target = (await targetRef.get()).val();
      if (!target || target.teacherUid !== decoded.uid) return send(res, 404, { message: "Sınıf bulunamadı." });
      const assignedAt = Date.now();
      changes[`${ROOT}/teacher_classes/${classId}/students/${uid}`] = { name: progress.name, assignedAt };
      changes[`${ROOT}/teacher_class_assignments/${decoded.uid}/${uid}`] = { classId, assignedAt };
      await db.ref().update(changes);
      return send(res, 200, { message: `${progress.name} öğrencisi ${target.name} sınıfına atandı.`, classId });
    }

    if (body.action === "set-password") {
      const uid = String(body.studentUid || "");
      const password = String(body.password || "");
      if (!uid || password.length < 8 || password.length > 128) return send(res, 400, { message: "Öğrenci şifresi 8–128 karakter olmalı." });
      const progress = await studentRecord(db, uid);
      if (!progress) return send(res, 404, { message: "Bu öğrenci için ilerleme kaydı bulunamadı." });
      const target = await studentAccount(auth, uid);
      const targetEmail = String(target.email || "").toLowerCase();
      if (target.customClaims?.teacher === true || TEACHER_EMAILS.has(targetEmail)) return send(res, 403, { message: "Öğretmen hesabının şifresi bu panelden değiştirilemez." });
      await auth.updateUser(uid, { password });
      return send(res, 200, { message: `${progress.name} öğrencisinin şifresi güncellendi.` });
    }

    return send(res, 400, { message: "İşlem tanınmadı." });
  } catch (error) {
    console.error("Teacher admin action failed:", error.code || error.message);
    return send(res, error.statusCode || 500, { message: error.message || "İşlem tamamlanamadı." });
  }
}

module.exports = handle;
