import base64

import cv2
import numpy as np


def image_to_base64(image: np.ndarray, fmt: str = ".jpg") -> str:
    success, buffer = cv2.imencode(fmt, image, [cv2.IMWRITE_JPEG_QUALITY, 85])
    if not success:
        raise ValueError("No se pudo codificar la imagen")
    b64 = base64.b64encode(buffer).decode("utf-8")
    mime = "image/jpeg" if fmt == ".jpg" else "image/png"
    return f"data:{mime};base64,{b64}"


def draw_grid_overlay(
    image: np.ndarray,
    numbered_groups: dict,
    answers: dict | None = None,
    correctness: dict | None = None,
) -> np.ndarray:
    """Draw bubble bounding boxes and question numbers on a copy of the image."""
    out = image.copy()
    color_map = {
        "correct": (46, 204, 113),
        "incorrect": (60, 60, 231),
        "blank": (180, 180, 180),
        "multiple": (0, 165, 255),
        None: (255, 153, 0),
    }

    for qnum, group in numbered_groups.items():
        bbox = group["bbox"]
        x, y, w, h = bbox
        status = correctness.get(str(qnum)) if correctness else None
        color = color_map.get(status, (255, 153, 0))
        cv2.rectangle(out, (x - 4, y - 4), (x + w + 4, y + h + 4), color, 2)
        cv2.putText(
            out,
            str(qnum),
            (x - 28, y + h - 2),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.45,
            (33, 37, 41),
            1,
            cv2.LINE_AA,
        )

    return out
