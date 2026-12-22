# VanguardBoard · Tablero de ocupación de una cabina de juegos (proyecto VanguardIA)

App web que ayuda al encargado de una cabina de juegos (10 PCs) a ver, a partir de su registro de sesiones de alquiler, cuánto ingresó, qué tan ocupadas estuvieron las PCs y en qué horas conviene lanzar promociones o reforzar la atención.

Proyecto académico del curso **Agentes Inteligentes para la Gestión** (Maestría en IA para la Administración, UNMSM). Autor: Abner Cayao Fernández. **Todos los datos son ficticios.**

## Cómo usarla
1. Abre la app publicada en https://abnercayao.github.io/vanguardboard/ o descarga el repositorio y abre `index.html` en un navegador (no necesita instalar nada).
2. Pulsa **Cargar ejemplo** (o sube tu CSV, o pégalo en el cuadro de texto).
3. Ajusta, si quieres, el número de PCs, el horario y los umbrales de pico y valle.
4. Pulsa **Analizar**. Verás ingresos, horas vendidas, ocupación, ticket promedio, el gráfico de ocupación por hora (rojo = pico, gris = normal, azul = valle), recomendaciones y la tabla por PC.
5. Con **Descargar resumen por hora (CSV)** obtienes la ocupación por hora clasificada.

## Formato del CSV
`fecha,pc,cliente,hora_inicio,hora_fin,tarifa_hora,extras`

- `fecha`: AAAA-MM-DD · `pc`: PC01 a PC10 · horas en HH:MM (fin hasta 24:00) · `tarifa_hora` y `extras` en soles (extras opcional).
- Las filas con errores no se usan y se listan con su motivo.

## Datos de ejemplo
- `sesiones_ejemplo.csv`: 298 sesiones ficticias de 7 días (2–8 nov 2026).
- `sesiones_con_errores.csv`: 8 filas, 6 con errores a propósito.

## Pruebas
`node pruebas.test.js` ejecuta las pruebas: caso normal, datos vacíos o inválidos, y la mejora (clasificación pico/valle y recomendaciones).

## Cómo se construyó
Con un agente de código de IA (Claude Code). Los prompts usados están abajo, en «Prompts usados con el agente de código».

## Estructura
`index.html` (interfaz, estilos, eventos, gráfico y datos de ejemplo embebidos) · `logic.js` (validación y cálculos, sin dependencias) · `sesiones_ejemplo.csv` y `sesiones_con_errores.csv` (datos de ejemplo) · `pruebas.test.js`

## Prompts usados con el agente de código

> Nota: los prompts se escribieron con el nombre de trabajo "CabinaBoard"; luego la app se renombró a **VanguardBoard** (proyecto VanguardIA), sin otros cambios de funcionamiento.

### Prompt inicial (versión 1)
Construye una app web estática (HTML, CSS y JavaScript sin dependencias) llamada "CabinaBoard" para el encargado de una cabina de juegos con 10 PCs. El encargado carga o pega un CSV de sesiones de alquiler (fecha, pc, cliente, hora_inicio, hora_fin, tarifa_hora, extras) y pulsa "Analizar". La app debe: 1) validar cada fila y listar las filas descartadas con el motivo (fecha o hora inválida, fin antes del inicio, PC fuera de PC01–PC10, tarifa no numérica o negativa), sin romperse si el archivo está vacío; 2) mostrar ingresos totales, horas vendidas, ocupación % (horas vendidas / PCs × horas de atención × días) y ticket promedio; 3) mostrar una tabla de ingresos y horas por PC; 4) dibujar un gráfico de ocupación por hora del día. Usa solo datos ficticios e incluye un CSV de ejemplo y un botón "Cargar ejemplo". Separa la lógica en logic.js para poder probarla con Node.

### Prompt de mejora (versión 2)
Mejora CabinaBoard: agrega un panel "Recomendaciones" que clasifique cada hora de atención en pico (ocupación ≥ 70 %), normal o valle (≤ 30 %), las pinte de colores distintos en el gráfico y genere sugerencias concretas: promoción en las horas valle con el ingreso adicional estimado si se llenara 2 PCs más por hora valle, y refuerzo de personal en las horas pico. Permite cambiar el número de PCs, el horario de atención y los umbrales, y agrega un botón para descargar el resumen por hora en CSV. Agrega una prueba automática que compruebe la clasificación con el CSV de ejemplo.
