import React, { useEffect, useState } from "react";
import {
  createTemplate,
  deleteTemplate,
  detectGrid,
  getTemplate,
  listTemplates,
} from "../api/client";
import { useAppState } from "../context/AppContext";
import type { DetectGridResponse, SubjectRange, TemplateSummary } from "../types";

const DEFAULT_SUBJECTS: SubjectRange[] = [
  { name: "Matemáticas", start: 1, end: 25 },
  { name: "Lectura Crítica", start: 26, end: 65 },
  { name: "Sociales y Ciudadanas", start: 66, end: 91 },
  { name: "Ciencias Naturales", start: 92, end: 110 },
  { name: "Inglés", start: 111, end: 120 },
];

const TemplateBuilder: React.FC = () => {
  const { template, setTemplate } = useAppState();
  const [templates, setTemplates] = useState<TemplateSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [detection, setDetection] = useState<DetectGridResponse | null>(null);
  const [columnStarts, setColumnStarts] = useState<number[]>([]);
  const [subjects, setSubjects] = useState<SubjectRange[]>(DEFAULT_SUBJECTS);
  const [templateName, setTemplateName] = useState("Mi plantilla");

  const refreshTemplates = async () => {
    try {
      const list = await listTemplates();
      setTemplates(list);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    refreshTemplates();
  }, []);

  const handleFile = async (file: File) => {
    setLoading(true);
    setError(null);
    setDetection(null);
    try {
      const result = await detectGrid(file);
      setDetection(result);
      // Default sequential numbering across columns
      let next = 1;
      const starts = result.columns.map((col) => {
        const s = next;
        next += col.count;
        return s;
      });
      setColumnStarts(starts);
    } catch (e: any) {
      setError(e?.response?.data?.detail || "No se pudo procesar la imagen");
    } finally {
      setLoading(false);
    }
  };

  const totalQuestions = detection
    ? detection.columns.reduce((sum, col) => sum + col.count, 0)
    : 0;

  const handleSubjectChange = (idx: number, field: keyof SubjectRange, value: string) => {
    setSubjects((prev) =>
      prev.map((s, i) =>
        i === idx ? { ...s, [field]: field === "name" ? value : Number(value) || 0 } : s
      )
    );
  };

  const addSubject = () => setSubjects((prev) => [...prev, { name: "", start: 1, end: 1 }]);
  const removeSubject = (idx: number) => setSubjects((prev) => prev.filter((_, i) => i !== idx));

  const handleSave = async () => {
    if (!detection) return;
    setLoading(true);
    setError(null);
    try {
      const questions: Record<string, { bbox: number[]; options: any[] }> = {};
      detection.columns.forEach((col, colIdx) => {
        const start = columnStarts[colIdx] ?? 1;
        col.groups.forEach((group, i) => {
          const qnum = start + i;
          questions[String(qnum)] = { bbox: group.bbox, options: group.options };
        });
      });

      const created = await createTemplate({
        name: templateName,
        canvas_width: detection.canvas_width,
        canvas_height: detection.canvas_height,
        questions,
        subjects,
      });
      setTemplate(created);
      await refreshTemplates();
      setDetection(null);
    } catch (e: any) {
      setError(e?.response?.data?.detail || "No se pudo guardar la plantilla");
    } finally {
      setLoading(false);
    }
  };

  const handleSelectTemplate = async (id: number) => {
    setLoading(true);
    try {
      const t = await getTemplate(id);
      setTemplate(t);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("¿Eliminar esta plantilla? Esta acción no se puede deshacer.")) return;
    await deleteTemplate(id);
    if (template?.id === id) setTemplate(null);
    await refreshTemplates();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-800">Plantillas</h1>
        <p className="text-sm text-slate-500 mt-1">
          Sube una foto clara y bien encuadrada de la hoja de respuestas (puede ser la misma de la clave)
          para detectar automáticamente la cuadrícula de burbujas. Luego organiza la numeración por
          columnas y define las asignaturas.
        </p>
      </div>

      {template && (
        <div className="card border-brand-200 bg-brand-50">
          <p className="text-sm text-brand-800">
            Plantilla activa: <strong>{template.name}</strong> · {Object.keys(template.questions).length}{" "}
            preguntas
          </p>
        </div>
      )}

      <div className="card space-y-4">
        <h2 className="font-semibold">Detectar nueva plantilla</h2>
        <input
          type="file"
          accept="image/*,.pdf"
          className="input"
          onChange={(e) => e.target.files && handleFile(e.target.files[0])}
        />
        {loading && <p className="text-sm text-slate-500">Procesando imagen…</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}

        {detection && (
          <div className="space-y-4">
            <div className="grid lg:grid-cols-2 gap-4">
              <div>
                <p className="label">Vista previa (recuadros = burbujas detectadas, numeradas por columna)</p>
                <img
                  src={detection.preview_image}
                  alt="Vista previa de detección"
                  className="rounded-lg border border-slate-200 w-full"
                />
              </div>

              <div className="space-y-4">
                <div>
                  <label className="label">Nombre de la plantilla</label>
                  <input
                    className="input"
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value)}
                  />
                </div>

                <div>
                  <p className="label">
                    Numeración por columna ({detection.columns.length} columnas detectadas, {totalQuestions}{" "}
                    preguntas en total)
                  </p>
                  <p className="text-xs text-slate-500 mb-2">
                    Indica con qué número de pregunta inicia cada columna (de izquierda a derecha), según
                    aparece impreso en la hoja.
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {detection.columns.map((col, idx) => (
                      <div key={idx}>
                        <label className="text-xs text-slate-500">
                          Columna {idx + 1} ({col.count} preg.)
                        </label>
                        <input
                          type="number"
                          className="input"
                          value={columnStarts[idx] ?? 1}
                          onChange={(e) =>
                            setColumnStarts((prev) => {
                              const next = [...prev];
                              next[idx] = Number(e.target.value) || 1;
                              return next;
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="label">Asignaturas (rangos de preguntas)</p>
                  <div className="space-y-2">
                    {subjects.map((s, idx) => (
                      <div key={idx} className="flex gap-2 items-center">
                        <input
                          className="input flex-1"
                          placeholder="Nombre"
                          value={s.name}
                          onChange={(e) => handleSubjectChange(idx, "name", e.target.value)}
                        />
                        <input
                          type="number"
                          className="input w-20"
                          value={s.start}
                          onChange={(e) => handleSubjectChange(idx, "start", e.target.value)}
                        />
                        <span className="text-slate-400">–</span>
                        <input
                          type="number"
                          className="input w-20"
                          value={s.end}
                          onChange={(e) => handleSubjectChange(idx, "end", e.target.value)}
                        />
                        <button className="btn-danger" onClick={() => removeSubject(idx)}>
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                  <button className="btn-secondary mt-2" onClick={addSubject}>
                    + Agregar asignatura
                  </button>
                </div>

                <button className="btn-primary w-full" onClick={handleSave} disabled={loading}>
                  Guardar plantilla
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="card">
        <h2 className="font-semibold mb-3">Plantillas guardadas</h2>
        {templates.length === 0 && <p className="text-sm text-slate-500">Aún no hay plantillas guardadas.</p>}
        <div className="space-y-2">
          {templates.map((t) => (
            <div
              key={t.id}
              className={`flex items-center justify-between rounded-lg border px-3 py-2 ${
                template?.id === t.id ? "border-brand-400 bg-brand-50" : "border-slate-200"
              }`}
            >
              <div>
                <p className="font-medium text-sm">{t.name}</p>
                <p className="text-xs text-slate-500">{t.num_questions} preguntas · {t.subjects.length} asignaturas</p>
              </div>
              <div className="flex gap-2">
                <button className="btn-secondary" onClick={() => handleSelectTemplate(t.id)}>
                  {template?.id === t.id ? "Activa" : "Usar"}
                </button>
                <button className="btn-danger" onClick={() => handleDelete(t.id)}>
                  Eliminar
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default TemplateBuilder;
