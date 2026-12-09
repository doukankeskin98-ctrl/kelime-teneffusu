import {LegalPage,H2} from '@/components/legal/LegalPage';
import {SUPPORT_EMAIL} from '@/lib/platform/app-identity';
export const metadata={title:'Destek | Kelime Teneffüsü',description:'Kelime Teneffüsü yardım ve iletişim.'};
export default function Support(){return <LegalPage title="Destek">
 <p>Bir sorun mu yaşadın ya da önerin mi var? Bize ulaşmanın yolları aşağıda.</p>
 <H2>TestFlight deneme sürümü</H2>
 <p>Oyunu TestFlight ile deniyorsan ekran görüntüsü alıp paylaşım menüsünden beta geri bildirimi gönderebilir ya da TestFlight uygulamasında Kelime Teneffüsü’nün sayfasından geri bildirim yazabilirsin. Mesajın doğrudan geliştiriciye ulaşır.</p>
 <H2>Oyunun içinden</H2>
 <p>Ayarlar › Destek’te sorun türünü seç ve ne olduğunu yaz; “Raporu kopyala” metni hazırlar, sen de bize ilettiğin kanala yapıştırırsın. “Sürüm ve platform bilgisini ekle” açıkken rapor yalnız sürüm ve cihaz türünü içerir.</p>
 {SUPPORT_EMAIL&&<><H2>E-posta</H2><p><a href={'mailto:'+SUPPORT_EMAIL}>{SUPPORT_EMAIL}</a></p></>}
 <H2>Sık sorulanlar</H2>
 <p><b>Telefon değiştirdim, ilerlemem nerede?</b> Aynı Apple hesabıyla Game Center’a girişliysen oyunu açtığında ilerlemen kendiliğinden gelir.</p>
 <p><b>Bir oyuncuyu nasıl bildiririm?</b> Arena’da oyuncu adının yanındaki bayrak simgesine dokun. Açılan pencereden nedenini seçip bildirebilir ya da oyuncuyu engelleyebilirsin.</p>
 <p><b>Verilerimi nasıl silerim?</b> Ayarlar › Gizlilik ve veriler › “Hesabı ve oyun verilerini sil”. Ayrıntılar <a href="/gizlilik">Gizlilik</a> sayfasında.</p>
</LegalPage>;}
