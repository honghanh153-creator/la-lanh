import re
from datetime import date, time
from functools import lru_cache
from typing import Literal
from urllib.parse import urlsplit

from pydantic import AnyHttpUrl, Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEVELOPMENT_HASH_KEY = "bGEtbGFuaC1kZXYtaGFzaC1rZXktMzItYnl0ZXMhISE="
DEVELOPMENT_ENCRYPTION_KEY = "bGEtbGFuaC1kZXYtZW5jcnlwdGlvbi1rZXktMzIhISE="
PINNED_OPENAI_MODEL: Literal["gpt-6-luna"] = "gpt-6-luna"


# Surfaces whose provider payload carries no direct chart facts (M1): no positions or labels.
# A coarse catalog choice may still reflect the chart (see the Luna runbook).
# Extend only with proof: Tarot reads no chart and sends only closed labels, catalog-traced card
# meanings and a fixed focus sentence, never the question (tests/content_rewrite/
# test_tarot_chart_free.py, Luna sprint S4). Allowing a surface does not turn it on: the
# operator still sets its rollout mode, within the shared Luna budget and pilot roster.
CHART_FREE_REWRITE_SURFACES = frozenset({"daily_home", "tarot"})


class Settings(BaseSettings):
    environment: Literal["development", "test", "staging", "production"] = "development"
    service_name: str = "la-lanh-api"
    api_version: str = "v1"
    schema_version: str = "1.0.0"
    database_url: str = "sqlite+aiosqlite:///./la_lanh_dev.db"
    cors_origins: list[AnyHttpUrl] = Field(
        default_factory=lambda: [
            AnyHttpUrl("http://127.0.0.1:5173"),
            AnyHttpUrl("http://localhost:5173"),
        ]
    )
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] = "INFO"
    consent_version: str = "birth-profile-v1"
    consent_purpose: str = "birth_profile_basic"
    guest_cookie_name: str = "la_lanh_guest"
    guest_csrf_cookie_name: str = "la_lanh_csrf"
    owner_cookie_name: str = "la_lanh_owner"
    cookie_domain: str | None = Field(
        default=None,
        pattern=r"^(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$",
    )
    native_app_enabled: bool = False
    owner_ttl_days: int = Field(default=30, ge=1, le=30)
    guest_cookie_secure: bool = False
    guest_ttl_days: int = Field(default=30, ge=1, le=30)
    guest_replay_minutes: int = Field(default=10, ge=1, le=10)
    # Deletion journal (audit P07): keep facts at least as long as the oldest restorable backup.
    # App dumps live 14 days; raise this if the provider's own backups/PITR reach further back.
    erasure_journal_retention_days: int = Field(default=15, ge=15, le=60)
    guest_hash_key: SecretStr = SecretStr(DEVELOPMENT_HASH_KEY)
    guest_encryption_key: SecretStr = SecretStr(DEVELOPMENT_ENCRYPTION_KEY)
    auth_enabled: bool = False
    auth_delivery_approved: bool = False
    auth_google_enabled: bool = False
    auth_google_callback_url: str | None = None
    auth_supabase_url: str | None = None
    auth_supabase_publishable_key: SecretStr | None = None
    auth_supabase_admin_key: SecretStr | None = None
    # #711: money lens ("Goc Tien bac"). OFF by default; needs its own HMAC key ring (never
    # ``guest_hash_key``), consent and approved copy, else every money request is refused.
    money_lens_enabled: bool = False
    # "<key_id>:<64+ hex chars>,..." first entry writes, the rest only look up. Unset = no keys.
    money_hmac_keys: SecretStr | None = None
    generation_enabled: bool = False
    generation_worker_enabled: bool = False
    generation_provider: Literal["disabled", "openai"] = "disabled"
    generation_governance_approved: bool = False
    generation_spend_approved: bool = False
    generation_daily_token_budget: int = Field(default=0, ge=0, le=10_000_000)
    generation_daily_budget_cents: int = Field(default=0, ge=0, le=100)
    generation_monthly_budget_cents: int = Field(default=0, ge=0, le=100)
    generation_pilot_user_limit: int = Field(default=0, ge=0, le=20)
    generation_surface_rollout: dict[
        str, Literal["off", "shadow", "editorial", "beta_10", "beta_50", "full"]
    ] = Field(default_factory=dict)
    generation_openai_api_key: SecretStr | None = None
    generation_openai_project_id: str | None = Field(default=None, pattern=r"^proj_[A-Za-z0-9]+$")
    generation_openai_model: Literal["gpt-6-luna"] = PINNED_OPENAI_MODEL
    generation_timeout_seconds: float = Field(default=20.0, ge=1.0, le=60.0)
    generation_lease_seconds: int = Field(default=120, ge=30, le=600)
    generation_max_attempts: int = Field(default=2, ge=1, le=3)
    generation_retry_delay_seconds: int = Field(default=60, ge=10, le=3600)
    la_chung_accepting_new_activity: bool = False
    # Vòng Lá is deferred: no new matching profile, consent or pool membership (audit P02,
    # 2026-10-22). Withdrawal and leaving the pool stay available for data collected before.
    matching_accepting_new_activity: bool = False
    # US-24 human Tarot reader. Off everywhere until the owner settles the cut-off time, retention
    # and Google identity (US-24 OD1-OD6) and records it with human_tarot_launch_approved.
    human_tarot_enabled: bool = False
    human_tarot_launch_approved: bool = False
    # OD1 (owner, 30/10/2026): intake closes at 18:00 for the 22:00 release, never later than it.
    human_tarot_intake_closes_at: time = time(18, 0)
    # PV-26: new mood check-ins are stored encrypted only when this is on. Turn it on in a later
    # release, once every running image and the rollback image read encrypted moods.
    mood_encrypted_writes: bool = False
    content_studio_enabled: bool = False
    content_studio_api_token: SecretStr | None = None
    content_studio_max_body_bytes: int = Field(default=262_144, ge=16_384, le=1_048_576)
    swisseph_license_mode: Literal["development", "agpl", "professional"] = "development"
    # B3-1a: first Daily note date (Asia/Ho_Chi_Minh) that uses the per-person rotation.
    # Unset keeps the date-only rotation. A note already opened for its scope is replayed
    # unchanged whatever this date is (US-21 AC04); prefer a day after the release.
    daily_variety_from: date | None = Field(default=None, ge=date(2026, 1, 1))
    # Plan 2026-11-21: first Daily date (Asia/Ho_Chi_Minh) that avoids topics the reader met in
    # the last 7 days (recomputed, nothing stored). Unset keeps the top-3 rotation. A note already
    # opened for its scope is replayed unchanged; prefer a day after the release.
    daily_topic_schedule_from: date | None = Field(default=None, ge=date(2026, 1, 1))
    # #841 follow-up (US-21 AC07): first date on which a birth-date-only Daily also reads today's
    # whole-sign contacts to the Sun sign (public sky positions only). Needs the topic schedule.
    daily_date_only_sky_from: date | None = Field(default=None, ge=date(2026, 1, 1))
    # First Daily date on which no line comes back within 30 days (``no_repeat``). Unset, or while
    # any line of the pinned edition is not approved, keeps the rotations above. An opened note is
    # replayed unchanged; prefer a day after the release. Keep the date
    # once it is on: the order of the lines is counted from it.
    daily_no_repeat_from: date | None = Field(default=None, ge=date(2026, 1, 1))
    # #1114 (US-26): the Note Tuần route. Off by default for real users; while off the route
    # answers 404 and the reading is never built. Its sentences are pending copy.
    week_note_enabled: bool = False
    # #1117 AC2 / PR #1152 (R2 kind 4: a new inference from birth data, guest-linked, ships
    # switched off). On, an approximate or unknown birth time whose Sun may cross a sign boundary
    # gets the neutral note with reason ``no_window_stable_factor``, and that reason is stored in
    # the encrypted note content. Off (the default), nothing is derived or stored and the Daily note
    # behaves exactly as before. Enabling it in any environment needs a separate owner decision.
    daily_no_window_stable_factor_enabled: bool = False
    # #935 AC2: the separate consent for the money lens (Góc Tiền bạc). Both settings are the
    # deploy-side record of the owner's decision (R2, new personal data): the switch stays off,
    # and ``money_consent_version`` names the immutable owner-approved text by an opaque id.
    # It has no default on purpose: with no approved version nothing accepts, reports or
    # returns a consent generation. The id is never text shown to a user.
    money_consent_enabled: bool = False
    money_consent_version: str | None = Field(default=None, pattern=r"^[a-z0-9][a-z0-9._-]{0,63}$")
    # #716: let date-only and approximate-time profiles keep the Daily note's action. It stores
    # kept actions and outcomes for people whose profile had none before, so it stays off until
    # the owner turns it on (R2 kind 4: new personal-data collection ships switched off). Off,
    # only an exact-time profile is offered the action and the server refuses the others.
    keep_action_all_profiles: bool = False
    # US-03 section 26 (21.12.2026): the Daily note starts without the small-action box on quiet
    # days and when the reader's mood is "Đuối". It stores nothing and reads no extra data: the
    # server only adds a `quiet_day` flag computed from the editorial seed and the date. Off by
    # default; turning it on is a release decision (R12).
    daily_quiet_days: bool = False
    # W1 (owner, 17.11.2026; #626): Lá's line on a new Daily card is the one after the line the
    # reader's device says it showed last for that issue. The device sends catalog ids in a header
    # (`X-La-Line-Memory`); the server uses them for that request only and never stores or logs
    # them. The card itself stores the id of the line it shows (`reading-candidate/v5`), so a
    # release that reads v5 must be the rollback target before this is on. Does nothing while the
    # sentence `privacy.la-line-device-memory` is not approved. Off by default; turning it on is a
    # release decision (R12).
    daily_la_line_memory: bool = False
    # Hợp gu AL1 (owner, 20.11.2026) and AP2 (21.11.2026): the one-field invite link, where the
    # other person types their own birth date, is the only way in. On by default for the release
    # (owner AQ1/AP2); it still needs the owner-approved privacy.radar.invite-first.* sentences.
    radar_invite_first_consent: bool = True
    # Hợp gu AL1 direction C: revocable links to a frozen share card. Owner AQ1 (21.11.2026)
    # wants it on and AT1 (21.11.2026) approved the privacy-page line about card links. It stays
    # off at release until the other enablement conditions in the data map ("Hợp gu share card
    # delta": the consent decision, export, store answers) are met and the owner turns it on. The
    # image card needs no switch.
    radar_share_card_links: bool = False
    # Hợp gu AL1 direction C, "Hai bạn tuần này": keeping a pair stores the invited person's birth
    # date (encrypted, at most 90 days), which is new personal-data collection (R2 kind 4). Only
    # that person's own box on the link page keeps one (owner AR1, 21.11.2026), and owner AV1
    # (21.11.2026) approved the sentences. The other conditions recorded before enablement (spec
    # §1e; data map "Hợp gu weekly pair delta": a request channel, export, impact assessment) are
    # not met, so it stays off until they are done and the owner turns it on.
    radar_weekly_pairs: bool = False
    # Owner AP2 (21.11.2026): no more "this person agreed" tick on any path; Hợp gu opens only when
    # the other person types their own birth date through the link. New self-attested private
    # checks are refused (410). Kept off, only so stored results stay readable and deletable until
    # they expire and tests can still build them; turning it on needs a new owner decision.
    radar_self_attested_checks: bool = False

    model_config = SettingsConfigDict(
        env_file=("../../.env", ".env"),
        env_prefix="LA_LANH_",
        env_nested_delimiter="__",
        case_sensitive=False,
        extra="ignore",
    )

    @model_validator(mode="after")
    def validate_security_settings(self) -> "Settings":
        if self.auth_supabase_admin_key is not None and not re.fullmatch(
            r"sb_secret_[A-Za-z0-9_-]{20,256}",
            self.auth_supabase_admin_key.get_secret_value(),
        ):
            raise ValueError("account erasure requires a server-only Supabase secret key")
        if (
            self.auth_enabled
            and self.environment in {"staging", "production"}
            and self.auth_supabase_admin_key is None
        ):
            raise ValueError("public login requires provider identity erasure credentials")
        if self.auth_supabase_url is not None:
            if not re.fullmatch(r"https://[a-z0-9]{20}\.supabase\.co/?", self.auth_supabase_url):
                raise ValueError("auth requires a fixed HTTPS Supabase project origin")
            self.auth_supabase_url = self.auth_supabase_url.rstrip("/")
        if self.auth_supabase_publishable_key is not None and not re.fullmatch(
            r"sb_publishable_[A-Za-z0-9_-]{20,256}",
            self.auth_supabase_publishable_key.get_secret_value(),
        ):
            raise ValueError("auth accepts only a Supabase publishable key, never service_role")
        if self.auth_google_enabled:
            callback = urlsplit(self.auth_google_callback_url or "")
            origin = f"{callback.scheme}://{callback.netloc}"
            if (
                callback.path != "/auth/callback"
                or callback.query
                or callback.fragment
                or callback.username
                or callback.password
                or origin not in {str(value).rstrip("/") for value in self.cors_origins}
                or callback.scheme not in {"http", "https"}
                or (self.environment in {"staging", "production"} and callback.scheme != "https")
            ):
                raise ValueError(
                    "Google callback requires the exact trusted origin and /auth/callback path"
                )
        if self.auth_enabled and (
            not (self.auth_delivery_approved or self.auth_google_enabled)
            or self.auth_supabase_url is None
            or self.auth_supabase_publishable_key is None
        ):
            raise ValueError(
                "enabled auth requires delivery approval or "
                "Google approval, project and publishable key"
            )
        if self.guest_csrf_cookie_name != "la_lanh_csrf":
            raise ValueError("guest CSRF cookie name is fixed by the app client contract")
        if self.generation_lease_seconds <= self.generation_timeout_seconds:
            raise ValueError("generation lease must exceed the provider timeout")
        if self.generation_enabled:
            if self.generation_provider != "openai":
                raise ValueError("enabled generation requires the pinned OpenAI provider")
            if not self.generation_governance_approved:
                raise ValueError("enabled generation requires explicit governance approval")
            if not any(mode != "off" for mode in self.generation_surface_rollout.values()):
                raise ValueError("enabled generation requires an explicit surface rollout")
            allowed_surfaces = {
                "daily_home",
                "daily_detail",
                "reveal",
                "natal",
                "planet_insight",
                "house_insight",
                "aspect_insight",
                "transit_insight",
                "radar",
                "matching",
                "tarot",
                "share_card",
                "recap",
            }
            unknown_surfaces = set(self.generation_surface_rollout) - allowed_surfaces
            if unknown_surfaces:
                raise ValueError(
                    f"generation rollout contains unknown surfaces: {sorted(unknown_surfaces)}"
                )
            # M1 (2026-10-20): only payloads without direct chart facts may reach the provider.
            # Every other surface still sends chart-derived evidence, and shadow mode sends too.
            chart_bound = {
                surface
                for surface, mode in self.generation_surface_rollout.items()
                if mode != "off" and surface not in CHART_FREE_REWRITE_SURFACES
            }
            if chart_bound:
                raise ValueError(
                    f"generation rollout may only enable chart-free surfaces: {sorted(chart_bound)}"
                )
        if self.generation_worker_enabled:
            if not self.generation_enabled:
                raise ValueError("generation worker requires generation to be enabled")
            if self.generation_openai_api_key is None:
                raise ValueError("enabled generation worker requires an OpenAI API key")
            if not self.generation_spend_approved:
                raise ValueError("enabled generation worker requires explicit spend approval")
            if self.generation_daily_token_budget < 1_000:
                raise ValueError("enabled generation worker requires a positive daily token budget")
            if self.generation_daily_budget_cents < 1:
                raise ValueError("enabled generation worker requires a positive daily USD budget")
            if self.generation_monthly_budget_cents < 1:
                raise ValueError("enabled generation worker requires a positive monthly USD budget")
            if self.generation_pilot_user_limit < 1:
                raise ValueError("enabled generation worker requires a bounded pilot user limit")
            if self.generation_openai_project_id is None:
                raise ValueError("enabled generation worker requires an explicit OpenAI project")
            if not self.database_url.startswith("postgresql+asyncpg://"):
                raise ValueError("paid generation worker requires PostgreSQL lifecycle locks")
        if self.human_tarot_intake_closes_at > time(22, 0):
            raise ValueError("human Tarot intake must close no later than the 22:00 release")
        if (
            self.human_tarot_enabled
            and self.environment in {"staging", "production"}
            and not self.human_tarot_launch_approved
        ):
            raise ValueError(
                "human Tarot needs the owner's launch approval (cut-off, retention, Google access)"
            )
        if self.content_studio_enabled:
            if self.content_studio_api_token is None:
                raise ValueError("Content Studio requires an API token")
            if len(self.content_studio_api_token.get_secret_value()) < 32:
                raise ValueError("Content Studio API token must contain at least 32 characters")
            if self.environment in {"staging", "production"}:
                raise ValueError(
                    "Content Studio beta auth is not approved outside local development; "
                    "use the separate managed-identity deployment"
                )
        if self.environment in {"staging", "production"}:
            if self.swisseph_license_mode == "development":
                raise ValueError(
                    "a Swiss Ephemeris AGPL or professional license posture is required "
                    "outside local development"
                )
            if not self.database_url.startswith("postgresql+asyncpg://"):
                raise ValueError("PostgreSQL with asyncpg is mandatory outside local development")
            if not self.guest_cookie_secure:
                raise ValueError("secure guest cookies are mandatory outside local development")
            if any(origin.scheme != "https" for origin in self.cors_origins):
                raise ValueError("all trusted origins must use HTTPS outside local development")
            if self.guest_hash_key.get_secret_value() == DEVELOPMENT_HASH_KEY:
                raise ValueError("a managed guest hash key is required outside local development")
            if self.guest_encryption_key.get_secret_value() == DEVELOPMENT_ENCRYPTION_KEY:
                raise ValueError(
                    "a managed guest encryption key is required outside local development"
                )
            if self.native_app_enabled and self.cookie_domain is None:
                raise ValueError(
                    "a cookie domain is required for Capacitor native HTTP session persistence"
                )
        if self.cookie_domain is not None and any(
            name.startswith("__Host-")
            for name in (
                self.guest_cookie_name,
                self.guest_csrf_cookie_name,
                self.owner_cookie_name,
            )
        ):
            raise ValueError("__Host- cookies cannot be configured with a Domain attribute")
        if self.guest_cookie_name.startswith("__Host-") and not self.guest_cookie_secure:
            if self.environment != "test":
                raise ValueError("__Host- cookies require Secure")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
