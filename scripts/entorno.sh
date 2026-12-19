#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────
# FinOps: prender y apagar el entorno local de KinesioGest.
#   ./scripts/entorno.sh prender   → crea todo (cluster, app y monitoreo)
#   ./scripts/entorno.sh apagar    → borra el cluster y libera RAM/CPU
#   ./scripts/entorno.sh estado    → muestra si está prendido y cuánto consume
# Se corre desde la raíz del proyecto.
# ─────────────────────────────────────────────────────────────
set -euo pipefail

CLUSTER="kinesiogest"
NAMESPACE="kinesiogest"

paso() { echo -e "\n\033[1;36m▶ $1\033[0m"; }

verificar() {
  # Siempre desde la raíz del proyecto
  if [[ ! -d terraform || ! -d k8s || ! -d backend ]]; then
    echo "❌ Corré el script desde la raíz del proyecto."; exit 1
  fi
  # Las contraseñas las lee Terraform de este archivo (no está en Git)
  if [[ ! -f terraform/terraform.tfvars ]]; then
    echo "❌ Falta terraform/terraform.tfvars (copialo de terraform.tfvars.example)."; exit 1
  fi
  # Docker tiene que estar corriendo (Docker Engine o Docker Desktop)
  if ! docker info > /dev/null 2>&1; then
    echo "❌ Docker no responde. ¿Está abierto? En Linux con Docker Desktop instalado, probá: docker context use default"; exit 1
  fi
  # La versión se lee del Deployment: así siempre coincide con k8s/30-backend.yaml
  VERSION="$(grep -oE 'kinesiogest-backend:[0-9.]+' k8s/30-backend.yaml | head -1 | cut -d: -f2)"
  IMAGEN="kinesiogest-backend:${VERSION}"
}

consumo() {
  if docker ps --format '{{.Names}}' | grep -q "^${CLUSTER}-control-plane$"; then
    docker stats --no-stream --format "Cluster ({{.Name}}): CPU {{.CPUPerc}} | RAM {{.MemUsage}}" "${CLUSTER}-control-plane"
  else
    echo "Cluster: apagado (0 de CPU y RAM)"
  fi
  # free existe en Linux y WSL; en macOS se omite
  if command -v free > /dev/null; then free -h | awk 'NR==1 || NR==2'; fi
}

prender() {
  verificar
  paso "1/5 Terraform: cluster, Traefik, metrics-server, secretos y monitoreo"
  terraform -chdir=terraform init -input=false > /dev/null
  terraform -chdir=terraform apply -auto-approve -input=false

  paso "2/5 Imagen del backend (${IMAGEN})"
  docker build -t "${IMAGEN}" backend
  kind load docker-image "${IMAGEN}" --name "${CLUSTER}"

  paso "3/5 Desplegar KinesioGest"
  # Un Job no se puede modificar: si ya existía, se borra y se vuelve a crear
  kubectl -n "${NAMESPACE}" delete job migracion --ignore-not-found
  kubectl apply -f k8s/
  kubectl -n "${NAMESPACE}" wait --for=condition=complete job/migracion --timeout=300s
  kubectl -n "${NAMESPACE}" rollout status deployment/backend --timeout=180s

  paso "4/5 Monitoreo (ServiceMonitor, alertas y dashboard)"
  if kubectl get namespace monitoreo > /dev/null 2>&1; then
    kubectl apply -f k8s/monitoreo/
  else
    echo "Monitoreo deshabilitado: se omite."
  fi

  paso "5/5 Listo"
  curl -s "http://kinesiogest.localhost/" && echo
  echo "API:        http://kinesiogest.localhost"
  echo "Grafana:    http://grafana.localhost"
  echo "Prometheus: http://prometheus.localhost"
  consumo
}

apagar() {
  verificar
  paso "Consumo ANTES de apagar"
  consumo
  paso "Terraform destroy: se borra el cluster completo"
  terraform -chdir=terraform destroy -auto-approve -input=false
  paso "Consumo DESPUÉS de apagar"
  consumo
  echo -e "\n⚠️  Los datos de Postgres vivían dentro del cluster y se borraron (entorno de pruebas)."
}

case "${1:-}" in
  prender) prender ;;
  apagar)  apagar ;;
  estado)  consumo ;;
  *) echo "Uso: ./scripts/entorno.sh {prender|apagar|estado}"; exit 1 ;;
esac