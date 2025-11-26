FROM public.ecr.aws/lambda/python:3.12

RUN dnf update -y \
 && dnf -y install git gcc poppler-utils \
 && dnf clean all \
 && rm -rf /var/cache/dnf

COPY --from=ghcr.io/astral-sh/uv:0.5.26 /uv /bin/uv

COPY requirements.txt ${LAMBDA_TASK_ROOT}/requirements.txt
RUN uv pip install --system -r ${LAMBDA_TASK_ROOT}/requirements.txt \
    --extra-index-url https://download.pytorch.org/whl/cpu \
    --index-strategy unsafe-best-match

ENV PYTHONPATH="${LAMBDA_TASK_ROOT}:${LAMBDA_TASK_ROOT}/backend:${LAMBDA_TASK_ROOT}/jobs/src"

COPY . ${LAMBDA_TASK_ROOT}
