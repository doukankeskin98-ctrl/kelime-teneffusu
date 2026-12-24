import {ORIGINAL_ROUTES,RETIRED_THEMES} from './original-content.ts';
import {PILOT} from '../i18n/pilot.ts';
export interface Theme { id: string; title: string; subtitle: string; category: string; color: string; icon: string; words: string[] }
const theme = (id: string, title: string, subtitle: string, category: string, color: string, icon: string, words: string): Theme => ({id,title,subtitle,category,color,icon,words:words.split('|')});
export const THEMES: Theme[] = [
  theme('hababam','Hababam Sınıfı','Zil çaldı, efsane geri döndü.','Nostalji','#d8a856','school','AKİL HOCA|BACAKSIZ|BADİ EKREM|DAMAT FERİT|DOMDOM ALİ|GÜDÜK NECMİ|HAFİZE ANA|HAYTA İSMAİL|İNEK ŞABAN|KEL MAHMUT|KOPYA|KÜLYUTMAZ NECMİ|MÜDÜR|PAŞA NURİ|SEMRA HOCA|SOBA|TULUM HAYRİ|UGANDA CUMHURBAŞKANI|VEYSEL EFENDİ|ZÜHTÜ HOCA|TENEFFÜS|TEBEŞİR|KARNE|OKUL ZİLİ|YATAKHANE|ÖĞRETMEN|SINIF|TAHTA'),
  theme('yesilcam','Yeşilçam','Biraz kahkaha, biraz eski İstanbul.','Nostalji','#b6ba86','film','KEMAL SUNAL|MÜNİR ÖZKUL|ADİLE NAŞİT|TARIK AKAN|ŞENER ŞEN|AYŞEN GRUDA|HULUSİ KENTMEN|TÜRKAN ŞORAY|KADİR İNANIR|FATMA GİRİK|HABABAM|TOSUN PAŞA|SÜT KARDEŞLER|NEŞELİ GÜNLER|GÜLEN GÖZLER|BİZİM AİLE|ÇÖPÇÜLER KRALI|SÜTÇÜ|KÖŞK|MAHALLE|SİNEMA|PERDE|KAMERA|FİLM ŞERİDİ|AFİŞ|GAZOZ|KÖŞEBAŞI|YAZLIK SİNEMA'),
  theme('diziler','Türk Dizileri','Bir bölüm daha, bir kelime daha.','Ekran','#c9a8ce','tv','AVRUPA YAKASI|LEYLA İLE MECNUN|EKMEK TEKNESİ|YALAN DÜNYA|İKİNCİ BAHAR|SÜPER BABA|BİZİMKİLER|TATLI HAYAT|YEDİ NUMARA|KARDEŞ PAYI|GENİŞ AİLE|SEKSENLER|KAVAK YELLERİ|ÇOCUKLAR DUYMASIN|ASLI|BURHAN|FATOŞ|TAHSİN|İSMAİL|İSKENDER|FERHUNDE|ŞEVKET|MAHALLE|SENARYO|OYUNCU|YÖNETMEN|SET|REPLİK'),
  theme('sinema','Dünya Sineması','Işıklar sönsün. Keşif başlasın.','Ekran','#8aacc8','film','YÜZÜKLERİN EFENDİSİ|YILDIZ SAVAŞLARI|GELECEĞE DÖNÜŞ|HARRY POTTER|JURASSIC PARK|MATRİX|BAŞLANGIÇ|TİTANİK|AMELİE|GLADYATÖR|BABA|YUKARI BAK|RATATUY|OYUNCAK HİKAYESİ|ASLAN KRAL|AVATAR|BATMAN|ROCKY|FORREST GUMP|OSCAR|KAMERA|KURGU|FESTİVAL|ANİMASYON|YAKIN PLAN|KLASİK|KIRMIZI HALI|ALKIŞ'),
  theme('doksanlar',"90’lar",'Kaseti başa sar.','Nostalji','#d6a4a0','cassette','WALKMAN|KASET|BİLYE|TASO|MİSKET|ATARI|DISKET|TELETEXT|ÇEVİRMELİ|SOKAK OYUNU|SEKSEK|SAKLAMBAÇ|YAKAN TOP|TAZO|JETON|ANKESÖR|MEKTUP|POSTACI|VHS|TEYP|ANTEN|ÇOCUK DERGİSİ|KOKULU SİLGİ|PAGER|SUSAM SOKAĞI|BARIŞ MANÇO|MÜZİK KASETİ|FOTOĞRAF FİLMİ'),
  theme('muzik','Müzik','Her harfte başka bir ritim.','Kültür','#b6acd6','music','GİTAR|PİYANO|KEMAN|BAĞLAMA|FLÜT|KLARNET|DAVUL|BATERİ|SAKSAFON|VİYOLA|ÇELLO|KONTRBAS|AKOR|NOTA|RİTİM|MELODİ|BESTE|NAKARAT|KONSER|SAHNE|PLAK|ALBÜM|KORO|ORKESTRA|TÜRKÜ|CAZ|ROCK|SOLİST'),
  theme('futbol','Futbol','Son düdüğe kadar oyundasın.','Spor','#95bca0','ball','KALE|TOP|PENALTI|KORNER|OFSAYT|TAÇ|KALECİ|FORVET|DEFANS|ORTA SAHA|SANTRAFOR|KANAT|KAPTAN|HAKEM|FORMA|STADYUM|TRİBÜN|DERBİ|PAS|ASİST|GOL|VOLE|RÖVEŞATA|SERBEST VURUŞ|BARAJ|DÜDÜK|ŞAMPİYON|UZATMA'),
  theme('basketbol','Basketbol','Parkede kelime avı.','Spor','#d59d79','basket','BASKET|POTA|FİLE|SMAÇ|RİBAUNT|ASİST|ÜÇLÜK|SERBEST ATIŞ|HÜCUM|SAVUNMA|PİVOT|OYUN KURUCU|FORVET|PERİYOT|MOLA|FAUL|BLOK|TOP ÇALMA|TURNİKE|PARKE|TAKIM|KAPTAN|FORMA|SKOR|ŞUT|PAS|ÇEMBER|UZATMA'),
  theme('turkiye','Türkiye','Her köşesinde bir kelime.','Keşif','#b7bd8b','map','İSTANBUL|ANKARA|İZMİR|BURSA|ANTALYA|TRABZON|ESKİŞEHİR|MARDİN|DİYARBAKIR|KAPADOKYA|PAMUKKALE|GÖBEKLİTEPE|NEMRUT|EFES|TROYA|SAFRANBOLU|SÜMELA|BOĞAZİÇİ|ANITKABİR|TUZ GÖLÜ|VAN GÖLÜ|AĞRI DAĞI|ULUDAĞ|AYDER|DATÇA|FOÇA|AMASRA|KAŞ'),
  theme('dunya','Dünya Turu','Pasaportun: merakın.','Keşif','#83b8be','globe','PARİS|ROMA|LONDRA|TOKYO|BERLİN|PRAG|VİYANA|BARSELONA|LİZBON|ATİNA|KAHİRE|MARAKEŞ|SEUL|PEKİN|SİDNEY|MEXİCO|MACHU PICCHU|PİRAMİTLER|KOLEZYUM|EYFEL KULESİ|TAC MAHAL|ÇİN SEDDİ|SAHRA|AMAZON|HİMALAYA|AKDENİZ|OKYANUS|EKVATOR'),
  theme('lezzetler','Lezzetler','Bu bulmaca iştah açar.','Yaşam','#d5a584','food','MANTI|BAKLAVA|DOLMA|SARMA|KARNIYARIK|İMAM BAYILDI|KURU FASULYE|PİLAV|TARHANA|MERCİMEK|KÖFTE|KEBAP|LAHMACUN|PİDE|SİMİT|BÖREK|GÖZLEME|MENEMEN|KÜNEFE|SÜTLAÇ|AŞURE|KAZANDİBİ|AYRAN|ŞERBET|LOKUM|TAHİN|PEKMEZ|ZEYTİN'),
  theme('hayvanlar','Hayvanlar','Doğanın harfleri seni çağırıyor.','Yaşam','#a8be97','animal','ASLAN|KAPLAN|PARS|ÇİTA|ZÜRAFA|FİL|GERGEDAN|ZEBRA|PANDA|KOALA|KANGURU|PENGUEN|YUNUS|BALİNA|AHTAPOT|DENİZATI|KAPLUMBAĞA|TİLKİ|SİNCAP|KİRPİ|BAYKUŞ|KARTAL|MARTI|FLAMİNGO|KELEBEK|ARI|KARINCA|UĞURBÖCEĞİ'),
  theme('bilim','Bilim','Merak et. Bağlantıyı bul.','Merak','#91b8b2','atom','ATOM|MOLEKÜL|ELEKTRON|PROTON|NÖTRON|ENERJİ|KUVVET|HAREKET|IŞIK|SES|DALGA|YERÇEKİMİ|DENEY|GÖZLEM|HİPOTEZ|TEORİ|MİKROSKOP|HÜCRE|DOKU|GEN|DNA|EVRİM|FOTOSENTEZ|EKOSİSTEM|MANYETİZMA|KİMYA|FİZİK|BİYOLOJİ'),
  theme('uzay','Uzay','Yörüngenin ötesinde bir keşif.','Merak','#949ec9','planet','MERKÜR|VENÜS|DÜNYA|MARS|JÜPİTER|SATÜRN|URANÜS|NEPTÜN|GÜNEŞ|AY|YILDIZ|GALAKSİ|BULUTSU|KUYRUKLU YILDIZ|ASTEROİT|METEOR|YÖRÜNGE|UYDU|TELESKOP|ASTRONOT|ROKET|UZAY MEKİĞİ|KARA DELİK|SAMANYOLU|ANDROMEDA|KOZMOS|IŞIK YILI|EVREN'),
  theme('teknoloji','Teknoloji','Geleceğin kelimeleri burada.','Merak','#a1b7c5','chip','YAZILIM|DONANIM|İŞLEMCİ|BELLEK|EKRAN|KLAVYE|FARE|KOD|ALGORİTMA|VERİ|AĞ|İNTERNET|TARAYICI|SUNUCU|BULUT|SENSÖR|ROBOT|YAPAY ZEKA|MAKİNE ÖĞRENME|VERİ TABANI|ŞİFRELEME|GÜVENLİK|PİKSEL|ÇÖZÜNÜRLÜK|UYGULAMA|DİJİTAL|DEVRE|YONGA'),
  theme('mitoloji','Mitoloji','Efsanelerin izinde.','Kültür','#c1a588','temple','ZEUS|HERA|ATHENA|APOLLON|ARTEMİS|HERMES|POSEİDON|HADES|AFRODİT|DİONYSOS|ARES|DEMETER|HEPHAİSTOS|HESTİA|PROMETHEUS|HERAKLES|PERSEUS|MEDUSA|PEGASUS|MİNOTAUR|OLİMPOS|TROYA|ODYSSEUS|AKHİLLEUS|ANKA|ŞAHMERAN|ERLİK|UMAY'),
];
export const ORIGINAL_THEMES:Theme[]=ORIGINAL_ROUTES.map(r=>({id:r.themeId,title:r.title,subtitle:'Her bölümde yeni bir konu.',category:'Keşif',color:r.color,icon:r.icon,words:[...new Set(r.chapters.flatMap(c=>c.words))]}));
export const ALL_THEMES=[...THEMES,...ORIGINAL_THEMES];
/** The Turkish word banks. Arena's Turkish rounds are drawn from them whatever language the phone speaks. */
export const TURKISH_THEMES=[...THEMES.filter(t=>!RETIRED_THEMES.has(t.id)),...ORIGINAL_THEMES];
/** The themes a player can open: another language brings its own words under the same id, colour and drawing. */
export const ACTIVE_THEMES:Theme[]=PILOT?.modes?.themes.map(own=>({...ALL_THEMES.find(t=>t.id===own.id)!,title:own.title,subtitle:own.subtitle,words:[...own.words]}))??TURKISH_THEMES;
export const normalize = (s: string) => s.normalize('NFC').toLocaleUpperCase('tr-TR').replace(/[^A-ZÄÇĞİÑÖŞÜ]/g, '');
export const findTheme = (id: string) => ACTIVE_THEMES.find(t => t.id === id) ?? ALL_THEMES.find(t => t.id === id) ?? THEMES.find(t=>t.id==='uzay')!;
export function splitWord(label: string): string[] {
  if (normalize(label).length <= 13) return [normalize(label)];
  return label.split(/\s+/).map(normalize).filter(Boolean);
}
