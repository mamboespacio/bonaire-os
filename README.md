# BONAIRE / Web pública + OS v0.2
Un único proyecto Next.js. Landing pública y brochure originales, más la app interna mobile-first. No hay Supabase, Firebase ni base externa. Google Drive y Sheets son el almacenamiento.

## Ejecutar en la Mac
1. Node.js 22 recomendado. En Terminal, desde esta carpeta: `npm install`.
2. `cp .env.example .env.local` (si no existe). Completá las variables. No subir credenciales a Git.
3. `npm run dev`.
4. Abrí `http://localhost:3000` para la web pública y `http://localhost:3000/os` para el OS. La web pública funciona sin credenciales de Google.

## Rutas
- `/`: landing original del ZIP.
- `/brochure`: brochure público original del ZIP.
- `/eventos/pde`, `/eventos/bsas`, `/eventos/mvd`: páginas de archivo.
- `/os`, `/os/events`, `/os/events/new`, `/os/beverages`: acceso privado con Google. Las páginas operativas verifican la sesión y la lista de emails del lado servidor, y la API de Drive hace su propia verificación.
- `/os/events/[id]/brochure`: editor privado del brochure de un evento.
- `/api/auth/*`: NextAuth.
- `/api/bonaire`: integración Drive + Sheets, privada.

## Google Cloud (ya habilitaste las APIs de Drive y Sheets)
En Google Auth Platform, configurar audiencia (Internal solo si todos son miembros de una organización Workspace compatible; en otro caso External / Testing y agregar usuarios de prueba). Crear OAuth client Web application. Origen `http://localhost:3000`. Redirect URI EXACTA `http://localhost:3000/api/auth/callback/google` (no cambia por mover el OS a `/os`). Generar secreto con `openssl rand -base64 32` y pegar en `NEXTAUTH_SECRET`. Completar `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `ALLOWED_EMAILS` con emails separados por comas, y `NEXTAUTH_URL=http://localhost:3000`. El alcance de Drive es amplio porque la app necesita acceder a carpetas y planillas preexistentes; en modo de prueba externo las autorizaciones pueden vencer a los siete días. Los permisos reales de Drive también deben estar concedidos a cada usuario autorizado. No hace falta una cuenta compartida.

## Probar antes de operar
- Configurar `BONAIRE_FOLDER_ID` primero con una carpeta de prueba que controles (la variable del ejemplo apunta a la carpeta real). `BEVERAGE_SHEET_ID` apunta al histórico existente; requiere acceso de lectura. El login no modifica Drive.
- Creá un evento desde `/os` y verificá que aparezca su carpeta en Drive. Las planillas existentes siguen en **Documentos operativos**. La generación automática de planillas queda pausada.
- Beverage Intelligence lee el comparativo y ediciones de la planilla central. La calculadora usa unidades de presentación y asistencia histórica; requiere validar las diferencias de cierre y tamaño de envase antes de comprar. Los ajustes de cálculo no se guardan. La sincronización automática entre todos los archivos históricos y el maestro sigue pendiente.
- En un evento, elegí **Editar brochure**, completá su presentación y guardala en Drive. **Abrir versión** muestra el index con los datos guardados del evento. Con **Exportar PDF**, elegí **Guardar como PDF** en el menú de impresión. Revisá el archivo antes de compartirlo. El brochure general sigue en `/brochure`.

## Diseño público
Los cinco HTML originales se mantienen en `site/`, servidos por Route Handlers de Next.js con el documento HTML completo para conservar CSS, menú, traducciones, animaciones y estructura, sin iframe. Es una integración Next.js, no una reescritura de cada sección a JSX. Las páginas privadas sí son componentes React/TypeScript. Imágenes en `public/`. Se corrigieron rutas, links legacy y títulos de archivo, y se usan las fotos de archivo incluidas en la landing. En el ZIP faltaban ocho logos (se muestra el nombre en texto) y dos videos (se mantiene el poster sin controles). Los textos de agenda, marcas y métricas de origen se conservaron; verificar vigencia antes de publicar. Fuentes Google Fonts y algunas imágenes Unsplash se cargan externamente según el diseño original.

## Validación de esta entrega
Se verificó la sintaxis de JavaScript de los cinco HTML y las referencias a imágenes locales. La instalación de dependencias no pudo completarse en el entorno de preparación por falta de acceso a npm; el build completo y el login/Drive reales todavía deben probarse localmente.

## Publicar
`npm run build` y `npm start` para verificar producción local. En hosting compatible con Next.js, agregar las variables de entorno del servidor y configurar NEXTAUTH_URL con el dominio definitivo, por ejemplo `https://bonaire.example`. Agregar también su callback `/api/auth/callback/google` en Google Cloud. El hosting está pendiente; no usar exportación estática porque OAuth y Google API necesitan servidor. No expongas secretos ni información privada en las páginas públicas.
