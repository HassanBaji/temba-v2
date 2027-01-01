# AD-8. Actions and the audit log page

**Blocked by.** AD-4, AD-6, AD-7.

**Build.** The five actions of spec section 5 with one confirm-and-reason dialog, and the audit log
page.

**Accept.**
- [x] Each action writes one audit row with before, after and reason, or nothing at all when it fails.
- [x] A corrected score moves the ratings as if it had been entered right the first time.
- [x] A closed Game leaves the players' Score reminders; a score entered later replaces the close.
