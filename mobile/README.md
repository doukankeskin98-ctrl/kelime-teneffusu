# iOS test uygulaması

Aynı React GameApp, tahta, 312 ana bölüm ve sahneler yerel Vite paketiyle iOS uygulamasına alınır. Uzak `server.url`, cleartext veya wildcard navigation yoktur. iOS 15+ hedefi; web Safari 12 yolu korunur. `com.kelimeteneffusu.game` geliştirme bundle kimliğidir; Apple hesabında rezerve edildiği iddia edilmez.

## Derleme

`pnpm mobile:build` → `pnpm exec cap sync ios` → `pnpm mobile:check`.

`pnpm mobile:open` mevcut Xcode projesini açar. Simülatör derlemesinde Apple Developer üyeliği gerekmez. Fiziksel cihazın imzalama takımı ve TestFlight dağıtımı yayıncı hesabında ayarlanır; kimlik, sertifika, profil veya parola repoya konmaz.

## Gerçek cihaz denemesi

Kişisel Apple hesabıyla Xcode imzalaması kullanılabilir; takım/sertifika bilgisi kaynak deposuna yazılmaz. Üst sağ dişli → Dokunma titreşimi mevcut tercihi açar/kapatır. Koleksiyon ve diğer uzun sayfalar native belge kaydırmasını kullanır; tahta dokunma korumaları kendi alanında kalır. Kişisel test imzası süreli olduğundan profil süresi bitince yeniden derleyip kurmak gerekir.

## Ağ ve kayıt

Sabit HTTPS API adresi mevcut Sites sunucusudur. Native JSON taşıması kendi `Origin` başlığını bu sunucuya bağlar; sunucudaki same-origin/kimlik kontrolleri aynen kalır. Kimlik çerezi iOS HTTP cookie store'dadır. JavaScript yedeğine veya URL'ye oturum anahtarı yazılmaz. Global fetch patch açık değildir. Web SSE korunur; iOS Arena aynı sunucu durumunu tek uçuşlu, arka planda durdurulan sorguyla yeniler. İstek iptali sonucu emekliye ayırır; sunucuya ulaşmış mutation'ın iptali garanti edilmez.

Paketlenmiş 312 solo bölüm ilk açılışta çevrimdışı kullanılabilir. Arena/günlük/sunucu arşivi internet ister. WKWebView cihaz kaydı Safari depolamasından ayrıdır; yeni kurulumda Safari kaydının otomatik aktarılacağı iddia edilmez. Kalıcı hesabı veya güvenli misafir geçişini doğrulamadan genel dağıtım yapılamaz. iOS'ta ChatGPT web yönlendirmesi gösterilmez; bu girişin native hesap geçişi ve Apple 4.8 değerlendirmesi ayrıca tamamlanmalıdır.

## Davet paylaşımı

0.36.4: oda, arkadaş ve meydan okuma kodları herkese açık HTTPS oyun bağlantısı üretir. GameSharing native sistem panelini açar; kopyalama ve iptal sonucu gerçek UIKit tamamlanmasından gelir. Başlık ve adres tek metin öğesidir; Copy ardından plain-text Paste işleminde bağlantı kaybolmaz. Yeni SDK yoktur. Bu bağlantılar web alıcı akışını açar; Universal Links henüz uygulanmadı.

Tekrarlanabilir kontrol: açık bir iPhone simülatöründe `node scripts/verify-ios-edge.mjs SIMULATOR_UDID sharing`. Ayrı `com.kelimeteneffusu.sharingqa` test paketi kullanılır ve sonunda kaldırılır. Üç davet paneli/kopyalama, iptal, yeniden açma ve oda davetinin sistem Paste içeriği sınanır. Kullanıcı hesabı veya fiziksel telefon kaydı kullanılmaz. Varsayılan `mobile:edge-test` çizim testi aynen kalır.

## Yayın kapısı

Bu ilk test derlemesidir; App Store onayı veya WoW ile eşdeğer FPS/his iddiası değildir. `docs/app-store-readiness.md` gerçek açıkları ve politika taslaklarını içerir. Developer hesabı, işletmeci/destek bilgisi, hesap silme, moderasyon, kayıt aktarımı ve fiziksel cihaz kabulü kapatılmadan mağazaya gönderilmez.

## iOS Release arşivi ve TestFlight

Her yükleme için App Store Connect’teki son yapı numarasından büyük bir `CURRENT_PROJECT_VERSION` seçin. Sürüm numarası `package.json` ve Xcode’daki `MARKETING_VERSION` ile eşleşmeli. Önce `pnpm mobile:sync` ve `pnpm mobile:check` çalıştırın. Uygulamanın kimliği `com.kelimeteneffusu.game`. Takım ve kimlik bilgilerini yerel ortamdan verin.

İmzasız derleme kontrolü fiziksel iOS mimarisi için derler. Bu arşivin imzalı yükleme adımı için yeniden oluşturulması gerekir.

```sh
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release \
  -destination 'generic/platform=iOS' \
  -archivePath "$PWD/outputs/KelimeTeneffusu-unsigned.xcarchive" \
  CODE_SIGNING_ALLOWED=NO archive
```

Sahip dağıtım takımını hazırladığında `KT_DEVELOPMENT_TEAM` ve `KT_BUILD_NUMBER` değerlerini belirleyerek imzalı arşivi oluşturabilir. Sonraki komut, sahibi yüklemeyi onayladığında App Store Connect’e gönderir. `KT_EXPORT_OPTIONS` yerel plist dosyasının yoludur. Bu plist için `method=app-store-connect`, `destination=upload`, `signingStyle=automatic`, `manageAppVersionAndBuildNumber=false` ve sahibin `teamID` değeri kullanılır.

```sh
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release \
  -destination 'generic/platform=iOS' -archivePath "$PWD/outputs/KelimeTeneffusu.xcarchive" \
  DEVELOPMENT_TEAM="${KT_DEVELOPMENT_TEAM:?}" CURRENT_PROJECT_VERSION="${KT_BUILD_NUMBER:?}" archive

xcodebuild -exportArchive -archivePath "$PWD/outputs/KelimeTeneffusu.xcarchive" \
  -exportOptionsPlist "${KT_EXPORT_OPTIONS:?}" -exportPath "$PWD/outputs/TestFlight" \
  -allowProvisioningUpdates
```
