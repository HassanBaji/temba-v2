# Admins see all of Temba, and every action is written down

**Status:** accepted. Makes an exception to ADR-0052 (every string comes from the catalogs).

Nobody could see what happens on Temba without a database client, and a wrong score or an abusive account was fixed by hand in SQL, leaving no record. The owner wants one place to look and to fix, and help from people who should only look.

## Decision

- **The Admin dashboard is `/admin` in the Web App.** It is for desktop only, and has no phone-sized layout.
- **Two roles, kept in Clerk.** `publicMetadata.admin` is `"system"` (an Admin) or `"support"` (Support). The API reads it from Clerk on each call, as it reads the Operator flag. An Operator is not an Admin, and an Admin is not an Operator.
- **The API decides.** Every `admin.*` procedure checks the role itself: `adminProcedure` lets both roles read, `systemAdminProcedure` lets only an Admin act. Each page also asks the API on the server and answers not found to anyone else, so the page is not known to exist.
- **Phone numbers are masked in every read and absent from every CSV.** `admin.revealPhone` returns one number, to an Admin only, and writes an audit row. A phone search matches the whole number only, so a masked one cannot be worked out digit by digit.
- **Each action and its audit row share one transaction.** `admin_audit_log` holds who, their role, what, the target, before, after, the reason and the time. A database trigger refuses to change or delete a row. The Operator doors that set a Level or verify a Group write one too, as `operator`. A written reason of at least 5 characters is required of an Admin.
- **Actions go through the doors that exist.** A public rating is set through the Operator's Level override, so its history, ceiling and Notification stay the same and the player is told neither who nor why (ADR-0097). A score is corrected the way an upheld Match dispute reopens a Match, then completed again.
- **A Suspended player is refused by every signed-in procedure** and sees a screen that says so on the Web and Mobile Apps. Their seats, Groups and history stay.
- **The dashboard is English only.** Its strings live in its components. What a player can read, such as the suspension screen, stays in both catalogs.

**Considered options**: an App of its own, as the Venue console has (one more deploy for a few staff, and nothing to hide that a server check does not); a role table in the database (a second place to grant access, beside the Operator flag); reusing the Operator flag (an Operator's doors are for curation, and Support must not have them).

## Consequences

- Granting a role is an edit to the user's public metadata in the Clerk dashboard. It applies from their next request.
- Official Rank has no data, so it has no door. Group Tiers belong to the Group's admin and are shown read-only.
- Removing a player's suspension is the only way back in for them: they cannot appeal inside the App.
