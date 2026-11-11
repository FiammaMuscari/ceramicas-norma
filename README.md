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
| IA: Gemini (audio + foto + texto) con respaldo en Groq (Whisper + Llama) | `src/lib/bot/ia.ts` |
| Webhook de WhatsApp Cloud API (Meta) | `src/app/api/whatsapp/route.ts` |
| Webhook de WhatsApp por Twilio (Sandbox, sin Facebook) | `src/app/api/twilio/route.ts` |

### Conectar WhatsApp con Twilio

1. Cargar `TWILIO_ACCOUNT_SID` y `TWILIO_AUTH_TOKEN` en `.env.local`, y `SITIO_URL` con la dirección pública (la firma de Twilio se valida contra esa URL).
2. En Twilio: *Messaging → Try it out → Send a WhatsApp message* → en *Sandbox settings*, "When a message comes in" = `{SITIO_URL}/api/twilio` (POST).
3. Desde el celular, mandar el código «join …» al número del Sandbox. Para que el bot te trate como Norma, ese celular tiene que estar en `ADMIN_NUMEROS`.

Sin claves de IA el bot igual funciona con texto y fotos (por reglas); los audios necesitan `GEMINI_API_KEY` o `GROQ_API_KEY`.

Modelos (elegidos midiendo con audios en español):
- **Texto y audio → primero Groq**: `whisper-large-v3` + `openai/gpt-oss-120b`. Responde en 1–2 s.
- **Fotos → primero Gemini**: `gemini-3.5-flash` (ve la foto y sugiere el nombre), con `gemini-3.1-flash-lite` de respaldo.
- Si uno falla (cuota 429, demanda alta 503, timeout), pasa solo al otro. Probado forzando la caída de Gemini.
- **No usar** `gemini-flash-latest` (se colgaba) ni `llama-3.3-70b-versatile` (ya no existe en Groq).

Si un audio se entiende con dudas (o el precio no es redondo, como $ 6.850), el bot pregunta antes de publicar.

Los datos se guardan en `data/` (en `.gitignore`). Para producción hace falta un disco persistente o pasar el inventario a una base de datos.
