"""Owner-approved sentences of the Hợp gu invite-first consent (AL1 20.11, AP2 21.11.2026).

The owner chose an invite-first design: the main path is a link where the other person types
their own birth date; ticking "they allowed me" becomes the secondary path. Those screens are
made of consent and privacy sentences, which only the owner approves. They are drafted here and
in ``copy_registry.json`` as pending ``privacy.radar.invite-first.*`` entries.

Nothing here is served while any entry is pending: ``invite_first_sentences`` returns None, so
the paths that need these sentences (``RadarService.invite_first_enabled``) stay closed even if
``radar_invite_first_consent`` is switched on. Approving them is the owner's act in the registry
(approver "owner"), never a code default.
"""

from __future__ import annotations

from app.domains.content.copy_approval import approved_copy

PREFIX = "privacy.radar.invite-first."

# Registry id suffix → where the sentence is shown. The text lives only in the registry.
# Owner AP2 (21.11.2026): sentences 1, 2, 5-9 approved word for word; the tick and its two
# sentences (3, 4) are gone. Sentence 5 ("owner-date-only-storage") is approved but has no screen
# while nobody types another person's date, so it is not required here.
SENTENCE_KEYS = (
    "owner-invite-heading",  # start screen, main block title (A)
    "owner-invite-body",  # start screen and landing, how the link works (A)
    "recipient-heading",  # one-field invite page title (B)
    "recipient-body",  # one-field invite page, why one date is enough (B)
    "recipient-consent",  # one-field invite page, consent tick (B)
    "recipient-decline",  # one-field invite page, leaving without answering (B)
)

# Served only once approved; the screens work without them. "recipient-body" (AV1) points at B's
# own weekly box, so the page shows it only together with that box. "recipient-body-no-box" is
# AP2 sentence 7 word for word ("not stored"), for the page without the box (switch off, sender
# out of room, weekly sentences missing). It is pending under this id: the owner approves it here,
# never a code default. Until then the page shows no explanation line rather than a wrong one.
OPTIONAL_KEYS = ("recipient-body-no-box",)


def invite_first_sentences() -> dict[str, str] | None:
    """Every approved sentence by key, or None while any required one is still pending."""

    found: dict[str, str] = {}
    for key in SENTENCE_KEYS:
        text = approved_copy(f"{PREFIX}{key}")
        if text is None:
            return None
        found[key] = text
    for key in OPTIONAL_KEYS:
        text = approved_copy(f"{PREFIX}{key}")
        if text is not None:
            found[key] = text
    return found
