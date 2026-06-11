"""Bubble-grid detection and mark recognition for OMR answer sheets."""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple

import cv2
import numpy as np

OPTION_LETTERS = ["A", "B", "C", "D", "E"]


@dataclass
class Bubble:
    x: int
    y: int
    w: int
    h: int

    @property
    def cx(self) -> float:
        return self.x + self.w / 2

    @property
    def cy(self) -> float:
        return self.y + self.h / 2

    def to_dict(self) -> dict:
        return {"x": self.x, "y": self.y, "w": self.w, "h": self.h}


@dataclass
class QuestionGroup:
    options: List[Bubble]
    bbox: Tuple[int, int, int, int] = field(default_factory=tuple)

    def to_dict(self) -> dict:
        return {
            "bbox": list(self.bbox),
            "options": [b.to_dict() for b in self.options],
        }


def _binary_image(gray: np.ndarray) -> np.ndarray:
    blurred = cv2.GaussianBlur(gray, (3, 3), 0)
    binary = cv2.adaptiveThreshold(
        blurred,
        255,
        cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv2.THRESH_BINARY_INV,
        31,
        10,
    )
    return binary


def detect_raw_bubbles(warped_bgr: np.ndarray) -> List[Bubble]:
    """Find candidate oval/circle bubble shapes on a warped sheet image."""
    gray = cv2.cvtColor(warped_bgr, cv2.COLOR_BGR2GRAY)
    binary = _binary_image(gray)

    contours, _ = cv2.findContours(binary, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)

    bubbles: List[Bubble] = []
    for c in contours:
        x, y, w, h = cv2.boundingRect(c)
        area = w * h
        if area < 120 or area > 2200:
            continue
        aspect = w / float(h)
        if aspect < 0.55 or aspect > 1.8:
            continue
        if w < 10 or h < 10 or w > 60 or h > 60:
            continue
        # Solidity check - filter out text/noise blobs
        contour_area = cv2.contourArea(c)
        if contour_area <= 0:
            continue
        extent = contour_area / area
        if extent < 0.45:
            continue
        bubbles.append(Bubble(x, y, w, h))

    return _dedupe_bubbles(bubbles)


def _dedupe_bubbles(bubbles: List[Bubble]) -> List[Bubble]:
    """Merge duplicate detections (e.g. inner/outer contour of the same oval)."""
    if not bubbles:
        return bubbles

    # Largest first so we keep the outer contour as the representative.
    bubbles_sorted = sorted(bubbles, key=lambda b: b.w * b.h, reverse=True)
    kept: List[Bubble] = []

    for b in bubbles_sorted:
        duplicate = False
        for k in kept:
            if abs(k.cx - b.cx) < max(k.w, b.w) * 0.5 and abs(k.cy - b.cy) < max(k.h, b.h) * 0.5:
                duplicate = True
                break
        if not duplicate:
            kept.append(b)

    return kept


def _median_dims(bubbles: List[Bubble]) -> Tuple[float, float]:
    widths = sorted(b.w for b in bubbles)
    heights = sorted(b.h for b in bubbles)
    mid = len(widths) // 2
    return widths[mid], heights[mid]


def group_into_questions(bubbles: List[Bubble]) -> List[QuestionGroup]:
    """Cluster bubbles into question rows (groups of A/B/C/D/E options)."""
    if not bubbles:
        return []

    med_w, med_h = _median_dims(bubbles)
    bubbles = sorted(bubbles, key=lambda b: b.cy)

    # Bucket into horizontal "rows" using a y tolerance.
    rows: List[List[Bubble]] = []
    y_tol = med_h * 0.7
    for b in bubbles:
        placed = False
        for row in rows:
            if abs(row[0].cy - b.cy) <= y_tol:
                row.append(b)
                placed = True
                break
        if not placed:
            rows.append([b])

    groups: List[QuestionGroup] = []
    gap_threshold = med_w * 2.2

    for row in rows:
        row_sorted = sorted(row, key=lambda b: b.cx)
        current: List[Bubble] = [row_sorted[0]]
        for b in row_sorted[1:]:
            prev = current[-1]
            gap = b.cx - prev.cx
            if gap > gap_threshold:
                groups.append(_finalize_group(current))
                current = [b]
            else:
                current.append(b)
        groups.append(_finalize_group(current))

    # Drop groups that don't look like a plausible question (1-5 options)
    groups = [g for g in groups if 2 <= len(g.options) <= 5]
    return groups


def _finalize_group(options: List[Bubble]) -> QuestionGroup:
    xs = [b.x for b in options]
    ys = [b.y for b in options]
    xe = [b.x + b.w for b in options]
    ye = [b.y + b.h for b in options]
    bbox = (min(xs), min(ys), max(xe) - min(xs), max(ye) - min(ys))
    return QuestionGroup(options=options, bbox=bbox)


