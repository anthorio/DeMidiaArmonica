# DeMídia Armónica

Aplicación local, sin dependencias ni backend, para convertir archivos MIDI en tablatura de armónica cromática de 12 agujeros y en notación europea.

## Qué hace

- Carga archivos Standard MIDI (`.mid` / `.midi`) directamente en el navegador.
- Mantiene separadas las combinaciones de pista y canal MIDI.
- Convierte cada canal a tablatura de armónica o nombres Do/Re/Mi…
- Agrupa por compás y representa varias notas simultáneas dentro de la misma casilla.
- Marca en rojo las notas adaptadas que están fuera del rango de la armónica.
- Permite previsualizar y reproducir la pista seleccionada con BPM y volumen configurables.
- Exporta la tablatura a PDF con título, compases por línea y distribución configurable.
- Procesa el MIDI únicamente en el equipo local: no sube archivos a ningún servidor.

## Uso rápido

No requiere instalación, build ni paquetes npm.

1. Abre `index.html` en un navegador moderno (Chrome, Edge o Firefox).
2. Pulsa **Explorar archivos** o arrastra un `.mid` / `.midi`.
3. Elige la pista o canal desde los botones superiores.
4. Cambia entre **Tablatura de armónica** y **Notación europea**.
5. Usa Play, Stop, Compás, BPM y Volumen para revisar el resultado.
6. Configura la salida y pulsa **Exportar PDF** si quieres guardarla.

Consulta `instructions.html` para una guía paso a paso completa. También puedes abrirla desde el enlace **Abrir guía de uso completa** de la pantalla inicial.

Si abrir módulos desde `file://` está bloqueado en tu navegador, sirve la carpeta localmente:

```powershell
python -m http.server 8000
```

Después abre `http://localhost:8000`.

## Interacción con la tablatura

### Notas

- Clic izquierdo: reproduce la nota y actualiza el compás inicial.
- Clic derecho: abre las posiciones equivalentes de armónica.
- Ejemplo: una nota Mi puede ofrecer `2`, `6` o `10`.
- La opción **Eliminar nota** elimina la nota inmediatamente. No hay deshacer; recarga el MIDI o la página para restaurarla.

### Compases

- Un compás vacío se muestra como `×`.
- **Mostrar compases vacíos** permite ocultar o mostrar esas casillas.
- **Omitir compases iniciales** oculta los primeros X compases; si se usa `2`, la vista comienza en C.3.
- **Compases por línea** admite modo libre o 1, 2, 3, 4, 6 y 8 compases por línea.
- El pequeño botón `C.12`, `C.63`, etc. abre las opciones del compás.
- **Saltar línea aquí** fuerza un inicio de línea; el menú permite quitarlo después.
- Una fila incompleta mantiene el hueco restante sin expandir artificialmente sus compases.

### Reproducción

- La reproducción usa un timbre sintetizado de armónica mediante Web Audio.
- BPM se inicializa con el tempo detectado en el MIDI y admite valores entre 20 y 400.
- El campo Compás selecciona el inicio de reproducción.
- La reproducción marca las notas activas sin desplazar automáticamente la vista.

## Copia y PDF

- **Añadir barras de compás** alterna la secuencia textual entre `1, 2, 3` y `| 1, 2, 3 |`.
- **Copiar tablatura** respeta ese formato.
- **Título** define el nombre visible en el PDF.
- **Exportar PDF** abre el diálogo de impresión del navegador; selecciona **Guardar como PDF**.
- El PDF conserva la pista activa, notas alternativas elegidas, eliminaciones, saltos manuales, compases omitidos y compases vacíos visibles/ocultos.
- El diseño PDF usa A4 vertical y mantiene los compases intactos entre líneas y páginas.

## Estructura

```text
index.html          Interfaz principal
instructions.html   Guía de usuario
basic.css           Estilos de pantalla
print.css           Estilos exclusivos de impresión/PDF
app.js              Punto de entrada ES module
src/
  ArmoniaApp.js     Coordinación de carga y eventos principales
  MidiParser.js     Parser de archivos MIDI SMF tipo 0 y 1
  ProjectModel.js   Estado de notas, pistas, tempo y duración
  HarmonicaPlayer.js Síntesis y reproducción progresiva
  NotationView.js   Visor, interacción, compases, copia y PDF
  MusicNotation.js  Nombres, tabla de armónica y equivalencias
```

## Reglas de interpretación

- El rango de referencia usado para la tablatura es Do4–Do7.
- Las notas fuera del rango se adaptan a la octava más cercana conservando su altura cromática: un Re grave sigue siendo Re.
- Las posiciones equivalentes de la armónica se conservan como alternativas disponibles en el menú contextual.
- Las superposiciones se muestran verticalmente dentro de una sola casilla: nota aguda arriba y grave abajo.

## Formatos admitidos

- MIDI estándar tipo 0 y tipo 1.
- División temporal PPQ.
- Eventos de tempo y compás.
- No se admite división MIDI SMPTE.

## Desarrollo

No hay proceso de build ni dependencias externas. Los módulos JavaScript se cargan directamente como ES modules.

Para hacer cambios:

- HTML principal: `index.html`
- Guía: `instructions.html`
- Apariencia web: `basic.css`
- Apariencia PDF: `print.css`
- Lógica musical/tabla: `src/MusicNotation.js`
- Visualización y opciones de compás: `src/NotationView.js`
- Reproducción: `src/HarmonicaPlayer.js`

## Privacidad y limitaciones

- El archivo MIDI se mantiene en memoria dentro del navegador.
- Los cambios de notas, alternativas y saltos de línea no modifican el archivo MIDI original.
- Las eliminaciones no tienen deshacer y se pierden al recargar.
- La salida de audio es sintética y orientativa; no pretende emular el timbre exacto de una armónica física.
