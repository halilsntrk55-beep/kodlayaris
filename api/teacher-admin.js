const { cert, getApps, initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getDatabase } = require("firebase-admin/database");

const PROJECT_ID = "ubilsem-kds";
const DATABASE_URL = process.env.FIREBASE_DATABASE_URL || "https://ubilsem-kds-default-rtdb.firebaseio.com";
const TEACHER_EMAILS = new Set(["yunustevek@gmail.com", "halilsenturk411@gmail.com"]);
const ROOT = "kodlayaris_v1";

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

function teacherAuthorized(token) {
  const email = String(token.email || "").trim().toLowerCase();
  return token.teacher === true || (token.email_verified === true && TEACHER_EMAILS.has(email));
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
  if (!idToken) return send(res, 401, { message: "Öğretmen oturumu gerekli." });

  let auth, db, decoded;
  try {
    ({ auth, db } = services());
    decoded = await auth.verifyIdToken(idToken, true);
  } catch (error) {
    return send(res, error.message?.includes("FIREBASE_SERVICE_ACCOUNT_JSON") ? 503 : 401, { message: error.message || "Öğretmen oturumu doğrulanamadı." });
  }
  if (!teacherAuthorized(decoded)) return send(res, 403, { message: "Öğretmen yetkisi doğrulanamadı." });

  let body;
  try {
    body = bodyOf(req);
  } catch {
    return send(res, 400, { message: "İstek gövdesi okunamadı." });
  }

  try {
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
