# Pecera ASCII v2 — Documento de diseño

Fecha: 2026-12-01
Estado: aprobado en brainstorming, pendiente de revisión escrita
Base: v1 (`docs/superpowers/specs/2026-12-01-pecera-ascii-design.md`), rama `feat/pecera-ascii`

## 1. Objetivo

La pecera ocupa toda la ventana y gana espacio, decoración y vida vegetal:

- El mundo se adapta al tamaño de la ventana (columnas y filas variables).
- Desaparece el panel lateral. El diario pasa a un panel desplegable desde la barra superior y la ficha del pez a una tarjeta flotante.
- Construcciones detalladas: castillo, barco hundido, arco de roca con piedras, buzo y cofre.
- Plantas generadas por código, de cuatro especies y distintos tamaños, que crecen, se reproducen y forman parte del ecosistema.

### Decisiones tomadas

| Tema | Decisión |
|---|---|
| Pantalla completa | El mundo se adapta a la ventana (opción A) + botón de pantalla completa del navegador |
| Diario | Panel desplegable semitransparente bajo la barra, con contador de no leídos |
| Ficha del pez | Tarjeta flotante que sigue al pez |
| Construcciones | Castillo, barco hundido, arco de roca + piedras, buzo + cofre |
| Plantas | Procedurales, 4 especies, crecen, brotan y absorben suciedad |
| Librerías ASCII | Ninguna: generación procedural propia y arte hecho a mano |

### Fuera de alcance

Tienda para añadir o quitar decoración, muerte de plantas, sonido.

## 2. Mundo de tamaño variable

### Medidas

- `World` gana `width` y `height` (en caracteres).
- Tamaño a partir de la ventana: celda de letra fija (fuente de 14 px → celda ≈ 8,4 × 16,8 px). `cols = floor(innerWidth / cellW)`, `rows = floor(innerHeight / cellH)`, acotado a 80–240 columnas y 30–70 filas.
- Geometría derivada del mundo (sustituye a las constantes fijas):
  - `surfaceY = 3` (las filas 0–2 quedan bajo la barra superior; la fila 2 es la superficie ondulada)
  - `floorY(world) = height - 5`
  - `waterLeft = 1`, `waterRight(world) = width - 2`
- Toda función de `src/sim` que hoy usa `GRID_W`, `GRID_H`, `FLOOR_Y` o `WATER_RIGHT` recibe el mundo (o sus medidas) y las lee de ahí.

### Población

- `popLimit(world) = round(28 × waterArea(world) / waterArea(120×40))`, con `waterArea = (width − 2) × (floorY − surfaceY + 1)`. Para 120×40 da 28.
- Sustituye a la constante `POP_LIMIT` en cría, llegadas de la tienda e interfaz.

### Reescalado

`resizeWorld(world, width, height)` se ejecuta al cargar y al cambiar el tamaño de la ventana (con espera de 250 ms):

- Las coordenadas x de peces, decoración, plantas, huevos, comida y burbujas se escalan en proporción al ancho de agua.
- Las y de los objetos apoyados en el fondo (decoración, plantas, huevos, comida posada) se fijan al nuevo fondo. Las y de los peces y de la comida que cae se escalan en proporción a la altura de agua.
- Después se ajusta todo para que ningún sprite ni dibujo se salga del agua.
- Si la pecera crece, el distribuidor no añade construcciones nuevas; las plantas rellenarán el espacio brotando. Si encoge y dos piezas se solapan, se acepta el solape visual.

## 3. Barra superior, diario y ficha flotante

### Disposición

- El canvas ocupa toda la ventana (`100vw × 100vh`, sin scroll).
- Barra superior fija y semitransparente sobre el agua, con `backdrop-filter: blur`.
- Contenido: `~ pecera ~` · Dar de comer / cuenta atrás · Limpiar · Luz nocturna · Diario (N) · menú `⋯` · estado (`♥ N · Peces X/Y · Suciedad Z%`).
- Menú `⋯`: Exportar, Importar, Pantalla completa (Fullscreen API), Ayuda (abre el diálogo con los controles).
- En pantallas estrechas (< 700 px): botones compactos en texto ASCII (`[comer] [limpiar] [luz] [diario] [⋯]`) y el estado en una segunda línea.

### Diario desplegable

- Panel anclado bajo la barra a la derecha: unos 360 px de ancho, como máximo el 60 % del alto, con scroll y semitransparente.
- Se abre y cierra con el botón Diario. También se cierra con Esc o con un clic fuera.
- `World.journalReadAt` (marca de tiempo) se guarda con la pecera. El contador de no leídos son las entradas con `t > journalReadAt`. Al abrir el panel se resaltan esas entradas y se actualiza `journalReadAt`.

