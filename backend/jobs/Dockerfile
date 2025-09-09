FROM public.ecr.aws/lambda/python:3.12

RUN dnf update -y \
 && dnf -y install git gcc poppler-utils \
 && dnf clean all \
 && rm -rf /var/cache/dnf

# Install UV to manage your python runtime
COPY --from=ghcr.io/astral-sh/uv:latest /uv /bin/uv

# 🔑 bring in the host-generated requirements.txt (SST/uv export)
COPY requirements.txt ${LAMBDA_TASK_ROOT}/requirements.txt

# ✅ Let SST/uv (on the host) resolve the workspace and give you all deps
# after COPY requirements.txt ...
RUN uv pip install --system -r ${LAMBDA_TASK_ROOT}/requirements.txt \
    --extra-index-url https://download.pytorch.org/whl/cpu \
    --index-strategy unsafe-best-match

ENV PYTHONPATH="${LAMBDA_TASK_ROOT}:${LAMBDA_TASK_ROOT}/backend:${LAMBDA_TASK_ROOT}/jobs/src"

# Your jobs code (build context = jobs/)
COPY . ${LAMBDA_TASK_ROOT}
