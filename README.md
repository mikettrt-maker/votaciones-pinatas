# 🪅 Gran Concurso y Votación de Piñatas

Página web festiva, moderna y responsiva diseñada para realizar una votación abierta entre **4 piñatas**. Preparada para ser desplegada en **GitHub Pages**.

---

## 🚀 Características
- **4 Tarjetas interactivas** con título, autor, descripción, foto y barra de porcentaje.
- **Votación libre**: Los usuarios pueden votar haciendo clic en el botón de su piñata favorita.
- **Efectos visuales festivos**: Explosión de confeti multicolor animado y efectos de pulso al emitir un voto.
- **Ampliación de fotografías**: Clic en cualquier fotografía para verla en pantalla completa con sus detalles.
- **Podio y Clasificación en Tiempo Real**: Lista ordenada del 1° al 4° lugar con insignia de líder 👑.
- **Panel Administrativo**:
  - Descarga de resultados en formato CSV (compatible con Excel).
  - Botón de reinicio de conteo protegido con PIN (`1234`).
- **Diseño 100% responsivo**: Se adapta a teléfonos móviles, tabletas y computadoras.

---

## 📸 Cómo colocar tus 4 Fotografías Reales

1. Guarda tus 4 fotografías dentro de la carpeta `img/`. Por ejemplo con nombres:
   - `pinata1.jpg`
   - `pinata2.jpg`
   - `pinata3.jpg`
   - `pinata4.jpg`
2. Abre el archivo `app.js` y en la sección `PINATAS_DATA` actualiza las rutas y datos de cada piñata:
   ```javascript
   const PINATAS_DATA = [
     {
       id: 1,
       title: "Nombre de la Piñata 1",
       author: "Grupo 1° A / Creador",
       description: "Breve descripción de los materiales o técnica...",
       image: "img/pinata1.jpg"
     },
     // ... repetir para 2, 3 y 4
   ];
   ```

---

## 🌐 ¿Cómo se guardan los votos?

1. **Modo Local (por defecto)**:
   - Los votos se guardan de forma instantánea en el navegador (`localStorage`). No requiere ninguna configuración externa ni internet.
2. **Modo Multidispositivo en Tiempo Real (Recomendado para votar desde muchos celulares)**:
   - Dado que GitHub Pages aloja sitios estáticos, para que los votos de personas en diferentes celulares se sumen en un mismo contador global, se puede conectar a una base de datos gratuita de **Firebase Realtime Database**.
   - Solo se debe colocar la URL en `app.js`:
     ```javascript
     const CONFIG = {
       FIREBASE_URL: "https://tu-proyecto.firebaseio.com/votos.json",
       ALLOW_MULTIPLE_VOTES: true,
       ADMIN_PIN: "1234"
     };
     ```

---

## 🐙 Despliegue en GitHub Pages

Cuando tengas tu **Token de Acceso Personal de GitHub (Personal Access Token)**, podrás facilitármelo y me encargaré de:
1. Inicializar el repositorio Git local.
2. Crear el repositorio en tu cuenta de GitHub.
3. Subir todos los archivos.
4. Habilitar **GitHub Pages** para que tengas una URL pública lista para compartir (ej. `https://tu-usuario.github.io/votaciones-pinatas/`).