### Ficha flotante

- Tarjeta junto al pez seleccionado. Se recoloca en cada actualización de la interfaz (cada 0,5 s) siguiendo su posición en pantalla.
- Elige arriba o abajo y a izquierda o derecha según el hueco disponible y nunca se sale de la ventana.
- Contenido: el de la ficha actual (nombre editable, especie, edad, etapa, rasgo, patrón, hambre, padres, raro).
- Se cierra con ×, con Esc, con un clic en el agua o si el pez se despide.

## 4. Construcciones

### Tipos

`DecorKind` pasa a ser: `castle`, `shipwreck`, `arch`, `stone` (tamaños `s`, `m`, `l`), `diver`, `chest`, `anemone`. Se eliminan `cave`, `plant` y `rock`: las plantas pasan a ser una entidad propia (sección 5).

| Pieza | Tamaño aprox. | Escondites | Capacidad | Otros |
|---|---|---|---|---|
| Castillo | 24×9 | puerta + 2 ventanas | 10 | banderines ondeando; refugio nocturno preferido |
| Barco hundido | 30×8 | bodega + ojos de buey | 8 | inclinado, semienterrado |
| Arco de roca | 20×8 | grietas | 3 | hueco central por el que se ve nadar a los peces |
| Piedra s / m / l | 3×1 / 6×2 / 9×3 | hueco bajo la piedra (m, l) | 0 / 1 / 2 | soporte de huevos |
| Buzo | 9×8 | — | 0 | suelta columnas de burbujas desde la escafandra |
| Cofre | 11×5 | bajo la tapa | 2 | se abre, brilla y suelta burbujas |
| Anémona | 8×3 | entre los tentáculos | 3 (solo pez payaso) | igual que en v1 |

### Arte

- Dibujado a mano, varias filas. Se amplía el conjunto de símbolos permitidos con bordes de caja (`│ ─ ┌ ┐ └ ┘ ┴ ┬ ╲ ╱`) y sombreado (`░ ▒ ▓ █ ▄ ▀`).
- Los espacios son transparentes. Los peces escondidos se dibujan antes que la construcción, así que se ven por puertas y huecos.
- Animación ligera: banderines del castillo, tapa del cofre, burbujas del buzo.
- Cada dibujo declara sus medidas y sus **puntos de escondite** (coordenadas relativas), que deben caer dentro del dibujo.
- Colores: castillo gris piedra, barco madera marrón con óxido, arco arenisca, buzo cobre, cofre madera con `$` dorado brillante.
- Musgo por suciedad: con suciedad > 40, las filas inferiores de las construcciones se tiñen de verde de forma proporcional.

### Distribuidor

`layoutDecor(width, height, rng)` coloca las piezas sin solapes, dentro del agua y dejando huecos para plantas:

- Presupuesto: las construcciones, contando el hueco de 2 columnas de cada una, ocupan como mucho el 65 % del ancho del agua (`waterRight − WATER_LEFT + 1`); el resto queda para plantas.
- Siempre: castillo, barco, anémona (el núcleo entra aunque supere el presupuesto en peceras estrechas).
- Después, por orden de prioridad y solo si caben en el presupuesto: buzo y cofre (juntos), arco y piedras (entre 3 y `floor(width / 25)` + 2 intentos, de tamaños variados).
- Orden de descarte: primero el arco, luego buzo y cofre, luego las piedras. Ya no hay umbrales fijos de ancho.

### Arrastre

Toda construcción y planta se puede arrastrar por el fondo. Los huevos apoyados en la pieza se mueven con ella, y los peces escondidos en ella salen (como en v1).

## 5. Plantas vivas

### Entidad

```
Plant { id, kind: 'kelp' | 'fern' | 'broadleaf' | 'moss', x, seed, growth (0..1), maxHeight, maxWidth }
```

| Especie | maxHeight | maxWidth | Días hasta adulta | Color |
|---|---|---|---|---|
| Alga larga (`kelp`) | 10–22 | 3–5 | 10 | verde oliva |
| Helecho (`fern`) | 6–14 | 5–9 | 12 | verde vivo |
| Hoja ancha (`broadleaf`) | 4–9 | 5–9 | 14 | verde oscuro |
| Musgo (`moss`) | 1–2 | 5–15 | 7 | verde amarillento |

