# Fluidez de la preview

**Meta:** al menos el 95 % de los cuadros a tiempo para 60 fps, con una obra de
10 minutos y 100 pistas. Un cuadro llega a tiempo si tarda 20 ms o menos.

## Cómo medir

1. `npm run generate:stress-midi` crea `stress-test.mid`.
2. `npm run build` y `npx vite preview` sirven la versión final en
   http://localhost:4173.
3. Abrir http://localhost:4173/?stats en Chrome, con la ventana maximizada, el
   equipo enchufado y otras pestañas cerradas.
4. Importar el archivo, presionar Play y no tocar nada durante 60 segundos. La
   pestaña debe seguir visible: Chrome detiene los cuadros de las ocultas.
5. Presionar Pause y anotar los valores.

## Resultados

| Fecha | Obra | Pistas y duración | Equipo y pantalla | fps | A tiempo | Importación |
|---|---|---|---|---|---|---|
| 2026-12-27 | `stress-test.mid` | 100 pistas, 10:00 | AMD Ryzen 7, RTX 5060, pantalla 2K de 165 Hz | 165,0 | 100,0 % (10 724 cuadros) | Menos de 1 s |
| 2026-12-27 | Obra propia | 22 pistas, 2:43 | AMD Ryzen 7, RTX 5060, pantalla 2K de 165 Hz | 165 | 100 % | Menos de 1 s |
| 2026-12-29 | `stress-test.mid`, con el panel de pistas | 100 pistas, 10:00 | AMD Ryzen 7, RTX 5060, pantalla 2K de 165 Hz | 165,0 | 100,0 % (12 255 cuadros) | No se midió |
| 2027-01-01 | `stress-test.mid`, con rangos de notas | 100 pistas, 10:00 | AMD Ryzen 7, RTX 5060, pantalla 2K de 165 Hz | 164,7 | 100,0 % (10 417 cuadros) | No se midió |
| 2027-01-02 | `stress-test.mid`, al arrastrar la opacidad de un grupo con todas las pistas | 100 pistas, 10:00 | AMD Ryzen 7, RTX 5060, pantalla 2K de 165 Hz | 103,5 | 99,5 % (2 221 cuadros) | No se midió |

# Exportación

**Meta:** una obra de 10 minutos y 100 pistas se exporta completa, y la memoria no
crece durante la exportación. La velocidad se anota, sin una meta.

## Cómo medir la exportación

1. Seguir los pasos 1 y 2 de «Cómo medir» y abrir http://localhost:4173 en Chrome.
2. Importar `stress-test.mid` y abrir el administrador de tareas de Chrome
   (Mayús + Esc).
3. Presionar **Export video**, guardar y empezar a cronometrar.
4. Anotar la memoria de la pestaña cerca del 10 % y del 90 %.
5. Cerca del 50 %, cambiar a otra pestaña durante un minuto y volver: el
   porcentaje debe haber avanzado. Anotar si avanzó.
6. Al terminar, abrir el video en un reproductor y anotar su duración y su peso.

## Resultados de la exportación

| Fecha | Obra | Equipo | Tiempo | Memoria al 10 % y al 90 % | Avanza en segundo plano | Duración y peso del video |
|---|---|---|---|---|---|---|
| 2026-12-28 | `stress-test.mid` (100 pistas, 10:00) | AMD Ryzen 7, RTX 5060 | Unos 6 min 30 s | 454 MB y 300 MB, con máximos de unos 500 MB | Sí, al cambiar de ventana | 10:00, 814 MB |
