# Kodla Yarış

300 bölümlük kodlama oyunu. Oyuncular kullanıcı adı ve şifreyle hesap oluşturup giriş yapar; ilerleme, puanlar, araçlar ve ödüller Firebase Realtime Database'e otomatik kaydedilir. Aynı hesapla başka cihazlardan devam edilebilir.

Firebase projesi: `ubilsem-kds`. Profil yolu: `kodlayaris_v1/profiles`. Kullanıcı adı gerçek e-posta adresine bağlı değildir; şifreler geri okunamaz, yalnızca sıfırlanabilir. Öğretmen, kullanıcı adlarını görmek ve şifre sıfırlamak için `tools/ogretmen.html` panelini veya `tools/sifre-sifirla.js` komutunu kullanabilir (bkz. `tools/README.md`). Veri sahipliği için `FIREBASE_AUTH_RULES.md` yönergelerini uygulayın.

## Öğretmen paneli

**Öğretmen paneli** bağlantısı oyunun açılış penceresindeki karşılama başlığının altında yer alır ve ayrı `ogretmen-paneli.html` sayfasını açar. Giriş her seferinde öğretmen şifresi ister. Panel; öğrenci ilerlemesini, puanını ve son kayıt zamanını gösterir, arama ve düzey filtresi sunar. Öğretmen hesabı oluşturma yalnızca `yunustevek@gmail.com` ve `halilsenturk411@gmail.com` adresleriyle mümkündür; her öğretmen kendi şifresini seçer ve e-posta adresini doğrular. Firebase Realtime Database kurallarındaki `teacher_progress` erişim kuralını ve `kodlayaris_v1` üst yol kısıtlamasını `FIREBASE_AUTH_RULES.md` yönergesine göre uygulayın.

Vercel: framework Other; build komutu yok; çıktı klasörü depo kökü. Giriş dosyası `index.html`.

İnternet bağlantısı gerekir. Kayıt tamamlanmadan sekme kapatılırsa uyarı gösterilir. Bağlantı hatasında yerel yedek tutulur ve açık sayfada yeniden denenir. Kod dizisi ve bölüm içindeki araç konumu kaydedilmez. Aynı profil farklı cihazlarda eşzamanlı değişirse çakışma gösterilir.
