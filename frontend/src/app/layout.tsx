import type { Metadata } from "next";
import "./globals.css";
import "@/garden/garden.css";
import "@/garden/extra.css";
import "@/garden/album.css";

export const metadata: Metadata = {
  title: "Pnapana — Know your plant. Grow together.",
  description: "Identify your plants, understand their growing spot and build a care routine informed by local weather. Keep care plans, growth photos and your garden together with Pnapana.",
  icons: {
    icon: "/favicon.ico",
    apple: "/brand/pnapana-apple-touch-icon.png",
  },
};

import Shell from "@/garden/Shell";
import { GardenProvider } from "@/garden/store";
import Footer from "@/components/Footer";
import MaintenanceGate from "@/components/MaintenanceGate";
import PlantSetupGate from "@/components/PlantSetupGate";
import ScratchCards from "@/components/ScratchCards";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <LanguageProvider>
          <MaintenanceGate>
            <GardenProvider>
              <ScratchCards />
              <Shell />
              <main className="main-content" id="content">
                <PlantSetupGate />
                {children}
                <Footer />
              </main>
            </GardenProvider>
          </MaintenanceGate>
        </LanguageProvider>
      </body>
    </html>
  );
}
