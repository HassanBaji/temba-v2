Status: implemented

# Game card seats

Amends `.scratch/game-card-side-join/spec.md` and the Friendly roster stories of `.scratch/games-hub-tabs-and-cards/spec.md`. Applies to the padel Game card on both Apps (Games hub, Group home, Rush).

## Problem

A taken seat and an open seat were tiles of the same weight, so the row had to be read seat by seat, most of all in dark.

## Design

- The four tiles are gone. Each side is two lines, either side of "vs". A player keeps their place in the pair: Left is the first line, Right the second.
- **Taken:** a 28px solid mark with the initials (or the User's photo), the first name in semibold, then the Level band in grey. No band without a padel Rating. A long name is cut with three dots and the Level stays visible.
- **Open:** a hatched mark with a plus and "Open seat" in grey. Where the viewer may join, tapping the line takes that seat.
- **You:** the line says "You", with a ring around the mark.
- **Footer:** an open seat no longer reads "Join", so the footer carries a solid Join whenever the viewer may join. On web it opens the join sheet, whose first step offers joining alone or with a partner, so the separate "Join with a partner" button is gone. On mobile it takes the last open seat, or opens Pick a seat when there are several.

## API

The `sides` occupants of `games.listMyGames`, `games.listPublicPickup`, `maidan.listRush` and `groups.byId` rows gain an optional `levelBand`. Additive only.
