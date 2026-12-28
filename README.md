# Armonía MIDI

Editor MIDI local para convertir una pieza polifónica en una única secuencia monofónica y mostrarla con notación europea (Do, Re, Mi…). Esta primera versión no realiza todavía la conversión a notación de armónica.

## Ejecutar

No requiere instalación ni conexión a internet:

1. Abre `index.html` con un navegador moderno (Chrome, Edge o Firefox).
2. Pulsa **Explorar archivos** y selecciona un archivo `.mid` o `.midi`.
3. También puedes arrastrar el archivo sobre la zona de carga o usar la demostración incluida.

Si la política del equipo impide abrir archivos locales, puedes servir la carpeta con Python:

```powershell
python -m http.server 8000
```

Después abre `http://localhost:8000`.

## Publicación en GitHub Pages

El repositorio incluye un flujo de GitHub Actions que despliega la aplicación automáticamente al recibir cambios en `main`.

Para activar la publicación:

1. Abre **Settings → Pages** del repositorio.
2. En **Build and deployment**, selecciona **GitHub Actions** como fuente.
3. Ejecuta el flujo **Deploy to GitHub Pages** o realiza un commit en `main`.

La versión publicada estará disponible en `https://anthorio.github.io/DeMidiaArmonica/`.

## Flujo de trabajo

- Al cargar un MIDI, la aplicación abre directamente la traducción musical. La antigua línea de tiempo MIDI no se muestra al usuario.
- Haz clic en una nota para escuchar una previsualización con un timbre sintetizado de armónica.
- Usa **▶ Reproducir** para escuchar la secuencia con un indicador de tiempo; **■** detiene la reproducción. Cada pista también tiene un botón ▶ para reproducir únicamente ese canal.
- Durante la reproducción, el visor sigue al cabezal y se desplaza automáticamente hacia las notas que están sonando.
- Puedes elegir el compás de inicio, los BPM (20–400) y el volumen. El campo BPM se inicia con el tempo del MIDI y permite ajustar directamente la velocidad. El audio se recrea con Web Audio usando un timbre sintetizado de armónica.
- Arrastra notas horizontalmente para cambiar su inicio y verticalmente para moverlas entre pistas/canales.
- Arrastra el borde derecho para cambiar su duración.
- Haz clic derecho sobre una nota para eliminarla o usa el botón × de una pista para borrar todas sus notas. `Ctrl+Z` deshace estas eliminaciones.
- Selecciona una nota para editar inicio, duración y altura con valores precisos.
- **Ir al primer solape** desplaza la vista, selecciona la primera nota coincidente y te permite corregirla manualmente. No modifica la música automáticamente.
- Cuando el estado indique que no hay notas superpuestas, **Traducir a armónica** abre la pestaña de resultado con la tablatura de 12 agujeros.
- El sonido de previsualización es sintético y cubre las 128 alturas MIDI, incluida La4; el límite de 12 agujeros solo se aplica al convertir la tablatura.
- La melodía final trabaja con una sola pista/canal seleccionable. Si el MIDI contiene varios, los botones superiores permiten cambiar entre ellos sin perder el resto.
- Las coincidencias de una pista se muestran como una única casilla: la nota más grave aparece abajo y la más aguda arriba.
- La tablatura y la notación europea comparten el mismo visor temporal, agrupación por compases, reproducción, velocidad, volumen y selección de compás.
- La tablatura utiliza números positivos para soplar, negativos para aspirar y `*` para indicar palanca. Las casillas muestran solo el número; su anchura representa la duración. La secuencia textual puede mostrar barras `|` por compás, y cada compás se mantiene como un bloque indivisible al ajustar líneas. Las notas se agrupan por compás, sin partir un compás entre líneas.
- Las notas fuera del rango Do4–Do7 quedan marcadas en rojo y se adaptan a la octava más cercana conservando su altura cromática. El detalle se muestra directamente al pasar el ratón sobre la nota, sin un resumen adicional. La pestaña secundaria conserva la notación europea como referencia.

## Estructura del código

- `app.js`: punto de entrada mínimo.
- `src/ArmoniaApp.js`: coordina la carga de archivos y los módulos de la interfaz.
- `src/MidiParser.js`: lee y valida archivos MIDI SMF.
- `src/ProjectModel.js`: mantiene notas, canales, historial, selección y reglas de solape.
- `src/HarmonicaPlayer.js`: síntesis y transporte de reproducción.
- `src/NotationView.js`: genera las pestañas de tablatura y notación europea.
- `src/MusicNotation.js`: nombres, duraciones y correspondencia de armónica.

## Formatos

Acepta archivos Standard MIDI (`SMF`) de tipo 0 y 1. La información de compases y BPM se usa como contexto. Los archivos con división SMPTE no se admiten en esta primera versión.

## Privacidad

El procesamiento se realiza en memoria, dentro del navegador. El archivo MIDI no se sube a ningún servidor.
