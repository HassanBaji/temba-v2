# Temba

Temba is a competitive-sports product. This glossary is the language for the Workspace (how the codebase is cut) and for the product domain (what players belong to).

## Language

### Workspace

**Workspace**:
This git repository as a pnpm + Turborepo workspace.
_Avoid_: monorepo, project, repo (when you mean the Workspace), “the app”

**App**:
A deployable application under `apps/`. Temba has three planned Apps: the Web App, the API App and the Mobile App.
_Avoid_: package, site, frontend, service

**Web App**:
The Next.js App in `apps/web`, package name `web`. It serves the browser UI only. Its `/api/*` paths are rewritten to the API App.
_Avoid_: temba (its old name), dashboard, frontend, site

**API App**:
The Hono host in `apps/api`. It verifies the session, builds the context and mounts the tRPC routers from `@repo/api`. It holds no business logic.
_Avoid_: backend, server (when you mean this App), service

**Mobile App**:
The planned Expo App in `apps/mobile` for iOS and Android. It calls the API App over HTTP and never imports server code.
_Avoid_: native app, iOS app (it targets both platforms), client (when you mean this App)

**Package**:
A shared library under `packages/`, consumed with `workspace:*`.
_Avoid_: app, module, library (when you mean a Workspace Package)

**DB Package**:
The Package named `@repo/db`. It owns the Drizzle schema, the database client singleton, kit config, and migrations.
_Avoid_: database (the Postgres instance), schema folder, `@repo/api/db` (that is the API Package’s re-export)

**Root**:
The Workspace root. It owns the workspace definition, Turborepo, and the shared Prettier config. It is not an App.
_Avoid_: calling Root “the app” or putting App scripts there

**Route `/public`**:
A stub path in the Web App that redirects to login.
_Avoid_: Public (EWA Connect’s second App), public app, public package

**i18n Package**:
The Package named `@repo/i18n`. It owns the Locale type, the English and Arabic Message catalogs and the `plural` helper. It imports nothing from the Workspace; `@repo/domain` and every App import it.
_Avoid_: translations package, locales folder, copy package

**Locale**:
One of the two languages the product is written in, `en` or `ar`. A value passed to domain copy functions and read from a provider in the Apps, never ambient state. Arabic is written right-to-left and keeps Latin digits.
_Avoid_: language code (when you mean the type), region, culture

**Message catalog**:
The typed object of every user-facing string in one Locale, read by property access (`messagesFor(locale).game.joinAction`, `useMessages().common.save`). One file per owning feature or App slice; the Arabic file mirrors the English one key for key.
_Avoid_: translation file, dictionary, resource bundle, i18n keys (there are no string keys)

**Email sender**:
The one API Package seam through which every email leaves Temba: Resend behind it in production, nothing behind it until the provider is configured, a recording double in tests.
_Avoid_: mailer, mail client, SMTP, Resend (when you mean the seam)
**Appearance**:
A User's choice of how an App is drawn on one device: Match my phone (the default), Light or Dark. Stored on the device, not the account. The **Color scheme** is the result, `light` or `dark`, that picks the palette.
_Avoid_: theme (when you mean the choice), dark theme, night mode

**Color role**:
A token named for what it does, not how it looks: `ink`, `paper`, `rule`, `wash`, `focus`, `control`, `sheet`. Each role has one value per Color scheme in `@repo/design-tokens`; screens name roles and never branch on the scheme.
_Avoid_: black, white (when you mean ink or paper), color name

**Lifted**:
The focused surface (`focus`): the one card a screen is about, drawn one step off the page in the direction of the Color scheme (`#f4f4f4` on white, `#141414` on black) with a hairline. Distinct from **Solid** (`control`), the black fill of a primary button, a selected control, a won Set or your own chip (ADR-0084).
_Avoid_: ink card, black card, inverted (for the focused surface)

### Product

**Venue**:
A physical facility: one addressable site with a name, location, and Courts. Not a legal entity, not a brand. A Venue may link many Club Groups; each Group links to at most one Venue. Every Game points at exactly one Venue.
_Avoid_: club (product copy may say club; the entity is a Venue), Community (retired, ADR-0055), facility, location (when you mean this entity), Court (that is a playing surface inside a Venue)

**Court**:
A named playing surface that belongs to one Venue. A Match may point at one optional Court on the Game’s Venue. A Friendly tournament's Organizer may name some of its Courts, from none up to its **Court count**, at create and until its window ends; Matches already posted keep their Court (ADR-0117). A Court has one **Court sport**. A Match or Booking Court must have the Game’s or the Customer’s sport.
_Avoid_: Venue, pitch (as the entity name; football product copy may say pitch), field, club (when you mean this entity)

**Court count**:
How many Courts a Friendly tournament plays on, worked out from its size and stored on the Game (ADR-0117): two Game teams a Court, rounded up, and no more than the Venue has on record. A Venue with none on record does not cap it, and King of the court is never capped. Worked out again when the size or the Venue changes before the draw. Naming Courts never changes it. A tournament from before it was stored reads the Courts it recorded.
_Avoid_: recorded Courts (those are the named ones), courts in use, court limit

**Court number**:
Which of a Friendly tournament's Courts a Match is on, counted from 1 and given when its Round is posted (`matches.court_number`). A Match past the Court count has none and waits for a free Court. The named Courts take the first numbers in name order, so a Match on a named number also points at that Court. Shown as the Court's name, as "Court 3" when the tournament names no Court, and as "Court set on the day" when it names some but not that one.
_Avoid_: slot, position (that is a seat on a Game team), court index

