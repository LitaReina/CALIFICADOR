from typing import Dict, List, Optional

from pydantic import BaseModel


class BubbleSchema(BaseModel):
    x: int
    y: int
    w: int
    h: int


class QuestionGroupSchema(BaseModel):
    bbox: List[int]
    options: List[BubbleSchema]


class SubjectRange(BaseModel):
    name: str
    start: int
    end: int


class TemplateCreate(BaseModel):
    name: str
    canvas_width: int
    canvas_height: int
    questions: Dict[str, QuestionGroupSchema]
    subjects: List[SubjectRange]


class TemplateOut(BaseModel):
    id: int
    name: str
    canvas_width: int
    canvas_height: int
    questions: Dict[str, QuestionGroupSchema]
    subjects: List[SubjectRange]

    class Config:
        from_attributes = True


class TemplateSummary(BaseModel):
    id: int
    name: str
    num_questions: int
    subjects: List[SubjectRange]

    class Config:
        from_attributes = True


class AnswerKeyCreate(BaseModel):
    name: str = "Clave de respuestas"
    answers: Dict[str, Optional[str]]


class AnswerKeyOut(BaseModel):
    id: int
    template_id: int
    name: str
    answers: Dict[str, Optional[str]]

    class Config:
        from_attributes = True


class SubjectScore(BaseModel):
    name: str
    total: int
    correct: int
    incorrect: int
    blank: int
    multiple: int
    score: float


class StudentReport(BaseModel):
    file_name: str
    page_number: int
    student_name: str
    course: str
    school: str
    code: str
    answers: Dict[str, Optional[str]]
    correctness: Dict[str, str]  # "correct" | "incorrect" | "blank" | "multiple"
    subjects: List[SubjectScore]
    total_correct: int
    total_incorrect: int
    total_blank: int
    total_questions: int
    score_percentage: float
    preview_image: Optional[str] = None


class ConsolidatedRequest(BaseModel):
    students: List[StudentReport]
    template_name: Optional[str] = None
