# Dietfg

App personal de dieta y entrenamiento (antes DIETGAR; incluye lo que tenía Brote). Una sola página (`index.html`), sin servidor ni dependencias.

Web: https://funkshott.github.io/DIETGAR/ (se publica sola al actualizar la rama `main`).

## Secciones
Inicio · Dieta · Entreno · Progreso · Coach. Perfil y ajustes desde el avatar.

## Datos
- Se guardan en el navegador de cada dispositivo (localStorage, clave `dietaGym`, con copia en IndexedDB). No cambiar la clave: se perderían los datos.
- No se sincronizan entre móvil y ordenador. Para pasarlos: **Plan → Copia de seguridad** (descargar y restaurar).
- La búsqueda online y el código de barras usan Open Food Facts.
