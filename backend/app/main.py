from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import engine, Base, SessionLocal
from .models import mfi, loan, upload, transaction, compliance_event, user  # noqa: F401
from .api.routes import mfi as mfi_routes
from .api.routes import uploads as upload_routes
from .api.routes import dashboard as dashboard_routes
from .api.routes import reports as report_routes
from .api.routes import aml as aml_routes
from .api.routes import calendar as calendar_routes
from .api.routes import auth as auth_routes
from .api.routes import demo as demo_routes
from .config import settings


def _seed_admin():
    from .models.user import User
    from .core.security import hash_password
    db = SessionLocal()
    try:
        if not db.query(User).filter(User.role == "admin").first():
            admin = User(
                email="admin@kelvoxcomply.com",
                hashed_password=hash_password("admin1234"),
                full_name="System Admin",
                role="admin",
            )
            db.add(admin)
            db.commit()
            print("Admin created: admin@kelvoxcomply.com / admin1234")
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    _seed_admin()
    yield


app = FastAPI(title=settings.app_name, version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_routes.router, prefix="/api/v1")
app.include_router(demo_routes.router, prefix="/api/v1")
app.include_router(mfi_routes.router, prefix="/api/v1")
app.include_router(upload_routes.router, prefix="/api/v1")
app.include_router(dashboard_routes.router, prefix="/api/v1")
app.include_router(report_routes.router, prefix="/api/v1")
app.include_router(aml_routes.router, prefix="/api/v1")
app.include_router(calendar_routes.router, prefix="/api/v1")


@app.get("/")
def root():
    return {"app": settings.app_name, "status": "running"}
