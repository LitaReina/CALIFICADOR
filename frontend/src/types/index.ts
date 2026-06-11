export interface Bubble {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface QuestionGroup {
  bbox: number[];
  options: Bubble[];
}

export interface SubjectRange {
  name: string;
  start: number;
  end: number;
}

export interface TemplateSummary {
  id: number;
  name: string;
  num_questions: number;
  subjects: SubjectRange[];
}

export interface TemplateOut {
  id: number;
  name: string;
  canvas_width: number;
  canvas_height: number;
  questions: Record<string, QuestionGroup>;
  subjects: SubjectRange[];
}

export interface AnswerKeyOut {
  id: number;
  template_id: number;
  name: string;
  answers: Record<string, string | null>;
}

export interface SubjectScore {
  name: string;
  total: number;
  correct: number;
  incorrect: number;
  blank: number;
  multiple: number;
  score: number;
}

export interface StudentReport {
  file_name: string;
  page_number: number;
  student_name: string;
  course: string;
  school: string;
  code: string;
  answers: Record<string, string | null>;
  correctness: Record<string, string>;
  subjects: SubjectScore[];
  total_correct: number;
  total_incorrect: number;
  total_blank: number;
  total_questions: number;
  score_percentage: number;
  preview_image?: string;
}

export interface DetectedColumn {
  count: number;
  groups: QuestionGroup[];
}

export interface DetectGridResponse {
  canvas_width: number;
  canvas_height: number;
  columns: DetectedColumn[];
  preview_image: string;
}
