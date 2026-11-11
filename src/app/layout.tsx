import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible, Fraunces } from "next/font/google";
import "./globals.css";

// Tipografía diseñada para personas con baja visión.
const atkinson = Atkinson_Hyperlegible({
  variable: "--font-atkinson",
  subsets: ["latin"],
  weight: ["400", "700"],
});

// Títulos: serifa suave, cálida, como una pieza hecha a mano.
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["SOFT"],
});

export const metadata: Metadata = {
  // Para que los links de vista previa (fotos de las piezas) salgan con la dirección completa.
  metadataBase: new URL(process.env.SITIO_URL || "http://localhost:3000"),
  title: process.env.NOMBRE_TIENDA || "Cerámicas de Norma",
  description: "Piezas de cerámica hechas a mano por Norma. Para comprar o encargar, escribile por WhatsApp.",
  appleWebApp: { capable: true, title: "Norma", statusBarStyle: "default" },
  icons: { apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#faf2ed",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR" className={`${atkinson.variable} ${fraunces.variable} antialiased`}>
      <body className="min-h-dvh font-sans">{children}</body>
    </html>
  );
}
