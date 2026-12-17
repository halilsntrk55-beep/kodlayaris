# Firebase Auth and Realtime Database setup

The game now uses Firebase Authentication email/password accounts. Usernames are mapped to an internal Firebase email address; players do not need to enter a real email address. Password recovery must be handled by a project administrator.

Before relying on account login, make sure **Email/Password** is enabled under Firebase Authentication sign-in providers.

## Realtime Database rules

The game writes ownerUid beside each profile. Merge the following path into the existing Realtime Database rules object:

```json
{
  "kodlayaris_v1": {
    "profiles": {
      "$profileKey": {
        ".read": "auth != null && (!data.exists() || !data.child('ownerUid').exists() || data.child('ownerUid').val() == auth.uid)",
        ".write": "auth != null && newData.child('ownerUid').val() == auth.uid && (!data.exists() || !data.child('ownerUid').exists() || data.child('ownerUid').val() == auth.uid)"
      }
    }
  }
}
```

This is a snippet, not a replacement for the project's complete rules. The Firebase project is also used by UBİLSEM, so preserve its existing ubilsem_v1 rules. Remove any public read/write grant inherited from a parent path: parent grants override narrower child restrictions. In particular, exclude `kodlayaris_v1` from any root wildcard rule that grants access to all other top-level paths; then add the specific `kodlayaris_v1` child rules documented below.

Profiles created before password accounts have no ownerUid. The first authenticated account that opens a legacy profile claims it by writing its UID. Once claimed, another account cannot change it under these rules. Until the broader rules are applied, an existing public grant may still expose legacy data.


## Top 10 leaderboard

The welcome screen reads the public leaderboard before sign-in. It exposes only the player's displayed name and total score. Merge this sibling path into the complete database rules object:

```json
{
  "kodlayaris_v1": {
    "leaderboard": {
      ".read": true,
      ".indexOn": ["score"],
      "$profileKey": {
        ".write": "auth != null && newData.child('ownerUid').val() == auth.uid && (!data.exists() || data.child('ownerUid').val() == auth.uid)",
        ".validate": "newData.hasChildren(['ownerUid', 'name', 'score']) && newData.child('name').isString() && newData.child('name').val().length <= 24 && newData.child('score').isNumber() && newData.child('score').val() >= 0"
      }
    }
  }
}
```

This public-read rule applies only to leaderboard entries. It does not make profile records public. Enable the leaderboard rules together with the profile rules above; otherwise the list can display but authenticated score updates will be rejected. Scores are submitted by the game client and are intended as a motivational classroom ranking, not a tamper-proof prize system.

## Teacher-only student progress

The teacher panel reads a separate `teacher_progress` path. It contains a student's display name, current level, number of completed levels, total score, and last update time. Students can write only their own summary. Only accounts with the Firebase custom claim `teacher: true` can read the path. Do not add a public `.read` grant to this path or to a parent path.

Merge this sibling path into the complete rules object:

```json
{
  "kodlayaris_v1": {
    "teacher_progress": {
      ".read": "auth != null && (auth.token.teacher == true || (auth.token.email_verified == true && (auth.token.email == 'yunustevek@gmail.com' || auth.token.email == 'halilsenturk411@gmail.com')))",
      "$profileKey": {
        ".write": "auth != null && newData.child('ownerUid').val() == auth.uid && (!data.exists() || data.child('ownerUid').val() == auth.uid)",
        ".validate": "newData.hasChildren(['ownerUid', 'name', 'level', 'completedCount', 'totalLevels', 'score', 'updatedAt']) && newData.child('ownerUid').isString() && newData.child('name').isString() && newData.child('name').val().length <= 24 && newData.child('level').isNumber() && newData.child('level').val() >= 1 && newData.child('level').val() <= 300 && newData.child('completedCount').isNumber() && newData.child('completedCount').val() >= 0 && newData.child('completedCount').val() <= 300 && newData.child('totalLevels').val() == 300 && newData.child('score').isNumber() && newData.child('score').val() >= 0 && newData.child('updatedAt').isNumber()"
      }
    }
  }
}
```

`halilsenturk411@gmail.com` is the manager. From the teacher panel, this verified account can add and remove teacher email addresses. A newly listed teacher creates their own account, chooses their own password, and verifies their email. On first verified login, the server checks the manager-maintained `kodlayaris_v1/teacher_emails` list and sets the trusted `teacher: true` custom claim. The `.read` rule above admits those claims; keep the two legacy verified email exceptions only if those accounts should remain teachers. Never set custom claims from the browser. Firebase rules enforce the actual read permission; the teacher-page login screen is not the security boundary.

The helper `admin-tools/set-teacher-claim.cjs` assigns or removes the claim for a Firebase email address or a game username. Run it from a separate temporary folder with `firebase-admin` installed and `GOOGLE_APPLICATION_CREDENTIALS` pointing to a service-account key kept outside this repository. For example:

```powershell
mkdir $env:TEMP\kodlayaris-admin
cd $env:TEMP\kodlayaris-admin
npm init -y
npm install firebase-admin
$env:GOOGLE_APPLICATION_CREDENTIALS = "C:\secure\firebase-service-account.json"
node C:\Users\halil\Documents\GitHub\kodlayaris\admin-tools\set-teacher-claim.cjs --email "yunustevek@gmail.com" true
```

Use `false` as the last argument to remove teacher access. The Firebase user must already exist under that email in the `ubilsem-kds` project. Existing student profiles appear in the panel after their next authenticated game save; the public Top 10 leaderboard remains limited to displayed name and total score.
