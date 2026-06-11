from typing import List

import cv2
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from .. import models
from ..database import get_db
from ..omr.grading import grade_sheet
from ..omr.preprocess import load_images_from_upload, warp_to_canvas
from ..omr.utils import draw_grid_overlay, image_to_base64

router = APIRouter(prefix="/api/grade", tags=["grading"])


@router.post("")
async def grade_sheets(
    template_id: int = Form(...),
    answer_key_id: int = Form(...),
    files: List[UploadFile] = File(...),
    db: Session = Depends(get_db),
):
    template = db.query(models.Template).filter(models.Template.id == template_id).first()
    if not template:
        raise HTTPException(404, "Plantilla no encontrada")

    answer_key = db.query(models.AnswerKey).filter(models.AnswerKey.id == answer_key_id).first()
    if not answer_key:
        raise HTTPException(404, "Clave de respuestas no encontrada")

    results = []

    for file in files:
        content = await file.read()
        try:
            images = load_images_from_upload(file.filename, content)
        except ValueError as exc:
            raise HTTPException(400, f"{file.filename}: {exc}")

        for page_idx, raw_img in enumerate(images, start=1):
            warped = warp_to_canvas(raw_img)
            if warped.shape[1] != template.canvas_width or warped.shape[0] != template.canvas_height:
                warped = cv2.resize(warped, (template.canvas_width, template.canvas_height))

            graded = grade_sheet(warped, template.questions, template.subjects, answer_key.answers)

            overlay = draw_grid_overlay(
                warped,
                graded["numbered_groups"],
                graded["answers"],
                graded["correctness"],
            )
            preview = image_to_base64(overlay)

            results.append(
                {
                    "file_name": file.filename,
                    "page_number": page_idx,
                    "student_name": "",
                    "course": "",
                    "school": "",
                    "code": "",
                    "answers": graded["answers"],
                    "correctness": graded["correctness"],
                    "subjects": graded["subjects"],
                    "total_correct": graded["total_correct"],
                    "total_incorrect": graded["total_incorrect"],
                    "total_blank": graded["total_blank"],
                    "total_questions": graded["total_questions"],
                    "score_percentage": graded["score_percentage"],
                    "preview_image": preview,
                }
            )

    return {"results": results}
