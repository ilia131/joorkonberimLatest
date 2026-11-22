#!/bin/bash
set -euo pipefail
exec /usr/bin/ssh -p "${DEPLOY_SSH_PORT:-22}" "${DEPLOY_SSH_USER:?Set DEPLOY_SSH_USER}@${DEPLOY_SSH_HOST:?Set DEPLOY_SSH_HOST}"
