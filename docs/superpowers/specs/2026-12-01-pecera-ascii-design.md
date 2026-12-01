# Pecera ASCII — Documento de diseño

Fecha: 2026-12-01
Estado: aprobado en brainstorming, pendiente de revisión escrita

## 1. Visión

Una pecera hecha únicamente con caracteres ASCII que funciona en el navegador
como un ecosistema vivo. Varias especies de peces, cada una con su color y
comportamiento, nacen, crecen, envejecen y se reproducen. La decoración tiene
función (escondites, refugios, hogar). El usuario les da de comer una vez al día
para que crezcan. La pecera sigue "viviendo" mientras la app está cerrada.

Cada persona tiene su propia pecera, guardada en su navegador. La app se
despliega como sitio estático en Vercel para que cualquiera pueda abrirla.

### Decisiones tomadas

| Tema | Decisión |
|---|---|
| Plataforma | Navegador |
| Propiedad del estado | Personal y local (`localStorage`) + exportar/importar JSON |
| Ritmo de vida | Medio: especies pequeñas 2–4 semanas reales, grandes 1–2 meses |
| Sin comida | No mueren. Se pausa el crecimiento; consecuencias suaves (no crían, suciedad). Racha de cuidados premiada |
| Depredación | Suave: un depredador persigue alevines/juveniles; nadie muere por él |
| Stack | Vite + TypeScript, render en `<canvas>` como rejilla de caracteres |
| Despliegue | Vercel, sitio estático, despliegue automático desde GitHub |

### Fuera de alcance (v1)

Sonido, pecera compartida entre usuarios, más especies que las del catálogo,
logros, interacción táctil completa en móvil (se verá en móvil, pero la
interacción está pensada para ratón y teclado).

## 2. Arquitectura

Principio central: **la simulación no sabe nada del render**. El módulo `sim`
es TypeScript puro sin acceso a DOM ni a `Date.now()` directo (recibe el tiempo
como parámetro) y sin `Math.random()` directo (recibe un generador con semilla).

```
src/
  sim/
    world.ts       estado completo: peces, huevos, decoración, comida, suciedad, racha, reloj, registro
    fish.ts        tipo Fish y utilidades (etapa según edad, tamaño, etc.)
    species.ts     catálogo de especies (datos declarativos)
    genetics.ts    herencia y mutación de genes
    behavior.ts    máquina de estados por pez (huir, dormir, comer, socializar, deambular)
    predator.ts    lógica del depredador
    lifecycle.ts   hambre, crecimiento, envejecimiento, puesta, eclosión, relevo, suciedad
    feeding.ts     regla de 1 toma por día natural, racha
    catchup.ts     avance en pasos grandes por el tiempo con la app cerrada
    rng.ts         generador pseudoaleatorio con semilla serializable
    names.ts       generador de nombres
  render/
    grid.ts        rejilla de caracteres + color (y brillo) por celda
    sprites.ts     arte ASCII de especies/etapas/direcciones y decoración
    painter.ts     pinta la rejilla en <canvas>; paleta día/noche; tinte de suciedad
  ui/
    controls.ts    botones (comer, limpiar, luz, exportar, importar)
    fishCard.ts    ficha del pez seleccionado, renombrar
    journal.ts     registro de eventos
    welcome.ts     resumen "mientras no estabas" y bienvenida inicial
    input.ts       clic, arrastre de decoración, golpe al cristal
  storage/
    save.ts        guardar/cargar localStorage, versión de formato, migraciones
    io.ts          exportar/importar archivo JSON, validación
    tabLock.ts     una sola pestaña activa simulando
  main.ts          arranque y bucle principal
```

### Flujo de arranque

1. `storage` carga el mundo (o crea uno inicial si no existe).
2. `tabLock` comprueba que sea la única pestaña activa; si no, muestra aviso y no simula.
3. `catchup` avanza el mundo desde `lastSimulatedAt` hasta ahora y devuelve un resumen.
4. `welcome` muestra el resumen.
5. Arranca el bucle (~30 fps): `sim.tick(dt, now)` → `render` → `ui`.
6. Guardado cada 10 s, tras dar de comer/limpiar y en `visibilitychange`/`pagehide`.

