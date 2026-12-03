# Mi BYD

Web app para el móvil para llevar las cargas, el consumo y las revisiones del coche eléctrico. Está en español y en modo oscuro.

- **Inicio:** fecha de la próxima revisión (por tiempo o por km, lo que llegue antes), avisos de mantenimiento pendiente, km actuales, gasto del mes y consumo.
- **Nueva carga (+):** kWh, lugar, velocidad, fecha, km del coche y precio. En los lugares con precio fijo (por ejemplo MAD7 a 0,21 €/kWh) el precio total se calcula solo.
- **Cargas:** historial por meses. Pulsa una carga para editarla o borrarla.
- **Resumen:** gasto total, precio medio por kWh, consumo real (kWh/100 km), coste por 100 km y por km, ahorro frente a gasolina, gasto por mes, desglose por lugar y por velocidad, cuánta carga rápida haces y la carga más barata y más cara.
- **Ajustes:** fecha de entrega, km, intervalo de revisión, lugares y precios, coche de gasolina para comparar, historial de mantenimiento y copias de seguridad.
- Los datos se guardan **solo en tu móvil** (localStorage). Nada se sube a ningún servidor.

## Publicarla en GitHub Pages

1. En GitHub, crea un repositorio nuevo llamado `mi-byd`.
2. Sube todos los archivos de esta carpeta: **Add file → Upload files**.
3. Ve a **Settings → Pages**, en *Branch* elige `main` y la carpeta `/ (root)`, y guarda.
4. Al minuto la tendrás en `https://<tu-usuario>.github.io/mi-byd/`.

## Instalar en Android

1. Abre esa dirección en **Chrome**.
2. Menú **⋮** → **Instalar app** (o **Añadir a pantalla de inicio**).
3. Ábrela desde el icono: va a pantalla completa y funciona sin conexión.

## Cómo calcula las cosas

- **Consumo:** los kWh de cada carga reponen lo que gastaste desde la carga anterior, así que el consumo sale a partir de la segunda carga con km: kWh cargados (sin contar la primera carga) ÷ km recorridos × 100.
- **Próxima revisión:** cuenta desde la entrega o desde la última revisión que marques como hecha. La fecha por km se estima con tu media real de km al día (cuando tienes al menos dos semanas de datos) o, si no, con los km al año que pongas en Ajustes.
- **Mantenimiento:** sigue el plan del manual del BYD ATTO 3 (líquido de frenos, aceite de la reductora, refrigerante, rotar neumáticos, calibrar la batería y presión de neumáticos).

## Copias de seguridad

**Ajustes → Exportar copia** descarga un `.json`. Con **Importar copia** lo restauras en otro móvil. **Exportar cargas (.csv)** te da las cargas para abrirlas en Excel o en Sheets.
Si desinstalas la app o borras los datos de Chrome, se pierden los datos. Exporta una copia de vez en cuando.

## Actualizar la app

Edita los archivos y sube el número de `VERSION` en `sw.js`. Al volver a abrir la app (a veces hace falta abrirla dos veces), cogerá la nueva versión.
