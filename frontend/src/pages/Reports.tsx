import React, { useState } from "react";
import { Link } from "react-router-dom";
import { exportExcel, exportPdf } from "../api/client";
import { useAppState } from "../context/AppContext";

const downloadBlob = (blob: Blob, filename: string) => {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
};

const Reports: React.FC = () => {
  const { template, results, setResults } = useAppState();
  const [loading, setLoading] = useState<string | null>(null);

  if (results.length === 0) {
    return (
      <div className="card text-center space-y-3">
        <p className="text-slate-600">Aún no has calificado ninguna hoja.</p>
        <Link to="/calificar" className="btn-primary inline-flex">
          Ir a Calificar
        </Link>
      </div>
    );
  }

  const subjects = results[0].subjects.map((s) => s.name);

  const average = (field: "score_percentage") =>
    (results.reduce((sum, r) => sum + r[field], 0) / results.length).toFixed(1);

  const handleExport = async (format: "excel" | "pdf") => {
    setLoading(format);
    try {
      const blob = format === "excel" ? await exportExcel(results, template?.name) : await exportPdf(results, template?.name);
      downloadBlob(blob, format === "excel" ? "reporte_calificador.xlsx" : "reporte_calificador.pdf");
    } finally {
      setLoading(null);
    }
  };

  const handleClear = () => {
    if (confirm("¿Borrar todos los resultados del reporte? Esta acción no se puede deshacer.")) {
      setResults([]);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Reporte consolidado</h1>
          <p className="text-sm text-slate-500 mt-1">
            {results.length} estudiante(s) · Promedio general: <strong>{average("score_percentage")}%</strong>
          </p>
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={() => handleExport("excel")} disabled={loading !== null}>
            {loading === "excel" ? "Generando…" : "Exportar Excel"}
          </button>
          <button className="btn-secondary" onClick={() => handleExport("pdf")} disabled={loading !== null}>
            {loading === "pdf" ? "Generando…" : "Exportar PDF"}
          </button>
          <button className="btn-danger" onClick={handleClear}>
            Limpiar
          </button>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="text-left text-slate-500 border-b border-slate-200">
              <th className="py-2 pr-4">Estudiante</th>
              <th className="py-2 pr-4">Curso</th>
              <th className="py-2 pr-4">Colegio</th>
              {subjects.map((s) => (
                <th key={s} className="py-2 pr-4 whitespace-nowrap">
                  {s}
                </th>
              ))}
              <th className="py-2 pr-4">Correctas</th>
              <th className="py-2 pr-4">Incorrectas</th>
              <th className="py-2 pr-4">Puntaje</th>
            </tr>
          </thead>
          <tbody>
            {results.map((r, idx) => (
              <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50">
                <td className="py-2 pr-4 font-medium">{r.student_name || "(sin nombre)"}</td>
                <td className="py-2 pr-4">{r.course}</td>
                <td className="py-2 pr-4">{r.school}</td>
                {r.subjects.map((s) => (
                  <td key={s.name} className="py-2 pr-4 whitespace-nowrap">
                    {s.correct}/{s.total}{" "}
                    <span className="text-slate-400">({s.score}%)</span>
                  </td>
                ))}
                <td className="py-2 pr-4 text-green-700 font-medium">{r.total_correct}</td>
                <td className="py-2 pr-4 text-red-700 font-medium">{r.total_incorrect}</td>
                <td className="py-2 pr-4 font-bold text-brand-700">{r.score_percentage}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {subjects.map((subj) => {
          const avg =
            results.reduce((sum, r) => {
              const found = r.subjects.find((s) => s.name === subj);
              return sum + (found ? found.score : 0);
            }, 0) / results.length;
          return (
            <div key={subj} className="card">
              <p className="text-sm text-slate-500">{subj}</p>
              <p className="text-2xl font-bold mt-1">{avg.toFixed(1)}%</p>
              <p className="text-xs text-slate-400">promedio del grupo</p>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Reports;
