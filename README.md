# Precios de la Tienda

PWA (instalable en Android desde Chrome, sin Android Studio) para manejar precios,
modo dueño y lista de pendientes en una tienda de barrio, con base de datos
compartida entre todos los celulares (Supabase) y copia local para seguir
funcionando sin internet.

## Estructura

```
index.html              markup de la app
css/styles.css          estilos
js/config.js            URL y anon key de tu proyecto Supabase (edítalo)
js/supabase-client.js   capa de datos: Supabase + cache en localStorage
js/app.js               toda la logica de la interfaz
manifest.json           metadata de la PWA (nombre, icono, colores)
service-worker.js       cache del "app shell" para abrir sin internet
icons/                  iconos de la app
supabase/schema.sql     tablas, seguridad (RLS) y funciones del PIN del dueño
supabase/seed.sql       los 354 artículos reales, listos para cargar una vez
data/items.json         los mismos datos en JSON (respaldo/legible)
```

## 1. Crear el proyecto en Supabase

1. Entra a [supabase.com](https://supabase.com) → crea cuenta gratis (puede ser con GitHub) → **New project**.
2. Cuando esté listo, ve a **SQL Editor** → pega todo el contenido de `supabase/schema.sql` → **Run**.
   Esto crea las tablas `items` y `pendientes`, activa seguridad (RLS) y deja el **PIN de prueba en `1234`**.
3. Pega y corre también `supabase/seed.sql` para cargar los 354 artículos reales (una sola vez).
4. Ve a **Project Settings → API** y copia:
   - **Project URL**
   - **anon public key**

## 2. Configurar la app

Abre `js/config.js` y reemplaza:

```js
window.TIENDA_CONFIG = {
  SUPABASE_URL: "https://TU-PROYECTO.supabase.co",
  SUPABASE_ANON_KEY: "TU-ANON-KEY-AQUI"
};
```

con los valores que copiaste. Estos dos datos **no son secretos** — están diseñados
para ir en el navegador. La protección real del PIN la hace el servidor
(ver `supabase/schema.sql`, funciones `add_item`, `update_item`, `delete_item`, etc.).

## 3. Cambiar el PIN de prueba

Abre la app, entra en "Modo dueño" con `1234`, y toca **Cambiar PIN** para poner el
PIN real que vas a usar en la tienda. Se guarda encriptado (hash) en la base de datos,
nunca en el código.

## 4. Publicar gratis en Netlify

1. Este código ya vive en GitHub como `FranklinSierra/Mi-tienditapp`.
2. Entra a [netlify.com](https://netlify.com) → **Add new site → Import an existing project** → conecta tu GitHub → elige `Mi-tienditapp`.
3. Build command: (vacío) — Publish directory: `.` (raíz). Deploy.
4. Netlify te da una URL tipo `tienda-barrio.netlify.app` con HTTPS automático (necesario para que funcione el service worker).

## 5. Instalar en Android

Abre la URL de Netlify en Chrome (Android) → menú (⋮) → **Instalar app** / **Agregar a pantalla de inicio**.
Queda como un ícono normal, abre a pantalla completa y funciona sin internet para
consultar precios (los cambios de precios sí necesitan conexión).

## Notas

- La lista de "Pendientes" no pide PIN: cualquiera que atienda puede agregar/marcar/borrar.
- Los precios (crear, editar, borrar, importar CSV) sí piden el PIN, verificado del lado del servidor.
- Si varios celulares editan al mismo tiempo, se ven los cambios en vivo (Supabase Realtime).
- Pendiente de resolver: había un artículo duplicado ("Bolsa de basura mediana", $300 y $800)
  en los datos originales — revísalo en `data/items.json` o directamente en la app y corrígelo
  en modo dueño.
