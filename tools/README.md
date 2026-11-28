# Öğretmen: öğrenci hesabı bulma ve şifre sıfırlama

Öğrenciler kullanıcı adını veya şifresini unuttuğunda bu adımları izleyin.

## 1) Kullanıcı adı nereden bulunur?

Kullanıcı adları açıkta saklanır, üç yerden görülebilir:

- **Firebase Konsolu → Authentication → Kullanıcılar**: "Görünen ad" sütunu öğrencinin kullanıcı adıdır. (E-posta sütunundaki `p...@kodlayaris.internal` adresi oyunun kullanıcı adından ürettiği iç adrestir.)
- **Oyunun giriş ekranı**: "Bu cihazdaki profiller" listesi, o cihazda daha önce kullanılan kullanıcı adlarını gösterir.
- **Realtime Database**: `kodlayaris_v1/profiles` altındaki her kaydın `profile/name` alanı kullanıcı adıdır.

## 2) Şifre neden "bulunamaz"?

Firebase şifreleri geri döndürülemez biçimde saklar; hiçbir panel şifreyi gösteremez. Şifre yalnızca **sıfırlanabilir**. Oyunun "şifremi unuttum" e-postası da çalışmaz, çünkü kayıt e-postaları gerçek değildir (`@kodlayaris.internal`). Bu yüzden sıfırlama için aşağıdaki araç kullanılır.

## 3) Şifre sıfırlama aracı

Gereksinim: bilgisayarda [Node.js](https://nodejs.org) 18 veya üzeri.

### Tek seferlik hazırlık

1. [Firebase Konsolu](https://console.firebase.google.com) → `ubilsem-kds` projesi.
2. ⚙ **Proje ayarları → Servis hesapları → Yeni özel anahtar oluştur**. JSON dosyası inecek.
3. Dosyayı `tools/service-account.json` olarak kaydedin. Bu dosya gizli anahtar içerir; paylaşmayın, git'e eklemeyin (`.gitignore` engeller).

### Komutlar

Depo kök dizininde:

```bash
# Kayıtlı öğrenci hesaplarını listele (kullanıcı adı + kayıt e-postası)
node tools/sifre-sifirla.js list

# Bir kullanıcı adının Firebase e-postasını gör
node tools/sifre-sifirla.js email "Ahmet Yılmaz"

# Şifreyi değiştir (en az 8 karakter)
node tools/sifre-sifirla.js reset "Ahmet Yılmaz" "YeniSifre123"
```

`reset` çıktısındaki yeni şifreyi öğrenciye söyleyin. Öğrencinin bölüm/puan ilerlemesi silinmez; hesap kimliği (UID) değişmediği için profili aynen açılır.

## Notlar

- Kullanıcı adı eşleşmesi büyük/küçük harf ve boşluklardan bağımsızdır (`Ahmet  Yılmaz` = `ahmet yılmaz`), ancak harf içeriği aynı olmalıdır. Türkçe `I/İ/ı/i` dönüşümü oyunla aynı kuralla yapılır.
- `list` yalnızca bu oyuna ait (`@kodlayaris.internal`) hesapları gösterir; aynı Firebase projesini kullanan UBİLSEM hesapları listelenmez.
- Aynı Firebase projesinde başka uygulamalar da olduğu için Authentication panelindeki tüm kullanıcıları topluca silmeyin; yalnızca `@kodlayaris.internal` uzantılı hesaplar bu oyuna aittir.