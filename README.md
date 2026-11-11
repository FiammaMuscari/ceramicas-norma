# Cerámicas de Norma

Una página para mostrar las piezas de Norma que ella actualiza **solo con WhatsApp**: manda una foto con el nombre y el precio (escrito o en audio), y la pieza aparece en la página.

## Cómo levantarlo

```bash
npm install
cp .env.example .env.local   # completar lo que haga falta
npm run dev
```

- `http://localhost:3000`: la página pública (se puede instalar en el celular).
- `http://localhost:3000/probar`: un simulador de WhatsApp que usa el mismo motor que el bot real.
- `node scripts/probar-bot.mjs`: corre una conversación de prueba completa.

## Cómo funciona

| Pieza | Archivo |
|---|---|
| Inventario (JSON + fotos WebP enderezadas, historial para deshacer) | `src/lib/inventario.ts` |
| Motor del bot: estado de cada conversación, qué falta, confirmaciones | `src/lib/bot/motor.ts` |
| Reglas sin IA ("vendí la 3", "sí", "lista", precios en criollo) | `src/lib/bot/reglas.ts`, `src/lib/precio.ts` |
| IA: Gemini (audio + foto + texto) con respaldo en Groq (Whisper + gpt-oss) | `src/lib/bot/ia.ts` |
| Webhook de WhatsApp Cloud API (Meta) | `src/app/api/whatsapp/route.ts` |
| Página de cada pieza (con vista previa de la foto al compartirla) | `src/app/pieza/[numero]/page.tsx` |

### Qué puede hacer Norma por WhatsApp

- **Menú** («hola» o «menú»): lista para tocar con agregar, vendí, cambiar, sacar, mis ventas, ver piezas y me equivoqué.
- **Agregar varias**: manda todas las fotos juntas; el bot las pone en fila y pide nombre y precio de a una.
- **Vender / sacar varias**: «vendí la 2, la 4 y la 5», «sacá las vendidas». Siempre pide confirmación con botones.
- **Mis ventas**: total del mes, del mes pasado y desde el principio, la venta más grande y las últimas. Las ventas quedan anotadas aunque se saque la pieza.

Sin claves de IA el bot igual funciona con texto y fotos (por reglas); los audios necesitan `GEMINI_API_KEY` o `GROQ_API_KEY`.

Modelos (elegidos midiendo con audios en español):
- **Texto y audio → primero Groq**: `whisper-large-v3` + `openai/gpt-oss-120b`. Responde en 1–2 s.
- **Fotos → primero Gemini**: `gemini-3.5-flash` (ve la foto y sugiere el nombre), con `gemini-3.1-flash-lite` de respaldo.
- Si uno falla (cuota 429, demanda alta 503, timeout), pasa solo al otro. Probado forzando la caída de Gemini.
- **No usar** `gemini-flash-latest` (se colgaba) ni `llama-3.3-70b-versatile` (ya no existe en Groq).

Si un audio se entiende con dudas (o el precio no es redondo, como $ 6.850), el bot pregunta antes de publicar.

Los datos se guardan en Supabase cuando están `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`; si no, en `data/` (en `.gitignore`).
