import {launchBackground} from '@/components/ui/theme-colors';
import { GAME_ORIGIN } from "@/lib/platform/runtime";
import type { Metadata } from "next";
import "./game-styles.css";

export const viewport={width:'device-width',initialScale:1,viewportFit:'cover',themeColor:launchBackground};

export const metadata: Metadata = {
  metadataBase: new URL(GAME_ORIGIN),
  title: "Kelime Teneffüsü | Keşfet, bul, kapış",
  description: "52 dünya, günlük bulmacalar, Gizli tema ve arkadaşlarınla gerçek kelime düelloları. Merakına bir teneffüs.",
  alternates: {canonical:"/"},
  openGraph: {title:"Kelime Teneffüsü",description:"Keşfet. Bul. Arkadaşlarınla kapış.",locale:"tr_TR",type:"website",images:[{url:"/share-card.png",width:1200,height:630,alt:"Kelime Teneffüsü: merakına bir teneffüs."}]},
  twitter: {card:"summary_large_image",title:"Kelime Teneffüsü",images:["/share-card.png"]},
  manifest: "/manifest.webmanifest",
  appleWebApp: {capable:true,title:"Kelime Teneffüsü",statusBarStyle:"default"},
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
    apple: "/icon-192.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr">
      <body className="antialiased">{children}</body>
    </html>
  );
}
