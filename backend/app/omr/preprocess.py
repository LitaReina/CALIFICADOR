"""Image loading and perspective normalization utilities."""
from __future__ import annotations

import io
from typing import List

import cv2
import fitz  # PyMuPDF
import numpy as np

# Canonical size every answer sheet is warped to before grid detection.
CANVAS_WIDTH = 1700
CANVAS_HEIGHT = 2200


def load_images_from_upload(filename: str, content: bytes) -> List[np.ndarray]:
    """Return a list of BGR images (np.ndarray) from an uploaded file.

    Supports PDF (one image per page) and common raster formats.
    """
    lower = filename.lower()
    if lower.endswith(".pdf"):
        return _load_pdf(content)
    return [_load_raster(content)]


def _load_raster(content: bytes) -> np.ndarray:
    arr = np.frombuffer(content, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("No se pudo leer la imagen. Formato no soportado.")
    return img


def _load_pdf(content: bytes) -> List[np.ndarray]:
    images: List[np.ndarray] = []
    doc = fitz.open(stream=content, filetype="pdf")
    zoom = 200 / 72  # ~200 DPI
    matrix = fitz.Matrix(zoom, zoom)
    for page in doc:
        pix = page.get_pixmap(matrix=matrix, alpha=False)
        img_bytes = pix.tobytes("png")
        arr = np.frombuffer(img_bytes, dtype=np.uint8)
        img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if img is not None:
            images.append(img)
    doc.close()
    return images


def order_points(pts: np.ndarray) -> np.ndarray:
    """Order 4 points as top-left, top-right, bottom-right, bottom-left."""
    rect = np.zeros((4, 2), dtype="float32")
    s = pts.sum(axis=1)
    rect[0] = pts[np.argmin(s)]
    rect[2] = pts[np.argmax(s)]
    diff = np.diff(pts, axis=1)
    rect[1] = pts[np.argmin(diff)]
    rect[3] = pts[np.argmax(diff)]
    return rect


def find_document_contour(image: np.ndarray) -> np.ndarray | None:
    """Try to find the 4-corner contour of the answer sheet page."""
    h, w = image.shape[:2]
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)
    edged = cv2.Canny(blurred, 50, 150)
    edged = cv2.dilate(edged, np.ones((5, 5), np.uint8), iterations=2)

    contours, _ = cv2.findContours(edged, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        return None

    contours = sorted(contours, key=cv2.contourArea, reverse=True)[:5]
    image_area = h * w

    for c in contours:
        peri = cv2.arcLength(c, True)
        approx = cv2.approxPolyDP(c, 0.02 * peri, True)
        area = cv2.contourArea(c)
        if len(approx) == 4 and area > 0.4 * image_area:
            return approx.reshape(4, 2).astype("float32")

    return None


def warp_to_canvas(image: np.ndarray) -> np.ndarray:
    """Detect the page and warp it to a fixed canonical canvas.

    Falls back to a plain resize if no document contour is found.
    """
    contour = find_document_contour(image)

    if contour is not None:
        rect = order_points(contour)
        dst = np.array(
            [
                [0, 0],
                [CANVAS_WIDTH - 1, 0],
                [CANVAS_WIDTH - 1, CANVAS_HEIGHT - 1],
                [0, CANVAS_HEIGHT - 1],
            ],
            dtype="float32",
        )
        matrix = cv2.getPerspectiveTransform(rect, dst)
        warped = cv2.warpPerspective(image, matrix, (CANVAS_WIDTH, CANVAS_HEIGHT))
        return warped

    return cv2.resize(image, (CANVAS_WIDTH, CANVAS_HEIGHT), interpolation=cv2.INTER_AREA)
