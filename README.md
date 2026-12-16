# Portafolio de Aura Lucía Restrepo — React + Node + MongoDB

- **Frontend:** React 18 + Vite (ES/EN, modo claro/oscuro, responsive).
- **API:** funciones Node en `api/` (se despliegan solas en Vercel): `/api/content`, `/api/contact`, `/api/visits`.
- **Base de datos:** MongoDB Atlas (gratis). Guarda el contenido del portafolio, los mensajes del formulario de contacto y el contador de visitas.
- **Si la base se cae**, el sitio sigue completo: usa el contenido incluido en el código (`data/content.js`) y oculta el contador.

> GitHub Pages solo sirve archivos estáticos (no ejecuta Node ni MongoDB). Por eso el despliegue es en **Vercel**; el código sí vive en GitHub.

## 1. Subir el código a GitHub
Crea un repositorio vacío (por ejemplo `portafolio`) y sube esta carpeta **sin** `node_modules`, `dist` ni `.env` (el `.gitignore` ya los excluye).

```bash
git init && git add . && git commit -m "Portafolio React + Node + MongoDB"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/portafolio.git
git push -u origin main
```

## 2. Crear la base en MongoDB Atlas (gratis)
1. En mongodb.com/atlas crea una cuenta y un cluster **M0 (Free)**.
2. *Database Access* → crea un usuario con contraseña larga (guárdala; no uses caracteres como `@` o `/`).
3. *Network Access* → **Add IP Address → Allow access from anywhere (0.0.0.0/0)**. Vercel no tiene IP fija; la seguridad la da la contraseña del usuario.
4. *Connect → Drivers* → copia la cadena `mongodb+srv://...`, cambiando `<password>` por tu contraseña.

## 3. Probar en tu computador
```bash
npm install
cp .env.example .env        # y pega tu MONGODB_URI y un IP_HASH_SALT largo y aleatorio
npm run seed                # carga el contenido en MongoDB (se puede repetir sin problema)
npm run smoke               # prueba REAL contra tu Atlas: debe decir "Todo correcto."
npm run build && npm start  # sitio + API en http://localhost:3000
```
Sin cuenta de Atlas también puedes ver el sitio con una base simulada: `npm run build && USE_FAKE_DB=1 npm start`.

## 4. Desplegar en Vercel
1. En vercel.com entra con GitHub → **Add New → Project** → elige el repositorio. Vercel detecta Vite.
2. En *Environment Variables* agrega `MONGODB_URI`, `MONGODB_DB` (`portafolio`) e `IP_HASH_SALT`.
3. **Deploy.** Tu sitio queda en `https://TU-PROYECTO.vercel.app`.
4. Verifica el sitio desplegado: `npm run smoke -- https://TU-PROYECTO.vercel.app`

## 5. Leer los mensajes de contacto
```bash
npm run messages
```
(o en Atlas → *Browse Collections* → `portafolio` → `contact_messages`).

## Qué se verifica automáticamente
- `npm test`: 32 pruebas de la API (validación, inyecciones tipo `{"$ne":null}`, límite de 3 mensajes por hora por IP, honeypot anti-bots, base caída, 20 visitas concurrentes).
- `npm run test:e2e`: 18 pruebas en navegador real (ES/EN, contenido idéntico al portafolio anterior, formulario, contador, móvil 390 px, modo oscuro, teclado, API caída). Requiere Playwright.
- `npm run verify`: compila y repite todo 5 veces seguidas.
- `npm run smoke`: la única prueba contra **MongoDB real** (las anteriores usan una base simulada en memoria).

## Privacidad
No se guarda la IP: solo un hash con sal (`IP_HASH_SALT`) para limitar envíos. El contador no guarda datos personales.

## Editar el contenido
Cambia `data/content.js` y ejecuta `npm run seed`, o edita el documento `content` directamente en Atlas. No hace falta volver a desplegar.