### Dos relojes

- **Reloj de vida** (hora real, ms epoch): edad, hambre, suciedad, puestas, eclosiones.
  Avanza también con la app cerrada vía `catchup`.
- **Reloj de animación** (`dt` entre fotogramas): posición, velocidad, persecuciones,
  comida cayendo, burbujas. Solo con la pestaña visible. Con la pestaña oculta el
  bucle se detiene; al volver se ejecuta `catchup` por el intervalo oculto.

### Catch-up

- Pasos de 5 minutos de tiempo de vida aplicando solo `lifecycle` (sin movimiento).
- Tope de 60 días; el exceso se descarta.
- Si `now < lastSimulatedAt` (reloj atrasado), no se simula y se actualiza la marca.
- Las posiciones tras el catch-up se recolocan de forma plausible (crías junto a sus
  huevos/escondites, de noche en refugios).
- Produce un resumen: nacimientos, despedidas, mutaciones, cambio de suciedad.

## 3. Especies y comportamiento

### Catálogo

| Especie | Sprite (→) | Color | Vida | Zona | Puesta | Comportamiento |
|---|---|---|---|---|---|---|
| Guppy | `><>` | muy variable por genes | ~3 sem | media-alta | 2–4 | rápido, en grupo, primero en la comida |
| Pez payaso | `><(((°>` | naranja/blanco | ~5 sem | junto a su anémona | 1–3 | sale a comer y vuelve a la anémona |
| Pez ángel | `>{\|°>` | azul/amarillo | ~7 sem | media | 1–2 | lento, trayectorias amplias |
| Pez globo | `<°))><`, inflado `(°O°)` | amarillo | ~6 sem | media-baja | 1–2 | lento; se infla al asustarse |
| Gamba | `,;\` | rojo | ~4 sem | fondo | 2–3 | camina por el fondo; come restos y algas |
| Caracol | `@_` | marrón | ~6 sem | fondo y cristal | 1–2 | muy lento; limpia algas del cristal |
| Pez espada | `>=====-<°>` | gris | ~8 sem | toda | no cría | depredador, siempre 1 |

Los sprites se reflejan para nadar a la izquierda. El arte final se ajusta en
implementación; el catálogo es declarativo (`species.ts`) para añadir especies sin
tocar la lógica.

### Etapas

Huevo → alevín → juvenil → adulto → anciano. Proporciones de la vida total
(aprox.): alevín 15%, juvenil 20%, adulto 50%, anciano 15%. Huevos eclosionan en
1–2 días y no cuentan para la vida.

- **Huevo**: `.` pegado a algas o rocas.
- **Alevín**: sprite reducido (p. ej. `>`), presa del depredador.
- **Juvenil**: sprite intermedio, todavía presa.
- **Adulto**: único estado que puede criar.
- **Anciano**: colores atenuados, más lento. Al final de la vida sube flotando y
  desaparece con una entrada en el registro ("despedida"). No es una muerte por
  descuido: es el cierre natural del ciclo.

### Máquina de estados (prioridad de mayor a menor)

1. **Huir**: depredador persiguiéndome (si soy presa) o golpe al cristal →
   ir al escondite libre más cercano.
2. **Dormir**: noche y luz apagada → ir al refugio, movimiento mínimo, `z` ocasional.
3. **Comer**: hay comida en mi zona y hambre > 20 → ir a la escama más cercana.
4. **Socializar**: guppys se agrupan (cohesión simple); payaso vuelve a su anémona.
5. **Deambular**: puntos aleatorios dentro de su zona con pausas.

Modificadores: hambre ≥ 80 reduce velocidad; anciano reduce velocidad; rasgo
modifica probabilidades (ver abajo).

### Rasgos individuales

Uno por pez, heredado de un progenitor con 20% de azar:

- **Tímido**: umbral de huida más bajo, más tiempo escondido.
- **Glotón**: más velocidad hacia la comida, crecimiento +10% con hambre baja.
- **Curioso**: puede salir de su zona.
- **Perezoso**: pausas más largas al deambular.

### Identidad

Nombre generado (sílabas suaves: "Burbu", "Coral", "Nilo"…), renombrable.
Ficha: nombre, especie, edad, etapa, rasgo, padres, marca de raro `✦`.

### Población

- Límite de 28 peces (sin contar huevos ni el depredador).
- La probabilidad de puesta escala hacia 0 al acercarse al límite.
- Si una especie (excepto el depredador) queda sin adultos ni juveniles ni huevos,
  llega un ejemplar "de la tienda" (adulto joven) tras un tiempo. Lo mismo para el
  depredador cuando el anterior se despide.

## 4. Comida, hambre, suciedad y genética

### Comida

- 1 toma por **día natural local** (se reinicia a las 00:00). Botón "Dar de comer"
  o clic en la superficie para elegir dónde cae. Tras usarla, cuenta atrás.
- Caen 20–30 escamas (`°` `·` `*`) con oscilación. Cada especie las busca en su zona.
- Restos que tocan el fondo permanecen y suman suciedad hasta que la gamba se los come.
- Durante el catch-up no hay comida (solo se da con la app abierta).

### Hambre (0 saciado – 100 hambriento)

Sube linealmente de 0 a 100 en ~36 h. Cada escama comida la reduce según el
tamaño del pez (alevín más, adulto grande menos).

| Hambre | Efecto |
|---|---|
| 0–50 | crecimiento normal, puede criar |
| 50–80 | crecimiento a la mitad, no cría |
| 80–100 | pausa: no crece ni envejece, colores apagados, nada lento |

Nunca causa muerte.

### Suciedad (0–100)

- Sube con el tiempo (base), con restos de comida en el fondo y con la población.
- Visual: algas `~` `%` `"` en cristal y fondo según nivel; tinte verde del agua.
- Gambas y caracoles la reducen continuamente (proporcional a su número).
- Suciedad > 60: probabilidad de puesta reducida; > 85: sin puestas.
- Botón "Limpiar": 1 vez por día natural, reduce 50 puntos.

