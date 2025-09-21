from logging import basicConfig

import logfire
from logfire.scrubbing import ScrubbingOptions

logfire.install_auto_tracing(modules=["app"], min_duration=0.1)  # 'app' needs to be imported after  auto tracing

from app.config import settings
from app.db.session import engine
from app.server import app

log_level = "DEBUG" if settings.ENVIRONMENT == "local" else "WARN"
basicConfig(handlers=[logfire.LogfireLoggingHandler()], level=log_level)

_ = logfire.configure(
    send_to_logfire="if-token-present",
    service_name="backend",
    code_source=logfire.CodeSource(
        repository="https://github.com/TyceIO/tyce",
        revision="main",
        root_path="/backend",
    ),
    scrubbing=logfire.ScrubbingOptions() if settings.ENVIRONMENT == "prod" else False,
)

_ = logfire.instrument_fastapi(app)
logfire.instrument_sqlalchemy(engine)
logfire.instrument_pydantic_ai()
# logfire.instrument_pydantic()
logfire.instrument_system_metrics()
logfire.instrument_requests()  # For Stripe's synchronous requests, async requests handled by httpx instrumentation
logfire.instrument_httpx(capture_all=True)  # capture raw http requests to model providers


@app.get("/health")
async def health():
    return {"status": "ok"}
