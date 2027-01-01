# AD-1. Tables, triggers, backfill

**Build.** The tables and columns of spec section 3, one generated migration for the schema and one
custom migration for the triggers, the backfill and the tracking start dates. Indexes for every new
query. New user references join the unclaimed-player merge.

**Accept.**
- [x] Both migrations apply on a fresh database and on one that already holds data, and backfill it.
- [x] Joining, leaving, cancelling, dissolving and rating changes each write one event.
- [x] A merge writes no false "left" events and moves the history to the surviving player.
- [x] The foreign-key index test passes.
