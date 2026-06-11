# Calificador de Simulacros

Aplicación web para calificar automáticamente hojas de respuestas tipo ICFES /
Milton Ochoa (formato OMR de burbujas) a partir de **fotos o archivos PDF**.

Funciona en computador y celular (interfaz responsiva), permite definir tu
propia plantilla a partir de cualquier hoja de respuestas, marcar la clave de
respuestas correcta (detectando los círculos rojos automáticamente), calificar
muchas hojas de estudiantes y generar un reporte individual y consolidado por
asignatura, exportable a Excel y PDF.

## Arquitectura

```
CALIFICADOR/
├── backend/              FastAPI + OpenCV (motor de reconocimiento OMR)
│   ├── app/
│   │   ├── omr/          Procesamiento de imágenes (perspectiva, detección
│   │   │                  de burbujas, lectura de marcas rojas/rellenas)
│   │   ├── routers/       Endpoints REST (plantillas, calificación, reportes)
│   │   ├── models.py       Modelos de base de datos (SQLite)
│   │   └── main.py
│   ├── requirements.txt
│   └── Dockerfile
└── frontend/             React + TypeScript + Vite + TailwindCSS
    └── src/
        ├── pages/          Plantillas, Clave de respuestas, Calificar, Reporte
        ├── components/      Layout, navegación
        ├── api/             Cliente HTTP
        └── context/         Estado global (plantilla activa, clave, resultados)
```

### Flujo de uso

1. **Plantillas**: subes una foto de la hoja de respuestas (puede ser la misma
   hoja con la clave). La app corrige la perspectiva, detecta automáticamente
   todas las burbujas y las agrupa en preguntas y columnas. Tú solo indicas el
   número de pregunta donde inicia cada columna y defines las asignaturas
   (ej. Matemáticas 1-25, Lectura Crítica 26-65, etc.). Esto se guarda como una
   **plantilla reutilizable**.

2. **Clave de respuestas**: subes la imagen (o PDF) donde las respuestas
   correctas están encerradas en un círculo rojo. La app detecta
   automáticamente qué opción está marcada en rojo para cada pregunta. Puedes
   corregir manualmente cualquier pregunta antes de guardar la clave.

   - Si subes un **PDF de varias páginas** (por ejemplo, el simulacro
     completo con preguntas + hoja de respuestas), la app te muestra una
     miniatura de cada página para que elijas cuál es la hoja de respuestas
     marcada.

3. **Calificar**: subes las fotos o PDF de las hojas resueltas por los
   estudiantes (puedes seleccionar varias a la vez, o un PDF con una hoja por
   página). La app detecta qué burbuja rellenó cada estudiante y la compara
   contra la clave, calculando aciertos/errores por pregunta y por asignatura.
   Puedes editar el nombre, curso y colegio de cada estudiante (esos datos son
   manuscritos y no se leen automáticamente).

4. **Reporte**: tabla consolidada de todos los estudiantes con su desempeño
   por asignatura y puntaje total, exportable a **Excel** o **PDF**.

### Cómo funciona el reconocimiento (OMR)

- **Corrección de perspectiva**: se detecta el contorno de la hoja y se
  endereza a un lienzo estándar (1700x2200 px) para que todas las hojas
  queden alineadas igual, sin importar el ángulo de la foto.
- **Detección de burbujas**: se binariza la imagen y se buscan contornos
  ovalados/circulares del tamaño esperado; se agrupan en filas (preguntas) y
  columnas según su posición.
- **Clave de respuestas**: se busca tinta roja (umbral en espacio HSV) sobre
  cada burbuja; la opción con mayor cobertura roja es la respuesta correcta.
- **Hoja de un estudiante**: se mide qué tan "rellena" está cada burbuja
  (porcentaje de píxeles oscuros). La opción más rellena (por encima de un
  umbral) es la respuesta marcada. Si dos opciones están igual de rellenas se
  marca como "respuesta múltiple"; si ninguna supera el umbral, se marca como
  "sin marcar".

> Nota: como la plantilla queda calibrada por coordenadas, **debes crear una
> plantilla por cada formato/diseño de hoja distinto** que uses (por ejemplo,
> "Milton Ochoa GO2"). Una vez creada, sirve para todos los simulacros que usen
> ese mismo diseño de hoja.

## Desarrollo local

### Backend

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

El frontend corre en `http://localhost:5173` y proxea `/api` hacia
`http://localhost:8000` (configurable con `VITE_BACKEND_URL`).

## Despliegue

### Backend → Render (o Railway / Fly.io)

El backend incluye un `Dockerfile` y un `render.yaml`. En Render:

1. Crea un nuevo "Web Service" desde este repositorio, carpeta `backend/`.
2. Render detectará el `Dockerfile` automáticamente (o usa `render.yaml`).
3. Se monta un disco persistente en `/data` para guardar las plantillas y
   claves de respuestas (SQLite).

### Frontend → Netlify (o Vercel)

El frontend incluye `netlify.toml`:

1. Conecta el repositorio en Netlify, "Base directory" = `frontend`.
2. Build command: `npm run build`, Publish directory: `frontend/dist`.
3. Define la variable de entorno `VITE_API_BASE_URL` con la URL pública de tu
   backend en Render, por ejemplo `https://calificador-backend.onrender.com/api`.

Una vez desplegado, la app puede usarse desde cualquier navegador (PC,
tablet o celular) como una web app instalable (PWA básica).

## Preguntas frecuentes

**¿Puedo cargar el simulacro completo en PDF (preguntas + hoja de respuestas)?**
Sí. En la pantalla de "Clave de respuestas" puedes subir el PDF completo; la
app te mostrará una miniatura de cada página para que selecciones la página
que contiene la hoja de respuestas marcada en rojo, y a partir de ahí detecta
automáticamente las respuestas correctas. Lo mismo aplica para calificar: si
subes un PDF con varias hojas de estudiantes (una por página), cada página se
procesa y califica por separado.

**¿Qué tan exacta es la detección?**
Depende de la calidad/encuadre de la foto. Para mejores resultados: hoja
completa visible, buena iluminación, sin sombras fuertes sobre las burbujas.
La vista previa con recuadros de colores (verde = correcta, rojo = incorrecta,
gris = sin marcar, naranja = múltiples marcas) te permite verificar
visualmente cada hoja antes de confiar en el resultado.
