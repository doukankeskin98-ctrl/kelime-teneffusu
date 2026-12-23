import {LegalPage,H2} from '@/components/legal/LegalPage';
import {PUBLISHER_NAME,SUPPORT_EMAIL,POLICY_UPDATED} from '@/lib/platform/app-identity';
export const metadata={title:'Gizlilik | Kelime Teneffüsü',description:'Kelime Teneffüsü hangi verileri neden işler, nasıl silersin.'};
export default function Privacy(){return <LegalPage title="Gizlilik" updated={POLICY_UPDATED}>
 <p>Kelime Teneffüsü’nü {PUBLISHER_NAME} geliştirir ve yayınlar. Bu sayfa oyunun hangi verileri, neden işlediğini anlatır. Reklam yoktur, verin satılmaz, seni başka uygulama ve sitelerde izlemeyiz.</p>
 <H2>Oyun kayıtların</H2>
 <p>Bölümler, yıldızlar ve tercihler önce cihazında saklanır. Bir oyuncu profilin olduğunda ilerlemen, Arena sonuçların ve günlük bulmaca kayıtların sunucuyla eşitlenir; böylece telefon değiştirdiğinde ya da oyunu yeniden yüklediğinde kaybolmaz. iPhone’da Game Center açıksa oyun ilk açılışta senin için adsız bir oyuncu profili oluşturur ve ilerlemeni bu profile yedekler.</p>
 <H2>Game Center</H2>
 <p>iPhone’da Game Center’a girişliysen oyun, Apple’ın imzaladığı ve yalnız bu geliştiriciye özel bir oyuncu numarasını sunucumuzda doğrular. Sunucuda yalnız bu numara saklanır ve ilerlemeni doğru profile geri getirmek için oyuncu profiline bağlanır. Game Center adın, e-posta adresin, fotoğrafın ve arkadaş listen alınmaz; numara diğer oyunculara gösterilmez. Kazandığın madalyalar ile yıldız, kelime ve Hızlı tur rekorların Game Center’a iletilir; bunları kimlerin göreceğini Apple’ın Game Center ayarlarından sen belirlersin.</p>
 <H2>Diğer oyuncular</H2>
 <p>Seçtiğin oyuncu adı ve oyun sonuçların Arena’da görülebilir. Arkadaş bağlantıları, engellemeler ve gönderdiğin bildirimler oyun güvenliği için işlenir.</p>
 <H2>İsteğe bağlı ölçüm</H2>
 <p>“İyileştirmeye yardım et” başlangıçta kapalıdır. Açarsan; uygulama açılışı, bölüm başlangıcı ve bitişi gibi olaylar gün bazında toplu sayılır. Bir hata olursa yalnız hangi ekranda ve oyun kodunun hangi satırında olduğu sayılır; hata metni gönderilmez. Bu sayımlarda oyuncu kimliği, cihaz kimliği, çizdiğin yollar ya da yazdıkların bulunmaz. Ayarlar › Gizlilik’ten istediğin an kapatabilirsin.</p>
 <H2>Teknik kayıtlar</H2>
 <p>Oturumun cihazında güvenli bir çerezle tutulur. IP adresin oyun veritabanına düz hâliyle yazılmaz; çok hızlı tekrarlanan istekleri sınırlamak için IP’den türetilen bir özet, sayaçlarda en çok yaklaşık bir gün kalır. Sunucu hataları kimlik içermeyen günlük sayaçlarla izlenir.</p>
 <H2>Nerede saklanır</H2>
 <p>Sunucu ve veritabanı Cloudflare altyapısında çalışır; veritabanı Avrupa bölgesi tercihiyle oluşturuldu, oyun Cloudflare’in dünya genelindeki ağı üzerinden sunulur. Cloudflare bu hizmeti bizim adımıza sağlar ve hizmeti işletmek ve korumak için istek adresi ve IP gibi kısa süreli teknik kayıtlar tutabilir.</p>
 <H2>Hesabını silme</H2>
 <p>Oyunda Ayarlar › Gizlilik ve veriler › “Hesabı ve oyun verilerini sil” ile profilini ve sunucudaki oyun verilerini silebilirsin. Game Center bağlantısı da silinir. Ortak maçlarda diğer oyuncuların sonuçları korunur, senin adın kaldırılır. Silinen profilin gecikmiş isteklerle yeniden oluşmaması için yalnız profil numarası ve varsa giriş sağlayıcısındaki numarası bir silme kaydında tutulur; adın, ilerlemen ve sonuçların tutulmaz.</p>
 <H2>Çocuklar</H2>
 <p>Oyun her yaşa uygundur; reklam ve uygulama içi satın alma yoktur. Arena’da yalnız seçilen oyuncu adı ve skorlar görünür; uygunsuz adları ve davranışları bildirebilir, oyuncuları engelleyebilirsin.</p>
 <H2>İletişim</H2>
 <p>{SUPPORT_EMAIL?<>Sorular ve veri talepleri için: <a href={'mailto:'+SUPPORT_EMAIL}>{SUPPORT_EMAIL}</a>.</>:<>Sorular ve veri talepleri için <a href="/destek">Destek</a> sayfasını kullan.</>}</p>
</LegalPage>;}
