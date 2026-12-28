# No record-level visibility rules in the MVP

Self-hosted Twenty's free edition gives custom roles with object and field permissions, but row-level permissions ("agents see only their own leads") need the paid Organization plan. The MVP accepts that every Sales user sees all Opportunities and every Service user all Cases; "My leads" is a saved view, not a security rule. If the pilot requires per-owner visibility, that is a licence decision to take before phase 5, not something we build around.

## Update, Dec 3, 2026 (spike S3, S8)

Confirmed in v2.65.0: with billing off and no enterprise key, Twenty grants only the `CUSTOM_ROLES` entitlement. Object and field permissions work and are enforced. Row-level rules (`RLS`) and validation rules (`VALIDATION_RULES`) need the paid plan. The licence decision therefore covers on-screen validation (ADR 0004) as well as per-owner visibility.
