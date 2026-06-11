import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { detectAnswerKey, listAnswerKeys, listPages, saveAnswerKey } from "../api/client";
import { useAppState } from "../context/AppContext";
import type { AnswerKeyOut } from "../types";

const OPTIONS = ["A", "B", "C", "D", "E"];

const AnswerKeyPage: React.FC = () => {
  const { template, answerKey, setAnswerKey } = useAppState();
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<{ page: number; thumbnail: string }[]>([]);
  const [selectedPage, setSelectedPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string | null>>({});
  const [keyName, setKeyName] = useState("Clave de respuestas");
  const [savedKeys, setSavedKeys] = useState<AnswerKeyOut[]>([]);

  useEffect(() => {
    if (template) {
      listAnswerKeys(template.id).then(setSavedKeys).catch(() => {});
    }
  }, [template]);

  const handleFile = async (f: File) => {
    setFile(f);
    setError(null);
    setPreview(null);
    setPages([]);
    setSelectedPage(1);

    if (f.name.toLowerCase().endsWith(".pdf")) {
      try {
        const { pages } = await listPages(f);
        setPages(pages);
        if (pages.length === 1) {
          await runDetection(f, 1);
        }
      } catch (e: any) {
        setError(e?.response?.data?.detail || "No se pudo leer el PDF");
      }
    } else {
      await runDetection(f, 1);
    }
  };

  const runDetection = async (f: File, page: number) => {
    if (!template) return;
    setLoading(true);
    setError(null);
    try {
      const result = await detectAnswerKey(template.id, f, page);
      setAnswers(result.answers);
      setPreview(result.preview_image);
      setSelectedPage(page);
    } catch (e: any) {
      setError(e?.response?.data?.detail || "No se pudo detectar la clave de respuestas");
    } finally {
      setLoading(false);
    }
  };

  const handleAnswerChange = (qnum: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [qnum]: value || null }));
  };

  const handleSave = async () => {
    if (!template) return;
    setLoading(true);
    setError(null);
    try {
      const saved = await saveAnswerKey(template.id, keyName, answers);
      setAnswerKey(saved);
      setSavedKeys((prev) => [saved, ...prev]);
    } catch (e: any) {
      setError(e?.response?.data?.detail || "No se pudo guardar la clave");
    } finally {
      setLoading(false);
    }
  };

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

  const sortedQuestions = Object.keys(template.questions)
    .map(Number)
    .sort((a, b) => a - b);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-800">Clave de respuestas</h1>
        <p className="text-sm text-slate-500 mt-1">
          Sube la imagen o PDF de la hoja con las respuestas correctas marcadas en círculo rojo. Si subes un
          PDF de varias páginas (por ejemplo, el simulacro completo), elige la página que corresponde a la
          hoja de respuestas marcada.
        </p>
      </div>

      <div className="card space-y-4">
        <input
          type="file"
          accept="image/*,.pdf"
          className="input"
          onChange={(e) => e.target.files && handleFile(e.target.files[0])}
        />

        {pages.length > 1 && (
          <div>
            <p className="label">Selecciona la página con la clave de respuestas</p>
            <div className="flex gap-2 flex-wrap">
              {pages.map((p) => (
                <button
                  key={p.page}
                  className={`border rounded-lg overflow-hidden ${
                    selectedPage === p.page ? "border-brand-500 ring-2 ring-brand-300" : "border-slate-200"
                  }`}
                  onClick={() => file && runDetection(file, p.page)}
                >
                  <img src={p.thumbnail} alt={`Página ${p.page}`} className="h-32 object-contain" />
                  <p className="text-xs py-1">Página {p.page}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {loading && <p className="text-sm text-slate-500">Procesando…</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}

        {preview && (
          <div className="grid lg:grid-cols-2 gap-4">
            <div>
              <p className="label">Vista previa con detección</p>
              <img src={preview} alt="Vista previa" className="rounded-lg border border-slate-200 w-full" />
              <p className="text-xs text-slate-500 mt-2">
                Verde = se detectará como correcta una vez calificado · Naranja = sin marca roja detectada
                (verifica manualmente abajo)
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="label">Nombre de esta clave</label>
                <input className="input" value={keyName} onChange={(e) => setKeyName(e.target.value)} />
              </div>

              <div className="max-h-[420px] overflow-y-auto border border-slate-200 rounded-lg p-3">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {sortedQuestions.map((q) => (
                    <div key={q} className="flex items-center gap-2">
                      <span className="text-xs w-8 text-slate-500">#{q}</span>
                      <select
                        className="input py-1"
                        value={answers[String(q)] ?? ""}
                        onChange={(e) => handleAnswerChange(String(q), e.target.value)}
                      >
                        <option value="">—</option>
                        {OPTIONS.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              <button className="btn-primary w-full" onClick={handleSave} disabled={loading}>
                Guardar clave de respuestas
              </button>
            </div>
          </div>
        )}
      </div>

      {answerKey && (
        <div className="card border-brand-200 bg-brand-50">
          <p className="text-sm text-brand-800">
            Clave activa: <strong>{answerKey.name}</strong>
          </p>
        </div>
      )}

      {savedKeys.length > 0 && (
        <div className="card">
          <h2 className="font-semibold mb-3">Claves guardadas para esta plantilla</h2>
          <div className="space-y-2">
            {savedKeys.map((k) => (
              <div
                key={k.id}
                className={`flex items-center justify-between rounded-lg border px-3 py-2 ${
                  answerKey?.id === k.id ? "border-brand-400 bg-brand-50" : "border-slate-200"
                }`}
              >
                <p className="text-sm font-medium">{k.name}</p>
                <button className="btn-secondary" onClick={() => setAnswerKey(k)}>
                  {answerKey?.id === k.id ? "Activa" : "Usar"}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default AnswerKeyPage;
