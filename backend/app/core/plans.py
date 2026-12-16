from app.models.user import PlanTier

PLAN_LIMITS: dict[PlanTier, dict] = {
    PlanTier.FREE: {
        "max_targets": 2,
        "monthly_scans": 5,
        "max_ai_explanations": 5,
    },
    PlanTier.PRO: {
        "max_targets": 5,
        "monthly_scans": 50,
        "max_ai_explanations": 50,
    },
    PlanTier.AGENCY: {
        "max_targets": 20,
        "monthly_scans": 200,
        "max_ai_explanations": 200,
    },
}

def get_plan_limits(plan_tier: PlanTier) -> dict:
    return PLAN_LIMITS.get(plan_tier, PLAN_LIMITS[PlanTier.FREE])