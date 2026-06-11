from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response, HTMLResponse
from sqlalchemy.orm import Session
from ...database import get_db
from ...models.mfi import MFI
from ...models.user import User
from ...reports.cbk_report import generate_pdf, render_html
from ...core.deps import require_mfi_access
from datetime import date

router = APIRouter(prefix="/mfis/{mfi_id}/reports", tags=["Reports"])


@router.get("/cbk/pdf")
def download_cbk_pdf(mfi_id: int, db: Session = Depends(get_db), _auth: User = Depends(require_mfi_access)):
    mfi = db.query(MFI).filter(MFI.id == mfi_id).first()
    if not mfi:
        raise HTTPException(status_code=404, detail="MFI not found")
    pdf_bytes = generate_pdf(mfi_id, db)
    filename = f"CBK_Return_{mfi.cbk_license_number}_{date.today().isoformat()}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/cbk/preview", response_class=HTMLResponse)
def preview_cbk_report(mfi_id: int, db: Session = Depends(get_db), _auth: User = Depends(require_mfi_access)):
    mfi = db.query(MFI).filter(MFI.id == mfi_id).first()
    if not mfi:
        raise HTTPException(status_code=404, detail="MFI not found")
    return render_html(mfi_id, db)
