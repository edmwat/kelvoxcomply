from pydantic import BaseModel
from datetime import date, datetime
from typing import Optional


class LoanRead(BaseModel):
    id: int
    loan_id: str
    borrower_name: str
    borrower_id: Optional[str]
    loan_amount: float
    disbursement_date: Optional[date]
    due_date: Optional[date]
    outstanding_balance: float
    days_in_arrears: int
    loan_status: str
    loan_officer: Optional[str]
    product_type: Optional[str]

    class Config:
        from_attributes = True
