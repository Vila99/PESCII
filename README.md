# Pecera ASCII

Una pecera hecha solo con caracteres que funciona como un ecosistema vivo: los peces nacen,
crecen, crían y envejecen aunque cierres la pestaña. Dales de comer una vez al día.

Cada persona tiene su propia pecera, guardada en su navegador. Usa **Exportar** para hacer
una copia de seguridad.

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

- `src/sim`: simulación pura (sin DOM, tiempo y azar inyectados).
- `src/render`: compone el mundo en una rejilla de 120×40 caracteres y la pinta en canvas.
- `src/storage`: guardado versionado en `localStorage`, exportar/importar, bloqueo de pestaña.
- `src/ui`: botones, ficha del pez, diario y diálogos.
- Diseño: `docs/superpowers/specs/2026-12-01-pecera-ascii-design.md`.
