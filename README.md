# Kodla Yarış

300 bölümlük kodlama oyunu. Oyuncular kullanıcı adı ve şifreyle hesap oluşturup giriş yapar; ilerleme, puanlar, araçlar ve ödüller Firebase Realtime Database'e otomatik kaydedilir. Aynı hesapla başka cihazlardan devam edilebilir.

Firebase projesi: `ubilsem-kds`. Profil yolu: `kodlayaris_v1/profiles`. Kullanıcı adı gerçek e-posta adresine bağlı değildir; şifreler geri okunamaz, yalnızca sıfırlanabilir. Öğretmen, kullanıcı adlarını görmek ve şifre sıfırlamak için `tools/ogretmen.html` panelini veya `tools/sifre-sifirla.js` komutunu kullanabilir (bkz. `tools/README.md`). Veri sahipliği için `FIREBASE_AUTH_RULES.md` yönergelerini uygulayın.

## Öğretmen paneli

**Öğretmen paneli** bağlantısı oyunun açılış penceresindeki karşılama başlığının altında yer alır ve ayrı `ogretmen-paneli.html` sayfasını açar. Giriş her seferinde öğretmen şifresi ister. Panel; öğrenci ilerlemesini, puanını ve son kayıt zamanını gösterir, arama ve düzey filtresi sunar. `halilsenturk411@gmail.com` yönetici hesabıdır ve panelde başka öğretmenlerin e-posta adreslerini tanımlayıp kaldırabilir. Tanımlanan öğretmen hesabını kendisi oluşturur, şifresini seçer ve e-postasını doğrular. Firebase Realtime Database kurallarındaki `teacher_progress` erişim kuralını ve `kodlayaris_v1` üst yol kısıtlamasını `FIREBASE_AUTH_RULES.md` yönergesine göre uygulayın.

Öğrenci adına tıklayınca şifre belirleme ve sınıfa atama penceresi açılır. Sınıf oluşturma, öğrenci atama ve Firebase Authentication şifresini değiştirme işlemleri `api/teacher-admin.js` üzerinden Firebase Admin SDK ile yürütülür. Bu işlemleri etkinleştirmek için Vercel projesinin **Settings → Environment Variables** bölümüne `FIREBASE_SERVICE_ACCOUNT_JSON` ekleyin; değeri Firebase Console → **Project settings → Service accounts → Generate new private key** ile oluşturulan servis hesabı JSON dosyasının tamamı olmalıdır. Bu özel anahtarı repoya veya istemci koduna koymayın. İsteğe bağlı `FIREBASE_DATABASE_URL` değişkeni varsayılan Realtime Database URL'sini geçersiz kılar. Değişkeni ekledikten sonra Vercel’de yeniden dağıtım yapın. Sınıf kayıtları `kodlayaris_v1/teacher_classes`, öğretmen-öğrenci atamaları `kodlayaris_v1/teacher_class_assignments` altında tutulur. Yönetim API'si yalnızca doğrulanmış, tanımlı öğretmen hesaplarını kabul eder.

Vercel: framework Other; build komutu yok; çıktı klasörü depo kökü. Giriş dosyası `index.html`.

İnternet bağlantısı gerekir. Kayıt tamamlanmadan sekme kapatılırsa uyarı gösterilir. Bağlantı hatasında yerel yedek tutulur ve açık sayfada yeniden denenir. Kod dizisi ve bölüm içindeki araç konumu kaydedilmez. Aynı profil farklı cihazlarda eşzamanlı değişirse çakışma gösterilir.
