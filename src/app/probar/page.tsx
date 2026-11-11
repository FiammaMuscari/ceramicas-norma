import type { Metadata } from "next";
import { Simulador } from "@/components/Simulador";

export const metadata: Metadata = { title: "Probar el bot de Norma", robots: { index: false } };

export default function Probar() {
  const gemini = Boolean(process.env.GEMINI_API_KEY);
  const groq = Boolean(process.env.GROQ_API_KEY);
  const ia =
    gemini && groq
      ? "Groq para texto y audio, Gemini para fotos (cada uno respalda al otro)"
      : gemini
        ? "Gemini"
        : groq
          ? "Groq"
          : null;
  return <Simulador ia={ia} />;
}
