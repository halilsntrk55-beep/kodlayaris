# Öğretmen: öğrenci hesabı bulma ve şifre sıfırlama

Öğrenciler kullanıcı adını veya şifresini unuttuğunda bu adımları izleyin.

## 1) Kullanıcı adı nereden bulunur?

Kullanıcı adları açıkta saklanır, üç yerden görülebilir:

- **Öğretmen paneli** (`tools/ogretmen.html`): anahtar bağlandığında tüm öğrenci hesaplarını listeler.
- **Firebase Konsolu → Authentication → Kullanıcılar**: "Görünen ad" sütunu öğrencinin kullanıcı adıdır. (E-posta sütunundaki `p...@kodlayaris.internal` adresi oyunun kullanıcı adından ürettiği iç adrestir.)
- **Oyunun giriş ekranı**: "Bu cihazdaki profiller" listesi, o cihazda daha önce kullanılan kullanıcı adlarını gösterir.

## 2) Şifre neden "bulunamaz"?

Firebase şifreleri geri döndürülemez biçimde saklar; hiçbir panel eski şifreyi gösteremez. Şifre yalnızca **yeni bir şifreyle değiştirilebilir**. Oyunun "şifremi unuttum" e-postası da çalışmaz, çünkü kayıt e-postaları gerçek değildir (`@kodlayaris.internal`). Öğrencinin bölüm ve puanları silinmez; hesap kimliği değişmediği için profil aynen açılır.

## 3) Öğretmen paneli (önerilen, kurulum gerektirmez)

1. [Firebase Konsolu](https://console.firebase.google.com) → `ubilsem-kds` projesi → ⚙ **Proje ayarları → Servis hesapları → Yeni özel anahtar oluştur**. JSON dosyası inecek.
2. `tools/ogretmen.html` dosyasına çift tıkla (Chrome veya Edge açılır).
3. **Anahtar dosyası seç** ile indirdiğin JSON'u seç. Öğrenci listesi gelir.
4. Bir öğrencinin yanındaki **Şifre sıfırla** düğmesine bas, yeni şifreyi yaz (en az 8 karakter), onayla.
5. Yeni şifreyi öğrenciye söyle.

İstersen **Bu bilgisayarda hatırla** kutusunu işaretleyerek anahtarı tarayıcıda saklayabilirsin. Anahtar dosyası yalnızca bu bilgisayarda kullanılır, Google dışında hiçbir yere gönderilmez; yine de gizli anahtar içerdiği için paylaşma ve git'e ekleme (`.gitignore` engeller).

## 4) Komut satırı alternatifi

Gereksinim: bilgisayarda [Node.js](https://nodejs.org) 18 veya üzeri. Anahtar dosyası yine `tools/service-account.json` olarak kaydedilir.

```bash
node tools/sifre-sifirla.js list                                  # öğrencileri listele
node tools/sifre-sifirla.js email "Ahmet Yılmaz"                  # kayıt e-postasını gör
node tools/sifre-sifirla.js reset "Ahmet Yılmaz" "YeniSifre123"   # şifreyi değiştir
```

## Notlar

- Kullanıcı adı eşleşmesi büyük/küçük harf ve boşluklardan bağımsızdır (`Ahmet  Yılmaz` = `ahmet yılmaz`), ancak harf içeriği aynı olmalıdır. Türkçe `I/İ/ı/i` dönüşümü oyunla aynı kuralla yapılır.
- Panel ve komut yalnızca bu oyuna ait (`@kodlayaris.internal`) hesapları gösterir; aynı Firebase projesini kullanan UBİLSEM hesapları listelenmez.
- Aynı Firebase projesinde başka uygulamalar da olduğu için Authentication panelindeki tüm kullanıcıları topluca silmeyin; yalnızca `@kodlayaris.internal` uzantılı hesaplar bu oyuna aittir.