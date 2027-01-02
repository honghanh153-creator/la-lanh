import asyncio
import hmac
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from datetime import date, timedelta

import httpx
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.crisis_guard import install_crisis_guard
from app.api.input_problem import install_input_problem
from app.api.v1.router import router as v1_router
from app.api.v1.routes.content_studio import router as content_studio_router
from app.config import Settings, get_settings
from app.db.session import Database
from app.domains.accounts.erasure import SupabaseIdentityEraser
from app.domains.accounts.provider import SupabaseOtpProvider
from app.domains.accounts.service import AccountService
from app.domains.astro import NatalChartEngine
from app.domains.astro.ffi.swisseph import SwissEphemerisError
from app.domains.birth.postgres import PostgresBirthRepository
from app.domains.birth.repository import BirthRepository
from app.domains.birth.service import BirthChartService
from app.domains.content.catalog import restore_bundled_daily_catalog
from app.domains.content.postgres import PostgresContentRepository
from app.domains.content.service import ContentStudioService
from app.domains.content_rewrite.authorization import DatabaseRewriteAuthorization
from app.domains.content_rewrite.models import RewriteSurface
from app.domains.content_rewrite.postgres import PostgresContentRewriteRepository
from app.domains.content_rewrite.rollout import SurfaceRolloutPolicy
from app.domains.content_rewrite.service import ContentRewriteService
from app.domains.daily.postgres import PostgresDailyNoteRepository
from app.domains.daily.service import DailyNoteService
from app.domains.data_export.service import DataExportService
from app.domains.erasure_journal.journal import ErasureJournal
from app.domains.experiments.postgres import PostgresExperimentRepository
from app.domains.experiments.service import ExperimentService
from app.domains.guest.postgres import PostgresGuestRepository
from app.domains.guest.repository import GuestRepository
from app.domains.guest.service import GuestSessionService
from app.domains.history.postgres import PostgresHistoryRepository
from app.domains.history.service import HistoryService
from app.domains.human_tarot.service import HumanTarotService
from app.domains.identity.service import OwnerIdentityService
from app.domains.la_chung.service import LaChungService
from app.domains.matching.postgres import PostgresMatchingRepository
from app.domains.matching.service import MatchingService
from app.domains.money_consent import MoneyConsentService, PostgresMoneyConsentRepository
from app.domains.month_answer.saved import PostgresSavedMonthAnswers
from app.domains.mood.postgres import PostgresMoodRepository
from app.domains.mood.service import MoodService
from app.domains.radar.service import RadarService
from app.domains.readings.application import ReadingApplicationService
from app.domains.readings.daily_rotation import derive_variety_key
from app.domains.readings.line_memory import LINE_MEMORY_HEADER
from app.domains.readings.money_erasure import PostgresMoneyDataEraser
from app.domains.readings.postgres import PostgresReadingRepository
from app.domains.readings.repository import ReadingRepository
from app.domains.readings.week_note import WeekNoteService
from app.domains.resonance.postgres import PostgresResonanceRepository
from app.domains.resonance.service import ResonanceService
from app.domains.saved.postgres import PostgresSavedNoteRepository
from app.domains.saved.service import SavedNoteService
from app.domains.share.postgres import PostgresShareArtifactRepository
from app.domains.share.service import ShareArtifactService
from app.domains.tarot.service import TarotSessionService
from app.infrastructure.crypto import (
    AesGcmEnvelopeCipher,
    SecretHasher,
    StaticDataKeyProvider,
    decode_key,
)
from app.infrastructure.generation.openai import (
    OPENAI_PROMPT_VERSION,
    OPENAI_REWRITE_PROMPT_VERSION,
)
from app.infrastructure.log_redaction import install_log_redaction
from app.middleware.admission import AdmissionControlMiddleware
from app.middleware.body_limit import BodyLimitMiddleware
from app.middleware.correlation import CorrelationIdMiddleware
from app.middleware.final_send import FinalSendMiddleware
from app.observability.metrics import MetricsMiddleware, metrics_response


async def _runtime_ready(database: Database, engine: NatalChartEngine | None) -> bool:
    if engine is None or not await database.ping():
        return False
    try:
        await asyncio.to_thread(engine.calculate_date_only_sun, date(2000, 1, 1))
    except SwissEphemerisError:
        return False
    return True


