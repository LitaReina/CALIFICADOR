from typing import Dict, List

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..omr.detect import auto_detect_grid, detect_answer_key
from ..omr.grading import template_questions_to_groups
from ..omr.preprocess import load_images_from_upload, warp_to_canvas
from ..omr.utils import draw_grid_overlay, image_to_base64

router = APIRouter(prefix="/api/templates", tags=["templates"])


@router.post("/detect-grid")
async def detect_grid(file: UploadFile = File(...)):
    content = await file.read()
    images = load_images_from_upload(file.filename, content)
    if not images:
        raise HTTPException(400, "No se pudo leer el archivo")

    warped = warp_to_canvas(images[0])
    columns = auto_detect_grid(warped)

    columns_payload = []
    numbered_groups = {}
    qnum = 1
    for col in columns:
        columns_payload.append(
            {
                "count": len(col),
                "groups": [g.to_dict() for g in col],
            }
        )
        for g in col:
            numbered_groups[str(qnum)] = g.to_dict()
            qnum += 1

    overlay = draw_grid_overlay(warped, numbered_groups)
    preview = image_to_base64(overlay)

    return {
        "canvas_width": warped.shape[1],
        "canvas_height": warped.shape[0],
        "columns": columns_payload,
        "preview_image": preview,
    }


@router.post("", response_model=schemas.TemplateOut)
def create_template(payload: schemas.TemplateCreate, db: Session = Depends(get_db)):
    template = models.Template(
        name=payload.name,
        canvas_width=payload.canvas_width,
        canvas_height=payload.canvas_height,
        questions={k: v.model_dump() for k, v in payload.questions.items()},
        subjects=[s.model_dump() for s in payload.subjects],
    )
    db.add(template)
    db.commit()
    db.refresh(template)
    return template


@router.get("", response_model=List[schemas.TemplateSummary])
def list_templates(db: Session = Depends(get_db)):
    templates = db.query(models.Template).order_by(models.Template.id.desc()).all()
    return [
        schemas.TemplateSummary(
            id=t.id,
            name=t.name,
            num_questions=len(t.questions),
            subjects=t.subjects,
        )
        for t in templates
    ]


@router.get("/{template_id}", response_model=schemas.TemplateOut)
def get_template(template_id: int, db: Session = Depends(get_db)):
    template = db.query(models.Template).filter(models.Template.id == template_id).first()
    if not template:
        raise HTTPException(404, "Plantilla no encontrada")
    return template


@router.delete("/{template_id}")
def delete_template(template_id: int, db: Session = Depends(get_db)):
    template = db.query(models.Template).filter(models.Template.id == template_id).first()
    if not template:
        raise HTTPException(404, "Plantilla no encontrada")
    db.delete(template)
    db.commit()
    return {"ok": True}


@router.post("/pages")
async def list_pages(file: UploadFile = File(...)):
    """Return a thumbnail preview of every page of an uploaded image/PDF.

    Useful when the uploaded file is a multi-page PDF (e.g. a full simulacro)
    so the user can pick which page contains the marked answer sheet.
    """
    content = await file.read()
    images = load_images_from_upload(file.filename, content)
    if not images:
        raise HTTPException(400, "No se pudo leer el archivo")

    import cv2

    pages = []
    for idx, img in enumerate(images, start=1):
        h, w = img.shape[:2]
        scale = 400 / max(h, w)
        thumb = cv2.resize(img, (int(w * scale), int(h * scale)))
        pages.append({"page": idx, "thumbnail": image_to_base64(thumb)})

    return {"pages": pages}


@router.post("/{template_id}/answer-key/detect")
async def detect_answer_key_endpoint(
    template_id: int,
    file: UploadFile = File(...),
    page: int = Form(1),
    db: Session = Depends(get_db),
):
    template = db.query(models.Template).filter(models.Template.id == template_id).first()
    if not template:
        raise HTTPException(404, "Plantilla no encontrada")

    content = await file.read()
    images = load_images_from_upload(file.filename, content)
    if not images:
        raise HTTPException(400, "No se pudo leer el archivo")

    page_idx = max(0, min(page - 1, len(images) - 1))
    warped = warp_to_canvas(images[page_idx])
    if warped.shape[1] != template.canvas_width or warped.shape[0] != template.canvas_height:
        import cv2

        warped = cv2.resize(warped, (template.canvas_width, template.canvas_height))

    numbered_groups = template_questions_to_groups(template.questions)
    answers: Dict[int, str] = detect_answer_key(warped, numbered_groups)
    answers_str = {str(k): v for k, v in answers.items()}

    overlay = draw_grid_overlay(
        warped,
        {k: v.to_dict() for k, v in numbered_groups.items()},
    )
    preview = image_to_base64(overlay)

    return {"answers": answers_str, "preview_image": preview}


@router.post("/{template_id}/answer-key", response_model=schemas.AnswerKeyOut)
def save_answer_key(template_id: int, payload: schemas.AnswerKeyCreate, db: Session = Depends(get_db)):
    template = db.query(models.Template).filter(models.Template.id == template_id).first()
    if not template:
        raise HTTPException(404, "Plantilla no encontrada")

    answer_key = models.AnswerKey(template_id=template_id, name=payload.name, answers=payload.answers)
    db.add(answer_key)
    db.commit()
    db.refresh(answer_key)
    return answer_key


@router.get("/{template_id}/answer-keys", response_model=List[schemas.AnswerKeyOut])
def list_answer_keys(template_id: int, db: Session = Depends(get_db)):
    return db.query(models.AnswerKey).filter(models.AnswerKey.template_id == template_id).order_by(
        models.AnswerKey.id.desc()
    ).all()
