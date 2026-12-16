"""
config.py — Pydantic settings (reads from .env or environment variables).
All secrets injected via Cloud Run Secret Manager or .env locally.
"""

from typing import Optional
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", 
        env_file_encoding="utf-8",
        extra="ignore"  # Allow extra fields in .env without crashing
    )

    # PostgreSQL (CEMS Core) — Neon (migrated from Render Oct 2026).
    # Pooler endpoint (-pooler host), recommended for Cloud Run's serverless
    # scale. Session GUCs (statement_timeout, idle_in_transaction_session_timeout,
    # timezone) are NOT sent as startup options — the pooler rejects them — they
    # are set as server-side defaults on the DB (see database/connection.py).
    DB_HOST            : str = "ep-holy-flower-aox5u4ew-pooler.c-2.ap-southeast-1.aws.neon.tech"
    DB_PORT            : str = "5432"
    DB_NAME            : str = "peopleManagement"
    DB_USER            : str = "neondb_owner"
    DB_PASSWORD        : str = "npg_DP8caWlmBu2h"

    # WhatsApp / Meta
    WHATSAPP_ACCESS_TOKEN       : str
    WHATSAPP_PHONE_NUMBER_ID    : str
    WHATSAPP_VERIFY_TOKEN       : str = "Sunflower@2618"
    WHATSAPP_PROSPECTUS_MEDIA_ID: str = "1981955689074811"
    WHATSAPP_WABA_ID: str

    # Google Cloud Storage — inbound WhatsApp media offload.
    # When GCS_BUCKET_NAME is set, inbound voice notes / images / videos / docs
    # are uploaded to GCS once (at webhook time) and later served to the browser
    # via a V4 signed URL. This moves that traffic off Cloud Run entirely,
    # eliminating the egress cost that the /whatsapp/media proxy used to incur.
    # Leave empty to keep the legacy Meta-proxy behaviour.
    GCS_BUCKET_NAME    : str = ""
    GCS_PROJECT_ID     : str = ""     # project that owns the bucket
    GCS_MEDIA_PREFIX   : str = "whatsapp-inbound"
    GCS_SIGNED_URL_TTL : int = 3600   # seconds

    # ── Salesforce (TATTI CRM) ───────────────────────────────────────────────
    # SEND: the public Site Apex REST "lead-event" endpoint (no auth). The chosen
    # template is passed under SALESFORCE_EMAIL_TEMPLATE_FIELD ("emailTemplateId"):
    #   {"event": "Send email", "emailTemplateId": "00X…", "leadIds": ["00Q…"]}
    SALESFORCE_LEAD_EVENT_URL      : str = "https://tatti.my.salesforce-sites.com/TattiCrm/services/apexrest/lead-event"
    SALESFORCE_EMAIL_TEMPLATE_FIELD: str = "emailTemplateId"

    # TEMPLATES: the OAuth Data API on the org. We fetch a token via the
    # client-credentials flow (External Client App "TattiCrm") and SOQL-query
    # EmailTemplate. NOTE: the app's Client-Credentials "Run As" user must be a
    # full user (salesforce@tatti.com) — the API-only integration license can't
    # see EmailTemplate and returns INVALID_TYPE.
    SALESFORCE_LOGIN_URL           : str = "https://tatti.my.salesforce.com"
    SALESFORCE_CLIENT_ID           : str = ""   # External Client App consumer key
    SALESFORCE_CLIENT_SECRET       : str = ""   # consumer secret (keep in .env only)
    SALESFORCE_API_VERSION         : str = "v67.0"

    # Optional legacy override: a plain GET that already returns a template list.
    # Leave empty to use the OAuth Data API path above.
    SALESFORCE_TEMPLATES_URL       : str = ""
    SALESFORCE_TIMEOUT             : float = 30.0

    # ── Salesforce MC → CRM sync (JWT Bearer flow) ───────────────────────────
    # Used by services/salesforce_sync_service.py (ported whatsapp-mc-sync).
    # JWT auth: Connected App consumer key + integration user + RSA private key.
    SF_JWT_CLIENT_ID       : str = ""   # Connected App Consumer Key (iss)
    SF_USERNAME            : str = ""   # integration user username (sub)
    SF_JWT_LOGIN_URL       : str = "https://login.salesforce.com"
    SF_JWT_AUDIENCE        : str = ""   # defaults to SF_JWT_LOGIN_URL when blank
    SF_JWT_PRIVATE_KEY     : str = ""   # full PEM (hosted secret); \n-escaped ok
    SF_JWT_PRIVATE_KEY_PATH: str = ""   # or a path to the key file (local runs)
    SF_TLS_INSECURE        : str = ""   # "true" disables TLS verify (dev only)
    SF_SYNC_API_VERSION    : str = "v66.0"

    # Marketing Cloud SFTP export drop (WhatsApp tracking ZIPs).
    MC_SFTP_HOST           : str = ""
    MC_SFTP_PORT           : int = 22
    MC_SFTP_USERNAME       : str = ""
    MC_SFTP_PASSWORD       : str = ""
    MC_SFTP_REMOTE_DIR     : str = "/Export"

    # Sync guard rails (ms).
    SYNC_LOCK_MAX_MS       : int = 600000   # clear a stuck lock after 10 min
    SYNC_TRIGGER_SECRET    : str = ""       # optional shared secret for POST /salesforce/sync

    # SMTP email settings for report delivery
    SMTP_HOST          : str = ""
    SMTP_PORT          : int = 587
    SMTP_USER          : str = ""
    SMTP_PASSWORD      : str = ""
    SMTP_USE_TLS       : bool = True
    SMTP_USE_SSL       : bool = False
    SMTP_FROM          : str = ""

    # MongoDB (legacy — no longer used, kept optional so old env files don't break)
    MONGO_URI          : str = ""

    # Redis (Cloud Memorystore or Upstash)
    REDIS_URL          : str = "redis://localhost:6379"
    REDIS_POLL_DELAY   : float = 30.0  # Poll Redis every 30s — reduces Upstash request count ~6x vs 5s
    RUN_WORKER_IN_WEB  : bool = False  # Whether to run an ARQ worker loop inside the web process

    # Exotel Telephony / Click-to-Call
    EXOTEL_SID         : str = ""
    EXOTEL_API_KEY     : str = ""
    EXOTEL_API_TOKEN   : str = ""
    EXOTEL_CALLER_ID   : str = ""
    EXOTEL_SUBDOMAIN   : str = "api.exotel.com"
    EXOTEL_CALLBACK_URL: str = ""  # Webhook URL for call status/recording (e.g., https://your-domain.com/calls/complete)

    # Baileys Bridge (unofficial WhatsApp Web provider)
    BAILEYS_BRIDGE_URL    : str = "http://localhost:3001"
    BAILEYS_BRIDGE_SECRET : str = ""

    # Prospectus message body
    PROSPECTUS_MESSAGE : str = (
        "Hi 👋\n\n"
        "📚 We are pleased to share the course prospectus for our 2026 Future-Ready Degree Programs:\n\n"
        "🎓 B.Com FinTech & AI\n"
        "🎬 B.Sc Film & TV Production\n"
        "🌱 B.Sc Renewable Energy\n\n"
        "Please find the attached prospectus for complete details on courses, curriculum, "
        "career opportunities and fee structure.\n\n"
        "📍 Our Locations:\n"
        "PERIYAR MANIAMMAI INSTITUTE OF SCIENCE & TECHNOLOGY (PMIST)\n"
        "Periyar Nagar, Vallam, Thanjavur - 613403\n"
        "PH: 9884170589 / 7598443587"
    )
