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
