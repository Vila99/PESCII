# Pecera ASCII

Una pecera hecha solo con caracteres que funciona como un ecosistema vivo: los peces nacen,
crecen, crían y envejecen aunque cierres la pestaña. Dales de comer una vez al día.

Cada persona tiene su propia pecera, guardada en su navegador. Usa **Exportar** en el menú
⋯ para hacer una copia de seguridad.

## Qué hay en la pecera

- **Pantalla completa.** La pecera ocupa toda la ventana y se adapta a su tamaño: en una
  ventana grande hay más columnas y más sitio para decoración y plantas. Al cambiar el
  tamaño de la ventana, el mundo se reescala solo. Si encoges la ventana puede haber más
  peces que el nuevo límite: se quedan todos, no se retira ninguno.
- **Construcciones.** Castillo, barco hundido, arco de roca con piedras, buzo y cofre. Las
  piezas grandes aparecen cuando la ventana es lo bastante ancha. Los peces pueden esconderse
  en ellas, y puedes arrastrarlas por el fondo (las plantas también se pueden arrastrar).
- **Plantas vivas.** Alga larga, helecho, hoja ancha y musgo. Crecen con el tiempo, brotan
  nuevas plantas de la misma especie cerca de las existentes y absorben suciedad del agua.
  Las plantas altas también sirven de escondite.
- **Barra superior.** Muestra el título, los botones de **Dar de comer** y **Limpiar**, la
  **luz nocturna**, el **Diario** con un contador de entradas no leídas y el menú **⋯**.
  En pantallas estrechas los botones pasan a versión corta en texto.
  - El menú **⋯** tiene **Exportar**, **Importar**, **Pantalla completa** y **Ayuda**.
- **Diario.** Se despliega bajo la barra, a la derecha. Se cierra con Esc o con un clic fuera.
- **Ficha del pez.** Al seleccionar un pez aparece una tarjeta flotante junto a él, que lo
  sigue mientras se mueve. Se cierra con ×, con Esc o con un clic en el agua.
- **Guardados anteriores.** Si tenías una pecera de la versión anterior, se migra sola al
  cargarla: conserva peces, racha, suciedad, diario y luz, y se le añaden las construcciones
  y las plantas. También se migran los archivos exportados de la versión anterior al
  importarlos.

## Desarrollo

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # tests de la simulación
npm run build    # genera dist/
```

## Despliegue

El proyecto es un sitio estático de Vite. En Vercel: *Add New → Project*, importar el
repositorio de GitHub y aceptar la configuración detectada (`vercel.json`). Cada push a
`main` publica producción y cada rama genera una vista previa.

## Estructura

- `src/sim`: simulación pura (sin DOM, tiempo y azar inyectados), incluidas construcciones,
  plantas y reescalado del mundo.
- `src/render`: compone el mundo en una rejilla de caracteres y la pinta en canvas.
- `src/storage`: guardado versionado en `localStorage`, migraciones, exportar/importar,
  bloqueo de pestaña.
- `src/ui`: barra superior, menú, diario, ficha del pez y diálogos.
- Diseño de la versión 1: `docs/superpowers/specs/2026-12-01-pecera-ascii-design.md`.
- Diseño de la versión 2: `docs/superpowers/specs/2026-12-01-pecera-v2-design.md`.