### Generación

- `plantLines(plant, animTime)` es determinista para la misma semilla, crecimiento y tiempo. Devuelve líneas cuyo ancho ≤ `maxWidth` y alto = `max(1, round(growth × maxHeight))`.
- Alga larga: uno o dos tallos (`(` `)`) que serpentean con la corriente, con hojitas `~` según la semilla.
- Helecho: tallo `│`, ramas alternas `/` `\` y foliolos `'` `,`. Las ramas son más largas abajo que arriba.
- Hoja ancha: hojas en abanico desde la base (`(___)`, `/ \`), que se abren a lo ancho al crecer.
- Musgo: alfombra de `" ; , ' .` con relieve según la semilla.
- La planta joven es de un verde más claro. Con suciedad > 60, las hojas amarillean un poco.

### Crecimiento (reloj de vida, también durante el catch-up)

- `growth += dtDías / díasHastaAdulta × factorLimpieza × factorLuz`, con tope en 1.
- `factorLimpieza`: suciedad < 30 → 1,2; 30–60 → 1; > 60 → 0,5.
- `factorLuz`: de noche con la luz apagada → 0,3; en otro caso → 1.
- Absorción: cada planta con `growth ≥ 0,5` resta 0,4 de suciedad al día (el musgo, 0,2).

### Brotes

- Una vez por día de vida simulado y por planta con `growth ≥ 0,8`: 10 % de probabilidad de brotar.
- El brote es de la misma especie, nace a ±8 columnas en un hueco libre del fondo (sin construcción ni planta encima), con `growth = 0,05` y semilla nueva.
- Límite de plantas: `floor(width / 6)`.
- Se registra en el diario: «Brotó un helecho junto al castillo». La referencia es la construcción más cercana, o «en el fondo» si no hay ninguna.
- Las plantas no mueren.

### Ecosistema

- Escondites: alga, helecho y hoja ancha, con capacidad `floor(alturaActual / 4)`. El musgo no esconde. El punto de escondite está en el centro de la planta, a media altura.
- Los huevos se anclan a plantas (no musgo) y piedras m/l.
- Por la noche, los peces van primero al castillo (el payaso a su anémona) y, si está lleno, a la planta libre más cercana.

### Pecera inicial

`layoutPlants(world, rng)`: entre 8 y `floor(width / 8)` plantas en los huecos que deja el distribuidor, con especies mezcladas y crecimiento aleatorio entre 0,2 y 1.

## 6. Guardado y migración

- `FORMAT_VERSION = 2`.
- Migración v1 → v2:
  - Añade `width = 120`, `height = 40`, `plants = []`, `journalReadAt = 0`.
  - Sustituye `decor` por `layoutDecor(120, 40, rng)`, conservando la posición de la anémona si existía.
  - Genera las plantas con `layoutPlants`.
  - Recoloca los huevos sobre plantas o piedras nuevas.
  - Conserva peces, racha, suciedad, diario, `lastFedDay`, `lastCleanedDay`, luz y RNG.
  - Tras cargar, `resizeWorld` lo adapta a la ventana.
- La validación acepta los nuevos `DecorKind` y valida `plants` (tipo, `x`, `growth`, `maxHeight`, `maxWidth` numéricos y especie conocida).
- Importar un archivo v1 pasa por la misma migración.

## 7. Pruebas

Vitest, con semilla fija:

- Geometría para 80×30, 120×40 y 240×70: fondo, límites del agua y zonas de especie.
- `resizeWorld`: nada queda fuera del agua y el orden horizontal relativo se conserva.
- `popLimit`: 28 para 120×40; crece con el área. La cría nunca supera el límite.
- Plantas:
  - determinismo;
  - medidas ≤ las declaradas en todas las etapas;
  - crecimiento más rápido con el agua limpia y más lento de noche;
  - los brotes respetan el límite y el hueco libre;
  - la absorción de suciedad;
  - la capacidad de escondite según la altura.
- Construcciones: las medidas del dibujo coinciden con las declaradas y los escondites quedan dentro del dibujo.
- `layoutDecor`: sin solapes y dentro del agua para anchos de 80 a 240.
- Migración: un guardado v1 real queda válido y conserva peces, racha y diario.
- Diario: contador de no leídos.
- Las 104 pruebas existentes siguen pasando, adaptadas a la geometría variable.
- Revisión manual en el navegador: 1920×1080, 1366×768, 390×844, cambio de tamaño en caliente, pantalla completa, diario, ficha flotante y noche.
