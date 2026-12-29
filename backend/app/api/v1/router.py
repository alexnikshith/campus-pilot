from fastapi import APIRouter
from app.api.v1.routes import (
    health,
    system,
    auth,
    profile,
    assessment,
    study_plan,
    coding,
    resume,
    mock_interview,
    study_assistant,
    opportunity,
    marketplace,
    community,
    facility,
    admin,
    notifications,
    lost_found,
    calendar,
    messages,
)

api_v1_router = APIRouter()
api_v1_router.include_router(health.router)
api_v1_router.include_router(system.router)
api_v1_router.include_router(auth.router)
api_v1_router.include_router(profile.router)
api_v1_router.include_router(assessment.router)
api_v1_router.include_router(study_plan.router)
api_v1_router.include_router(coding.router)
api_v1_router.include_router(resume.router)
api_v1_router.include_router(mock_interview.router)
api_v1_router.include_router(study_assistant.router)
api_v1_router.include_router(opportunity.router)
api_v1_router.include_router(marketplace.router)
api_v1_router.include_router(community.router)
api_v1_router.include_router(facility.router)
api_v1_router.include_router(admin.router)
api_v1_router.include_router(admin.dashboard_router)
api_v1_router.include_router(notifications.router)
api_v1_router.include_router(lost_found.router)
api_v1_router.include_router(calendar.router)
api_v1_router.include_router(messages.router)