def create_app(
    settings: Settings | None = None,
    *,
    guest_repository: GuestRepository | None = None,
    birth_repository: BirthRepository | None = None,
    reading_repository: ReadingRepository | None = None,
    auth_transport: httpx.AsyncBaseTransport | None = None,
) -> FastAPI:
    resolved_settings = settings or get_settings()
    install_log_redaction()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        install_log_redaction()  # uvicorn configures its handlers after importing the app
        database = Database(str(resolved_settings.database_url))
        await database.initialize()
        app.state.database = database
        content_repository = PostgresContentRepository(database.sessions)
        engine: NatalChartEngine | None
        try:
            engine = NatalChartEngine()
            app.state.astro_engine = engine
            app.state.astro_engine_error = None
        except SwissEphemerisError as error:
            engine = None
            app.state.astro_engine = None
            app.state.astro_engine_error = str(error)

        async def readiness_probe() -> bool:
            return await _runtime_ready(database, engine)

        app.state.readiness_probe = readiness_probe
        credential_hasher = SecretHasher(
            decode_key(resolved_settings.guest_hash_key.get_secret_value())
        )
        erasure_journal = ErasureJournal(credential_hasher)
        app.state.erasure_journal = erasure_journal
        repository = guest_repository or PostgresGuestRepository(
            database.sessions,
            identity_eraser=SupabaseIdentityEraser(resolved_settings, transport=auth_transport),
            erasure_journal=erasure_journal,
        )
        envelope = AesGcmEnvelopeCipher(
            StaticDataKeyProvider(
                decode_key(
                    resolved_settings.guest_encryption_key.get_secret_value(),
                    expected_bytes=32,
                )
            )
        )
        app.state.account_service = AccountService(
            database.sessions,
            credential_hasher,
            envelope,
            SupabaseOtpProvider(resolved_settings, transport=auth_transport),
            resolved_settings,
            erasure_journal=erasure_journal,
        )
        app.state.history_service = HistoryService(
            PostgresHistoryRepository(database.sessions, envelope, erasure_journal),
            credential_hasher,
        )
        content_rewrite_repository = PostgresContentRewriteRepository(
            database.sessions,
            envelope,
        )
        app.state.content_rewrite_repository = content_rewrite_repository
        content_release_service = ContentStudioService(
            content_repository,
            content_rewrite_repository,
        )
        app.state.content_studio_service = (
            content_release_service if resolved_settings.content_studio_enabled else None
        )
        await content_release_service.activate_published_catalog()
        content_rewrite_authorization = DatabaseRewriteAuthorization(
            database.sessions, pilot_user_limit=resolved_settings.generation_pilot_user_limit
        )
        app.state.content_rewrite_authorization = content_rewrite_authorization
        content_rewrite_rollout = SurfaceRolloutPolicy.from_settings(
            resolved_settings.generation_surface_rollout
        )
        content_rewrite_service = ContentRewriteService(
            content_rewrite_repository,
            content_rewrite_authorization,
            rollout=content_rewrite_rollout,
            max_attempts=resolved_settings.generation_max_attempts,
        )
        app.state.content_rewrite_service = content_rewrite_service
        app.state.guest_session_service = GuestSessionService(
            repository,
            credential_hasher,
            envelope,
            consent_version=resolved_settings.consent_version,
            consent_purpose=resolved_settings.consent_purpose,
            additional_consents=frozenset({("tarot-reflection-v1", "tarot_reflection")}),
            ttl=timedelta(days=resolved_settings.guest_ttl_days),
            replay_window=timedelta(minutes=resolved_settings.guest_replay_minutes),
        )
        # #935: the money consent. Always built so the money API (#711) can ask it; with the
        # switch off or no approved version it answers "no generation" and routes answer 404.
        app.state.money_consent = MoneyConsentService(
            PostgresMoneyConsentRepository(
                database.sessions,
                PostgresMoneyDataEraser(
                    envelope,
                    resolved_settings.money_hmac_keys.get_secret_value()
                    if resolved_settings.money_hmac_keys is not None
                    else None,
                ),
            ),
            enabled=resolved_settings.money_consent_enabled,
            version=resolved_settings.money_consent_version,
        )
        app.state.owner_identity_service = OwnerIdentityService(
            database.sessions,
            credential_hasher,
            ttl=timedelta(days=resolved_settings.owner_ttl_days),
        )
        app.state.tarot_session_service = TarotSessionService(
            database.sessions,
            envelope,
            credential_hasher,
            # Only build Tarot rewrite jobs when the Tarot surface itself is on (Luna sprint S1).
            generation_enabled=resolved_settings.generation_enabled
            and content_rewrite_rollout.should_generate(RewriteSurface.TAROT),
            generation_model=resolved_settings.generation_openai_model,
            generation_prompt_version=OPENAI_REWRITE_PROMPT_VERSION,
            content_rewrite_service=content_rewrite_service,
            variety_key=derive_variety_key(
                resolved_settings.guest_hash_key.get_secret_value().encode()
            ),
            erasure_journal=erasure_journal,
        )
        app.state.human_tarot_service = HumanTarotService(
            database.sessions,
            envelope,
            credential_hasher,
            enabled=resolved_settings.human_tarot_enabled,
            intake_closes_at=resolved_settings.human_tarot_intake_closes_at,
            erasure_journal=erasure_journal,
        )
        app.state.la_chung_service = LaChungService(
            database.sessions,
            credential_hasher,
            envelope,
            erasure_journal,
        )
        birth_repo = birth_repository or PostgresBirthRepository(
            database.sessions, envelope, erasure_journal
        )
        app.state.data_export_service = DataExportService(
            database.sessions,
            envelope,
            birth_repo,
            app.state.tarot_session_service,
            app.state.human_tarot_service,
        )
        app.state.birth_chart_service = (
            BirthChartService(
                birth_repo,
                engine,
                envelope,
                credential_hasher,
            )
            if engine is not None
            else None
        )
        app.state.matching_service = (
            MatchingService(
                PostgresMatchingRepository(database.sessions, envelope, erasure_journal),
                app.state.birth_chart_service,
            )
            if app.state.birth_chart_service is not None
            else None
        )
        app.state.radar_service = (
            RadarService(
                database.sessions,
                credential_hasher,
                envelope,
                app.state.birth_chart_service,
                engine,
                generation_enabled=resolved_settings.generation_enabled
                and content_rewrite_rollout.should_generate(RewriteSurface.RADAR),
                generation_model=resolved_settings.generation_openai_model,
                generation_prompt_version=OPENAI_REWRITE_PROMPT_VERSION,
                content_rewrite_service=content_rewrite_service,
                erasure_journal=erasure_journal,
                invite_first_consent=resolved_settings.radar_invite_first_consent,
                share_card_links=resolved_settings.radar_share_card_links,
                weekly_pairs=resolved_settings.radar_weekly_pairs,
                self_attested_checks=resolved_settings.radar_self_attested_checks,
            )
            if app.state.birth_chart_service is not None and engine is not None
            else None
        )
        app.state.reading_application_service = None
        if engine is not None:
            daily_service = DailyNoteService(
                PostgresDailyNoteRepository(database.sessions, envelope),
                birth_repo,
                engine,
                no_window_stable_factor=resolved_settings.daily_no_window_stable_factor_enabled,
            )
            app.state.daily_note_service = daily_service
            app.state.week_note_service = WeekNoteService(
                engine,
                derive_variety_key(resolved_settings.guest_hash_key.get_secret_value().encode()),
                date_only_sky_from=resolved_settings.daily_date_only_sky_from,
            )
            app.state.mood_service = MoodService(
                PostgresMoodRepository(
                    database.sessions,
                    envelope,
                    encrypt_writes=resolved_settings.mood_encrypted_writes,
                ),
                daily_service,
            )
            app.state.resonance_service = ResonanceService(
                PostgresResonanceRepository(database.sessions, envelope, erasure_journal)
            )
            app.state.experiment_service = ExperimentService(
                PostgresExperimentRepository(
                    database.sessions,
                    envelope,
                    erasure_journal,
                    keep_action_all_profiles=resolved_settings.keep_action_all_profiles,
                )
            )
            app.state.saved_month_answers = PostgresSavedMonthAnswers(
                database.sessions, envelope, erasure_journal
            )
            app.state.saved_note_service = SavedNoteService(
                PostgresSavedNoteRepository(database.sessions, envelope, erasure_journal),
                daily_service,
            )
            app.state.share_artifact_service = ShareArtifactService(
                PostgresShareArtifactRepository(database.sessions, envelope, erasure_journal),
                daily_service,
            )
            if birth_repository is None or reading_repository is not None:
                app.state.reading_application_service = ReadingApplicationService(
                    reading_repository or PostgresReadingRepository(database.sessions, envelope),
                    engine,
                    generation_enabled=resolved_settings.generation_enabled,
                    generation_provider=resolved_settings.generation_provider,
                    generation_model=resolved_settings.generation_openai_model,
                    generation_prompt_version=OPENAI_PROMPT_VERSION,
                    rewrite_prompt_version=OPENAI_REWRITE_PROMPT_VERSION,
                    generation_max_attempts=resolved_settings.generation_max_attempts,
                    content_rewrite_service=content_rewrite_service,
                    daily_variety_key=derive_variety_key(
                        resolved_settings.guest_hash_key.get_secret_value().encode()
                    ),
                    daily_variety_from=resolved_settings.daily_variety_from,
                    daily_topic_schedule_from=resolved_settings.daily_topic_schedule_from,
                    daily_date_only_sky_from=resolved_settings.daily_date_only_sky_from,
                    keep_action_all_profiles=resolved_settings.keep_action_all_profiles,
                    daily_quiet_days=resolved_settings.daily_quiet_days,
                    daily_no_repeat_from=resolved_settings.daily_no_repeat_from,
                    daily_la_line_memory=resolved_settings.daily_la_line_memory,
                )
        try:
            yield
        finally:
            restore_bundled_daily_catalog()
            await database.dispose()

    application = FastAPI(
        title="Lá Lành API",
        summary="Versioned product API for Lá Lành.",
        version=resolved_settings.schema_version,
        openapi_url="/openapi.json",
        docs_url="/docs",
        redoc_url=None,
        lifespan=lifespan,
    )
    application.state.settings = resolved_settings

    @application.middleware("http")
    async def private_response_cache_policy(
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        version_prefix = f"/{resolved_settings.api_version}"
        studio_prefix = f"{version_prefix}/studio"
        if resolved_settings.content_studio_enabled and request.url.path.startswith(studio_prefix):
            configured = resolved_settings.content_studio_api_token
            supplied_header = request.headers.get("Authorization", "")
            supplied = supplied_header.removeprefix("Bearer ")
            if configured is None or not hmac.compare_digest(
                configured.get_secret_value(), supplied
            ):
                return JSONResponse(
                    status_code=401,
                    content={
                        "type": "about:blank",
                        "title": "Studio access denied",
                        "status": 401,
                        "code": "STUDIO_UNAUTHORIZED",
                    },
                    headers={"Cache-Control": "no-store, max-age=0"},
                    media_type="application/problem+json",
                )
            if request.method in {"POST", "PUT", "PATCH"}:
                raw_content_length = request.headers.get("Content-Length")
                if raw_content_length is not None:
                    try:
                        declared_length = int(raw_content_length)
                    except ValueError:
                        declared_length = resolved_settings.content_studio_max_body_bytes + 1
                    if declared_length > resolved_settings.content_studio_max_body_bytes:
                        return JSONResponse(
                            status_code=413,
                            content={
                                "type": "about:blank",
                                "title": "Studio request is too large",
                                "status": 413,
                                "code": "STUDIO_BODY_TOO_LARGE",
                            },
                            headers={"Cache-Control": "no-store, max-age=0"},
                            media_type="application/problem+json",
                        )
                chunks: list[bytes] = []
                received = 0
                async for chunk in request.stream():
                    received += len(chunk)
                    if received > resolved_settings.content_studio_max_body_bytes:
                        return JSONResponse(
                            status_code=413,
                            content={
                                "type": "about:blank",
                                "title": "Studio request is too large",
                                "status": 413,
                                "code": "STUDIO_BODY_TOO_LARGE",
                            },
                            headers={"Cache-Control": "no-store, max-age=0"},
                            media_type="application/problem+json",
                        )
                    chunks.append(chunk)
                # Starlette's downstream request parser reuses this bounded cache.
                request._body = b"".join(chunks)
        response = await call_next(request)
        if request.url.path.startswith(f"{version_prefix}/"):
            response.headers["Cache-Control"] = "no-store, max-age=0"
        return response

    application.add_middleware(CorrelationIdMiddleware)
    application.add_middleware(BodyLimitMiddleware)
    application.add_middleware(MetricsMiddleware)
    application.add_middleware(AdmissionControlMiddleware)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=[str(origin).rstrip("/") for origin in resolved_settings.cors_origins],
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=[
            "Authorization",
            "Content-Type",
            "Idempotency-Key",
            "X-CSRF-Token",
            "X-La-Lanh-Client",
            LINE_MEMORY_HEADER,
            "X-Request-ID",
        ],
    )
    application.include_router(v1_router, prefix=f"/{resolved_settings.api_version}")
    if resolved_settings.content_studio_enabled:
        application.include_router(
            content_studio_router,
            prefix=f"/{resolved_settings.api_version}",
            tags=["content-studio"],
        )
    install_input_problem(application)
    install_crisis_guard(application)
    application.add_api_route(
        "/metrics",
        metrics_response,
        methods=["GET"],
        include_in_schema=False,
    )
    # Last added = outermost: it must stay the last middleware added (see final_send.py).
    application.add_middleware(FinalSendMiddleware)
    return application


app = create_app()
