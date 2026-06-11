import React from "react";
import { Link } from "react-router-dom";
import { useAppState } from "../context/AppContext";

const steps = [
  {
    to: "/plantillas",
    title: "1. Crea o elige una plantilla",
    desc: "Sube una foto de la hoja de respuestas en blanco (o la misma de referencia) para que la app detecte automáticamente la cuadrícula de burbujas y la organices por asignaturas.",
    icon: "🧩",
  },
  {
    to: "/clave",
    title: "2. Carga la hoja con la clave de respuestas",
    desc: "Sube la imagen donde las respuestas correctas están marcadas con círculo rojo. La app detectará automáticamente cuál es la opción correcta de cada pregunta.",
    icon: "🔑",
  },
  {
    to: "/calificar",
    title: "3. Sube las hojas de los estudiantes",
    desc: "Carga fotos o PDF de las hojas resueltas (una o varias a la vez). La app identifica las respuestas marcadas y las compara contra la clave.",
    icon: "📷",
  },
  {
    to: "/reporte",
    title: "4. Revisa el reporte final",
    desc: "Consulta el detalle por estudiante y por asignatura, edita nombres si es necesario, y exporta el reporte consolidado en Excel o PDF.",
    icon: "📊",
  },
];

const Home: React.FC = () => {
  const { template, answerKey, results } = useAppState();

  return (
    <div className="space-y-6">
      <div className="card bg-gradient-to-br from-brand-600 to-brand-800 text-white border-0">
        <h1 className="text-2xl sm:text-3xl font-bold mb-2">Calificador de Simulacros</h1>
        <p className="text-brand-100 max-w-2xl">
          Califica automáticamente hojas de respuestas tipo ICFES / Milton Ochoa a partir de fotos o PDF.
          Sube tu plantilla, define la clave de respuestas y obtén reportes individuales y consolidados por
          asignatura.
        </p>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="card">
          <p className="text-sm text-slate-500">Plantilla activa</p>
          <p className="text-lg font-semibold mt-1">{template ? template.name : "Sin definir"}</p>
          {template && <p className="text-xs text-slate-400 mt-1">{Object.keys(template.questions).length} preguntas</p>}
        </div>
        <div className="card">
          <p className="text-sm text-slate-500">Clave de respuestas</p>
          <p className="text-lg font-semibold mt-1">{answerKey ? answerKey.name : "Sin definir"}</p>
        </div>
        <div className="card">
          <p className="text-sm text-slate-500">Estudiantes calificados</p>
          <p className="text-lg font-semibold mt-1">{results.length}</p>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        {steps.map((step) => (
          <Link
            key={step.to}
            to={step.to}
            className="card hover:shadow-md hover:border-brand-300 transition-all flex gap-4"
          >
            <div className="text-3xl">{step.icon}</div>
            <div>
              <h3 className="font-semibold text-slate-800">{step.title}</h3>
              <p className="text-sm text-slate-500 mt-1">{step.desc}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};

export default Home;
