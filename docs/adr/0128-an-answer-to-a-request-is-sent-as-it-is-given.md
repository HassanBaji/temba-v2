# An answer to a request is sent as it is given

**Status:** accepted. Amends ADR-0087 (Waiting requests), which held each answer for a six-second Undo window before sending it.

The App said a request was answered while the answer was still held on the device. On the web, leaving the page inside the window lost the answer, and Undo did not work: both ended in a browser error. With the players voting on Game join requests (ADR-0127), one lost answer keeps a requester waiting on a player who believes they approved.

## Decision

- **Approve and Decline are sent on the tap.** There is no Undo window and no Undo on a request, whatever its kind. Declines go the same way, because any hold on the device can lose the answer.
- **The line claims only what the server confirmed.** It reads "is getting your answer" until the door answers, then says what the door did, and stays on Home for a few seconds after that.
- **An answer that cannot reach the server is tried again** four times over fifteen seconds. If none arrives, the request comes back with its buttons and a message says the answer was not sent. An answer the server refuses is not tried again.
- **The web page asks before it closes** while an answer is not confirmed, and sends with `keepalive` so an answer on its way outlives the page.

**Considered options**: repairing the window (an App killed inside it still loses the answer); keeping the window for declines only (the same loss, on the answer that stops a vote); storing unsent answers on the device to send on the next open (an answer could arrive days later, for a Game that has changed).

## Consequences

- A slip cannot be taken back from the request. A declined player can ask again; a player's own vote stands, and an Organizer can still decide.
- When the answer arrives but its confirmation is lost, the second try may be refused. The message then says the request may already be answered, and the list is read again.
- The Undo on a Group's own approver screen is unchanged: `groups.undoJoinRequestDecision` reverses a decision the server already has.
