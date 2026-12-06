# Planilla Interactiva de Calificaciones · Editor y Reportes

Sistema web interactivo diseñado para gestionar calificaciones académicas, editar registros importados desde archivos Excel (`.xlsx`), calcular acumulados ponderados y definitivas en tiempo real, exportar planillas con fórmulas nativas de Excel y generar reportes listos para imprimir o guardar en PDF.

---

## ¿Qué hace el sistema?

1. **Gestión de parámetros del curso:** Permite configurar el nombre de la asignatura/sección, la nota máxima del curso y la nota mínima aprobatoria, actualizando al instante los cálculos, la insignia de ponderación y las fórmulas de referencia.
2. **Tabla interactiva de calificaciones:**
   - Permite editar nombres de evaluaciones directamente en la cabecera, ajustar ponderaciones por evaluación y modificar notas de estudiantes con soporte para decimales (coma o punto) y aviso visual si una nota excede el rango permitido.
   - Calcula automáticamente el **Acumulado** ponderado, la **Definitiva** redondeada a entero y el **Estado** (`Aprobado`, `Reprobado` o `NC`), además de mostrar en el pie de tabla el **Promedio del grupo** y la **Nota máxima**.
   - Incluye paginación de registros para mantener la tabla cómoda cuando hay varios estudiantes.
3. **Editor rápido fila por fila para archivos `.xlsx`:**
   - Importa archivos `.xlsx` detectando automáticamente la fila de encabezados y la columna de cédula/identificación, excluyendo columnas calculadas o metadatos como `Nota Máxima:`.
   - Permite seleccionar la columna de evaluación a modificar, navegar entre filas con las flechas del teclado (`↑` / `↓`) y guardar/avanzar rápidamente con `Enter`, sincronizando los cambios con la tabla interactiva y el libro de Excel.
4. **Exportación a Excel (`.xlsx`):** Genera un archivo `.xlsx` con formato, hojas congeladas, formato condicional para el estado, validación de datos en las celdas de notas y fórmulas dinámicas (`SUMPRODUCT`, `ROUND`, `IF`, `AVERAGE`, `MAX`, `COUNTIF`).
5. **Reportes imprimibles (`Notas PDF`):** Prepara una vista limpia de impresión con el registro de calificaciones, el acumulado y el desglose detallado de ponderaciones.

---

## Función de cada botón y control

### Barra superior (Header)
* **Modo Claro / Modo Oscuro (`#btn-theme`):** Alterna entre el tema oscuro y el tema claro de la interfaz y guarda la preferencia en el navegador (`localStorage`).
* **Descargar .xlsx (`#btn-export`):** Exporta los datos, ponderaciones y parámetros actuales a un nuevo archivo `.xlsx` con fórmulas de Excel y formatos listos para usar.

### Sección "Editor de Registros · Reportes Imprimibles"
* **Notas PDF (`#btn-notas`):** Construye el reporte de calificaciones y ponderaciones y abre el diálogo de impresión del navegador para imprimir o guardar como PDF.
* **Importar .xlsx (`#btn-cargar`):** Abre el selector de archivos para cargar una planilla `.xlsx`, detectar encabezados y columnas editables, y poblar tanto el editor fila por fila como la tabla interactiva.
* **Columna a modificar (`#combo-cols`):** Desplegable que lista las columnas de evaluación detectadas en el archivo `.xlsx` importado para editarlas una por una.
* **Valor de la celda (`#entry-valor`):** Campo de entrada para escribir o corregir la nota del estudiante correspondiente a la fila y columna seleccionadas. Atajos de teclado:
  * `Enter`: Guarda el cambio, actualiza la tabla, persiste en el libro y avanza a la siguiente fila.
  * `↑` / `↓`: Navega a la fila anterior o siguiente sin guardar.
* **Guardar (`#btn-guardar`):** Guarda el valor ingresado para la fila y columna actuales, refresca la tabla interactiva y genera/actualiza el archivo `.xlsx` modificado.

### Barra de herramientas de la tabla
* **Agregar Evaluación:** Abre el modal **Nueva Evaluación** para añadir una columna de evaluación indicando su nombre y ponderación (se puede confirmar con `Enter`).
* **Botón `×` en cada cabecera de evaluación:** Elimina esa evaluación de la planilla (siempre que quede al menos una evaluación activa).
* **Más opciones:** Despliega acciones secundarias para la planilla:
  * **Limpiar todas las notas:** Vacía las calificaciones ingresadas conservando los estudiantes y la estructura de evaluaciones (previa confirmación).
  * **Restaurar datos de ejemplo:** Restablece el curso, las evaluaciones y los estudiantes iniciales de demostración (previa confirmación).
  * **Agregar Estudiante:** Añade una nueva fila de estudiante vacía al final de la planilla y lleva la paginación hasta ella.

### Controles de paginación y paneles auxiliares
* **← Anteriores / Siguientes → (`#btn-prev-page`, `#btn-next-page`):** Cambia de página cuando la cantidad de estudiantes supera el límite por página.
* **Ver fórmulas de Excel (Avanzado):** Despliega las fórmulas equivalentes en Excel para la nota final ponderada, la definitiva redondeada y el estado de aprobación según la cantidad de evaluaciones actuales.

---

## Estructura de archivos del proyecto

* `index.html`: Estructura principal de la interfaz, controles, tabla y modales.
* `js/main.js`: Lógica de estado, cálculos, importación/edición/exportación de `.xlsx`, paginación, tema y generación de reportes.
* `js/tailwind-config.js`: Configuración de Tailwind CSS (modo oscuro por clase y tipografías).
* `css/styles.css`: Estilos personalizados, notificaciones del editor y reglas de impresión (`@media print`).

## Otros proyectos y portafolio

* **Portafolio profesional ([diegol117.github.io](https://diegol117.github.io/)):** Portafolio de Diego Linares — matemático aplicado e ingeniero en Python especializado en computación científica y análisis de datos.
* **Calendar Studio ([diegol117.github.io/calendar-studio/](https://diegol117.github.io/calendar-studio/)):** Creador de calendarios mensuales bilingüe (ES/EN) con personalización de título, meses, inicio de semana, colores y eventos, exportación a PDF/HTML/JSON y guardado local sin *backend*.
* **Greek Alphabet — LaTeX & Typst ([diegol117.github.io/greek-latex-typst/](https://diegol117.github.io/greek-latex-typst/)):** Referencia rápida en modo oscuro del alfabeto griego para LaTeX y Typst con copia en un clic de comandos en mayúscula y minúscula, bilingüe (EN/ES).
