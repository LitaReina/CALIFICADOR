import React, { createContext, useContext, useEffect, useState } from "react";
import type { AnswerKeyOut, StudentReport, TemplateOut } from "../types";

interface AppState {
  template: TemplateOut | null;
  setTemplate: (t: TemplateOut | null) => void;
  answerKey: AnswerKeyOut | null;
  setAnswerKey: (a: AnswerKeyOut | null) => void;
  results: StudentReport[];
  setResults: React.Dispatch<React.SetStateAction<StudentReport[]>>;
}

const AppContext = createContext<AppState | null>(null);

const STORAGE_KEY = "calificador_state_v1";

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [template, setTemplate] = useState<TemplateOut | null>(null);
  const [answerKey, setAnswerKey] = useState<AnswerKeyOut | null>(null);
  const [results, setResults] = useState<StudentReport[]>([]);

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed.template) setTemplate(parsed.template);
        if (parsed.answerKey) setAnswerKey(parsed.answerKey);
        if (parsed.results) setResults(parsed.results);
      } catch {
        // ignore corrupted state
      }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ template, answerKey, results }));
  }, [template, answerKey, results]);

  return (
    <AppContext.Provider value={{ template, setTemplate, answerKey, setAnswerKey, results, setResults }}>
      {children}
    </AppContext.Provider>
  );
};

export const useAppState = (): AppState => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppState debe usarse dentro de AppProvider");
  return ctx;
};