**Game length**:
How long one Match of a Friendly tournament is meant to take: 10 to 120 minutes in steps of 5, or not set (`games.match_minutes`). Optional, and it times no Match: it is the length the Live board's Round clock counts down from and the figure behind the estimate of when play is done (ADR-0117). King of the court has none.
_Avoid_: Match length, slot length, round length, duration (that is a Game's window)

**Court sport**:
The one sport a Court is for: padel or football, always one of its Venue's **Venue sports**. On a Venue with both, it says which Courts a Game of each sport may pick. Set by a Venue manager or Operator; changing it never changes a Booking. Product copy calls a football Court a pitch; the entity is still a Court.
_Avoid_: Venue sports (that is the Venue's list), pitch (as the entity name), field

**Venue sports**:
The sports a Venue is listed under: padel only, football only, or padel and football (`venues.sports`, ADR-0124). Set by an Operator, never inferred from Courts. It decides which Venues show when a sport is being picked for: creating a Game, naming a Challenge's Venues, booking. A new Venue is padel only. A sport the Venue still has Courts for cannot be dropped.
_Avoid_: Venue sport (it is a list), Venue type, Venue category

**Partner Venue**:
A Venue an Operator marked as a partner, from the Venue's page on the web App. Stored as `venues.partner_at` and `partner_by`, never inferred from Venue managers, Bookings or linked Groups. A Public Game counts for Temba Level only at a partner Venue; at any other Venue it is Unrated (ADR-0071, ADR-0122). The create flow's player copy calls it a "verified venue". An archived Venue cannot become one; taking the mark away is always allowed. Venue rows show the mark on both Apps.
_Avoid_: partner club, featured Venue, official Venue, verified Venue (Verified is a Group's word)

**Group**:
A set of people who play Games of one sport. Every Group is either a Club Group or a Loose Group.
_Avoid_: Team, lobby, channel, club (when you mean a Group)

**Verified Group**:
A Group that may host Rated Games and public Games, and run Series: one an Operator verified, or a Club Group. A new Group is never Verified at create, whoever creates it (ADR-0088). Every other Group's new Games are private. A Verified Group's Game may be a Game shown in Public (ADR-0122). A Game keeps the rated and public values it was created with, whatever later happens to its Group. Stored as `groups.verified_at`; a Club Group's verification is derived from its Venue link, not stored.
_Avoid_: ranked Group, official Group, premium Group, permitted Group, groupCreator (that is a Clerk key)

**Club Group**:
A Group with a Venue link (`groups.venue_id`). A Loose Group becomes a Club Group when its Group link request is accepted or an Operator links it to a Venue directly (ADR-0063), and becomes Loose again when it is unlinked from its Venue. It is a Verified Group and its new Games are held at the linked Venue. Its doors are the Loose Group doors: the Group creator and Appointed Organizers run it (ADR-0055).
_Avoid_: subgroup, channel, nested group, Community group, Venue group

**Loose Group**:
A Group with no Venue link. It stops being Loose when its Group link request is accepted or an Operator links it, and is Loose again once it is unlinked from that Venue.
_Avoid_: orphan, standalone group, free group

**Public Groups list**:
An App list of live Public Groups of any sport the User is not in, filterable by sport (All, Padel or Football): Loose Group Public and Club Group Public. Each row shows its sport, its linked Venue when it has one, and offers Join or Request to join.
_Avoid_: Directory, Group directory, marketplace, feed

**Club Group Public**:
A Club Group listed on the Public Groups list. Any authenticated User with the Group URL may join, unless Require approval is on, exactly as on a Loose Group Public. The creator and Appointed Organizers may also send Lookup invites and mint Invite links.
_Avoid_: open Group (when you mean Club Group Public)

**Club Group Private**:
A Club Group that is not listed; joinable by Lookup invite or Invite link from the Group creator or an Appointed Organizer.
_Avoid_: secret Group (when you mean Club Group Private)

**Loose Group Public**:
A Loose Group listed on the Public Groups list. Any authenticated User with the Group URL may join, unless Require approval is on. The creator and Appointed Organizers may also send Lookup invites and mint Invite links.
_Avoid_: listed Group, Invite link (that is a different door from Group URL)

**Require approval**:
A flag on a Public Group (Loose or Club). When it is on, the Group URL join and accepting a Group Invite link both become a Group join request instead of an immediate admit. Off by default. The UI calls it "Who can join": Organizers approve, or Anyone with the link. Private Groups have no open join door, so the flag does not apply. Turning it off does not admit pending requests.
_Avoid_: closed Group, moderated Group (when you mean this flag)

**Group join request**:
A User asking a Group approver to admit them to a Public Group that requires approval. May carry a short note (up to 280 characters) and records where it came from: a Group or Game Invite link (and who minted it), the Group page, or a Game shown in Public (`public_game`, ADR-0122). May carry a Seat hold. No expiry. A rejected or leftover approved row may be reset to pending. A Group approver may undo a decision, which puts the request back to pending; undoing an approval removes the new member only while they have played no Game in the Group and are not an Appointed Organizer. Distinct from a Game Level range request.
_Avoid_: invitation, Invite, join request (bare, when it could be a Game Level range request)

**Seat hold**:
A Group join request sent from a Game Invite link, or from a Game shown in Public, that also asks for a seat on that Game while the Group decides (ADR-0057, ADR-0122). Lives 24 hours from an Invite link, and until the Game starts from Public. On approval the requester is seated on the Game if the hold is live and the Game is open; a seat that went falls back to any vacant one, a full Game to its Waitlist. Does not count against the Game's capacity. The requester may withdraw it. Only offered where Organizers approve; where anyone with the link may join, the link takes the seat at once. Waits in the Game's Requests queue beside Level range requests, where a Group approver approves or declines it.
_Avoid_: reservation, booking (that is a Court), waitlist (a hold is not on the Waitlist)

**Group block**:
A Group join request a Group approver rejected with "Reject and block". A blocked User cannot request to join, join through the Group URL, or accept that Group's Invite links, whether or not Require approval is on. Lookup invites and adding by phone still reach them, since a Group approver chose them. Undoing the decision lifts the block.
_Avoid_: ban (when you mean this Group-level refusal)

**Group approver**:
Who may set Require approval, decide Group join requests, add players by phone, remove players, change the Group image, create and end Series on a Verified Group, make or unmake Appointed Organizers and, on a tier Group, make a Tier adjustment for any member, themselves included, and change the Rating settings: the Group creator and Appointed Organizers, on a Loose Group and a Club Group alike. Removing a player never removes the Group creator; the removed player's Games stay in history. Adding by phone sends a User with an account a Lookup invite; any other number becomes or reuses an Unclaimed player who joins at once. A Group approver also sees every member's full phone number, in the member menu on the Members tab and in the player dialog on the Group's Games, with doors to call them or message them on WhatsApp, and no one else in the Group does (ADR-0078, ADR-0087).
_Avoid_: organizer (when you mean this write permission), group admin, Group owner (when you mean this permission rather than the one User who owns the Group)

**Member nickname**:
A name a Group approver gives a member, belonging to that one Group: a nickname ("Abu Ali") or a tag that tells players apart ("Ahmed keeper"). One per member per Group, up to 24 characters; any Group approver may set, change or clear it, their own included, and the last editor is recorded. It shows with a tag icon on that Group's Members list (above the Temba name), Standing and Add players lists, and on the line-ups and team making of the Group's Games; search matches both names. Who sees it is set per name: Organizers only (the default, a working label for Group approvers that a member who is not one never sees, even about themselves) or Everyone in the Group (the member sees it too, with nothing to accept or remove). Nobody outside the Group sees it: not on the player's profile, in other Groups or in Challenges. Stored on `group_members`.
_Avoid_: Group name (that is the Group's own name), alias, display name

**Group owner**:
The one User a Group belongs to: its creator, until ownership is transferred. Who may edit the Group (name, sport until the first Game, visibility, Require approval, photo, Invite link reset), transfer ownership, delete it and, on a Club Group, unlink it from its Venue. The owner cannot Leave; they transfer ownership or delete the Group first. A Group approver is not an owner.
_Avoid_: creator (in UI copy), admin

**Transfer ownership**:
The Group owner hands the Group to another member who is on Temba (never an Unclaimed player). The new owner becomes the creator for every door; the previous owner stays a member and becomes an Appointed Organizer. Nobody else is notified.
_Avoid_: handover, reassign

**Group delete**:
A Soft-delete by the Group owner, confirmed by typing the Group name. The Group disappears from every list, door and Invite link for everyone; memberships, the standing and played Games are kept, so each player's history still shows them. Games that had not started are cancelled. Nobody is notified. Not a Soft-archive: there is no undo door.
_Avoid_: archive, remove (when you mean the whole Group)

**Loose Group Private**:
A Loose Group that is not listed; joinable by Lookup invite or Invite link from the User who created it or one of its Appointed Organizers.
_Avoid_: secret Loose Group

**Lookup invite**:
An in-app invitation to an existing User, chosen from a searchable list of Users the sender is allowed to invite. The invitee must accept. Whoever may send may revoke unused Lookup invites. Group and Game allow selecting more than one User per send; incomplete Team allows one.
_Avoid_: Email invite, phone invite, magic link, Invite link, User directory (there is no global directory page; search is the send door only)

**Email invite**:
Retired as a product door. Do not send named invitations bound to an email address. Leftover Email invite URLs must not admit.
_Avoid_: using this as a current channel; magic link; Invite link; Lookup invite

**Invite link**:
A door URL any authenticated User may use while that token is live. Each copy mints a new token; older tokens stay valid alongside it. No rotate or revoke. A Group or Team token expires 6 hours after mint. A Game token has no clock of its own: it works until the Game's window ends, registration is closed, or the Game is cancelled. Used on every Group type, incomplete Team, and Game. A Game Invite link is minted by the Game's Organizer or by any player registered on it (ADR-0110); a Group or Team one by whoever may invite to it. Opening a Game Invite link never seats the User: they press Join, even when there is nothing to pick. Accepting a Group Game's Invite link also joins the Group when the User is not yet a member; a blocked User is refused on a private Game and registers without joining on a public one. Game Invite links may be opened at `/g/{code}` and Group Invite links at `/gr/{code}` (eight-character public alias on the same row); Team stays token-path only.
_Avoid_: Email invite, Lookup invite, magic link, Group URL (Loose Group Public still uses the Group URL as a separate join door)

**Invite doors**:
Lookup invite and Invite link as the two live invitation channels onto a Group, Team, or Game. Refused on a Challenge Game, whose sides are the two Teams.
_Avoid_: Email invite, invitation (when you mean a specific channel), Venue link (that is a different door), inviting onto a Challenge Game (captains name the Matchday squad)

**Venue link**:
A Group’s live association with at most one Venue, stored as `groups.venue_id`. It is made when the Group creator accepts a Group link request, or at once when an Operator links the Group from the Operator Venue page (`venues.linkGroup`, ADR-0063), and ended when the Group creator (`groups.unlinkFromVenue`) or a Venue manager (`venues.unlinkGroup`) unlinks the Group. A Group with a Venue link is a Club Group. Distinct from Invite link.
_Avoid_: Invite link, membership, join, Community link, Venue Community (retired, ADR-0055)

**Group link request**:
A Venue manager’s request that a Loose Group Public link to that Venue. The Group creator accepts or declines it; the Venue manager may cancel it while pending. Accepting turns the Loose Group into a Club Group of that Venue. Distinct from a Group join request (a User asking to join a Group).
_Avoid_: Group join request, Venue link (that is the result), invite (when you mean this request), Group transfer, Venue link request (retired, ADR-0055)

**Team**:
A persistent Roster of Users for one sport, sized by its Team roster rule: a padel Team is exactly two Users; a football Team is two to twenty, flat, and complete at five. Distinct from Group. A Team may be below complete (a padel Team with one member and a pending Lookup invite or live Invite link for the second seat; a football Team under five). A Team is full at its maximum. A Team stands on its own: no Group owns it and it links to no Venue, though it may carry a Group tag. Its creator is its Captain (ADR-0059): on a football Team the Captain acts for the Team, together with the Organizers of its tagged Group, other members may leave, the Captain dissolves; on a padel Team both members act for the Team. A Team is not dissolved while it has an open Challenge, a Challenge request still with Temba, a pending Proposal or a Challenge Game neither played nor cancelled. Any signed-in User may open a Team's detail (record, form, Rivals, Roster); invites, leave and dissolve stay with members.
_Avoid_: Group, Game team, pair, doubles (when you mean this entity), Club Team, Loose Team (retired, ADR-0055)

**Captain**:
The product name for a Team's creator (`teams.created_by`); there is no captain column and no transfer. On a football Team the Captain acts for the Team, and so do the Organizers of the Group the Team is tagged to; on a padel Team both members do. The Roster stays the Captain's, and so does the Team image: only the Captain changes or removes it.
_Avoid_: owner, admin, creator (in product copy), organizer (when you mean this), Side captain (the per-Game pick on a Football side)

**Roster**:
The members of a Team: who is on the Team. Padel exactly two; football two to twenty, flat, whatever Format the Team plays. A football Team may ask for a Challenge in a Format once its Roster holds at least that Format's side ("Plays 5, 6 and 7-a-side" lists the Formats it can play). A legacy Roster above twenty keeps its members and reads "22 of 20"; no door adds to it. The Roster is not who plays a given Game.
_Avoid_: squad (that is the Matchday squad), line-up, members (bare, in product copy)

**Group tag**:
An optional reference from a Team to one Group of the same sport (`teams.group_id`). The Group does not own the Team: the record and Rivals belong to the Team. The tag shows on the Team's detail ("Gooz of Arad's team"), lists the Team on the Group page, and lets the Group's Organizers act for a football Team on its Challenge doors, not its Roster doors. Set at create or later by the Captain only, and only to a Group the Captain is a member of; cleared by the Captain or an Organizer of the tagged Group, and when the Group is deleted.
_Avoid_: Group team, Club Team (retired), owned by, parent

**Maidan**:
The competitive side of Temba and the middle tab of both client Apps, always marked (ADR-0126). Every game played in it is posted by Temba: a Team asks with a Challenge request and an Operator posts it (ADR-0125). It is a hub with a page per section: My team (My pair in padel), Play and, for whoever acts for a Team, Requests. Competitions and the Season are reserved for later specs. It follows the Sport context. In Arabic الميدان; in English always Maidan, never translated.
_Avoid_: arena, field, pitch, Al Maidan (in English copy), Challenges (the tab it replaced), verified games (Verified belongs to a Verified Group)

**Game mode**:
A way to play in Maidan. Two today: Versus and Rush. Not the Game format enum and not a Tournament shape.
_Avoid_: game type, format (that is a Challenge format or the Game format enum), mode (bare)

**Versus**:
The Game mode where a Team plays a Team; in padel, a pair plays a pair. A Versus game on the board is a Challenge, and once a Team accepts it, a Challenge Game.
_Avoid_: team match, duel, head-to-head (that is a record)

**Rush**:
The Game mode a player joins on their own: a Public Game with no Group, created by an Operator (ADR-0122) and listed in Maidan under Play. Nothing is stored for Rush beyond the Public Game.
_Avoid_: solo game, pickup, open game, quick match

**Challenge request**:
A Team's ask to Temba for a Versus game (ADR-0125): one Venue and one start, at least 24 hours ahead and within 30 days, with for football a Challenge format, a Level wanted and a line of up to 140 characters. Sent by someone who acts for the Team. An Operator agrees to it (it is then booking), suggests another start or Venue, declines it with a reason, or posts it, which writes the Challenge. The Team accepts a suggestion (booking) or declines it, which withdraws the request. It expires an hour before its standing start if it is not posted by then, checked on read and stamped by a job, and the Users who act for the Team are told. The Team may withdraw it until it is posted. A Team holds at most three at once, counting requests still with Temba and its open Challenges. Other Teams never see a request. Product copy says request.
_Avoid_: Challenge (that is what gets posted), Proposal, booking request, Group join request, Group link request, game request

**Accept**:
A Team taking a Challenge an Operator posted (ADR-0125). The first eligible Team to accept gets the Game, created at once; there is nothing to confirm after it. Eligible as for a Proposal: same sport, another Team, no shared member, a Roster that fields the Challenge format (padel: both players) and a Team Level inside the Level wanted. Done by someone who acts for the accepting Team and not for the posting one: nobody settles a Challenge for both sides.
_Avoid_: propose (only a Challenge a Team posted itself takes a Proposal), join (that is a seat on a Game), confirm

**Challenge**:
A Versus game on the Maidan board, waiting for an opponent: a Team's game that an Operator posted from its Challenge request (ADR-0125), with a set Venue and start, optionally a Court and a price per player, for football a Challenge format, a Level wanted and the Team's line. Any signed-in User sees it on the board; a viewer whose Teams cannot accept sees it greyed with the reason. The first eligible Team to accept it gets the Challenge Game. It stops taking an accept an hour before its start, then expires quietly and the Users who act for the Team are told. The Team may withdraw it while it is open, and Operators are told. A Team no longer posts one itself. A Challenge a Team did post, before ADR-0125, holds preferences in place of a set time (preferred Venues, days and timings or exact slots), takes Proposals, stays open for seven days, longer only while a Proposal is pending, and a Team has at most one of those; none can be posted now. Never a Game (ADR-0061).
_Avoid_: match request, open game, fixture, invitation, Challenge request (the ask that comes before it)

**Challenge format**:
The football Side size a Challenge asks for: 5, 6 or 7-a-side. Product copy says Format. Stored as `challenges.side_size`; required on football, absent on padel, and only a Format the Roster can field may be posted. Not the Game format enum (`friendly_game`, `americano`, …).
_Avoid_: game format (that enum), team size, squad size

**Level wanted**:
A Challenge's inclusive Level band range, stored in tenths like a Game Level range; either bound may be open, and none means any level. A Team whose Team Level is outside it, or that has no Team Level, sees the Challenge greyed and cannot accept or propose. There is no request or waiver path.
_Avoid_: level range (bare, that is a Game's), level gate, skill filter

**Proposal**:
One Team's answer to a Challenge that a Team posted itself, before ADR-0125: a Venue, a start at least an hour ahead and within 30 days, and optionally a Court on that Venue and a price per player. A Challenge an Operator posted has a set time and takes an Accept, never a Proposal. Sent by someone who acts for a Team of the sport that does not share a member with the posting Team, whose Roster fields the Challenge format (padel: both players) and whose Team Level is inside the Level wanted. Pending for 48 hours; a change replaces its terms in place and starts the 48 hours again, at most three times. The posting Team confirms it or asks for another time (declined); the proposing Team may withdraw it; the clock expires it; the rest are passed over when another is confirmed or the Challenge is withdrawn. At most one pending Proposal per Team per Challenge; after a decline the Team may propose again. Nothing about who will play. Nobody who acts for the proposing Team may confirm it. Confirming ("Confirm, make it a game") reads every propose rule again for both Teams, then creates the Challenge Game and passes the other pending Proposals over, all at once; a failed re-check names the reason and changes nothing.
_Avoid_: Accept (that is taking a Challenge with a set time; here the button says Accept and the entity is a Proposal), bid, offer, counter

**Challenge Game**:
The Friendly game a Challenge becomes (ADR-0061): created when a Team accepts a Challenge an Operator posted (ADR-0125), or, on a Challenge a Team posted itself, when the poster confirms a Proposal. No Group, the Venue, Court, start and price that were posted or proposed, a window of the Challenge's duration, registration closed, both Game teams bound to the two Teams (the Team whose Challenge it is on side 1). No Waitlist, no Invite doors, nobody joins, leaves or is kicked, and its shape (caps, Game Level range, Season) is the Challenge's. Padel seats both pairs as it is created, Positions from Preferred Position, and is Rated at the groupless weight. Football opens with two empty sides of `side + 3` seats in black and white, the one Match and its Score shell, and counts for Temba Level (ADR-0069); each Captain names a Matchday squad. Its score needs a confirmation from each Team: a named player of the side, or whoever acts for its Team, confirms for that side only, so nobody who acts for one Team settles it for the other. One User's confirmation counts for one side, so the score always takes two Users: someone who acts for both Teams, as an Organizer of a Group both are tagged to does, counts for their own side when they are named to it or captain its Team, and otherwise for the first side nobody else has confirmed. Football Challenge Games created before it counted stay Unrated, and their Organizers' confirmation stays final. Its Organizers are whoever acts for either Team; any Roster member of either Team may view it. The Challenge stays confirmed if the Game is cancelled.
_Avoid_: challenge match, team game (that is a team-only Game), friendly (bare)

**Matchday squad**:
The players a Captain names from the Roster for one football Challenge Game: the side plus up to three Reserves (8 for 5-a-side, 9 for 6-a-side, 10 for 7-a-side). Named after the Game exists, editable until the Score is entered. A side is empty with nobody named, short below the side, and named at the side or more; a Score cannot be entered until both are named ("Name both squads first"). A day before kick-off whoever acts for a side still empty or short is reminded once. Only named players are seated and get the result, Marks, MVP and head-to-head. On padel the squad is the whole Roster, seated as the Game is created.
_Avoid_: roster, line-up, Football side (the Game team row), Draft line-up, registered players

**Reserve**:
One of the up to three seats beyond the side on a Matchday squad, labelled so an empty Reserve never reads as a missing player. No stored flag: the first `side` named players are the side and the rest are Reserves for display. A named Reserve is a seated player like any other.
_Avoid_: substitute, bench (as an entity), extra

**Team record**:
Wins–losses (padel) or wins–draws–losses (football) over a Team's completed Matches on non-cancelled Games, read from the Game teams bound to the Team and derived on every read. A Match awaiting confirmation or a Walkover does not count. No stored counters.
_Avoid_: stats, standing (that is a Season Standing), win rate

**Rival**:
Another Team this Team has completed two or more Matches against, shown with its head-to-head and last result. A Team played once is the closest candidate, shown when there is no Rival yet.
_Avoid_: opponent (any Team on the other side of one Match), nemesis, rivalry (as an entity)

**Rematch**:
Asking Temba for a Versus game against a Team you have played: a Challenge request that names that Team. The form opens on the Team, the last Game's Format and Venue and a Level wanted one band either side of the opponent's Team Level, all still editable; the review step can also name any Team played. When an Operator posts the Challenge, the Users who act for the named Team get a nudge Notification, and their view of the Challenge says so and offers Accept. The target is another Team of the same sport that the asking Team has completed at least one Match against. The Challenge still sits on the board for every eligible Team, and the first to accept gets it.
_Avoid_: return match, revenge, invite (a Rematch is a Challenge request, not an Invite)

**Head-to-head**:
The wins–losses (wins–draws–losses in football) between a Team and one Rival, from this Team's side, derived from the same Matches as the Team record.
_Avoid_: H2H (in product copy), series, rivalry score

**Team Level**:
The mean displayed Level, in tenths, of a Team's Roster members who hold a Rating for the Team's sport, shown as a Level band and the mean ("C, avg 2.8"). A football Team shows the mean of its members' OVRs ("C+, avg OVR 72"). A Team with no rated member has no Team Level. Used by the Challenge Level wanted gate, which still compares tenths. Never a Rating.
_Avoid_: team rating, average rank, squad level

**Team roster rule**:
The size rule a Team follows for its sport: minimum and maximum members, the count at which it is complete, and whether its member pair is unique across Temba. Padel: exactly two, complete at two, pair unique. Football: two to twenty, complete at five (the smallest Challenge format), pairs not unique. Join, invite and add doors refuse at the maximum; nothing shrinks a Roster already above it.
_Avoid_: team size (bare), squad size, captain rule

**Game team**:
One side on a padel Game: a complete Team, an ad-hoc pair of Users, or one User occupying one of two Positions until a second User takes the other Position. Reused on that Game’s Matches. Not a Team. An Americano has no Game teams: its Matches seat players (Americano seat).
_Avoid_: Team (when you mean a Game side), partnership, pair (when you mean this entity), Court (the 2v2 seat diagram is not a Court)

**Position**:
Left or right on a padel Game team, from that side facing the net. Distinct from a Match slot and from a Court.
_Avoid_: Court, slot (when you mean this), seat (when you mean this), Preferred Position (that is a User's profile default)

**Preferred Position**:
A User's standing preference for Left or right, or Either. A default for the Game seat picker, not a Position itself.
_Avoid_: Position (that is the per-Game-team seat), side, hand, preferred side, Both sides

**Either side**:
On a padel Friendly game, a User's answer to "which side?" when they take a seat on a Game team without picking Left or Right (ADR-0083). Left, Right and Either are the three answers; a side is a label on a seat, so it never blocks a join. Either next to a User who picked plays the other side, shown "auto". Either next to Either stays open, shown "no sides picked", and is sorted on court. A side a partner picked cannot be taken; the Position an Either-side User holds can, and moves them over. A seated User may change their answer until the Game starts, and an Organizer may set a full Game team's sides on the sheet; a User whose Position moves because of either is told. Not on Friendly tournaments.
_Avoid_: flexible seat, any seat, Preferred Position (that is the profile default), wildcard

**Operator**:
A Temba staff User. Operators curate Venues and Courts, mark Partner Venues, grant Venue managers and Verifiers, verify Groups, link Loose Groups to Venues directly, may set any User's Level in either sport, their own included (ADR-0046, ADR-0077), may place a padel player above B- (a Placement, ADR-0118), decide Match disputes and Level disputes, create Public Games (ADR-0122), and answer Challenge requests and post Challenges (ADR-0125). An Operator's Performance rating on a Match that counts for Temba Level weighs three times (ADR-0095). Being an Operator is Clerk's `publicMetadata.operator` flag, read from the session for every Operator door. The Clerk webhook copies it onto `user.is_operator`, the directory a Notification to every Operator (such as a raised Match dispute or a new Challenge request) reads (ADR-0081); the copy is never the check.
_Avoid_: Admin, Owner (retired Community roles, ADR-0055), system admin, platform admin, superadmin

**Admin**:
A Temba staff User with full access to the Admin dashboard: reads everything, acts, and may reveal a phone number, each reveal logged. Clerk's `publicMetadata.admin` is `"system"`, read from the session (ADR-0130). Separate from an Operator: neither role gives the other's doors.
_Avoid_: superadmin, Operator, Group admin

**Support**:
A Temba staff User who reads the Admin dashboard and can change nothing. Phone numbers stay masked. Clerk's `publicMetadata.admin` is `"support"` (ADR-0130).
_Avoid_: read-only admin, agent, moderator

**Admin dashboard**:
The pages under `/admin` in the Web App, for Admins and Support. English only, desktop only, in Bahrain time (ADR-0130).
_Avoid_: dashboard (bare; `/dashboard` is the players' side), back office, Venue console

**Admin audit log**:
The append-only record of every Admin action: who, in which role, what, on what, before, after, the reason and the time. Written in the same transaction as the action, and never changed or removed.
_Avoid_: history, Activity log (that one is what players did)

**Activity log**:
The append-only feed of what happened on Temba: signups, Games created, joined and left, scores added and edited, rating changes, Groups, Teams and Socials. Written by database triggers, so no door can forget it (ADR-0131).
_Avoid_: audit log, analytics, Notification

**Suspended player**:
A User an Admin stopped from using Temba. Every signed-in procedure refuses them and both Apps show a screen that says so. Their seats, Groups and history stay, and an Admin can restore them.
_Avoid_: banned, deleted, blocked (a Group block is one Group's)

**Played without a score**:
An ended Game an Admin closed because it was played and nobody has the score. It counts as played, moves no Rating and leaves the players' Score reminders. A score entered later replaces it.
_Avoid_: Not played (that says it did not happen), cancelled, final

**Venue manager**:
A User granted management of one Venue by an Operator: Venue details, Courts, Opening hours, Closures, Pricing rules, Cancellation policy, Bookings, Payments, Customers, reports and Group link requests for that Venue, from the Venue console. A User may manage many Venues. Not an Operator; an Operator may do everything a Venue manager may. Managing a Venue gives no door on its Club Groups.
_Avoid_: facility owner, venue admin, Owner, Admin, Operator, staff

**Verifier**:
A User an Operator granted on one Venue as club staff, a referee or a coach, from the Venue's page on the web App (`venue_verifiers`, ADR-0072). A Verifier may calibrate the Level of another User, in either sport, who has played a completed Match at that Venue or belongs to one of its Club Groups, from that User's Player profile on either App; never their own. A calibration is a Level override that names the Verifier and the Venue. A User may be a Verifier of many Venues; when the player qualifies at several, the oldest grant names the Venue. Removing the role stops further calibrations and keeps the ones made. A Verifier may also give a Verifier stamp. A Verifier may open the Player profile of every User they may calibrate, and Game details of every Game at their Venue, even a private one, to stamp its Matches. On a Game they open only to stamp they read the line-up and the scores, not its waitlist, its Group's Seasons or Group Tier, and gain no other door on it; its players open their Player profiles once the Verifier may calibrate all of them, as after a completed Match. You lists their Matches to stamp on either App. Not a Venue manager, and not a Level setter.
_Avoid_: admin, Level setter, coach (the unused `coach` tables), referee as a role name

**Verifier stamp**:
A Verifier's mark on a Match at their Venue that they are not seated in, given from Game details on either App once its score is entered, on a Friendly game, a football Game, or a tournament's Round or Knockout Match (`match_verifier_stamps`, ADR-0072). It is a final confirmation by a neutral party: the Match completes at once and rates as the players' agreement would, at the Game's own weight, so on a Public Game it counts even when only one side confirmed. One per Match, shown as "Stamped by". Optional. A Match reopened for a wrong score loses its stamp. After a Public Game's 24 hours, a stamp lets the score stand without counting, as a late confirmation does.
_Avoid_: verified match, approval, verify

**Venue photo**:
A picture of a Venue that a Venue manager uploads from the Venue console, up to ten per Venue. One is the **Main photo**, which fronts the Venue's card in the App's Venue list; one is the **Details photo**, at the top of the Venue screen. They may be the same photo. With no Venue photo, the App shows the Venue logo.
_Avoid_: court image (Courts have no photos), cover, banner, gallery, hero

**Opening hours**:
The windows in which a Venue's Courts can be booked, per weekday in the product timezone, as minutes from midnight. A weekday may have several non-overlapping windows; none means closed. A window belongs to the weekday it opened on and may run to 06:00 the next day. Times sit on the Venue's slot grid.
_Avoid_: schedule, availability (that is derived from Opening hours, Closures and Bookings), business hours

**Closure**:
A period when a whole Venue, or one Court, cannot be booked, set by a Venue manager (maintenance, a private event). It never cancels Bookings by itself; the manager sees which Bookings fall inside and decides.
_Avoid_: blackout, holiday, block

**Payment tracking**:
A Game's ledger of who has paid the Organizer their Price per player (ADR-0089), switched on at create and in force only while the price is above zero. Any Game with a price may have it: a Friendly game, a Friendly tournament or a Booking Game. Temba moves no money. A player says they paid (a claim, a ring mark), which tells the Game admins once; only the Organizer or a Group admin makes it paid (solid), either by confirming a claim or by marking money already handed over, and may send a claim back as not received with a reason or note, or take a paid one back. Not paid is hatched. On football, Keepers play free leaves whoever holds a keeper spot at kick-off out of who owes (dashed): it follows the spot until kick-off and is fixed from then on. A payment already recorded for a player who comes to play free stays with the Organizer to take back. Other players see only the marks, never amounts, notes or who confirmed. Every change is kept with who made it. The screens call the list "Payments".
_Avoid_: checkout, charge, fee, Payment (alone, which is a Booking's)

**Pricing rule**:
An hourly rate in fils for a set of weekdays and a time range, for every Court or for one Court. A Court rule beats a Venue-wide rule. Rules on one scope never overlap, and a window that runs past midnight prices on the weekday it opened. The rule covering a Booking's start time prices its whole length; the price is fixed at the moment the Booking is made, and a start no rule covers cannot be booked. A Venue-wide rule for every weekday, 00:00–24:00 is the base rate.
_Avoid_: tariff, rate card, price list, Price per player (that is a Game field), fee

**Accepting bookings**:
The single Venue setting that lists the Venue for Customers and opens the Customer Booking doors. Off by default; it cannot be turned on for a Soft-archived Venue or one with no Court.
_Avoid_: bookable (that is the derived state of a Venue on a given day), published, open

**Cancellation policy**:
A Venue's refund terms for a cancelled Booking: up to five tiers of hours before the start with a refund percent each, a late refund percent after the last tier, and the cut-off after which a Customer can no longer cancel in the app. A Booking keeps the policy it was made under. A Venue that cancels always refunds in full; a Venue manager who cancels because the Customer asked applies the policy, without the Customer's cut-off.
_Avoid_: refund rules, cancellation fee, terms

**Booking**:
One Court reserved for one interval by one Customer or Guest, at a price and under a Cancellation policy fixed when it was made. A Venue manager may make one from the Venue console: it is confirmed at once with a Payment to settle at the Venue, ignores the Customer's lead and horizon, and may carry a typed price. A Customer's Booking is pending payment for at most ten minutes, then confirmed once the charge is captured or payment is deferred to the Venue; it occupies the Court while confirmed, or pending payment with a live hold. It may become cancelled, no-show or expired, and those never block. Distinct from a Game: a Game is the event, a Booking is the Court.
_Avoid_: reservation, slot (that is the offer, not the reservation), Game, session, order

**Booking Game**:
A groupless, unrated, private Friendly game created from a confirmed, upcoming Booking by its holder, who is its Organizer. Its Venue, Court and window are the Booking's. Players join through Invite doors. Cancelling the Booking cancels the Game; cancelling the Game keeps the Booking, and the holder may then create a new Game for it. A Booking on a football Court creates a football Game, whose holder chooses the Side size and players allowed. Americano and Friendly tournament are never created from a Booking.
_Avoid_: booked Game, court Game, reservation Game, Game booking, private Game (that is any Game with `isPublic` off)

**Public Game**:
A padel or football Friendly game with no Group and `isPublic` on (ADR-0071, ADR-0122). Only an Operator may create one, from the "No group" choice under Who it is for in Create Game: the creator picks the sport, which a Group would otherwise give, then any Venue that offers it, and must set both ends of a Game Level range. It counts for Temba Level only at a Partner Venue; at any other Venue it is Unrated and the App calls it a friendly. A football one keeps the usual Side size, reads its Game Level range in OVR and has its Football sides made by its Organizer; a player with no football Rating is outside any range it sets, whatever their padel Level. Its creator is its Organizer. Anyone inside its Game Level range may join, alone or with a partner, without joining a Group; a User outside it sees no join action and is refused. It is listed on the Games hub's Public tab for everyone who has not created it or taken a seat or Waitlist place on it, and on My Games for those who have; in Maidan it is a Rush game. It is the third groupless kind, beside the Booking Game and the Challenge Game. Where it counts, it counts for Temba Level at weight 1 once one player from each side confirms the score within 24 hours (ADR-0071), and is tagged "Counts for Temba Level". Its creator's confirmation is not final. A score nobody on the other side confirms stands after 24 hours: the Match completes, stays in Match history and moves no Level. A padel one whose Match counts opens a Rating window while the API asks the Level check, as a Verified Group's Friendly game does: its four players give Performance ratings, which move Reliability, and answer the Level check, which settles at weight 1 (ADR-0101). Neither its Rated Match nor its Level check confirms a Level (ADR-0080).
_Avoid_: open game, pickup, pickup Game, verified game, public Booking Game

**Slot**:
One Court, one start on the Venue's grid, one duration and one price, offered to a Customer. Derived from Opening hours, Closures, Pricing rules and occupying Bookings; never stored.
_Avoid_: Booking (that is the reservation), Position, Match slot, time slot (as an entity), window (that is a Game's registration window)

**Customer**:
A User as seen from one Venue: someone who holds or has held a Booking there. Derived from User and Bookings, never a separate record. Needs no Group membership.
_Avoid_: client, member (when you mean a Group member), player (when you mean this view), account

**Guest**:
A person without a Temba account recorded on a Booking by name and phone by a Venue manager. A Guest Booking has no Customer and never a Game; a Venue's Guests are matched by phone. Not an Unclaimed player: a Guest is not a User.
_Avoid_: walk-in (as the name of the entity), offline customer, anonymous User, Unclaimed player

**No-show**:
A confirmed Booking whose start has passed and that a Venue manager marked as not used. Terminal: no refund, and the payment status is left as it was (a paid no-show stays paid; an unpaid one stays pending).
_Avoid_: missed booking, absent, forfeited

**Payment**:
One attempt to collect a Booking's price through a payment provider or by hand at the Venue, with its refund. Pending, paid, failed, refunded, partially refunded or waived; never held, since Temba charges immediately. The Booking's payment status summarises its Payments: the latest attempt that did not fail, or failed when every attempt failed.
_Avoid_: transaction, charge (that is one kind of Payment movement), invoice, Price per player, payment status (that is the Booking's summary, not the row)

**Payment provider**:
The outside service that takes a Customer's money for a Booking, behind one adapter in the API Package. Tap Payments in v1 (ADR-0028), charging immediately in BHD by card or BENEFIT. "Manual" is the adapter that collects nothing and lets a Venue manager settle by hand.
_Avoid_: gateway, PSP, Tap (bare, when you mean the boundary rather than the vendor), Clerk (that is identity)

**Payment method**:
How a Customer pays one Booking, picked at checkout: card, BENEFIT, BenefitPay or Apple Pay through Tap, or pay at the Venue. The online methods are the ones switched on for the Tap merchant account; pay at the Venue is offered unless the Venue refuses it (ADR-0033).
_Avoid_: payment mode (that is the older single answer), source (that is Tap's word for one hosted page)

**Venue console**:
The web App (`apps/console`) where a Venue manager runs a Venue: Schedule, Bookings, Courts & pricing, Hours & closures, Customers, Staff & roles, Reports, Payouts and Venue details, one Venue at a time with a switcher. It signs in with the same Temba account and calls the same API as the Web App. The Web App's sidebar links to it only when the caller manages at least one Venue (Operators see every Venue). Distinct from the Operator Venues area in the Web App, which curates the catalog. ADR-0031.
_Avoid_: Manage area (the name of the same section while it lived in the Web App), admin panel, admin dashboard, backoffice, facility dashboard

**Level setter**:
A User whose Clerk `publicMetadata.levelSetter` is `true`. A Level setter may set the Level of any other member of a Group they belong to, and their Performance rating on a Match that counts for Temba Level weighs three times (ADR-0095). Granted and revoked only in the Clerk dashboard. Independent of Operator and Organizer.
_Avoid_: admin, rating admin, rating editor, Operator (when you mean this)

**Soft-archive**:
A reversible hide of a Venue by an Operator. It hides the Venue from unlocked Game create and from the console’s Group search; refuses new Group link requests, their acceptance and an Operator's direct link; refuses new Court assign on Games whose Venue is that site (skip/clear still allowed); Venue links stay, so a Club Group whose Venue is Soft-archived may still create a Game there with skip Court and cannot pick another Venue. Not a delete and not unlinking a Group. Groups, Teams and Games are never Soft-archived.
_Avoid_: delete, hard-delete, detach, hide (as the name of the action)

**Game**:
The parent event that contains one or more Matches. A new Game must belong to a Group, except a Booking Game, a Challenge Game and a Public Game, which have none; other groupless Games are legacy rows. A groupless Game is private and creator-only, so only its creator may join without an Invite door, unless it is a Public Game. Every Game has exactly one Venue, chosen at create and immutable after. If the Game belongs to a Club Group, the Group’s linked Venue is used and cannot be swapped at create. Organizers of a Group Game are that Group’s creator and Appointed Organizers. Those people may create the Game, cancel it or a Match, and kick registered or waitlisted entries. A groupless Game’s organizer is its creator, except a Challenge Game's, which are whoever acts for either Team. A Game on a Group that is not a Verified Group is Unrated and private. A football Game is a Friendly game with **Roster registration** and a **Side size**; it has no Match until its Organizer publishes the two **Football sides**, which creates its one Match; a **Draft line-up** before that creates nothing. It comes only from a football Group, a football Court Booking, a confirmed Challenge, whose Challenge Game has its two sides and Match from the start, or a football Public Game. On a Verified Group or as a Public Game it counts for Temba Level and may have a Game Level range, shown in OVR; on a tier Group it moves Tier points; otherwise it is Unrated (ADR-0069). Positions, Game teams and Sets are padel structure.
_Avoid_: Event (when you mean Game), session, match (that is a Match)

**Game day**:
The product-timezone day a Game is listed, picked and labelled under. It opens at 00:30 and closes at the following midnight, which still belongs to it: a Game that starts exactly at midnight is the evening before's. A Game's window may run past that midnight, to 03:00 at the latest, and stays a one-day window (ADR-0058). Picker slots count minutes from the Game day's midnight, so 1:30 AM after a late start reads `25:30`.
_Avoid_: calendar day (when you mean this), night, session

**Roster registration**:
A Game admit that occupies a count against players allowed and no Position. Used by Americano and by every football Game. Waitlist, leave, kick and the Invite doors apply; the seat picker does not.
_Avoid_: pool registration (a Pool is a tournament stage), open registration (registration is open or closed on every Game), seatless

**Side size**:
On a football Game, how many play on each side at once: 5, 6, 7, 8, 9 or 11. Players allowed is at least twice the Side size and at most 40; the rest are substitutes. Shown as "5-a-side". An Organizer may change it in Edit game until the Football sides are published; growing it lifts players allowed to two full sides.

**Football role**:
How a registered User plays a football Game: keeper or outfield, with a **Preferred football position** (defender, midfield or forward) for outfield. Chosen when joining and changeable until the Score is in. A preference, never a promise. A football Game has two keeper seats, one a side.
_Avoid_: Position (the padel seat), Preferred Position (the padel side preference)

**Football side**:
One of the two halves an Organizer splits a football Game's roster into, by Level, by hand or by **Captain pick**, each worn in a **Bib** colour. Stored as a Game team with a side index. It may carry a **Side captain**. Before publishing, the split may be kept as a **Draft line-up**. Publishing the sides again replaces them until the Score is in. Product copy says team.
_Avoid_: Team (the persistent roster), squad (in copy too: say team)

**Bib**:
The colour a Football side wears: black, white, red, dark blue, light blue, green, yellow, orange, purple, pink or grey. The two sides never share one. One of the five places colour appears in the product; the others are a Mark coin (ADR-0056), a Series badge (ADR-0106), the Sport coin (ADR-0124) and a Maidan section picture (ADR-0126).

**Draft line-up**:
The two Football sides an Organizer saved without publishing them (ADR-0107): who is on each, the Bib colours and the Side captains. A football Game has at most one, and only until its Football sides are published; publishing it removes it. It may be incomplete. It is no Game team and makes no Match, so nothing that reads a Game's teams sees it. Only the Game's Organizers and the Side captains named on it can see it; every other viewer sees a Game whose teams are not set. A player who leaves the Game leaves it; a player who joins is on neither side until the Organizer places them. Never on a Challenge Game.
_Avoid_: draft (bare; a Round draft is a tournament's), unpublished teams, proposal, Draft pick

**Side captain**:
The registered player an Organizer names for one Football side of one football Game (ADR-0108): one per side or none, always a player on that side with an account. Named on a Draft line-up or when publishing, and carried onto the published Football side, where a C marks them on the Game screen's teams and on Make teams. Moving them to the other side clears the pick. On a Draft line-up a Side captain sees both sides and gives a Captain's answer for their own; in a Captain pick they pick their side. After publishing the C is a label only: a Side captain holds no Organizer power and acts for nobody. Product copy says captain.
_Avoid_: Captain (a Team's creator), team captain, skipper, Organizer

**Captain's answer**:
A Side captain's word on their own side of a Draft line-up: approved, or a change asked with a note of up to 140 characters. Either can be undone. It belongs to the players the side held when it was given: when the side changes, the answer no longer counts and the side waits again. It never blocks publishing. A side with no Side captain, or one captained by an Organizer, has nobody to ask.
_Avoid_: approval (as a gate), sign-off, vote, confirmation (that is a score's)

**Captain pick**:
The third way to make the Football sides, beside by Level and by hand (ADR-0109): the Organizer names both Side captains and who picks first (a toss, or one side), and the two pick the remaining registered players one at a time in the Pick room. The side with fewer players picks; when they are level, the side with the first pick does. No timer; keepers are picked like anyone else. The Organizer watches and may pick for a Side captain, undo the last pick, or stop and finish by hand. When the pool is empty the result is a Draft line-up with both Captain's answers approved.
_Avoid_: draft (that is the Draft line-up), draw, captains pick (the starters copy), schoolyard pick

**Pick room**:
The screen a Captain pick happens on, open to the two Side captains and the Game's Organizers and to nobody else. It is polled, not pushed. A Side captain is in the room while their screen is open on it. The pick starts when both are in, or when an Organizer starts it.
_Avoid_: lobby, session, live draft, room (bare)

**Score**:
On a football Match, the goals each Football side scored, stored as the Match's one Set. A player on either side or an Organizer enters it from kick-off; it is agreed once one player from each side confirms, or as soon as an Organizer confirms. A changed Score asks again.

**Scorer**:
A player named with the goals they scored in a football Match. Optional, and never more goals than their side's Score. On a Match that counts for Temba Level a player's own goals, and their side's goals conceded weighed by Football role, are OVR's goals part (ADR-0069), so a changed list of who scored asks the other side again, as a changed Score does.
_Avoid_: format (that is Friendly game, Americano or Friendly tournament), team size, a-side (bare)

**Match log**:
The lines a football Score is entered as (ADR-0112): each **goal** (its scorer, or nobody saw who), **own goal** (counts for the other side and is not the player's goal), **warning** and **red card**, with the minute of the game and the clock time it was logged. The Score and the Scorers are what the log adds up to. Whoever may enter the Score may add, change or remove any line until it is confirmed; a second warning adds a red card on its own. The other side confirms the Score, the log and the cards together; until then only the players on the two sides and the Organizers see the log, and the finished Game shows it as a timeline to everyone in it. Cards are a record only: no automatic ban, and no effect on rating.
_Avoid_: event log, timeline (the finished Game's view of it), booking (for a warning), yellow card (product copy says warning)

**Match**:
A playable contest with two sides that belongs to one Game.
_Avoid_: Game (the parent event), session, fixture (when you mean a Match; not a separate entity)

**Set**:
A scored unit inside a padel Match, added after play. A Match may have any number of Sets. A Set may be drawn (equal games).
_Avoid_: Game, Match, game (the padel/tennis point-unit inside a set; not a Temba term)

**Match result**:
A completed Match's outcome for one User: won, lost, or draw. A draw is equal Set wins on both sides; Glicko-2 scores it 0.5. A draw is played, not won, so Played never equals Won plus Lost.
_Avoid_: score (Sets carry the score), win rate (that is a derived percentage), outcome (when you mean this entity)

**Match dispute**:
A seated player's claim that a Match that counted for Temba Level is wrong, with a note of up to 280 characters, raised from Game details on either App within seven days of the Match's completion (`match_disputes`). A Match on an Unrated or tier Game, and a Public Game's score that stood without the other side, never counted, so they cannot be disputed. One open dispute per Match. Every Operator is told, and an Operator upholds or dismisses it from the Disputes page on the Web App. Upholding runs the wrong-score reversal as the Operator and returns the Match to `pending`: a football Match's OVR and Tier events are subtracted, and a padel Match follows the same rule as reporting a wrong score, so a later Rated Match of a seated player refuses it, with that reason, and the dispute stays open. A padel Match's Level check is taken back first and its answers kept; a later Level check never refuses it, and only that Match's μ move then comes off (ADR-0101). Dismissing leaves the result. Either way the player and the Game's Organizers are told. An Organizer who reports the wrong score while a dispute is open supersedes it (`superseded`): the result it was raised against is gone, so it leaves the Operators' list and can no longer be upheld, the player is told who reopened the score, and they may dispute the corrected result within seven days of its completion.
_Avoid_: report a wrong score (that is the Organizer's door), appeal, complaint

**Match result confirmation**:
A seated User's acknowledgement that a Match's entered Sets are correct. The User who enters the Set that first produces a Match result is confirmed automatically, and one User's confirmation confirms their side; a Match only reaches completed, and only then rates, once one User with an account from each side has confirmed, on padel as on football (ADR-0114). A partner's confirmation after their side is confirmed adds nothing. A Set saved with the games it already had is not a confirmation, except on a Public Game: a player who has nothing to change taps Confirm. Once a padel score is in it is read-only: a player whose side has yet to confirm either confirms it or disputes it and sends a corrected one, with an optional reason (a set score is wrong, sets are swapped, we did not finish, other), and the changed score says who changed it, what it replaced and why to everyone asked to confirm it (ADR-0115). The player who entered a score, and their partner, wait and may edit it. An Unclaimed player never confirms: a side whose seated Users are all Unclaimed players is confirmed by an Organizer's confirmation for that side, which a changed score clears like any other. An Organizer's confirmation is final: it completes the Match without waiting on the players (ADR-0044). On a Friendly game that is neither a Public Game nor a Challenge Game, a score the other side leaves unanswered stands two hours after the Game's finish time, or after its entry when that is later, and counts; entering it tells the other side's account holders (ADR-0123). A Public Game's Match needs one account holder from each side and nobody's confirmation is final; the other side has 24 hours from the score's entry, a changed score restarts them, and when they run out the score stands without counting (ADR-0071). The same score saved again is an agreement with it, not a new entry: it keeps the 24 hours, and after them it lets the score stand without counting, as a late confirmation does, whether or not the Job that closes the 24 hours has run. A Match reopened by a wrong-score report or an upheld Match dispute keeps its score and has no confirmation: the first one on it, a confirm tap or the same score saved again, starts the other side's 24 hours and asks them to confirm, as entering a score does. A Verifier stamp is final on any Match, a Public Game's included (ADR-0072). Entering a score is never a final confirmation, even for an Organizer.
_Avoid_: complete (the resulting Match status), verify, approve, agree, confirmed Match status (`MatchStatusEnum.CONFIRMED` is deliberately unused — see ADR-0011)

**Played game**:
A Friendly game whose window has ended or whose Match is completed. Its roster is the record of who played: join and leave are gone for everyone, and only an Organizer adds or removes players. On the Mobile App its screen leads with the result on ink, then the two rosters, the facts, and Share result. During the Marks window its screen also carries the MVP row and the marks rows.
_Avoid_: finished game, past game, archived game

**Mark**:
One of twelve honours a player gives another on a completed Friendly game, during the Marks window: a coin with a name, a description, a Giver group and the sports it applies to. Each giver gives at most three per Game and at most one to any one player, never to themselves, and may take one back while the window is open. Givers are seated account holders; anyone seated receives, Unclaimed players included. A Mark is a Match fact that hangs off both Users' rows. Product copy says mark.
_Avoid_: badge (that is a Series badge), trophy, award, honor (bare), ResultMark or form mark (those are the W/L glyphs), sticker

**Roast**:
A Mark that teases rather than praises: Mr Fumble and Sayed Malek. Counts like any Mark on the Game screen. Its receiver may hide every Roast from their Player profile with one setting; hidden Roasts still show to everyone who can open that Game.
_Avoid_: negative mark, penalty, insult

**Album**:
Up to six photos on a Game once a score is final, added by its players and shown to them only, each with who added it. Whoever added a photo removes it; an Organizer removes any. A social gets one Album for the whole day (ADR-0076).
_Avoid_: gallery, feed, photo wall, media

**Game note**:
A player's one note on a Game whose score is final: how it felt, what to work on, who to play again. Public is read by the players of that Game; private is read by its author alone, and the others cannot tell it exists. Written and edited for thirty days after the Game. Not a comment thread: no replies, no likes (ADR-0076).
_Avoid_: comment, review, post, journal entry

**Your notes**:
The profile page listing every Game note the viewer wrote, private and shared, grouped by month with each Game's result and score. Only its owner sees it.
_Avoid_: journal (in code), diary, notebook

**Marks window**:
The 48 hours after a Match's completion during which Marks are given and the MVP is decided. On a Match with a Rating window, on a tier Group or counting for Temba Level, the MVP closes with that window instead (ADR-0068): after its 24 hours, or when the rating Organizer submits and the window settles early. Marks keep the 48 hours. Anchored on the Match's completion moment, suspended by a wrong-score report, restarted by the next completion. The vote may close earlier when everyone has voted; the window never does. Closed by a Job and by the read-time rule. Judged by the server clock.
_Avoid_: voting period, deadline, grace period

**MVP**:
The one player of a Friendly game named most valuable after the score, decided the way its MVP mode says. A vote is one per seated account holder, for any other participant, hidden until it closes; a tie goes to the Organizer; no pick by the close means no MVP. On a Match with a Rating window it closes with that window, so the MVP is known when the move is shown. On a Match that counts for Temba Level an MVP decided by vote is OVR's MVP part; one an Organizer picked or broke a tie for moves nothing. Shown on the Played game, the Result card and the cabinet with the gold coin. Not a Mark: nobody gives it.
_Avoid_: man of the match, player of the game, best player, star (bare)

**MVP mode**:
How a Friendly game decides its MVP, chosen by the Organizer at create: players vote (the default), the Organizer picks, or no MVP. The Organizer may change it until the Match completes; after that it is fixed. Every other format has no MVP. In organizer mode the Organizer never picks themselves, but may break a tied vote in their own favour.
_Avoid_: MVP setting, MVP type

**Gender tag**:
An optional label on a Game that says who it is meant for: Men only, Women only or Mixed (`games.gender_tag`). The Organizer picks it at create, on a Friendly game, a football Game, a Public Game or a Social; a Game without one is untagged. It is a label and never a gate: it is shown on the Game's card and on Game details, and it refuses nobody a seat, whatever gender their profile says. The Organizer may set, change or clear it later from Edit Game, which moves no seat. A Challenge Game has none, since nobody joins it; a Booking Game starts without one.
_Avoid_: gender restriction, gender filter, ladies only, category

**Giver group**:
Who may give a Mark: your teammate or partner (same Game team), anyone in the game, or the other side (the opposing Game team). The giving sheet is grouped by it.
_Avoid_: category, tier (that is a Group Tier)

**Cabinet**:
The Marks and MVPs a User has collected, shown on their Player profile per sport: a summary row, every kind with its count or "Not yet", and per kind the Games it came from. A Mark counts on the sport of the Game it was given in, an MVP on the sport it was won in, once it has settled. Follows Match history visibility; when the owner hides Roasts, other viewers see no trace of them.
_Avoid_: trophy case, collection, badge wall, achievements

**Result card**:
A 1080 by 1920 picture of a Played game's result on ink, sized for a story: the winners first, the score or the Sets, the scorers or line-ups, the Venue and the date. Saved to the photo library or handed to the share sheet as a PNG.
_Avoid_: story (that is where it goes), poster, screenshot

**Result sticker**:
A compact Result card on a transparent canvas, to drop on the player's own photo. Same content as the Result card, one line each for the score and your own part.
_Avoid_: widget, badge, overlay

**Draft card**:
A 1080 by 1920 picture of a Draft line-up on ink, for both sides or one: names, positions and Side captains only, never a Level, stamped "Draft, not final", with nobody highlighted. Made by an Organizer or a Side captain; saved or handed to the share sheet as a PNG.
_Avoid_: story, Result card (that is a played Game's), teams sheet

**Americano**:
A Tournament shape (ADR-0094): players take a seat alone, eight to twenty-four in fours, and get a new partner every Round. The Round count is not asked at create: it is the Rounds that fit the window at the Game length, or seven with no Game length, unless the Organizer picks one before making the Rounds, at most one fewer than the players (ADR-0117). The Organizer makes the Rounds from a shuffled draw; nobody partners the same player twice. Until a score is in, the Organizer may undo the Rounds, which deletes their Matches, and make them again. Each Match seats its four players directly (**Americano seat**), and one table of players ranks the day on games won. Never rated. Older rows may carry `americano` as their Game format, which is no longer created.
_Avoid_: Friendly game, team-only (illegal on this shape), mexicano (a different rotation)

**Americano seat**:
One player's place on an Americano Match: the Match, the Game player and slot 1 or 2 (`americano_seats`). Partners change every Round, so the Match's slot Game teams stay empty and its sides are read from its seats.
_Avoid_: Game team (an Americano has none), pair (as a stored entity)

**Fixed pair**:
Two players an Americano's Organizer keeps together as partners in every Match of the day, while everyone else still gets a new partner each Round (ADR-0113). At most two, set before the Rounds are made and locked by them; undoing the Rounds opens them again. Taking either player off the Social removes the pair. A fixed pair is placed first in every Round, no swap may split it, and its players stay two rows in the Americano table, next to each other and sharing one place: a fixed pair at the top both win the day. Stored in `americano_fixed_pairs`. Not a Game team and not a Team.
_Avoid_: team (an Americano has none), locked pair, partner request (players do not ask for one)

**Americano table**:
An Americano's ranking: every player, ranked on games won in completed Matches, then game difference, then games won outright. A pair's games count for both its players. The two players of a **Fixed pair** share a place. Computed, never stored. Not a Pool table and not a Group's Standing. Product copy says Standings, as the tab and the Played card link; code says table.
_Avoid_: standings (bare, in code), leaderboard, Pool table

**Friendly tournament**:
A Game format whose Game teams are drawn at random and whose Matches are generated by the draw; the organizer does not add them by hand. Its Tournament shape says which stages it plays: Pools, a Knockout, Pools then a Knockout, or one Pool for a picked number of Rounds. In a Pool stage each Pool plays a round robin across several Rounds — one Pass by default, cut short or played twice by the organizer's Round count. King of the court is the exception: its draw is the Starting courts and it has no Matches (ADR-0087). Americano is the other: its players sign up alone and its Matches seat players, not Game teams (ADR-0094). Shown to users as _Social_ (Arabic سوشيال), including where the screens used to say just "tournament"; code, procedure paths and stored values keep the `tournament` names.
_Avoid_: Americano, Friendly game, league

**Tournament shape**:
Which stages a Friendly tournament plays: Groups only, Rounds, Knockout only, Groups then knockout, King of the court, or Americano. Chosen at create; Groups only by default. Not a Game format — the format stays Friendly tournament (ADR-0020). Shown to users as _Format_.
_Avoid_: Game format, mode, type, tournament format

**King of the court**:
A Tournament shape with no Matches. Two Game teams start on each court, two to six courts, Court 1 being the king's court; on the day winners move up a court and losers move down, run by the players. The Organizer draws the Starting courts and, when it ends, posts the Final order. Nothing is scored (ADR-0087). On a Verified Group it counts for Temba Level through Place awards, unless its creator chose Unrated (ADR-0089).
_Avoid_: ladder, king's court (that is Court 1), Americano

**Starting courts**:
The King of the court draw: which court each Game team starts on, for the first round only. The Organizer can redraw or swap teams and post again until the Final order is posted, or undo the draw and draw again. Posting closes the seats; undoing leaves them closed.
_Avoid_: Pool draw, seeding, bracket

**Final order**:
The King of the court result: the Game teams in the order the Organizer says they finished, at least the top three; the first is king of the court and teams left out are not placed. It can change for 24 hours after it is first posted. Every post writes its Place awards, taking back those of the order before. Not a Pool table and not a Standing.
_Avoid_: standings, table, ranking, leaderboard

**Place award**:
What a King of the court Final order moves (ADR-0089, `king_place_awards`): each player of the Game teams placed first to fourth is rated as 2, 1, a half and a quarter of a win against the field, the average Level of everyone on a court. Written when the Final order is posted, on a Game that counts for Temba Level, and redone when the order is corrected: the awards of the order before are taken back first. It only moves a Level up, follows the Lower-band rule with the field as the other pair, and is held at the Level ceiling. Not a Rated Match: it does not count towards confirming a Level, the Rated Match count, Last 10 or the win rate, and it shows in Rating history as "Level, King of the court".
_Avoid_: bonus, prize, Rated Match, Level override

**Knockout**:
The single-elimination stage of a Friendly tournament: a Game team that loses a Knockout Match is out.
_Avoid_: bracket (a word for the picture of it, not the stage), playoffs, finals, elimination

**Knockout Match**:
A Match in the Knockout. It must have a winner, so it cannot complete while Sets are level. Every other Match of a drawn Friendly tournament is a Pool Match.
_Avoid_: playoff, tie, bracket game

**Knockout round**:
One level of the Knockout, named by the Game teams left in it: Round of 32, Round of 16, Quarter-finals, Semi-finals, Final. Each Knockout round is also a Round, numbered after the Pool Rounds.
_Avoid_: stage, phase, level

**Qualifiers per Pool**:
How many Game teams go from each Pool into the Knockout on a Groups then knockout tournament, taken from the top of each Pool table. Shown to users as _Through from each group_.
_Avoid_: seeds, advancers, cut

**Knockout draw**:
The random placement of every Game team into the Knockout of a Knockout only tournament. Drafted and re-rollable first, then posted, like the Pool draw.
_Avoid_: draw (bare — that is a tied Match result), seeding (nobody is seeded)

**Bye**:
A first-round place in the Knockout with no opponent, left when the field is not a power of two. The Game team starts in the next Knockout round. A Bye is not a Match.
_Avoid_: Walkover (that is a Match that was not played), free pass

**Walkover**:
A Knockout Match that was not played, where the organizer awarded the place in the next Knockout round to one Game team. Never rated, and never a Match result.
_Avoid_: Bye (that is a place with no opponent), forfeit, default win, win

**Champion**:
The Game team that wins the Final. Only a Friendly tournament with a Knockout has one; a Groups only tournament has a winner per Pool and no Champion.
_Avoid_: winner (bare — a Pool has a winner too), overall winner

**Rounds** (Tournament shape):
A Tournament shape with one Pool, always, played for as many Rounds as the Organizer likes (ADR-0090). It starts on four Rounds, or one Pass if that is shorter, and the Organizer changes the number before the draw or adds and cancels Rounds after it. Its Round count never follows the drawn field. Everything else is a Pool stage: the Pool draw, Round drafts, the Pool table.
_Avoid_: Swiss, league, Groups only with one group

**Pool draw**:
The random assignment of a Friendly tournament's Game teams to its Pools. Drafted and re-rollable first, then posted, which freezes the seats. Posting either generates every Pool Match at once or leaves the Pool Rounds to be made as Round drafts (ADR-0062). Never a Match result.
_Avoid_: draw (bare — that is a tied Match result), seeding (nobody is seeded), allocation, sorting

**Round**:
One slice of a Friendly tournament's play: the Matches played together, one after the Round before. Numbered from 1, Pool Rounds first, then one Round per Knockout round. A Round has no clock time: the Round on court is the first posted one with a Match that is not settled (ADR-0117). The Round count is the number of Pool Rounds only. After the Pool draw is posted the Organizer may add a Round after the last one, or cancel one (ADR-0090).
_Avoid_: Match, Set, leg, fixture, week, stage

**Round draft**:
A Pool Round's pairings before it is posted: seen and edited by Organizers only, made by generating every Round, one Round at a time, or by hand. Posting a Round draft creates its Matches, each with its Court number.
_Avoid_: unposted Match, provisional Round, Round plan

**Cancelled Round**:
A posted Pool Round the Organizer cancelled that stays in the list with its number: every Match in it is cancelled and its scores count for nobody, in the Pool table or in ratings (ADR-0090). A Round nobody has played, with no posted Round after it, is not kept as a Cancelled Round: it comes off the schedule and the Round count drops by one.
_Avoid_: deleted Round, skipped Round, void Round

**Score stands**:
A Match completes on its own once the score one side entered has waited long enough on the other. A drawn tournament Match: ten minutes after the entry (ADR-0062). A Friendly game's, padel or football, that is neither a Public Game nor a Challenge Game: two hours after the Game's finish time, or after the score was entered or changed when that is later, so the other side always has two hours (ADR-0123). Both count as a confirmed score does, and a Friendly game's Match records that its score stood, so it never reads as confirmed by the Organizer. A Public Game's score stands after 24 hours without counting (ADR-0071).
_Avoid_: auto-confirm, timeout, default result

**Half team**:
A Game team on a Friendly tournament with one Position taken and the other vacant, before the Pool draw. An organizer may merge two Half teams into one Game team. Distinct from an incomplete Team, which is the persistent partnership with one seat.
_Avoid_: incomplete Team, solo, single, orphan seat

**Edit teams**:
The Organizer rewriting who plays where on a padel Friendly game or a Friendly tournament: moving a player to the other Position or another Game team, saved as one line-up (ADR-0086). Allowed on a Friendly game until a score is entered. On a Friendly tournament a Game team with a scored Match, confirmed or still waiting, keeps its two players and may only swap Positions, and after the Pool draw players only swap. Never on a Challenge Game. Distinct from setting a Game team's sides, which only swaps Left and Right inside one full Game team.
_Avoid_: reseat, reshuffle, team builder

**Pool**:
One subset of a Friendly tournament's Game teams that plays a round robin against itself — one Pass by default, cut short or played twice by the organizer's Round count. A tournament has one or more Pools, and every Game team sits in exactly one. Not a Group: a Pool lives inside a single tournament, while a Group is a set of people who play Games. Shown to users as _group_.
_Avoid_: Group, group stage group, division, section, bracket

**Pass**:
One full round robin inside a Pool, where every Game team in the Pool meets every other once. A Friendly tournament plays one Pass by default and at most two; the second repeats the first with the two sides swapped.
_Avoid_: leg, cycle, lap, Round (a Round is one date-slice of the schedule)

**Pool table**:
The ordered list of a Pool's Game teams by their Pool records. Counts Pool Matches only, never a Knockout Match between two Game teams of the same Pool. Not a Standing: a Standing is a User's position among a Group's members, a Pool table ranks Game teams inside one Pool.
_Avoid_: Standing, Standings, leaderboard, league table, ranking

**Pool record**:
One Game team's played, won, drawn, and lost counts inside its Pool. Ordered by wins, then head to head, then Set difference, then games difference.
_Avoid_: score (Sets carry the score), Standing, stats, results

**Friendly game**:
A Game format with exactly one Match, created with the Game. The Booking Game, the Challenge Game and the Public Game are Friendly games with no Group.
_Avoid_: Single, Friendly tournament, Americano

**Waitlist**:
The queue to join a Game after its cap is reached, first come first served. When an Organizer drops players allowed under the number joined, the latest joiners move here, latest first, keeping the moment they joined as their place, so they lead anyone who waitlisted after them and get a spot back as soon as one opens. On a Friendly tournament the Organizer changes the number of Game teams instead, until the draw is posted: a Game team keeps its place by when its first player joined, the latest Game teams past the new number move here with every player keeping their own moment, and the Game teams that stay fill the sides that remain. A tournament that does not allow registering alone has no Waitlist, so its number of Game teams never drops under the number joined.
_Avoid_: player (when you mean someone waitlisted), guest

**Game admit**:
Registered occupancy of a User, an ad-hoc pair of Users, or a complete Team on a Game. Distinct from Waitlist and from creating the Game. Refused on a Challenge Game: its padel pairs are seated at confirm and its football sides are filled by naming the Matchday squad.
_Avoid_: join (when you mean this), enroll, registration (when you mean the open/closed window), Game Level range request (that is not occupancy), admitting onto a Challenge Game

**Allow registering alone**:
Organizer flag on a Friendly tournament, default yes. When no, entry is Partner registration only onto a fully vacant side. Distinct from team-only registration and from Team. Not a new Game format. Not a registration mode.
_Avoid_: Complete Teams, matcher, registration mode (when you mean this flag), Team (that is the persistent partnership)

**Alone only**:
A sign-up choice on a padel Social, beside Allow registering alone (ADR-0096): everyone signs up alone, optionally asking for a side, and the Organizer makes the teams. Until the Organizer posts the teams it is a Roster registration, a list of players with no Game teams; posting writes the Game teams and from then on it is an ordinary Social, draw included. Partner registration is refused throughout. Not a Game format, not a Tournament shape and not a registration mode. Stored as `games.organizer_makes_teams`.
_Avoid_: solo mode, matchmaking, random pairs

**Post the teams**:
The Organizer of an Alone-only Social turning the players into Game teams, Left then Right, from Make teams: balanced by level to start, then shuffled or swapped by hand. Tells each placed player who their partner is. Can be done again until the draw is posted; after posting, Edit teams changes them as on any Social. An odd player out stays on the list, unseated.
_Avoid_: publish teams (that is football's sides), Pool draw, seeding

**Partner registration**:
On a padel Game, one User taking both Positions on one fully vacant side of an individual Friendly game or Friendly tournament — themselves and one named partner — in a single Game admit. The partner is seated immediately and is never asked to accept (ADR-0013). It creates an ad-hoc Game team, not a Team: no persistent partnership, and that Game team carries no Team. Refused when no side has both Positions vacant. Leaving still frees only the leaver’s Position on Friendly games and on tournaments that allow registering alone. On a tournament that does not allow registering alone, leave or kick before the Pool draw removes the whole Game team.
_Avoid_: Team (that is the persistent partnership), Game team (that is the side this creates), Lookup invite (that is a door the invitee must accept), pair registration, team registration (that is registering a complete Team on a team-only Game)

**Price per player**:
The display-only amount one User pays to occupy a seat on that Game, shown in BD. Optional on the Game; zero means free; unset means the organizer did not state an amount. Not a payment, not per Game team, and not a total for the Game.
_Avoid_: fee, cost, entry fee, registration price (registration is the open/closed window), total price, price per team, Match price, player (when you mean User outside this term)

**Organizer**:
Of a Group Game: that Group’s creator and its Appointed Organizers. Of a Challenge Game: whoever acts for either Team, who may cancel it, score and confirm it (on a football one that counts for Temba Level, for their own Team's side only, and for one side when they act for both Teams), and edit its name, window and price, but not add, kick, invite, publish sides or change its shape. Of any other groupless Game: its creator. Those people may create the Game, cancel it or a Match, confirm a score for everyone, kick registered or waitlisted entries, edit the Game in one sheet (name, window, players allowed and Side size, price per player, Game Level range, Season, Game approval, Hidden), decide Game Level range requests and Game join requests, and add players by phone: a User with an account is seated straight away, any other number becomes or reuses an Unclaimed player. An Organizer's add skips the registration window, the Group join gate, the Game Level range and Game approval, never waitlists, and never adds the person to the Group. The Organizers of a tier Group also make Tier adjustments for its members, themselves included, change its Rating settings and, in Organizer mode, give the Performance ratings of its Games. On a football Game that is not a Challenge Game they also save a Draft line-up, name Side captains, and open and run a Pick room.
_Avoid_: creator (when you mean this set), host, admin (when you mean this), game admin, co-host

**Appointed Organizer**:
A Group member a Group approver made an Organizer of that Group's Games and, in turn, a Group approver (ADR-0047). Stored as the member's Group role. Holds the Group creator's powers: Lookup invites, Invite links, Group join requests, adding and removing players, appointing and dismissing other Organizers. Cannot remove the creator, edit, unlink or delete the Group. Never the Group creator (already an Organizer) or an Unclaimed player. Leaving the Group ends it.
_Avoid_: co-organizer, co-host, Group admin, moderator

**Game admins**:
Who hears about a Game's joins and leaves, and gets the admin Finished Game notice: the Organizers and the Group approvers of the Game's Group. On a groupless Game, its creator. Decides who is notified only, never who may act.
_Avoid_: Organizer (that is the write permission), game admin (lowercase, as a role), co-host, host

**Finished Game**:
A Game that is not cancelled and whose Matches are all completed or cancelled, with at least one completed. Derived, not stored. A legacy Americano Game format row, which has no Matches, is never a Finished Game; an Americano Social finishes like any other.
_Avoid_: completed Game (completed is a Match status), ended, over, past Game

**Live board**:
A view-only board for the room, shown on a TV: a Game's scores as they are saved, and for a Social its table and who plays next (ADR-0102). An Organizer starts it with Show on TV, runs it from the board control and stops it; a Game has one running at a time. Offered on a padel Friendly game, a football Game and a Social whose shape is Groups only, Rounds or Americano. It changes nothing: scores are entered where they always were. It closes when stopped, when the Game is cancelled, and six hours after the Game's window ends.
_Avoid_: scoreboard (that is the one-Match board's content), cast, stream, kiosk, `americanoBoard` or `footballBoard` (those are Game screen reads)

**Board code**:
The six digits that open a Live board on a TV at `/tv`, minted by Show on TV and unique among running boards. Anyone with it can only watch. Stopping the board retires it, and Show on TV then mints a new one. Not an Invite link: it admits nobody to the Game.
_Avoid_: PIN, invite code, pairing code, short code (that is an Invite link's)

**Board screen**:
One of the three views a Social's Live board rotates through: On court (the Round on court, with the table and the next Round), Standings (the full table; code calls it `table`, as it does the Americano table) and Next up (who plays whom next, on which court). The rotation runs over the screens with something to show: Next up drops out while no next Round is posted. The Organizer holds the board on one or lets it rotate, 5, 10 or 20 seconds each. A one-Match board has a single scoreboard and no Board screens.
_Avoid_: slide, page, scene, tab

**Board TV**:
One browser showing a Live board, joined with the Board code. It has a name ("Clubhouse TV", or "TV 1" when it gave none) and a token of its own, so the Organizer sees each one and can disconnect it. Every Board TV of a board shows the same thing. Listed while it keeps asking for the board: one that is quiet for 45 seconds loses its token and joins again with the code when it comes back. A board holds eight at most.
_Avoid_: screen (that is a Board screen), device, display, client

**Round clock**:
The clock of the Round on court, shown on a Social's Live board. The Organizer starts each Round from the board control and can pause it, resume it and start it again; until then it waits (ADR-0104, ADR-0117). With a Game length it counts down from it, and without one it counts up. It belongs to the board: it moves no score, and no Game screen reads it.
_Avoid_: timer, stopwatch, match clock (a one-Match board shows match time, which nobody runs)

**Game Level range**:
Optional inclusive minimum and/or maximum Level band bounds (D–A) on a Game, stored as tenths. Both unset means no Level gate. Distinct from a User’s continuous Level.
_Avoid_: rank range, ELO range, skill cap (when you mean this), letterNumber D3–A (stored thirds, not the product face)

**Game Level range request**:
A User asking Organizers to waive that Game’s Level range for themselves. Distinct from a Group join request, from a Game join request and from Game admit. No message. No expiry. On a Game with Game approval on it is asked first, and its approval clears the approval too.
_Avoid_: join request (that is a Group join request or a Game join request), join (when you mean this request), Game admit

**Game approval**:
A flag on a Game (ADR-0121), off by default, set at create and in Edit Game. When it is on, Register and the Game Invite link send a Game join request instead of taking the seat, answered by an Organizer or by a Join vote. The Game's Organizers, a User with a live Lookup invite, a User with a Game Level waiver and anyone an Organizer adds are seated without one. Approval is each player's: a Partner registration asks unless both players are cleared. A kick takes a player's approval back. Turning it off admits no request still waiting. Not on a Game that registers complete Teams. Distinct from Require approval, which is the Group's flag. The UI calls it "Require approval".
_Avoid_: Require approval (bare, when you mean this Game flag), moderated Game, closed Game, private Game (that is a Game that is not `isPublic`)

**Game join request**:
A User asking to play on a Game with Game approval on. An Organizer decides it, or the registered players approve it together in a Join vote (ADR-0127). It keeps what they asked for (the seat, a side on an Alone-only Social, the partner of a Partner registration, the Invite link it came through), so approving it seats them as their own door would have: the held seat, else another vacant one, else the Waitlist; a pair only together on a fully vacant side. A request from a Game Invite link also joins the requester to the Game's Group on approval. The requester may withdraw it while it waits and may ask again after a decline. No message. No expiry. Holds no seat against other players. Distinct from a Game Level range request (which waives the Level range) and from a Group join request (which admits to a Group).
_Avoid_: join request (bare), Group join request, Seat hold (that is a Group join request naming a Game), Game Level range request, Game admit

**Join vote**:
The registered players' way to approve a Game join request without an Organizer (ADR-0127): it passes when every one of them approves. The voters are the players registered at that moment who have an account; an Organizer who plays has no vote, since they decide alone. A no stops the vote and leaves the request to an Organizer. Not held where approving would also bring the requester into a Group that requires approval. The invite message lists who is waiting for approval.
_Avoid_: poll, majority, MVP vote, Captain's answer, approval (bare, when you mean one player's vote)

**Game shown in Public**:
A Verified Group's Game with `isPublic` on (ADR-0122), set at create with the "Show it in Public too" switch. It is listed on the Games hub's Public tab under its Group's name and stays the Group's Game: its Rating scope, Organizers and Standing are the Group's. A User who is not a member takes a seat by joining the Group through `games.joinGroupFromPublicGame`, and the Register doors refuse them. Distinct from a Public Game, which has no Group.
_Avoid_: public Group Game, open Game, Public Game (that one has no Group)

**New players setting**:
How a User who is not a member gets into a Game shown in Public, chosen per Game at create (`games.new_players_ask`, ADR-0122). "Ask me first", the default: the door sends a Group join request from Public, with a Seat hold when they asked to play. "Join straight away": they become a member at once and are seated best effort. Distinct from the Group's Require approval, which governs the Group URL and Group Invite links, and from Game approval, which asks members too.
_Avoid_: public approval, open join, Require approval (that is the Group's flag)

**Hidden Game**:
A Group's Game with `is_hidden` on (ADR-0121), off by default, set at create and in Edit Game. Left off every Game list (My Games, the Public tab, the Group's upcoming Games, the Group's next Game, a Series' next Edition) for anyone who is not one of its Organizers and holds no seat or Waitlist place on it. Joined only through an Invite door or an Organizer's add: Register is refused to everyone but its Organizers, a User an Organizer already chose and the holder of one of its Invite links. Its page still opens for whoever could already see the Game, with no join action. Once played it reads like any other Game. A Public Game cannot be hidden, and neither can a Game shown in Public (ADR-0122).
_Avoid_: private Game (that is a Game that is not `isPublic`), secret Game, unlisted Game, invite-only Game (as the name of the entity)

**Game Level waiver**:
An approved Game Level range request, or an Organizer Lookup invite, that excepts that User from that Game’s Level range. It does not Game admit them and does not occupy a Position or Waitlist row.
_Avoid_: auto-admit, Game admit, exception (as the name of the entity), Lookup invite (that is a door that grants this)

**User**:
A person on Temba. Almost every User has a Temba account; the exceptions are an Unclaimed player, who has a phone and a name but no account yet, and a Guest player, who has only a name.
_Avoid_: player (when you mean User), member (when you mean a Group member)

**Guest player**:
Someone an Organizer seated on one Game by name only: no phone, no account, no Rating. A User row marked as a guest, so every rule for a User without an account applies (never searched, notified or a required confirmer). On a Rated Match they play at the mean Level of the Users with an account in it, whose Levels move as usual; their own never exists. Shown with a dashed avatar and the word Guest, at the mean Level band of the other players. One per add, never claimed (ADR-0079).
_Avoid_: Guest (that is a Booking holder without an account), Unclaimed player (that one has a phone and can be claimed), placeholder, ghost, ringer

**Unclaimed player**:
A User an Organizer or Group approver added by phone and name, with no Temba account yet. They are seated, rated and shown like any User, marked "Not on Temba yet", but never found by Lookup invite or Partner search and never sent a Notification. One per phone. While unclaimed, an Organizer or Group approver of a Game or Group they are on may correct the name, when the User who added them also organizes that Game or Group; the phone never changes, so a wrong number is fixed by removing and adding them again. Signing up with that phone, verified, claims the row and its history; an existing account that verifies the phone later absorbs it (ADR-0042). The band the Organizer picks when adding them is their Declared band (ADR-0098).
_Avoid_: Guest (that is a Booking holder without an account), Guest player (name only, no phone), placeholder, ghost, manual User, invitee

**Onboarding questionnaire**:
The sports, Level and side questions, now one Profile task ("Pick your sports and level") on the Profile checklist rather than a gate (ADR-0049). It first asks which **Sports played**, then padel (Level band and Preferred Position) and football (Football role, Preferred football position and a **Football self-placement**) for each picked sport, and saves every answer in one call. **Either** and **Not sure** (a declared D+, so its Declared band is D+) are the low-commitment answers. Users who predate it are complete without answering.
_Avoid_: signup flow (that is Clerk's), profile setup, wizard, survey, onboarding (bare, when you mean this entity), Lookup invite

**Profile checklist**:
The list of what a User can still add after sign-up: the required name when an account predates it, then the optional Profile tasks (profile photo, verified email, the Onboarding questionnaire). It is the "You're in" screen after sign-up, at Route `/onboarding` on web and `/complete-profile` on mobile, and a card under the Home header until every task is done or the User skips it on that device. Phone and name count as its first two steps ("2 OF 5"). Pure in `@repo/domain/profile-checklist` (ADR-0049).
_Avoid_: onboarding (bare), setup wizard, progress tracker, todo list

**Profile task**:
One row of the Profile checklist. Each saves on its own and returns to the list. The name task is required and never hidden by Skip for now; the others are optional.
_Avoid_: step (when you mean a task), onboarding step, action item

**Sports played**:
The sports a User told the Onboarding questionnaire they play: padel, football or both. It decides which questions they answer. A User with none recorded onboarded before the question existed and is read as padel only.
_Avoid_: favourite sports, interests

**Sport context**:
The one sport the App is in on a device: football or padel (ADR-0124). Home, Games, Groups, Maidan and the standings on them show only that sport; the account, the Profile header, marks, Notifications and payments are shared. A User's sports are their Sports played and the sport of every Group they belong to, football first; with one sport there is no switch. The player switches from every main screen (ADR-0127): the sport name in the header of Home, Games, Groups and Maidan opens the "Your sports" sheet, and the Profile's Football and Padel segment switches the App itself. Opening a Game, a Group, a Team, a Challenge or an Invite link of the other sport switches the App and says so once ("Switched to Football"); reading Notifications does not. Stored on the device, never on the account. Pure in `@repo/domain/sport-context`.
_Avoid_: sport filter, sport mode, active tab

**Sport coin**:
The flat coin that names the Sport context: green for football, a gold ball for padel, in the Home header and on a Game's top bar. The fourth place colour appears (ADR-0124). Data in `@repo/design-tokens/sport-coin`.
_Avoid_: sport badge, sport icon (that is the glyph)

**Section picture**:
The picture at the top of a Maidan section's card and page: a band of colour with a drawing on it, in one of the Series badge colours (My team blue, Play red, Requests purple). The fifth place colour appears (ADR-0126): the colour stays inside the picture and the small square that stands for the section beside its actions. Data in `@repo/design-tokens/maidan`, drawn by each App's `MaidanPicture`. The Game mode pictures are black and white.
_Avoid_: banner, hero image, illustration (bare), cover, section icon

**Football self-placement**:
A new football player's own starting Level, picked as Beginner, Casual, Competitive or Pro instead of a letter. Each declares the football Level that Make teams balances on (D, C, C+ or B; never A) until football results rate, and states the OVR it starts at: 43, 61, 72 and 78. The You page keeps the word as a caption under the OVR until a Match counts. One time, like the padel Level declaration.
_Avoid_: football rating (when you mean the self-placed start), skill level

**Home**:
The signed-in User’s landing dashboard after login. It shows that User’s Games, Level, and stats. Distinct from Group home.
_Avoid_: feed, lobby, dashboard (when you mean this surface)

**Player profile**:
A read-only page about one User, with a Padel / Football switch: for each sport their Level, Win streaks, preferred position, All time stats and Last 10. It opens on football from a football Game, or when the User plays football only. Football results are Unrated, so the football Level is the starting one and football goals count in All time. Visible to that User, to every User who shares a Group or a Game with them, and to a Verifier who may calibrate them (ADR-0072). Distinct from You, which is the signed-in User's own page with settings.
_Avoid_: public profile, player card, user page

**Last 10**:
A User's ten most recent completed padel Matches, across every Game format. Newest first. Walkovers are not Matches with a result and never appear.
_Avoid_: recent games, history (when you mean this fixed window), Recent form (that is Home's strip, which excludes Americano)

**Win streak**:
Consecutive won Matches in time order. A loss or a draw ends it. The current Win streak ends at the newest Match; the best is the longest ever.
_Avoid_: form, run, streak (bare, when a losing run is meant)

**Played side**:
The share of a User's Matches with a recorded Position that they played on the left or on the right. Derived, never declared. Distinct from Preferred Position.
_Avoid_: Preferred Position (that is declared), backhand side, forehand side

**Job**:
A unit of background work run by the Job queue (Graphile Worker on Postgres) inside the API App, such as expiring a Booking hold or creating a Tap charge. Enqueued in the same database transaction as the change that needs it, so it exists only if that change commits. A Job that fails permanently stays in the queue tables with its last error.
_Avoid_: task (that is Graphile's name for a handler), cron job (when a one-off is meant), queue message

**Job key**:
The idempotency identifier of a Job, such as `booking:expire:<bookingId>`. Enqueueing the same Job key again replaces or keeps the pending Job instead of adding a second one, and the key lets a Job be removed before it runs.
_Avoid_: job id, dedupe key (that is the Notification column)

**Notification**:
An in-app record that tells one User that something happened on a Group or Game they run, including a Group join request, a Level range request or a Game join request waiting on them; that a Game they played on has finished; that an Organizer seated them on a Game; that their Level was adjusted based on their performance, without who or why (ADR-0097); that a Group approver or Organizer decided their request, by name; that a Captain invited them to a Team (the Lookup invite stays the thing they accept); that a Challenge or Proposal of a Team they act for was answered, confirmed, declined, passed over or expired, or that a squad is still to name a day before kick-off; that an Organizer named them Side captain on a Draft line-up or changed their side of it; that a Side captain answered a Draft line-up (to the Game admins); that a Pick room opened or a Side captain is waiting in it; that a Captain pick finished (to the Game admins); that a player disputed a counted Match (to Operators) or that an Operator decided a Match dispute (to the player and the Game's Organizers); that a player raised a Level dispute (to Operators) or that an Operator decided it (to the player); that signing up claimed the Games an Unclaimed player played under their number; or, once and in the app only (no Notification email), that the Level recalculation changed their shown padel Level or band letter, with no numbers and a link to Ratings. One row per recipient, unread until that User opens it or marks all read. Kept 90 days. Not a push message, not an invite; its email copy is the Notification email.
_Avoid_: alert, activity, feed item, message, Lookup invite (that is an actionable invitation)

**Notification email**:
The email copy of one Notification, sent once to the recipient's verified email address moments after the Notification is written, while Email notifications are on for that User. It reads what the in-app row reads and links to the Game or Group on the Web App. Never a digest, never sent to an unverified address, never sent twice.
_Avoid_: email alert, digest, newsletter, mail (when you mean this entity)

**Email notifications**:
The one on-or-off setting that says whether a User receives Notification emails. On for every User until they turn it off in Settings; it does nothing while the User has no verified email.
_Avoid_: email preferences, subscription, opt-in, unsubscribe (when you mean the setting)

**Stored Locale**:
The Locale the API keeps for a User, written by the clients whenever the language they show changes, and read wherever the product speaks to the User away from a client, such as a Notification email. English until the User has used Temba in another language.
_Avoid_: language preference, user language, locale setting, Accept-Language

**Waiting request**:
A request that waits on the viewer as an Organizer or Group approver, or as a registered player with a vote on a Game join request (ADR-0127): a Game Level range request or a Game join request on an upcoming Game they organize, a Group join request with a live Seat hold on an upcoming Game, or any other pending Group join request in a Group they approve for. Listed most urgent first (seats before Group join requests, then whichever hold or Game start runs out first, then the oldest ask) on Home, in the Requests section of Notifications and on All requests, as one card. An answer is sent as it is given and has no Undo (ADR-0128).
_Avoid_: inbox item, pending action, notification (a Notification only tells; a Waiting request needs an answer)

**Score reminder**:
A Match the viewer played whose Game's window has ended with no score and which nobody marked as Not played (ADR-0129). Every player on the Match has one, an Organizer who did not play has none. Home asks for the score for 24 hours after the window ends; the reminder is on the Notifications page the whole time, with no end date, until a score is entered, the Match is marked as Not played or the Game is cancelled. Read from the Game, never stored, so Mark all read does not touch it.
_Avoid_: notification (a Notification only tells; a Score reminder needs an answer), Waiting request, overdue score

**Not played**:
A mark on a Match (`matches.not_finished_at`) that a player on it or an Organizer sets once the window has ended with no score, because the Match never happened. It clears the Score reminder for every player and tells the others. A score entered later removes it. The Game is not cancelled.
_Avoid_: cancelled, no-show, walkover

**Notifications page**:
The Web App page at `/dashboard/notifications`, opened from the bell, listing the signed-in User's Score reminders on top (the newest two, with a link to the rest), then their Waiting requests, then their Notifications newest first under Today, Yesterday and Earlier, with a link to pending invites when there are any.
_Avoid_: feed, inbox (when you mean this page), activity log, Home

**Standing**:
A User's position among the other Users of one Group, shown as position and member count ("#4 of 13"). It counts every completed Match of the Group's Games, Rated or Unrated, padel or football (ADR-0045), scoring win 3, draw 1, loss 0 to every player on the side. Ties break on wins, then head-to-head, then set difference (padel) or score difference (football), then fewer games played. A member with no result in the lens is listed Unranked, below the ranked rows, without a position; one result is enough to hold a rank. When the Group has a Season, the Standing reads the Season's window; the All-time lens reads every Match. A Standing is a position among others, so it is never a Level, a Level band, a Rating or a Group Tier.
_Avoid_: ranking, leaderboard position (when you mean this entity), player standing (Level, Recent form and All time are not a Standing), rank (reserved for Official Rank), Pool table (that ranks Game teams inside a tournament Pool)

**Standing view**:
How the Standing tab reads one lens, picked under the Season chips (ADR-0091): Overall, the Standing itself; By level, the same points split into one table per Level category with its own 1st place (padel by band letter, football by OVR ranges of 15 from 40), placed by the Level now or at close for a closed Season; and Most improved, members ranked by Level gained in Games since the Season opened (padel in hundredths, football in OVR); a Level override or Tier adjustment is not a gain (ADR-0093). A Verified Group has all three. A tier Group has Overall and Most improved, which reads Tier points. A padel Group that is not Verified has Overall only. Most improved is a Season view: it is off on All-time and absent without a Season. Members flat or down, and members short of a result, are listed without a place.
_Avoid_: leaderboard, ranking mode, filter (the views are not filters)

**Standing share**:
The sheet that shares the lens and Standing view on screen (ADR-0092): a story image (the top 8), a square image (the top 5), the full table as a one-page A4 PDF, the same table as CSV, or a web link that opens the same lens and view on Group home. Any member may use every format. Highlight me, off by default, marks the sharer's row on the images and the PDF. By level shares one category per image; Most improved leads with the top gainer.
_Avoid_: export (as the feature name), download, report

**Season**:
An optional date window the Group owner (or Owner and Admin on a Club Group) sets on a Group, inclusive on both product-timezone days. A Group Game links to at most one Season of its Group, and the Standing for a Season reads the completed Matches of the Games linked to it (ADR-0082); a Game with no Season is a friendly that updates Levels but no Standing. A new Game starts in the open Season that holds its day; an Organizer may link, move or unlink it in Edit game while the Season holds the game day and no score is confirmed. A Season is Upcoming before its first day, Active until its last day, and Closed after it or once closed early, which moves its last day to the closing day; closing re-homes its Games that start after the close, later that day included. Seasons never overlap. A Level is never reset by a Season. The Standing tab opens on the Active Season, else the next one to start, else the latest Closed one, else All-time.
_Avoid_: league, campaign, term, period (when you mean this entity), reset (a Season does not reset Levels)

**Series**:
A named run of the same Social or Game that a Verified Group plays again and again, with a Series badge (ADR-0105). A Group approver creates it and ends it; an Organizer attaches it to a Game at create or in Edit game, until the score is in. It belongs to one Group, has that Group's sport, and has no kind of its own: it may be attached to a Social one week and a Friendly game the next. Every Game kind a Group can create carries one; a Game with no Group does not. Running or ended: an ended Series takes no new Game and keeps the Games and the wins it has, and ending one that was never attached removes it. A Group runs at most ten. Shown on the Group's Series tab, in Verified Groups only. Its name and badge are fixed at create.
_Avoid_: league, tournament, competition, Season (that is a date window on the Standing), cup, event

**Edition**:
One Game attached to a Series, numbered inside that Series: its place among the Series' Games that are not cancelled, in order of start. Computed, never stored, so a cancelled or detached Game leaves no gap and the numbers after it move up (ADR-0105). An Edition is upcoming, waiting for a result, won, or decided with no winner.
_Avoid_: round (that is a Round of a Social), week, instalment, episode, Match

**Series badge**:
The six-sided coin of a Series: one of seven emblems (Cup, Crown, Star, Bolt, Flame, Moon, Ball) in one of six colours (Gold, Red, Blue, Green, Purple, Teal), picked by the Group approver who creates the Series. Never uploaded. One of the five places colour appears in the product (ADR-0106, ADR-0126). A player's profile shows one per Series they have won, with the number of wins on it. Product copy says badge.
_Avoid_: coin (that is a Mark's), Mark, trophy, medal, logo, icon

**Series win**:
A player being among the winners of an Edition: both players of the winning Game team on a padel Friendly game, everyone on the winning Football side, the Game team on top of each finished Pool table of a Social, the Champion of a Social with a Knockout, the king of a King of the court, the first place of an Americano table. A drawn Match gives the Edition to nobody. Computed from the Game's result, never stored, so it follows a corrected score, a cancelled Match and a changed line-up (ADR-0105). It moves no Level, Tier points or Standing and sends no Notification. Shown on the Player profile to whoever the Marks cabinet shows to, and as Home's Latest for 14 days.
_Avoid_: award, prize, title, trophy, Mark, Place award (that is King of the court's Level move), Champion (that is the Game team that wins a Final)

**Rating**:
A User’s sport-keyed skill state (μ, φ, σ). Not shown raw in the App. A padel Rating moves by Glicko-2; a football Rating moves by the OVR step, the sum of its parts in OVR points (only the result part so far), and its φ only carries Provisional, set from the count of counting Matches, so idle time never grows it (ADR-0069). A padel Rating starts at the φ its Declared band sets, φ 350 when there is none; a football one always starts at φ 350 (ADR-0098).
_Avoid_: ELO, Elo, player rating (when you mean this entity), rank (reserved for Official Rank)

**Level**:
The continuous 0.0–7.0 skill state derived from a Rating’s μ. Product copy says Temba Level. Padel shows it from 1.0 to 7.0, the scale padel players know: a stored Level below 1.0 reads 1.0, a floor on the face only, so bands, Game Level range and Level wanted still compare the stored Level in tenths. Home, the You page hero and the Player profile show two decimals ("3.45"); dense lists keep one (ADR-0070). A padel Rated Match moves it pair against pair: each player's expectation weighs their partner as well as the other pair, and each moves by their own φ (ADR-0070). On padel a Level check also moves it (ADR-0101). A padel Level stops at its Level ceiling, the top of B- unless the Rating carries a higher one (ADR-0118). Football shows it as OVR.
_Avoid_: rank (reserved for Official Rank), ELO, Level band (that is the discrete label)

**OVR**:
The football face of a Level, 40 to 99, shown as a whole number: `40 + 59 × Level / 7` on the stored μ, so no Rating row is rewritten (ADR-0069). The Level bands apply unchanged, 5.9 OVR each (C+ is 69.5 to 75.4). A football Level is shown as OVR alone, never with a band letter (ADR-0087): the Level card, the sport switch, line-ups, profiles, Team Level, Challenges, Game Level ranges, notifications and the Operator and Verifier tools. The band is still stored and still drives gates and pickers, which label their options in OVR. A move that would pass 40 or 99 stops there: "What moved your OVR" shows each part as the player earned it and one more line, "Held at 40" or "Held at 99", for what the bound kept out, so the lines add up to the move.
_Avoid_: overall (in copy), football rating

**Declared band**:
The Level band a player picked for themselves, or an Organizer picked when adding them by phone, kept on the Rating (`ratings.declared_band`). Written once, when the Level is declared, and never changed by a Match or a Level override. "Not sure" is a declared D+; only "I don't know" has none. On padel it sets the starting φ: 150 for D and D+, 200 for C-, 250 for C and above (ADR-0098). A declared C or above is under the Prove-it rule until the Level is confirmed (ADR-0099). A padel declaration offers D to B-, the default Level ceiling's band; one recorded above B- before that starts at the ceiling (ADR-0118).
_Avoid_: self-rating, initial level, Level band (that one moves)

**Level band**:
The discrete skill label D–D+–C-–C–C+–B-–B–B+–A–PRO (PRO highest) shown in the App, derived from Level with hysteresis. PRO is reserved for an elite override and is not assigned from Level. On padel no Game lifts a Level past B-, the default Level ceiling: B, B+ and A are reached only by a Rating that carries a higher ceiling, which Official tournaments will write (ADR-0118).
_Avoid_: rank (reserved for Official Rank), Level 1–5 (redesign artefact, not product), ELO, D3–A (stored thirds, not the product face)

**Provisional**:
Per ladder. A padel Level is Provisional until its fifth Rated Match in a Verified Group (a Game on a Group, which is stored rated only on a Verified Group) and confirmed after it; Public Games, Challenge Games and a reversed Match do not count, though they move the Level (ADR-0080). A football Level is Provisional until its fifth counting Match and confirmed after it. A Level override confirms either at once. Idle time never makes a confirmed Level Provisional again. A retired padel Group Level is Provisional while its φ is above the product threshold. A Group Tier is Provisional for the member's first five Group Games or until an Organizer adjusts their Tier points: no fish, a hatched slot, Tier points shown only to them and the Group's Organizers, and not counted when places are cut. On Make teams their tile reads "new" beside a hatched box, the team's line counts them as "not rated", and the team's average leaves them out, since they are balanced on a start hint and not on Tier points.
_Avoid_: unranked, unrated (a User may already have a Level), PRO (that is a Level band label)

**Level override**:
A Level that a Level setter, an Operator or a Verifier set by hand, and its audit record: who set it, by which door (`set_by_role`: `level_setter`, `operator` or `verifier`), a required reason from five, and an optional note of up to 280 characters (ADR-0073). An Operator's and a Verifier's have no Group, and on football both set it as an OVR. A Verifier's is a calibration and records the Venue it was made from (`venue_id`, ADR-0072). The player is told at once that their Level was adjusted based on their performance, and never who set it, by which door, or why (ADR-0097); Operators read all of it when they decide a Level dispute. An override from before reasons were required reads "No reason given" to an Operator. It replaces the Rating's μ, makes the Rating confirmed and sets its Reliability back to 100. Later Rated Matches move the Level from there. On padel a Level setter's and a Verifier's stop at B-, Level 4.8, and never change a Level ceiling; an Operator's above B- is a Placement, and every Operator override sets the ceiling, so one at or under B- puts the default back (`level_overrides.ceiling_band`, ADR-0118). An upheld Level dispute restores at most to the Rating's ceiling. There is no undo; a mistake is corrected by another Level override, or by an upheld Level dispute. A Level override is displayed like any other Level.
_Avoid_: manual rating, rating override, Rated Match (an override is not a Match), permanent override

**Level dispute**:
A player's claim that one of their Level overrides is wrong, with a note of up to 280 characters, raised from that override's line in Rating history on either App (`level_disputes`, ADR-0097). Once per override, only on the player's newest override in that sport, within 14 days of it, and never on one they set themselves or one an upheld dispute wrote. Every Operator is told, and an Operator upholds or dismisses it from the Disputes page on the Web App, which names the setter, the door, the reason and the note. Upholding writes a new Level override in the Operator's name ("Level put back after your dispute" to the player) that takes the disputed override's move off today's Level, so Rated Matches since keep their moves; it is refused once the Level was set by hand again. On padel the restore is held at the Rating's Level ceiling and is never a Placement: it leaves the ceiling as it is (ADR-0118). Dismissing leaves the Level. Either way the player is told, by nobody's name.
_Avoid_: Match dispute (that is about a result), appeal, complaint

**Level recalculation**:
The replay of every padel Rated Match, Place award and Level override, in order, under the Declared band rules (ADR-0098, ADR-0099). It starts each player from their Declared band, the one stored on the Rating or, for a Rating declared before the band was stored, read back from the first row of their history, keeps each Level override as the Level it set, and adds or removes no Rated Match, so it cannot change who is confirmed. Run once under those rules (ADR-0100) and a second time under the Lower-band rule and the Level ceiling (ADR-0119): the second run starts a Declared band above B- at the ceiling, tracks each Rating's ceiling from its Placements in order, keeps every Placement, and lowers to the ceiling the Level of every other override above it, whoever set it, the one Level an override set that a recalculation changes; the Operator places whoever should stay above B- before it is applied. A dry run reports per player what their Level would become and writes nothing (`pnpm --filter @repo/api db:replay-padel-ratings`); `--apply` rewrites, in one transaction under a lock on `ratings`, every padel Rating and the before and after of every padel ledger row whose values differ, never Reliability, a Declared band, a ceiling band or, but for that one lowering, the Level an override set, backing each changed row up first under a run that records its rule set; `--restore <run id>` writes back the columns the run wrote, so a Reliability change since survives, until the next padel Rated Match, Level override or Place award. The apply tells each account holder whose padel Level changes on its two-decimal face or whose band letter changes, once per run, by a `level_recalculated` Notification written already emailed; a restore leaves it in place. Product copy says "recalculated"; in code and in the runbook the command that runs it is the replay. Under the Declared band rules it refuses once a Level check has settled, so the Level check stays switched off on the API until the production run is done; the second run's rule set replays each settled Level check in its place in the time line, from its stored verdict, on the replayed Rating. Engine in `packages/api/src/ratings/padel-replay.ts`, with its loader, report, apply and restore in the `padel-replay-*.ts` modules beside it; runbook in `packages/api/README.md`.
_Avoid_: migration, reset, backfill (in product copy)

**Rated Match**:
A completed, non-cancelled Match on a Game that rates, which produced rating events for the Users on its two Game teams: Temba rating events when its Rating scope is `temba`. A padel Match completed before the Group Level was retired may also carry Group rating events. A football Match that counts for Temba Level is a Rated Match too: one rating event per seated player, with its parts, and no Tier points; a tier Group's Match moves Tier points and writes no rating event. A Match on an Unrated Game is never a Rated Match. A King of the court Place award and a Level check move a Level without one. Copy may say "verified match".
_Avoid_: ranked Match, scored Match (Sets score a Match; rating is separate)

**Unrated Game**:
A Game whose completed Matches never produce rating events or move a Level, while still counting towards its Group's Standing and as played, won, lost or drawn in Last 10, All time stats and Win streak. A Game whose creator chose Unrated, a groupless Game other than a Public Game or a Challenge Game that counts (a Booking Game without a Group, legacy rows), every padel Game on a Group that is not Verified (ADR-0066), and every other football Game on neither a tier Group nor a Verified Group. Match result confirmation still applies. Its Rating scope is `unrated`: `games.rated` and `games.group_rated` both false, fixed at create.
_Avoid_: unranked (the user-facing word is "Unrated"), casual, friendly (that is a Game format), practice

**Rating scope**:
What a Game's completed Matches move, fixed at create (ADR-0066). One Game feeds one ladder. `temba`, shown "Counts for Temba rating", moves the Temba Level: a padel Game on a Verified Group. On football, shown "Counts for Temba Level", it moves the Temba Level only: a football Game on a Verified Group. `group`, shown "Counts for group tier", moves Tier points: a football Game on a tier Group. A padel Game on a Group that is not Verified is `unrated`; one completed before the Group Level was retired keeps `group` and reads "Did not count for Temba Level". `unrated`, shown "Unrated", moves nothing. The creator may choose Unrated wherever a scope is offered, and padel offers no choice on a Group that is not Verified. Pure in `@repo/domain/game-rating-scope`.
_Avoid_: rated (bare, when the scope matters), ranked, verified game

**Group Level**:
Retired (ADR-0066). Was a User's Level inside one Group, from a Glicko-2 Rating that only that Group's Rated Matches moved (`group_ratings`). No Match writes one now and no screen shows one: a padel Group keeps only a Standing, and a football tier Group has a Group Tier. The rows stay for history, and reporting a wrong score on a padel Match completed before the retirement still restores them.
_Avoid_: group rating (when you mean the face), local level, club level

**Group Level override**:
Retired with the Group Level (ADR-0066). Was a Group Level an Organizer of the Group set by hand, and its audit record (`group_level_overrides`). `ratings.setGroupLevel` now refuses; the rows stay for history. An Organizer of a tier Group makes a Tier adjustment instead.
_Avoid_: group rating override

**Group Tier**:
A football Group member's strength inside one tier Group, a football Group that is not Verified (ADR-0066): Tier points, a place and a Tier band. Moved by that Group's Games and its Organizers. Never moves a Level and is never moved by one. Shown on the Group's Members tab; the Standing shows only what Tier points a Season gained, in its Most improved view (ADR-0091).
_Avoid_: group level, group rating, local level, badge

**Tier points**:
The number behind a Group Tier (`group_tier_points`). Starts at 1,200 and moves once per Match by a result part, an expected-score step on the mean Tier points of the two Football sides, and a performance part; an Organizer may adjust it. A player whose points have not started (no counted Game and no Tier adjustment) is weighed in that mean as their start hint, the one Make teams places them by; the hint is never written, so their points still move from 1,200. Every move is an event in an append-only ledger (`group_tier_events`). Carries across Seasons (ADR-0067). Leaving or being removed from the Group deletes the member's points; the events stay, and a member who comes back starts again at 1,200, Provisional. Reversing a Match from before they left does not touch the points they hold now.
_Avoid_: Elo, group Elo, rating points, Standing points

**Tier band**:
Shark, Hamour, Kanaad or Safi, shown as a fish. A place, not a threshold: the top three are Sharks (fewer while only two to four are ranked, so at least one member is not a Shark), Hamour the next 15% of the other ranked members, Kanaad the next 35%, Safi the rest. Only members out of Provisional are ranked, and there are no fish until two are. A place is shown against the Group's member count ("#6 of 13" in a Group of 13 with two still Provisional), wherever it is shown; an event keeps the count from when its place was cut. A member whose fish moves is told once per write (`tier_band_changed`), whether a Game settling, a wrong-score reversal or another member's Tier adjustment moved it; a member left with no fish is not told. Pure in `@repo/domain/tier-bands`.
_Avoid_: badge, rank, Level band, league

**Tier adjustment**:
An Organizer's manual change to another member's Tier points in a tier Group (ADR-0073): at most 400 points from where they stand, with a required reason from the five Level override reasons and an optional note of up to 140 characters. Written as an `adjustment` event in `group_tier_events`, on top of what the Games did. It moves points, never the fish directly: the Group's places are cut again, and the member and everyone whose fish moved are told at once. It ends a Provisional tier. There is no undo; a mistake is corrected by another Tier adjustment.
_Avoid_: override (that is a Level's), penalty, reset

**Rating settings**:
A tier Group's choice of who gives Performance ratings after a Game (Off, Organizer rates, Everyone rates), how much of each Tier points move they make (light 20%, standard 30% or heavy 50%; the rest is the result) and, when everyone rates, whether an Organizer's rating counts double (ADR-0068). Stored on the Group (`groups.performance_rating_mode`, `performance_weight_percent`, `organizer_counts_double`), Off at 30% by default. Only the Group's Organizers see and change them (`groups.ratingSettings`, `groups.updateRatingSettings`), from the Group's menu; members read one line under the Standing saying how ratings work in the Group. A change applies from the next Game: a completed Match never moves again. Verified Groups and padel Groups have none. Pure in `@repo/domain/group-rating-settings`.
_Avoid_: group rules, scoring settings

**Performance rating**:
A 1 to 10 score for how a player played a Match, given while its Rating window is open (ADR-0068): a football Match on a tier Group or one that counts for Temba Level, and a padel Friendly game on a Verified Group (ADR-0095). 6 is an ordinary game; nobody rates themselves, only the players of the Match are rated, and a blank is not a zero. In Organizer mode only an Organizer of the Game rates, on Rate the game, where the star picks the MVP; an Organizer who rated moves on the result alone. When everyone rates, every seated account holder rates their teammates and, if they want, their opponents, and may change their ratings until the window closes; nobody, a player or an Organizer, is ever shown another's ratings, only how many have rated. Each player's ballots settle into one rating, a weighted mean that drops the highest and the lowest from five ballots up and needs three ballots when everyone rates (two on padel, which seats four), where an Organizer's counts double if the Rating settings say so. On a Match that counts for Temba Level an Operator's or a Level setter's ballot weighs three times, settles a player on its own and is never the one dropped; the ballot keeps what the rater was (`performance_ratings.rater_role`). There the settled rating also moves the player's Reliability, which is all it does on padel. Compared with the player's usual rating in the Group and centred on the Match, it makes the performance part of the Tier points move; a player with no settled rating moves on the result alone. Stored in `performance_ratings`, settled into `performance_rating_results`. Pure in `@repo/domain/performance-rating`.
_Avoid_: player rating (bare), Mark, score, vote (that is the MVP's)

**Prove-it rule**:
While a padel Level whose Declared band is C or above is Provisional, a lost Rated Match against a pair at about the same level (the pair's expected score 0.25 to 0.75) moves it one and a half times as far. Confirmation is read as it stood before the Match, so it covers the fifth Rated Match in a Verified Group and not the sixth; a Level override ends it, and a player who plays only Public Games stays under it. It covers every padel Rated Match the player loses: Verified Group Games, tournament Matches, Public Games and Challenge Games; a Place award is never a loss. Wins and draws are untouched, and so are the partner and the opponents. It never multiplies with Reliability or the Lower-band rule: the largest of the three loss factors applies. What it added beyond Reliability is kept on the rating event and named on the played Game (ADR-0099, ADR-0120). When it and the Lower-band rule cover one loss, the extra is kept as the Prove-it rule's and the played Game names the Prove-it rule only. Pure in `@repo/domain/level` and `@repo/domain/rate-doubles-match`.
_Avoid_: penalty, probation

**Lower-band rule**:
On a padel Rated Match or Place award (the field standing as the other pair), a player who shows C+ or above and faces a pair whose average Level reads a whole Level band letter below their own gains a quarter as far for a win and loses one and a half times as far for a loss, the same for every band from C+ and whatever the gap. A pair in the same band, however far apart inside it, is not below. The player's letter is the band they show before the Match, or the one their own Level falls in while hysteresis still shows them the band above, so a player at 4.15 still showing B- is not a band above a pair at 4.18. Their own partner plays no part. Draws, the partner and both opponents are untouched; each player is rated from their own band. On a loss it never multiplies with Reliability or the Prove-it rule: the largest loss factor applies, so a loss never costs more than one and a half times. What it took is kept on the rating event (`rating_events.lower_band_part`, the gain removed from a win or what it added to a loss beyond the other two) and named on the played Game and in Rating history (ADR-0120). Pure in `@repo/domain/rate-doubles-match`.
_Avoid_: penalty, handicap, lower-ranked (rank is reserved for Official Rank), favourite rule

**Level ceiling**:
The Level a padel Rating cannot rise past by Games: the top of B-, Level 4.80, unless the Rating carries its own ceiling band (`ratings.ceiling_band`), whose top is its ceiling (B 5.50, B+ 6.20, A 7.00); only a Placement writes one today. The top of a band is the highest Level every reader calls that band, so a player at 4.80 shows B- and passes an "up to B-" Game Level range. A Rated Match, a Place award or a Level check that would pass it stops there, applied after every other factor; it never lowers a Level, so a Rating above it falls on a loss and does not rise on a win, and losses count in full. A padel declaration stops at B-, and a Level setter or a Verifier cannot set a Level above B-. What it kept out is stored on the ledger row (`ceiling_part` on `rating_events`, `king_place_awards` and `level_check_results`), and the played Game and Rating history say "Held at the top of B-". Later an Official tournament will lift it. Football has none; OVR keeps its own 40 and 99 bounds (ADR-0118). Pure in `@repo/domain/level-ceiling`.
_Avoid_: cap, max level, level lock, PRO (that is a display rung)

**Placement**:
An Operator's Level override that sets a padel Level above B-. It lifts that Rating's Level ceiling to the top of the band it set (B to 5.50, B+ to 6.20, A to 7.00), on the Rating (`ratings.ceiling_band`) and on the override row (`level_overrides.ceiling_band`), so a later Level recalculation keeps it. A placed player moves by Matches like anyone, under the Lower-band rule, up to their ceiling; they keep the ceiling if they fall under B-. An Operator's later override at or under B- puts the default ceiling back; nothing else changes a ceiling, and an upheld Level dispute is never a Placement. Told to the player like any Level override, with no name or reason (ADR-0097). The Operator levels page marks placed players (ADR-0118).
_Avoid_: promotion, unlock, PRO, official (that is the tournament)

**Level check**:
The other players' answer to "What level did X play at?" on a padel Match with a Rating window: a padel Friendly game on a Verified Group, or a padel Public Game whose Match counts for Temba Level (ADR-0101): on Rate the game each seated account holder picks one of the nine display bands about each of the other three, nothing selected until tapped, and may change or clear it until the window closes. The stored row of an answer is a ballot (`level_check_ballots`); code and copy otherwise say answer. Answers are hidden: nobody, an Organizer or an Operator included, reads another player's, and a wrong-score report keeps them. When the window settles, a player with at least two answers, one from the opposing Game team, gets a verdict, the weighted median band (the mean of two bands' middles when the weight splits evenly). A rater whose own padel Level is Provisional counts half, and so does an outlier, a rater more than 1.5 bands from the verdicts on average in this Match and their previous two with a Level check; a Provisional outlier counts a quarter. Both are worked out at settling from the ledger and the answers, never stored and never shown. A verdict that agrees with the band the player shows moves no Level and only narrows φ: one on that band, or one split evenly across two bands of which it is one (a C and C+ split agrees with a C player and a C+ player alike). Otherwise their Level moves by a share set by their φ, at most 0.35 Level, blended by the weight its Match was rated at, and is held at the Level ceiling. Confirmed players are checked too. The API asks it only with `PADEL_LEVEL_CHECK_ENABLED=1`, set once the Level recalculation has run in production; while it is off no window asks it and a padel Public Game opens no Rating window. Its own ledger (`level_check_results`): not a Rated Match and not a Performance rating, so it never confirms a Level, leaves `last_rated_at` and Reliability alone, and is not improvement in a Standing's Most improved. Shown on the played Game ("Players placed you at C"), in Rating history and in the padel "ratings are in" Notification. Pure in `@repo/domain/level-check`.
_Avoid_: peer rating, vote, review, Performance rating

**Rating window**:
The 24 hours after a football Match completes on a tier Group whose Rating settings are not Off, in which Performance ratings are given (`match_rating_windows`, ADR-0068). Opened at completion with a snapshot of the Rating settings, and the Tier points move waits for it. A football Match that counts for Temba Level always opens one, in Everyone mode, and its OVR move with all four parts waits for it. A padel Friendly game on a Verified Group opens one too, in Everyone mode: its Level has moved at completion, settling moves Reliability (ADR-0095), and it also asks and settles the Level check, which may move the Level again (ADR-0101). So does a padel Public Game whose Match counts for Temba Level; one whose score stood without the other side's confirmation opens none. In Organizer mode the Organizer's submit closes it at once and the Organizer is told when it opens; when everyone rates, every seated account holder is told. Otherwise it closes at 24 hours, by the `rating-window.settle` Job or on the next read when the Job is late, and with no ratings everyone moves on the result alone. Settling writes the results, then the move, then tells each seated account holder their rating and what it did: their Tier points on a tier Group, their OVR on a football Match that counts for Temba Level, their Reliability and Level check on padel, where only a player whose rating or Level check settled is told. A wrong-score report suspends it, takes its Level check back and keeps the ballots and answers; the next completion reopens it for a fresh 24 hours. A Match with no window, such as one in Off mode, writes its move at completion.
_Avoid_: voting period, Marks window

**Reliability**:
How far the people a User plays with agree that their Level fits how they play: a number from 0 to 100 on each Rating, per sport, 100 to start (`ratings.reliability`, ADR-0095). Moved once per Match by the User's settled Performance rating, when the Rating window settles on a Match that counts for Temba Level: below 5 it drops, by up to 20 at a rating of 1; from 6 up it comes back by 5; a Provisional player moves twice as far either way. Below 100 a lost Match costs more, up to one and a half times at 0: the padel μ step of a loss is multiplied, and a football loss takes a fifth part; a win and a draw are untouched. On padel, when the Prove-it rule or the Lower-band rule also covers the loss, the largest factor applies, never the product (ADR-0099, ADR-0120). The extra is kept on the rating event, and on padel so is the loss factor the Match read. A Level override sets it back to 100, and a wrong-score report gives the Match's step back. Shown on the played Game once the window settles, in "What moved your OVR", and on the Level card while it is below 100. Pure in `@repo/domain/level-reliability`.
_Avoid_: trust score, confidence, rater reliability (nothing is stored about a rater), φ (that is the Rating's own uncertainty)

**Rating history**:
The list of everything that moved a User's Level or Group Tier, newest first (ADR-0073), opened from the Ratings screen for one sport and filtered All, Level, Tier or Rank. Level lines are each Rated Match (on football with the parts that fed it: result, ratings, goals, MVP; on padel saying when the Lower-band rule cut the win or made the loss cost more, or when the Level ceiling held it), each King of the court Place award, each Level check ("Level check", with the verdict band and the move) and each Level override, which reads "Level adjusted based on your performance" whatever its door, with no name or reason, and offers a Level dispute while one may be raised, or says what became of it (ADR-0097). A "Level confirmed" milestone sits just before the counting Match that took the Level out of Provisional (on football the fifth counting Match, on padel the fifth Rated Match in a Verified Group), once per sport and never after a Level override; it is derived from the Rated Matches, never stored, and the User is told by a Notification the same once. Tier lines are each Game, each Tier adjustment ("set by an organizer") and each change of fish, including one another member's Game or adjustment caused. A Tier adjustment carries the Organizer's name, the reason and the note. Grouped under "This week" (the last seven days) and then each month. A union read over `rating_events`, `level_overrides`, `king_place_awards`, `level_check_results` and `group_tier_events` (`ratings.history`), keyset-paged across the five; a reversed Match leaves no line, because its events are gone. The padel Level recalculation rewrites padel Level lines in place rather than appending: each past line shows the recalculated move, and there is no "recalculated" line. Only the User reads their own. The Rank filter is reserved for Official Rank and stays empty. In a Group the Tier part is "Points and history" (`groups.tierHistory`): Games and Tier adjustments only, no change of fish, which the member and the Group's Organizers may read.
_Avoid_: activity, audit log, feed

**Official Rank** (reserved):
What a football Team or a padel player has won in official tournaments and divisions, shown as a #position with points (ADR-0065). Fed only by official results, and nobody can edit it. A later spec designs it: today only its slot exists, on the Ratings screen opened from the You page, hatched ("not yet"), reading "Coming with official tournaments" and never a number. Official tournaments will also lift a padel Level ceiling; an official result never moves a Level (ADR-0118).
_Avoid_: Standing, Level, ranking (for a Standing)

**Official tournament** (reserved):
A tournament whose results are official: they feed Official Rank (ADR-0065) and lift a player's padel Level ceiling, so that B and above can be reached through Games. A later spec designs it; today nothing creates one. Its results never move a Level (ADR-0118).
_Avoid_: Social, Friendly tournament (those are Game formats and stay friendly), ranked tournament, verified tournament

**Match history visibility**:
Who sees a User's form, stats and partners on their Player profile: everyone who may open it (default), Group members, or only them. A viewer it excludes sees Level and Preferred Position only.
_Avoid_: privacy (bare), profile visibility

**Play windows**:
The parts of the week a User says they usually play: weekday or weekend (Friday and Saturday) × morning (before noon), afternoon or evening (after 6 PM). Asked in Settings as "When you play". Seat alerts lean on it.
_Avoid_: availability (that is a Venue's free Court time), schedule
