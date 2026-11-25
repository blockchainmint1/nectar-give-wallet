# NectarGIVE admin-page removal

Removed the three frontend routes `/admin/directory`, `/admin/push`, and `/admin/rewards`, as requested. No navigation links to them existed elsewhere in application source; the historical native guide reference was corrected.

No roles, permissions, database policies, scheduled jobs, payment services, rewards ledgers, or notification services were modified. This removes admin screens, not server-side authorization rules. Existing protected operations retain their security checks.

Validation: direct visits to all three former URLs must show Page not found; homepage and wallet remain available. Publication remains subject to third-party review.