# 💬 WhatsApp Masivo — Dalton Seminuevos

Herramienta web para enviar mensajes masivos de WhatsApp vía la **Meta Cloud API (WhatsApp Business Platform)**, construida en React. Soporta variables dinámicas por contacto, historial de campañas, cálculo de costos en tiempo real y funciona desde cualquier dispositivo con navegador.

---

## Antes de usarlo

- **No hay una dirección publicada registrada aquí.** Se usa en tu computadora (ver «Instalación local») o se publica como se explica abajo.
- **El historial y las credenciales viven solo en el navegador donde los capturaste. No hay respaldo:** si borras los datos del navegador o cambias de equipo, se pierden.
- **No lo uses en una computadora compartida:** el token queda guardado ahí.
- **Haz primero una prueba con un solo contacto.** El código llama a la versión `v19.0` de la API de Meta (`src/WhatsAppMasivo.jsx`); si Meta la rechaza, hay que cambiar ese número por uno vigente.
- Las tarifas de este documento y de la app son de 2025/2026. Confírmalas con Meta.
- Escríbele solo a quien aceptó recibir mensajes: Meta puede bloquear el número.

---

## ✨ Funciones

| Función | Descripción |
|---|---|
| 📊 **Carga de contactos** | Excel (.xlsx/.xls) o CSV con drag & drop |
| ✏️ **Mensaje dinámico** | Variables `{{nombre}}`, `{{modelo}}`, `{{precio}}`… |
| 📷 **Imagen adjunta** | Envía imagen + caption vía URL pública |
| 🚀 **Envío masivo** | Con pausa, reanudación y cancelación |
| 📜 **Historial** | Cada campaña queda guardada con detalle por contacto |
| 💰 **Costos en tiempo real** | Calcula el gasto exacto según tarifas Meta 2025/2026 |
| 🔐 **Credenciales persistidas** | Token y Phone ID se guardan en localStorage |
| 📱 **Responsive** | Funciona en móvil y desktop |

---

## 🛠️ Instalación local

```bash
# 1. Clona el repositorio
git clone https://github.com/TU_USUARIO/whatsapp-masivo.git
cd whatsapp-masivo

# 2. Instala dependencias
npm install

# 3. Inicia en desarrollo
npm run dev
```

Abre `http://localhost:5173` en tu navegador.

---

## 📦 Estructura del proyecto

```
whatsapp-masivo/
├── src/
│   ├── App.jsx              ← entrada principal
│   └── WhatsAppMasivo.jsx   ← componente principal (toda la lógica)
├── index.html
├── package.json
└── vite.config.js
```

### `package.json` mínimo

```json
{
  "name": "whatsapp-masivo",
  "private": true,
  "version": "1.0.0",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "xlsx": "^0.18.5"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.3.1",
    "vite": "^5.4.0"
  }
}
```

### `vite.config.js`

```js
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: './',  // importante para GitHub Pages
})
```

### `src/App.jsx`

```jsx
import WhatsAppMasivo from './WhatsAppMasivo'
export default function App() { return <WhatsAppMasivo /> }
```

### `index.html`

```html
<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>WhatsApp Masivo</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
```

### `src/main.jsx`

```jsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
ReactDOM.createRoot(document.getElementById('root')).render(<App />)
```

---

## ⚙️ Configuración de Meta — Paso a paso completo

### 1. Requisitos previos
- Cuenta de **Facebook / Meta** verificada
- Acceso a **Meta Business Suite** (business.facebook.com)
- Número de teléfono libre (no activo en app de WhatsApp ni WhatsApp Business)

### 2. Crear (o acceder a) tu App de Meta

