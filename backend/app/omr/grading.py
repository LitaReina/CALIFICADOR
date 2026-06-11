"""Grading logic: combine a template, an answer key and detected marks."""
from __future__ import annotations

from typing import Dict, Optional

from .detect import Bubble, QuestionGroup, detect_student_answers


def template_questions_to_groups(questions: Dict[str, dict]) -> Dict[int, QuestionGroup]:
    groups: Dict[int, QuestionGroup] = {}
    for qnum_str, data in questions.items():
        options = [Bubble(**opt) for opt in data["options"]]
        groups[int(qnum_str)] = QuestionGroup(options=options, bbox=tuple(data["bbox"]))
    return groups


def grade_sheet(warped_bgr, template_questions: Dict[str, dict], subjects, answer_key: Dict[str, Optional[str]]):
    numbered_groups = template_questions_to_groups(template_questions)
    detected = detect_student_answers(warped_bgr, numbered_groups)

    answers: Dict[str, Optional[str]] = {}
    correctness: Dict[str, str] = {}

    for qnum, group in numbered_groups.items():
        student_answer = detected.get(qnum)
        correct_answer = answer_key.get(str(qnum))
        answers[str(qnum)] = student_answer

        if student_answer == "MULTIPLE":
            correctness[str(qnum)] = "multiple"
        elif student_answer is None:
            correctness[str(qnum)] = "blank"
        elif correct_answer is None:
            correctness[str(qnum)] = "blank"
        elif student_answer == correct_answer:
            correctness[str(qnum)] = "correct"
        else:
            correctness[str(qnum)] = "incorrect"

    subject_scores = []
    total_correct = 0
    total_incorrect = 0
    total_blank = 0
    total_questions = 0

    for subj in subjects:
        s_correct = s_incorrect = s_blank = s_multiple = 0
        for qnum in range(subj["start"], subj["end"] + 1):
            status = correctness.get(str(qnum))
            if status == "correct":
                s_correct += 1
            elif status == "incorrect":
                s_incorrect += 1
            elif status == "multiple":
                s_multiple += 1
            else:
                s_blank += 1
        s_total = subj["end"] - subj["start"] + 1
        subject_scores.append(
            {
                "name": subj["name"],
                "total": s_total,
                "correct": s_correct,
                "incorrect": s_incorrect,
                "blank": s_blank,
                "multiple": s_multiple,
                "score": round((s_correct / s_total) * 100, 2) if s_total else 0,
            }
        )
        total_correct += s_correct
        total_incorrect += s_incorrect
        total_blank += s_blank + s_multiple
        total_questions += s_total

    score_percentage = round((total_correct / total_questions) * 100, 2) if total_questions else 0

    return {
        "answers": answers,
        "correctness": correctness,
        "subjects": subject_scores,
        "total_correct": total_correct,
        "total_incorrect": total_incorrect,
        "total_blank": total_blank,
        "total_questions": total_questions,
        "score_percentage": score_percentage,
        "numbered_groups": {str(k): v.to_dict() for k, v in numbered_groups.items()},
    }
