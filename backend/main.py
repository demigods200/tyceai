from logging import basicConfig

import logfire

_ = logfire.configure(send_to_logfire="if-token-present")
basicConfig(handlers=[logfire.LogfireLoggingHandler()])
logfire.install_auto_tracing(modules=["app"], min_duration=0.01)

from app.server import app

_ = logfire.instrument_fastapi(app)
logfire.instrument_pydantic_ai()