def cluster_into_columns(groups: List[QuestionGroup]) -> List[List[QuestionGroup]]:
    """Cluster question groups into vertical columns based on x overlap."""
    if not groups:
        return []

    groups_sorted = sorted(groups, key=lambda g: g.bbox[0])
    columns: List[List[QuestionGroup]] = []

    for g in groups_sorted:
        gx0 = g.bbox[0]
        gx1 = g.bbox[0] + g.bbox[2]
        placed = False
        for col in columns:
            cx0 = min(c.bbox[0] for c in col)
            cx1 = max(c.bbox[0] + c.bbox[2] for c in col)
            overlap = min(gx1, cx1) - max(gx0, cx0)
            min_width = min(gx1 - gx0, cx1 - cx0)
            if overlap > 0.4 * min_width:
                col.append(g)
                placed = True
                break
        if not placed:
            columns.append([g])

    for col in columns:
        col.sort(key=lambda g: g.bbox[1])

    columns.sort(key=lambda col: min(g.bbox[0] for g in col))
    return columns


def auto_detect_grid(warped_bgr: np.ndarray) -> List[List[QuestionGroup]]:
    bubbles = detect_raw_bubbles(warped_bgr)
    groups = group_into_questions(bubbles)
    columns = cluster_into_columns(groups)
    return columns


# ---------------------------------------------------------------------------
# Mark recognition
# ---------------------------------------------------------------------------

RED_RANGES = [
    ((0, 70, 50), (10, 255, 255)),
    ((170, 70, 50), (180, 255, 255)),
]


def _red_mask(warped_bgr: np.ndarray) -> np.ndarray:
    hsv = cv2.cvtColor(warped_bgr, cv2.COLOR_BGR2HSV)
    mask = np.zeros(hsv.shape[:2], dtype=np.uint8)
    for lower, upper in RED_RANGES:
        mask |= cv2.inRange(hsv, np.array(lower), np.array(upper))
    return mask


def detect_answer_key(
    warped_bgr: np.ndarray, numbered_groups: Dict[int, QuestionGroup]
) -> Dict[int, Optional[str]]:
    """Detect which option is circled in red for each question."""
    mask = _red_mask(warped_bgr)
    answers: Dict[int, Optional[str]] = {}

    for qnum, group in numbered_groups.items():
        med_w = int(np.mean([b.w for b in group.options]))
        med_h = int(np.mean([b.h for b in group.options]))
        pad_x = int(med_w * 0.9)
        pad_y = int(med_h * 0.9)

        best_letter = None
        best_score = 0.0
        for idx, bubble in enumerate(group.options):
            x0 = max(0, bubble.x - pad_x)
            y0 = max(0, bubble.y - pad_y)
            x1 = min(mask.shape[1], bubble.x + bubble.w + pad_x)
            y1 = min(mask.shape[0], bubble.y + bubble.h + pad_y)
            region = mask[y0:y1, x0:x1]
            if region.size == 0:
                continue
            score = float(np.count_nonzero(region)) / region.size
            if score > best_score:
                best_score = score
                best_letter = OPTION_LETTERS[idx]

        answers[qnum] = best_letter if best_score > 0.03 else None

    return answers


def detect_student_answers(
    warped_bgr: np.ndarray, numbered_groups: Dict[int, QuestionGroup]
) -> Dict[int, Optional[str]]:
    """Detect which bubble is filled in for each question."""
    gray = cv2.cvtColor(warped_bgr, cv2.COLOR_BGR2GRAY)
    binary = cv2.adaptiveThreshold(
        cv2.GaussianBlur(gray, (3, 3), 0),
        255,
        cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv2.THRESH_BINARY_INV,
        35,
        10,
    )

    answers: Dict[int, Optional[str]] = {}

    for qnum, group in numbered_groups.items():
        fills = []
        for bubble in group.options:
            margin_x = max(1, int(bubble.w * 0.18))
            margin_y = max(1, int(bubble.h * 0.18))
            x0 = bubble.x + margin_x
            y0 = bubble.y + margin_y
            x1 = bubble.x + bubble.w - margin_x
            y1 = bubble.y + bubble.h - margin_y
            region = binary[y0:y1, x0:x1]
            if region.size == 0:
                fills.append(0.0)
                continue
            fill_ratio = float(np.count_nonzero(region)) / region.size
            fills.append(fill_ratio)

        if not fills:
            answers[qnum] = None
            continue

        fills_arr = np.array(fills)
        max_idx = int(np.argmax(fills_arr))
        max_val = fills_arr[max_idx]

        FILLED_THRESHOLD = 0.35
        DOMINANCE_RATIO = 1.6

        if max_val < FILLED_THRESHOLD:
            answers[qnum] = None
            continue

        others = np.delete(fills_arr, max_idx)
        second = others.max() if others.size else 0.0

        if second >= FILLED_THRESHOLD * 0.85 and max_val < second * DOMINANCE_RATIO:
            answers[qnum] = "MULTIPLE"
        else:
            answers[qnum] = OPTION_LETTERS[max_idx]

    return answers
