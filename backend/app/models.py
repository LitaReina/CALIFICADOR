import datetime

from sqlalchemy import JSON, Column, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import relationship

from .database import Base


class Template(Base):
    __tablename__ = "templates"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    canvas_width = Column(Integer, nullable=False)
    canvas_height = Column(Integer, nullable=False)
    questions = Column(JSON, nullable=False)  # {"1": {bbox, options:[{x,y,w,h}]}, ...}
    subjects = Column(JSON, nullable=False)  # [{"name": "...", "start": 1, "end": 25}]
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    answer_keys = relationship("AnswerKey", back_populates="template", cascade="all, delete-orphan")


class AnswerKey(Base):
    __tablename__ = "answer_keys"

    id = Column(Integer, primary_key=True, index=True)
    template_id = Column(Integer, ForeignKey("templates.id"), nullable=False)
    name = Column(String, nullable=False, default="Clave de respuestas")
    answers = Column(JSON, nullable=False)  # {"1": "A", "2": "C", ...}
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    template = relationship("Template", back_populates="answer_keys")
