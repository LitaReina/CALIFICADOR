import io

import pandas as pd
from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from reportlab.lib import colors
from reportlab.lib.pagesizes import landscape, letter
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from .. import schemas

router = APIRouter(prefix="/api/reports", tags=["reports"])


def _build_dataframe(students):
    rows = []
    subject_names = [s.name for s in students[0].subjects] if students else []

    for student in students:
        row = {
            "Estudiante": student.student_name or "(sin nombre)",
            "Curso": student.course,
            "Colegio": student.school,
            "Código": student.code,
            "Archivo": student.file_name,
        }
        for subj in student.subjects:
            row[f"{subj.name} - Correctas"] = subj.correct
            row[f"{subj.name} - Incorrectas"] = subj.incorrect
            row[f"{subj.name} - Sin marcar"] = subj.blank
            row[f"{subj.name} - %"] = subj.score
        row["Total correctas"] = student.total_correct
        row["Total incorrectas"] = student.total_incorrect
        row["Sin marcar/Múltiples"] = student.total_blank
        row["Puntaje (%)"] = student.score_percentage
        rows.append(row)

    return pd.DataFrame(rows), subject_names


@router.post("/export/excel")
def export_excel(payload: schemas.ConsolidatedRequest):
    df, _ = _build_dataframe(payload.students)

    buffer = io.BytesIO()
    with pd.ExcelWriter(buffer, engine="openpyxl") as writer:
        df.to_excel(writer, index=False, sheet_name="Reporte")

        workbook = writer.book
        worksheet = writer.sheets["Reporte"]
        for column_cells in worksheet.columns:
            length = max(len(str(cell.value)) if cell.value is not None else 0 for cell in column_cells)
            worksheet.column_dimensions[column_cells[0].column_letter].width = min(max(length + 2, 10), 40)

    buffer.seek(0)
    headers = {"Content-Disposition": "attachment; filename=reporte_calificador.xlsx"}
    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers=headers,
    )


@router.post("/export/pdf")
def export_pdf(payload: schemas.ConsolidatedRequest):
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=landscape(letter))
    styles = getSampleStyleSheet()
    elements = [Paragraph("Reporte de Calificación - Simulacro", styles["Title"]), Spacer(1, 12)]

    if payload.template_name:
        elements.append(Paragraph(f"Plantilla: {payload.template_name}", styles["Normal"]))
        elements.append(Spacer(1, 12))

    header = ["Estudiante", "Curso", "Colegio"]
    if payload.students:
        header += [s.name for s in payload.students[0].subjects]
    header += ["Total correctas", "Total incorrectas", "Puntaje (%)"]

    data = [header]
    for student in payload.students:
        row = [student.student_name or "(sin nombre)", student.course, student.school]
        row += [f"{s.correct}/{s.total}" for s in student.subjects]
        row += [student.total_correct, student.total_incorrect, f"{student.score_percentage}%"]
        data.append(row)

    table = Table(data, repeatRows=1)
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#4338CA")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTSIZE", (0, 0), (-1, -1), 7),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F3F4F6")]),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ]
        )
    )
    elements.append(table)

    doc.build(elements)
    buffer.seek(0)
    headers = {"Content-Disposition": "attachment; filename=reporte_calificador.pdf"}
    return StreamingResponse(buffer, media_type="application/pdf", headers=headers)
