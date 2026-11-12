import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible, Fraunces } from "next/font/google";
import { preconnect } from "react-dom";
import "./globals.css";

const TIENDA = process.env.NOMBRE_TIENDA || "Cerámicas de Norma";
const DESCRIPCION =
  "Piezas de cerámica artesanal hechas a mano por Norma, una por una. Elegí la que te guste y pedila por WhatsApp.";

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
  // Cada pieza agrega su nombre adelante: "Set flores de cerámica · $ 19.000 · Cerámicas de Norma".
  title: { default: TIENDA, template: `%s · ${TIENDA}` },
  description: DESCRIPCION,
  applicationName: TIENDA,
  alternates: { canonical: "/" },
  keywords: ["cerámica artesanal", "cerámica hecha a mano", "piezas de cerámica", "regalos artesanales", "Norma"],
  // Vista previa al compartir la portada (WhatsApp, Facebook, X). Cada pieza usa su propia foto.
  // La imagen se genera con scripts/iconos.mjs.
  openGraph: {
    type: "website",
    locale: "es_AR",
    siteName: TIENDA,
    title: TIENDA,
    description: DESCRIPCION,
    url: "/",
    images: [{ url: "/compartir.png", width: 1200, height: 630, alt: TIENDA }],
  },
  twitter: { card: "summary_large_image", title: TIENDA, description: DESCRIPCION, images: ["/compartir.png"] },
  // Que el celular no convierta precios o números de pieza en links para llamar.
  formatDetection: { telephone: false },
  appleWebApp: { capable: true, title: "Norma", statusBarStyle: "default" },
  // El "modo noche" de Firefox (y la extensión Dark Reader) oscurece la página con un
  // filtro que vuelve marrones los colores pastel. Esta etiqueta le pide que no lo haga.
  other: { "darkreader-lock": "true" },
};

export const viewport: Viewport = {
  themeColor: "#faf2ed",
  width: "device-width",
  initialScale: 1,
  // Siempre en claro: que el modo oscuro del celular no invierta los colores.
  colorScheme: "only light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  // Las fotos vienen del almacén (Supabase): abrir la conexión antes acelera la primera foto.
  if (process.env.SUPABASE_URL) preconnect(new URL(process.env.SUPABASE_URL).origin);
  return (
    <html lang="es-AR" className={`${atkinson.variable} ${fraunces.variable} antialiased`}>
      <body className="min-h-dvh font-sans">{children}</body>
    </html>
  );
}
