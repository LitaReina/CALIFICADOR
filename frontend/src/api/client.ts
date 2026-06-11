import axios from "axios";
import type {
  AnswerKeyOut,
  DetectGridResponse,
  StudentReport,
  TemplateOut,
  TemplateSummary,
} from "../types";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
});

export default api;

export const detectGrid = async (file: File): Promise<DetectGridResponse> => {
  const form = new FormData();
  form.append("file", file);
  const { data } = await api.post("/templates/detect-grid", form);
  return data;
};

export const createTemplate = async (payload: {
  name: string;
  canvas_width: number;
  canvas_height: number;
  questions: Record<string, { bbox: number[]; options: { x: number; y: number; w: number; h: number }[] }>;
  subjects: { name: string; start: number; end: number }[];
}): Promise<TemplateOut> => {
  const { data } = await api.post("/templates", payload);
  return data;
};

export const listTemplates = async (): Promise<TemplateSummary[]> => {
  const { data } = await api.get("/templates");
  return data;
};

export const getTemplate = async (id: number): Promise<TemplateOut> => {
  const { data } = await api.get(`/templates/${id}`);
  return data;
};

export const deleteTemplate = async (id: number): Promise<void> => {
  await api.delete(`/templates/${id}`);
};

export const listPages = async (file: File): Promise<{ pages: { page: number; thumbnail: string }[] }> => {
  const form = new FormData();
  form.append("file", file);
  const { data } = await api.post("/templates/pages", form);
  return data;
};

export const detectAnswerKey = async (
  templateId: number,
  file: File,
  page = 1
): Promise<{ answers: Record<string, string | null>; preview_image: string }> => {
  const form = new FormData();
  form.append("file", file);
  form.append("page", String(page));
  const { data } = await api.post(`/templates/${templateId}/answer-key/detect`, form);
  return data;
};

export const saveAnswerKey = async (
  templateId: number,
  name: string,
  answers: Record<string, string | null>
): Promise<AnswerKeyOut> => {
  const { data } = await api.post(`/templates/${templateId}/answer-key`, { name, answers });
  return data;
};

export const listAnswerKeys = async (templateId: number): Promise<AnswerKeyOut[]> => {
  const { data } = await api.get(`/templates/${templateId}/answer-keys`);
  return data;
};

export const gradeSheets = async (
  templateId: number,
  answerKeyId: number,
  files: File[]
): Promise<{ results: StudentReport[] }> => {
  const form = new FormData();
  form.append("template_id", String(templateId));
  form.append("answer_key_id", String(answerKeyId));
  files.forEach((f) => form.append("files", f));
  const { data } = await api.post("/grade", form);
  return data;
};

export const exportExcel = async (students: StudentReport[], templateName?: string) => {
  const { data } = await api.post(
    "/reports/export/excel",
    { students, template_name: templateName },
    { responseType: "blob" }
  );
  return data as Blob;
};

export const exportPdf = async (students: StudentReport[], templateName?: string) => {
  const { data } = await api.post(
    "/reports/export/pdf",
    { students, template_name: templateName },
    { responseType: "blob" }
  );
  return data as Blob;
};
