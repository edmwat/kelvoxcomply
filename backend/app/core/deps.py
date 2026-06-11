"""
FastAPI dependencies for authentication and MFI-scoped access control.
"""
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError
from sqlalchemy.orm import Session
from ..database import get_db
from ..models.user import User
from .security import decode_token

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")


def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    try:
        payload = decode_token(token)
        user_id: int = payload.get("sub")
        if user_id is None:
            raise _credentials_error()
    except JWTError:
        raise _credentials_error()

    user = db.query(User).filter(User.id == int(user_id)).first()
    if not user or not user.is_active:
        raise _credentials_error()
    return user


def get_current_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user


def require_mfi_access(mfi_id: int, current_user: User = Depends(get_current_user)) -> User:
    """Admins can access any MFI. MFI users can only access their own MFI."""
    if current_user.role == "admin":
        return current_user
    if current_user.mfi_id != mfi_id:
        raise HTTPException(status_code=403, detail="Access denied to this MFI")
    return current_user


def _credentials_error():
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
