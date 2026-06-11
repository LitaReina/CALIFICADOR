import React, { useState } from "react";
import { Link } from "react-router-dom";
import { gradeSheets } from "../api/client";
import { useAppState } from "../context/AppContext";
import type { StudentReport } from "../types";

const statusColors: Record<string, string> = {
  correct: "bg-green-100 text-green-700",
  incorrect: "bg-red-100 text-red-700",
  blank: "bg-slate-100 text-slate-500",
  multiple: "bg-amber-100 text-amber-700",
};

const statusLabels: Record<string, string> = {
  correct: "Correcta",
  incorrect: "Incorrecta",
  blank: "Sin marcar",
  multiple: "Múltiples marcas",
};

const GradeStudents: React.FC = () => {
  const { template, answerKey, results, setResults } = useAppState();
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<number | null>(null);

  if (!template) {
    return (
      <div className="card text-center space-y-3">
        <p className="text-slate-600">Primero debes crear o seleccionar una plantilla.</p>
        <Link to="/plantillas" className="btn-primary inline-flex">
          Ir a Plantillas
        </Link>
      </div>
    );
  }

  if (!answerKey) {
    return (
      <div className="card text-center space-y-3">
        <p className="text-slate-600">Primero debes definir la clave de respuestas.</p>
        <Link to="/clave" className="btn-primary inline-flex">
          Ir a Clave de respuestas
        </Link>
      </div>
    );
  }

  const handleProcess = async () => {
    if (files.length === 0) return;
    setLoading(true);
    setError(null);
    try {
      const { results: graded } = await gradeSheets(template.id, answerKey.id, files);
      setResults((prev) => [...prev, ...graded]);
      setFiles([]);
    } catch (e: any) {
      setError(e?.response?.data?.detail || "No se pudo procesar uno o más archivos");
    } finally {
      setLoading(false);
    }
  };

  const updateStudent = (idx: number, field: keyof StudentReport, value: string) => {
    setResults((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r)));
  };

  const removeResult = (idx: number) => {
    setResults((prev) => prev.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-800">Calificar hojas de estudiantes</h1>
        <p className="text-sm text-slate-500 mt-1">
          Sube fotos o archivos PDF con las hojas de respuesta resueltas. Puedes seleccionar varias a la
          vez (un PDF puede contener varias hojas, una por página).
        </p>
      </div>

      <div className="card space-y-4">
        <input
          type="file"
          accept="image/*,.pdf"
          multiple
          className="input"
          onChange={(e) => setFiles(e.target.files ? Array.from(e.target.files) : [])}
        />
        {files.length > 0 && <p className="text-sm text-slate-500">{files.length} archivo(s) seleccionados</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button className="btn-primary" onClick={handleProcess} disabled={loading || files.length === 0}>
          {loading ? "Procesando…" : "Calificar"}
        </button>
      </div>

      {results.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Resultados ({results.length})</h2>
            <Link to="/reporte" className="btn-secondary">
              Ver reporte consolidado →
            </Link>
          </div>

          {results.map((r, idx) => (
            <div key={idx} className="card">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
                <div className="grid sm:grid-cols-3 gap-2 flex-1">
                  <div>
                    <label className="text-xs text-slate-500">Nombre del estudiante</label>
                    <input
                      className="input"
                      placeholder="Nombre"
                      value={r.student_name}
                      onChange={(e) => updateStudent(idx, "student_name", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500">Curso</label>
                    <input
                      className="input"
                      placeholder="Curso"
                      value={r.course}
                      onChange={(e) => updateStudent(idx, "course", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500">Colegio</label>
                    <input
                      className="input"
                      placeholder="Colegio"
                      value={r.school}
                      onChange={(e) => updateStudent(idx, "school", e.target.value)}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-2xl font-bold text-brand-700">{r.score_percentage}%</p>
                    <p className="text-xs text-slate-500">
                      {r.total_correct}/{r.total_questions} correctas
                    </p>
                  </div>
                  <button className="btn-secondary" onClick={() => setExpanded(expanded === idx ? null : idx)}>
                    {expanded === idx ? "Ocultar" : "Detalle"}
                  </button>
                  <button className="btn-danger" onClick={() => removeResult(idx)}>
                    ✕
                  </button>
                </div>
              </div>

              <p className="text-xs text-slate-400 mt-2">
                {r.file_name} {r.page_number > 1 ? `· página ${r.page_number}` : ""}
              </p>

              {expanded === idx && (
                <div className="mt-4 grid lg:grid-cols-2 gap-4">
                  {r.preview_image && (
                    <img src={r.preview_image} alt="Vista previa" className="rounded-lg border border-slate-200 w-full" />
                  )}
                  <div className="space-y-3">
                    {r.subjects.map((s) => (
                      <div key={s.name} className="border border-slate-200 rounded-lg p-3">
                        <div className="flex justify-between items-center mb-1">
                          <p className="font-medium text-sm">{s.name}</p>
                          <p className="text-sm font-semibold">{s.score}%</p>
                        </div>
                        <div className="flex gap-2 text-xs">
                          <span className="badge bg-green-100 text-green-700">{s.correct} correctas</span>
                          <span className="badge bg-red-100 text-red-700">{s.incorrect} incorrectas</span>
                          <span className="badge bg-slate-100 text-slate-500">{s.blank} sin marcar</span>
                          {s.multiple > 0 && (
                            <span className="badge bg-amber-100 text-amber-700">{s.multiple} múltiples</span>
                          )}
                        </div>
                        <div className="w-full bg-slate-100 rounded-full h-2 mt-2">
                          <div
                            className="bg-brand-600 h-2 rounded-full"
                            style={{ width: `${s.score}%` }}
                          />
                        </div>
                      </div>
                    ))}

                    <details className="text-sm">
                      <summary className="cursor-pointer text-brand-600">Ver respuesta por pregunta</summary>
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-1 mt-2 max-h-64 overflow-y-auto">
                        {Object.keys(r.answers)
                          .map(Number)
                          .sort((a, b) => a - b)
                          .map((q) => {
                            const status = r.correctness[String(q)];
                            return (
                              <div
                                key={q}
                                className={`text-xs rounded px-1.5 py-1 flex justify-between ${statusColors[status] || ""}`}
                                title={statusLabels[status]}
                              >
                                <span>#{q}</span>
                                <span className="font-semibold">{r.answers[String(q)] || "-"}</span>
                              </div>
                            );
                          })}
                      </div>
                    </details>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default GradeStudents;
