# Cerámicas de Norma

Una página para mostrar y vender las piezas de cerámica de Norma.
**Norma la maneja solo con WhatsApp**: le manda una foto al bot con el nombre y el precio
(escrito o en un audio) y la pieza aparece en la página. Los compradores eligen una pieza y
tocan un botón que les abre WhatsApp para hablar con ella.

No hay carrito, ni cuentas, ni pagos en la página: el pago y la entrega los arreglan
Norma y cada comprador, como siempre.

<p align="center">
  <img src="docs/img/encabezado.png" alt="Encabezado de la página: Cerámicas de Norma y los tres pasos para encargar">
</p>

<p align="center">
  <a href="https://ceramicas-norma.vercel.app/"><b>🌸 Ver la página: ceramicas-norma.vercel.app</b></a>
</p>

## Índice

- [Cómo funciona, en tres pasos](#cómo-funciona-en-tres-pasos)
- [Así se ve la página](#así-se-ve-la-página)
- [Qué le puede decir Norma al bot](#qué-le-puede-decir-norma-al-bot)
- [La app en el celular (PWA)](#la-app-en-el-celular-pwa)
- [Cambiar el número de WhatsApp](#cambiar-el-número-de-whatsapp)
- [Con qué está hecho](#con-qué-está-hecho)
- [Para programadores](#para-programadores)

---

## Cómo funciona, en tres pasos

1. **Norma carga una pieza.** Le escribe al número del bot por WhatsApp: manda la foto, y el bot
   le pregunta el nombre y el precio. Antes de publicar le muestra un resumen y espera su «sí».
2. **La pieza aparece en la página**, con su número (N° 1, N° 2…), su foto, el nombre y el precio.
3. **Un comprador toca «Pedir por WhatsApp».** Se le abre WhatsApp con un mensaje ya escrito para
   Norma, que incluye el link de la pieza. Norma ve de cuál le hablan y siguen la charla entre ellos.

Cuando Norma vende algo, le avisa al bot («vendí la 3»). La pieza **no se borra**: baja a la
sección «Ya vendidas», con un cartel de «Vendida», y el botón cambia a «Encargar una parecida».

## Así se ve la página

**En la computadora:** las piezas disponibles, cada una con su número, su foto, su precio y el
botón de WhatsApp.

<p align="center">
  <img src="docs/img/piezas.png" alt="Piezas disponibles, cada una con su número, foto, precio y botón de WhatsApp">
</p>

**En el celular:**

<table align="center">
  <tr>
    <td align="center"><img src="docs/img/portada-celular.png" alt="La portada en un celular" width="170"></td>
    <td align="center"><img src="docs/img/pieza.png" alt="Página de una pieza" width="170"></td>
    <td align="center"><img src="docs/img/foto-ampliada.png" alt="Una foto ampliada" width="170"></td>
    <td align="center"><img src="docs/img/vendida.png" alt="Una pieza vendida" width="170"></td>
  </tr>
  <tr>
    <td align="center"><sub>La portada</sub></td>
    <td align="center"><sub>Una pieza</sub></td>
    <td align="center"><sub>La foto ampliada</sub></td>
    <td align="center"><sub>Una pieza vendida</sub></td>
  </tr>
</table>

---

## Qué le puede decir Norma al bot

Escribiendo **hola** o **menú** le aparece una lista para tocar. También entiende frases normales,
escritas o en audio:

| Para… | Norma dice | Qué hace el bot |
|---|---|---|
| Cargar una pieza | Manda una foto: «Jarrón azul, 15 mil» | Pide lo que falte y muestra el resumen antes de publicar |
| Cargar varias | Manda todas las fotos juntas | Las pone en fila y las carga de a una |
| Marcar una venta | «Vendí la 3» · «vendí la 3 en 18 mil» | Pregunta si está segura y la pasa a «Ya vendidas» |
| Vender varias | «Vendí la 2, la 4 y la 5» | Lo mismo, todas juntas |
| Cambiar algo | «La 2 sale 12 mil» · «foto nueva de la 4» | Pide confirmar y cambia ese dato |
| Sacar de la página | «Sacá la 5» · «sacá las vendidas» | Las saca, pero las ventas quedan anotadas |
| Ver sus ventas | «Mis ventas» | Total del mes, del mes pasado, la venta más grande y las últimas |
| Arrepentirse | «Me equivoqué» | Deshace lo último que hizo |

**Siempre pide un «sí» antes de cambiar algo en la página.**

### El menú del bot

Así le aparece a Norma cuando escribe **hola** (captura del simulador de WhatsApp):

<p align="center">
  <img src="docs/img/bot.png" alt="El bot saluda a Norma y le muestra el menú: agregar piezas, vendí una pieza, cambiar una pieza, sacar piezas, mis ventas, ver mis piezas y me equivoqué" width="280">
</p>

Con un **audio** funciona igual: el bot le muestra lo que escuchó y, antes de cambiar nada, le
pregunta con botones **✅ Sí / ❌ No**.

### Estadísticas de ventas

Con **«mis ventas»** (o el botón 📊) el bot le arma a Norma un resumen:

- **Este mes y el mes pasado:** cuántas piezas vendió y cuánto juntó.
- **Desde el principio:** el total de todas sus ventas.
- 🏆 **La venta más grande.**
- **Las últimas ventas**, con fecha, número, nombre y precio.
- 🏷️ **Lo que todavía está a la venta**, y cuánto suma todo junto.

Si vendió a otro precio («vendí la 3 en 18 mil»), cuenta el precio real de la venta. Si una venta
se cae («la 3 volvió»), deja de contarse. Y las ventas quedan anotadas aunque después saque la
pieza de la página.

### Los números de las piezas

- Los pone el bot, uno detrás del otro: 1, 2, 3… **Nunca se repiten ni se corren.**
- Si Norma dice «ítem 7» al cargar una pieza, el bot le avisa qué número le toca de verdad.
- Si una pieza se vende, **conserva su número**. Si se saca, ese número queda sin usar.
- ¿Por qué? Porque el número está en el link de la pieza y en los mensajes de los compradores
  («me interesa la N° 4»). Si los números cambiaran, un comprador podría terminar pidiendo otra pieza.

---

## La app en el celular (PWA)

<img src="docs/img/icono.png" alt="Ícono de la app" width="96" align="right">

La página se puede **instalar en el celular como si fuera una app**, sin pasar por ninguna tienda.
Queda un ícono (el florero 🌸) en la pantalla de inicio y se abre a pantalla completa, sin la barra
del navegador. Esto se llama **PWA** (aplicación web progresiva).

- **Android:** abajo de todo de la página aparece el botón **«Agregar a mi celular»**. También se
  puede desde el menú ⋮ de Chrome → «Agregar a la pantalla principal».
- **iPhone:** en Safari, botón Compartir (el cuadrado con la flecha) → «Agregar a inicio».

Qué gana quien la instala:

- La abre con un toque, como WhatsApp.
- Las fotos que ya vio quedan guardadas, así carga más rápido y gasta menos datos.
- Siempre muestra lo último: si Norma cargó algo nuevo, aparece solo.

---

## Cambiar el número de WhatsApp

Hay **dos números** distintos y conviene no mezclarlos:

| Número | Para qué sirve | Dónde se cambia |
|---|---|---|
| **El de Norma** (su celular de siempre) | Los compradores le escriben ahí. Y es el único que puede darle órdenes al bot. | Variables `NORMA_TELEFONO` y `ADMIN_NUMEROS` en Vercel |
| **El del bot** | Es el número al que Norma le escribe para cargar piezas. | En Meta (WhatsApp Cloud API) |

### Poner el celular real de Norma

1. Escribí el número en formato internacional, **sin +, sin 0 y sin 15**.
   Ejemplo: (0223) 15 123-4567 → `5492231234567` (54 = Argentina, 9 = celular, 223 = Mar del Plata).
2. En [vercel.com](https://vercel.com) → el proyecto → **Settings → Environment Variables**, cambiá:
   - `NORMA_TELEFONO` = ese número (a donde llegan los pedidos de los compradores).
   - `ADMIN_NUMEROS` = ese número (quién puede usar el bot). Para que alguien más ayude a cargar
     piezas, agregá su número separado por coma: `5492231234567,5491187654321`.
3. **Volvé a publicar** (Deployments → los tres puntitos del último → *Redeploy*). Las variables
   nuevas recién se usan después de publicar.
4. Si el bot todavía usa el **número de prueba de Meta**, ese número solo le contesta a los celulares
   anotados en su lista: en [developers.facebook.com](https://developers.facebook.com) → tu app →
   **WhatsApp → API Setup** → «To» → *Manage phone number list*, agregá el de Norma. Le va a llegar un
   código por WhatsApp para confirmarlo.
5. Probá: desde el celular de Norma mandale **hola** al número del bot. Tiene que aparecer el menú.

### Pasarle a Norma el número del bot

Ese es el número que ella guarda en sus contactos (por ejemplo, como «Mi página»). Lo ves en
Meta → **WhatsApp → API Setup → From**.

- El **número de prueba** que da Meta sirve para probar, pero es de Estados Unidos y solo le escribe
  a los números anotados en la lista.
- Para algo definitivo, agregá un **número propio** (un chip que **no** tenga WhatsApp instalado) en
  Meta → WhatsApp → **Phone numbers → Add phone number**. Lo confirmás con un SMS o una llamada.
  Después copiá su *Phone number ID* en la variable `WHATSAPP_PHONE_ID` de Vercel y volvé a publicar.
- El `WHATSAPP_TOKEN` que da la pantalla de prueba **vence a las 24 horas**. Para que no se corte,
  creá un token permanente: Meta Business → **Usuarios del sistema** → generar token con permisos
  `whatsapp_business_messaging` y `whatsapp_business_management`.

---

## Con qué está hecho

| Parte | Tecnología | En criollo |
|---|---|---|
| Página | [Next.js](https://nextjs.org) 16 + React | Arma la página y la guarda lista para mostrarla rápido |
| Diseño | [Tailwind CSS](https://tailwindcss.com) 4 | Los colores pastel, letras grandes y botones cómodos |
| Letras | Atkinson Hyperlegible y Fraunces | Una letra hecha para que lea bien gente con poca vista, y una con serifa suave para los títulos |
| Datos y fotos | [Supabase](https://supabase.com) | Donde se guardan las piezas, las ventas y las fotos |
| Fotos | sharp | Endereza, achica y pasa las fotos a WebP (pesan mucho menos) |
| Bot | WhatsApp Cloud API (Meta) | Recibe los mensajes de Norma y le contesta con botones y listas |
| Inteligencia artificial | Groq (Whisper + gpt-oss) y Google Gemini | Entiende audios y frases sueltas, y mira la foto para sugerir un nombre |
| Publicación | [Vercel](https://vercel.com) | Donde vive la página en internet |
| App en el celular | PWA (manifest + service worker) | Que se pueda instalar y abra rápido |

**La IA es solo una ayuda.** Lo simple («sí», «vendí la 3», «15 mil», «lista») se entiende con
reglas, sin IA y sin gastar nada. La IA se usa para audios y frases más libres. Si una IA no
responde, pasa sola a la otra; si no hay ninguna, el bot igual funciona con texto y fotos.

### Cuidados

- **Nada se publica sin el «sí» de Norma**, y todo se puede deshacer con «me equivoqué».
- **Solo los números de `ADMIN_NUMEROS` pueden cambiar la página.** A cualquier otro el bot le
  contesta con el link de la página y le dice que le escriba a Norma.
- **El bot verifica que cada mensaje venga de verdad de WhatsApp** (firma de Meta) y no atiende dos
  veces el mismo mensaje, aunque Meta lo reenvíe.
- Cada cambio guarda una **copia de seguridad del día** y un historial para deshacer.
- Las claves van solo en Vercel y en `.env.local` (que no se sube a ningún lado).
- La página lleva **datos para Google** (mapa del sitio, ficha de cada pieza con su precio y si está
  disponible) y **vista previa con foto** al compartir un link por WhatsApp o redes.

---

## Para programadores

```bash
npm install
cp .env.example .env.local   # completar lo que haga falta (ver comentarios adentro)
npm run dev
```

- `http://localhost:3000`: la página.
- `http://localhost:3000/probar`: un **simulador de WhatsApp** que usa el mismo bot. Sirve para
  probar sin celular.
- Pruebas del bot (sin IA, no gastan cuota). Usan una carpeta aparte, así no tocan los datos publicados:

  ```bash
  ALMACEN=archivos DATA_DIR=./data-prueba SIMULADOR_CLAVE= npm run dev
  node scripts/probar-bot.mjs http://localhost:3000
  ```

- `node scripts/iconos.mjs` vuelve a generar los íconos de la app.

| Qué | Dónde |
|---|---|
| Piezas, ventas, fotos, historial para deshacer | `src/lib/inventario.ts` |
| Catálogo que ve la página (con caché) | `src/lib/catalogo.ts` |
| El bot: qué falta, confirmaciones, menú | `src/lib/bot/motor.ts` |
| Reglas sin IA («vendí la 3», precios en criollo) | `src/lib/bot/reglas.ts`, `src/lib/precio.ts` |
| IA (Groq y Gemini) | `src/lib/bot/ia.ts` |
| Conexión con WhatsApp | `src/app/api/whatsapp/route.ts` |
| Portada y página de cada pieza | `src/app/page.tsx`, `src/app/pieza/[numero]/page.tsx` |
| SEO (mapa del sitio, robots) | `src/app/sitemap.ts`, `src/app/robots.ts` |

Sin `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`, los datos se guardan en la carpeta `data/`.