### Racha de cuidados

- +1 por cada día natural con toma. Si un día no hay toma, la racha baja a la mitad
  (redondeo abajo), no a 0.
- Racha ≥ 3: +25% probabilidad de puesta. Racha ≥ 7: probabilidad de mutación ×2.
- Visible en la UI como `♥ N`.

### Genética

Genes: `hue` (tono principal), `hue2` (secundario), `pattern` (liso | rayas |
manchas), `trait`, `rare` (ninguno | albino | dorado | fuera de rango).

- Herencia: `hue` y `hue2` = media circular de los padres + desplazamiento aleatorio
  pequeño, acotado al rango de su especie. `pattern` de uno de los padres (10% azar).
- Especies de color fijo (payaso, ángel, globo, gamba, caracol, espada) tienen
  rangos estrechos de tono; el guppy tiene rango completo.
- Mutación rara: 3% base (6% con racha ≥ 7). Los raros muestran `✦` en la ficha y
  un brillo suave en el canvas; el rasgo "raro" se hereda con baja probabilidad (15%).

### Reproducción

Por cada especie, una vez por día de vida simulado se evalúa la puesta si hay
≥ 2 adultos con hambre < 50: probabilidad base 40% × factor población × factor
suciedad × bonus racha. Los padres son dos adultos elegibles al azar. Huevos
(número según especie) junto a algas o rocas; eclosionan en 1–2 días.

## 5. Decoración, depredador, día/noche e interacciones

### Pecera

Rejilla lógica de 120×40 caracteres escalada para llenar la ventana manteniendo
proporción. Marco de cristal ASCII, superficie animada `~≈~`, fondo de arena
`.,:;` con piedrecitas.

### Decoración

