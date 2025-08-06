from logging import basicConfig

import logfire

_ = logfire.configure(
    send_to_logfire="if-token-present",
    service_name="backend",
    code_source=logfire.CodeSource(
        repository="https://github.com/TyceIO/tyce",
        revision="main",
        root_path="/backend",
    ),
)

basicConfig(handlers=[logfire.LogfireLoggingHandler()], level="INFO")
logfire.install_auto_tracing(modules=["app"], min_duration=0.1)

from app.server import app

_ = logfire.instrument_fastapi(app)
logfire.instrument_pydantic_ai()
