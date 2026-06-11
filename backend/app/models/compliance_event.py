from sqlalchemy import Column, Integer, String, Date, DateTime, ForeignKey, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from ..database import Base


class ComplianceEvent(Base):
    __tablename__ = "compliance_events"

    id = Column(Integer, primary_key=True, index=True)
    mfi_id = Column(Integer, ForeignKey("mfis.id"), nullable=False)
    title = Column(String, nullable=False)
    description = Column(String)
    due_date = Column(Date, nullable=False)
    category = Column(String, default="cbk_return")  # cbk_return, aml, prudential, other
    is_completed = Column(Boolean, default=False)
    completed_at = Column(DateTime(timezone=True))
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    mfi = relationship("MFI")