| Pieza | Aspecto | Función | Capacidad escondite |
|---|---|---|---|
| Algas | `)` `(` oscilantes | escondite; soporte de huevos | 3 |
| Cueva/castillo | `/‾‾\` con entrada `[ ]` | refugio nocturno principal | 8 |
| Anémona | `\|/` rosa/morado ondulante | hogar del payaso; el espada no entra | 3 (solo payasos) |
| Cofre | `[=$=]` | se abre periódicamente y suelta burbujas `o O °` | — |
| Rocas | `▄▟▙` grises | territorio; soporte de huevos | 2 |

- La decoración se puede arrastrar horizontalmente por el fondo. Las posiciones se
  guardan. Los peces reajustan sus destinos.
- Escondite lleno → el pez busca el siguiente más cercano.

### Depredador

- Patrulla lento. Con período aleatorio (minutos), elige un alevín/juvenil visible
  (no escondido) y lo persigue a velocidad alta durante un tiempo máximo.
- La presa entra en "Huir". Si llega a un escondite, el depredador ronda y abandona.
- Si la alcanza: la presa sale disparada, queda asustada y escondida un rato.
  Entrada en el registro ("X se salvó por poco"). **Nunca se elimina un pez.**
- Tras una caza descansa. De noche duerme y no caza.

### Día / noche

- Hora local real. Amanecer 7:00–8:00 y atardecer 21:00–22:00 con transición
  gradual de paleta. Noche 22:00–7:00: agua oscura con foco tenue, peces en refugio.
- Interruptor de luz de la pecera: con luz encendida de noche, los peces se
  comportan como de día.

### Interacciones

- **Clic en pez**: ficha; renombrar.
- **Clic en superficie**: soltar comida (si queda la toma del día).
- **Golpe al cristal**: doble clic en el borde o tecla `G` → todos huyen unos
  segundos, el globo se infla.
- **Arrastrar decoración**.
- **Registro**: últimos ~50 eventos (nacimientos, despedidas, mutaciones, sustos,
  llegadas de la tienda).
- **Bienvenida**: resumen del catch-up al abrir; en la primera visita, explicación
  breve de los controles.

## 6. Guardado, despliegue y pruebas

### Guardado

- JSON en `localStorage` bajo una única clave, con `formatVersion`. Migraciones
  secuenciales al cargar versiones antiguas.
- Se guarda: estado completo del mundo, semilla/estado del RNG, `lastSimulatedAt`,
  última toma, última limpieza, racha, luz, registro.
- Guardado cada 10 s, tras comer/limpiar, en `visibilitychange` (oculto) y `pagehide`.
- **Exportar**: descarga `mi-pecera-AAAA-MM-DD.json`. **Importar**: valida esquema
  y versión, pide confirmación antes de reemplazar.
- **Corrupto o ilegible**: aviso, opción de descargar el contenido dañado, se crea
  una pecera nueva. Nunca se sobrescribe en silencio.
- **Primera visita**: 2 adultos por especie (1 depredador), decoración por defecto,
  bienvenida.
- **Varias pestañas**: bloqueo vía `BroadcastChannel` + marca con latido en
  `localStorage`; solo la pestaña con el bloqueo simula y guarda; las demás muestran aviso.

### Despliegue

Repositorio en GitHub conectado a Vercel como proyecto Vite (`npm run build`,
salida `dist/`). Push a `main` despliega producción; ramas generan vistas previas.

### Pruebas (Vitest)

Centradas en `sim` y `storage`, con RNG de semilla fija y tiempo inyectado:

- Ciclo de vida: etapas en tiempos esperados; hambre ≥ 80 pausa crecimiento y edad.
- Comida: 1 toma por día natural; reinicio a medianoche; racha sube y se reduce a la mitad.
- Catch-up: simular N días de golpe ≈ simular por tramos; tope de 60 días; reloj atrasado.
- Genética: herencia dentro de rangos de especie; frecuencia de mutación ≈ esperada.
- Población: nunca supera el límite; ninguna especie se extingue (llegadas de la tienda).
- Depredador: nunca reduce el número de peces.
- Guardado: ida y vuelta idéntica; migración de versión; JSON corrupto rechazado.

Render y UI se verifican manualmente en el navegador.
