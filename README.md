# Kodla Yarış

300 bölümlük kodlama oyunu. Oyuncular kullanıcı adı ve şifreyle hesap oluşturup giriş yapar; ilerleme, puanlar, araçlar ve ödüller Firebase Realtime Database'e otomatik kaydedilir. Aynı hesapla başka cihazlardan devam edilebilir.

Firebase projesi: `ubilsem-kds`. Profil yolu: `kodlayaris_v1/profiles`. Kullanıcı adı gerçek e-posta adresine bağlı değildir; şifreler geri okunamaz, yalnızca sıfırlanabilir. Öğretmen, kullanıcı adlarını görmek ve şifre sıfırlamak için `tools/ogretmen.html` panelini veya `tools/sifre-sifirla.js` komutunu kullanabilir (bkz. `tools/README.md`). Veri sahipliği için `FIREBASE_AUTH_RULES.md` yönergelerini uygulayın.

## Öğretmen paneli

**Öğretmen paneli** düğmesi oyunun açılış penceresinde, ilk 10 oyuncu listesinin hemen altında bulunur. Tıklanınca öğrenci ilerleme bölümü aynı pencerede, giriş alanının üstünde açılır. Panel öğrencilerin son kayıtlı bölümünü, tamamlanan bölüm sayısını, toplam puanını ve ilerleme düzeyini gösterir; kullanıcı adına göre arama ve düzey filtresi sunar. Öğrenciler ilerleme özetini kendi hesaplarıyla kaydeder. Bu özellik için `FIREBASE_AUTH_RULES.md` içindeki `teacher_progress` güvenlik kurallarını uygulayın ve `admin-tools/set-teacher-claim.cjs` ile öğretmen hesabına `teacher: true` özel yetkisini verin. Yetki değişikliğinden sonra öğretmen yeniden giriş yapmalıdır.

Vercel: framework Other; build komutu yok; çıktı klasörü depo kökü. Giriş dosyası `index.html`.

İnternet bağlantısı gerekir. Kayıt tamamlanmadan sekme kapatılırsa uyarı gösterilir. Bağlantı hatasında yerel yedek tutulur ve açık sayfada yeniden denenir. Kod dizisi ve bölüm içindeki araç konumu kaydedilmez. Aynı profil farklı cihazlarda eşzamanlı değişirse çakışma gösterilir.
