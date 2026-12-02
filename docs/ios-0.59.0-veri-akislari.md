# iOS 0.59.0 veri akışları

Aşağıdaki eşleştirme uygulama kodu, sunucunun uygulama düzeyindeki yazımları ve iOS manifesti için geçerlidir. Sağlayıcıların operasyonel günlükleri, saklama süreleri ve App Store Connect yanıtları yayıncı tarafından doğrulanmalıdır.

| Manifest kategorisi | Akış ve kaynak | Kimlikle ilişkili | Amaç |
|---|---|---|---|
| User ID | Oyuncu kimliği ve diğer oyunculara görünen kullanıcı adı. `lib/game/server.ts`, `lib/auth/firebase-client.ts` | Evet | Uygulama işlevi |
| Gameplay Content | Kayıt eşitleme, bulunan kelimeler, puanlar, Arena maçları. `lib/game/cloud.ts`, `lib/game/server.ts` | Evet | Uygulama işlevi |
| Contacts | Davet kabul edilince sunucuda iki oyuncu arasında arkadaşlık kaydı oluşur. Engellemeler de iki oyuncu kimliğiyle tutulur. `lib/game/social.ts`, `lib/game/safety-service.ts` | Evet | Uygulama işlevi |
| Email Address | İsteğe bağlı e-posta üyeliği, doğrulama ve parola işlemleri. `components/auth/AuthPanel.tsx`, `lib/auth/firebase-client.ts` | Evet | Uygulama işlevi |
| Product Interaction | İsteğe bağlı ölçüm etkinleşince açılış ve oynanış olayları gün/olay/aralık bazında toplanır. `lib/game/telemetry.ts`, `app/api/metrics/route.ts` | Uygulama tablosunda kimliksiz | Analiz |
| Performance Data | İzinli ölçümde gecikme ve kare süresi aralıkları, aynı toplu sayaç tablosu. `components/game/Platform.tsx`, `lib/game/telemetry.ts`, `app/api/metrics/route.ts` | Uygulama tablosunda kimliksiz | Analiz |
| Other Diagnostic Data | Sunucu hata sayaçları gün/alan/kod bazında toplanır. `lib/studio/store.ts`, `db/schema.ts` | Uygulama tablosunda kimliksiz | Uygulama işlevi |
| Customer Support | Oyuncu bildiriminde bildiren ve bildirilen oyuncunun kimlikleri ile bildirim nedeni işlenir. `lib/game/safety-service.ts`. Ayarlar’daki ayrı destek taslağını oyuncu cihazında kopyalar. | Evet | Uygulama işlevi |

Apple, Contacts kapsamına sosyal bağlantı grafiğini de alır. Bu nedenle sunucuya kaydedilen arkadaşlık ve engelleme ilişkileri manifestte kalır. Uygulamada cihaz rehberini okuyan bir Contacts API çağrısı veya rehber izni bulunmuyor. iOS paylaşım panelinin alıcı seçimini UIKit yönetiyor. [Apple App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/)

Takip beyanı kapalı, takip alan adları listesi boş. Uygulamanın kendi UserDefaults alanı için `CA92.1` beyanı mevcut. Yerel kayıt, titreşim ve yerel hatırlatma programı cihaz tarafında çalışır. Kullanım ölçümü başlangıçta kapalıdır.