1. Ve a [developers.facebook.com](https://developers.facebook.com) → **Mis Apps**
2. Si ya tienes una app con WhatsApp: selecciónala y salta al paso 4
3. Si no: **Crear App → Empresa → Siguiente** → nombre tu app → **Crear app**
4. En el panel de la app → busca **WhatsApp** → clic en **Configurar**

### 3. Agregar tu número existente

> ⚠️ **Importante:** el número NO puede estar activo en la app de WhatsApp ni WhatsApp Business en ningún teléfono al mismo tiempo. Si el bot anterior lo usaba con la Cloud API, probablemente ya está listo.

1. En el panel de WhatsApp → **Configuración de API** → **Números de teléfono**
2. Clic en **Agregar número de teléfono**
3. Ingresa el número con código de país (+52 para México)
4. Elige verificación por **SMS** o **Llamada**
5. Ingresa el código de 6 dígitos que recibas
6. El número aparecerá con estado **Connected** ✅
7. Copia el **Phone Number ID** que aparece al lado del número

### 4. Obtener Access Token permanente

**Opción A — Token temporal (pruebas):**
- En la misma pantalla de Configuración de API → copia el **Token de acceso temporal** (expira en 24 h)

**Opción B — Token permanente (recomendado para producción):**
1. Ve a [business.facebook.com](https://business.facebook.com) → **Configuración del negocio**
2. En la barra izquierda → **Usuarios → Usuarios del sistema**
3. Clic en **Agregar** → tipo **Administrador** → ponle nombre
4. Clic en el usuario creado → **Generar nuevo token**
5. Selecciona tu app → activa el permiso **`whatsapp_business_messaging`** y **`whatsapp_business_management`**
6. Duración: **Sin fecha de vencimiento**
7. Copia el token generado (guárdalo, no se muestra de nuevo)

### 5. Configurar en la app

En la pestaña **⚙️ Config** de la herramienta:
- Pega tu **Access Token**
- Pega tu **Phone Number ID**
- Las credenciales se guardan automáticamente en tu navegador

### 6. Crear plantillas (para envíos fuera de ventana 24 h)

> Los mensajes **free-form** (texto libre) solo se pueden enviar si el cliente te escribió en las últimas 24 h. Para envíos masivos a fríos, necesitas plantillas aprobadas.

1. En Meta for Developers → **WhatsApp → Administrador de WhatsApp**
2. O directo en [business.facebook.com](https://business.facebook.com) → WhatsApp Manager → **Plantillas de mensaje**
3. Clic en **Crear plantilla**
4. Elige la categoría:
   - **Marketing** → promociones, ofertas ($0.0305 USD/msg en MX)
   - **Utilidad** → confirmaciones, seguimiento ($0.0034 USD/msg en MX)
5. Escribe el contenido con variables `{{1}}`, `{{2}}`… (Meta usa índices numéricos)
6. Envía para revisión — aprobación tarda generalmente 1–24 h
7. Una vez aprobada, usa el nombre exacto de la plantilla en la pestaña **Config**

---

## 💰 Precios Meta 2025/2026 — México

> Modelo **por mensaje entregado** (desde Jul 1, 2025). Fuente: [developers.facebook.com/documentation/business-messaging/whatsapp/pricing](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing)

| Tipo | Precio / mensaje (MX) | Cuándo se usa |
|---|---|---|
| **Marketing** | $0.0305 USD | Promociones, campañas masivas |
| **Utilidad** | $0.0034 USD | Confirmaciones, recordatorios |
| **Autenticación** | $0.0034 USD | OTP, verificación |
| **Free-form** | **$0.0000** | Respuesta dentro de ventana 24 h |
| **Click-to-WA Ad** | **$0.0000** | Ventana gratuita 72 h tras anuncio |

### Ejemplos de costo

| Envío | Costo estimado |
|---|---|
| 100 msgs marketing | $3.05 USD |
| 500 msgs marketing | $15.25 USD |
| 1,000 msgs marketing | $30.50 USD |
| 1,000 msgs utilidad | $3.40 USD |

---

## 🌐 Despliegue en Vercel (recomendado — URL pública en minutos)

```bash
npm install -g vercel
vercel login
vercel --prod
```

También puedes conectar el repositorio de GitHub a Vercel desde [vercel.com](https://vercel.com) → **New Project** → importa el repo → deploy automático.

## 🌐 Despliegue en GitHub Pages

```bash
# package.json ya trae lo necesario (gh-pages y el comando deploy)
npm install
npm run deploy
```

---

## 📱 Uso desde el celular

Una vez desplegado, abre la URL en Safari o Chrome en tu teléfono. La interfaz es completamente responsiva. El historial y las credenciales se guardan en el navegador de ese dispositivo (localStorage).

---

## 🔒 Seguridad

- El Access Token se guarda **únicamente en tu navegador** (localStorage), nunca se envía a ningún servidor externo
- Las llamadas a la API de Meta se hacen **directamente desde tu navegador** a `graph.facebook.com`
- Nadie más tiene acceso a tus credenciales si usas una URL privada

---

## ❓ Preguntas frecuentes

**¿Puedo usar el número que usaba mi bot anterior?**
Sí, siempre que el bot usara la Cloud API de Meta. Si usaba una librería no oficial (Baileys, whatsapp-web.js), primero desconéctalo completamente, espera unas horas, y luego agrégalo en Meta for Developers.

**¿Por qué me aparece error 130472?**
El número destino no tiene WhatsApp activo o está bloqueado. Verifica el número.

**¿Puedo enviar a números internacionales?**
Sí, pero las tarifas cambian según el país del destinatario. Consulta la pestaña **💰 Costos**.

**¿Hay límite de mensajes?**
El tier básico (sin verificación de negocio) permite hasta 1,000 conversaciones/día. Con verificación de negocio el límite sube progresivamente.

---

## 📄 Licencia

MIT — uso libre para Dalton Seminuevos.
