# KinesioGest · Proyecto Final DevOps & Cloud

[![KinesioGest CI/CD](https://github.com/peshiito/devops-proyecto-final-pedrobaez/actions/workflows/ci.yml/badge.svg)](https://github.com/peshiito/devops-proyecto-final-pedrobaez/actions/workflows/ci.yml)

API para gestionar un centro de kinesiología (pacientes, turnos, tratamientos, evoluciones y estudios), desplegada en Kubernetes con Terraform, CI/CD con GitHub Actions y monitoreo con Prometheus y Grafana. Todo corre en local con [kind](https://kind.sigs.k8s.io/).

Autor: Pedro Baez · Coderhouse, DevOps & Cloud.

## Requisitos

Docker, kind, kubectl, Terraform 1.15+ y Git. Node.js 24 solo para el entorno de desarrollo.

**Linux (Ubuntu/Debian)**

```bash
sudo apt install -y git curl docker.io && sudo usermod -aG docker $USER   # cerrar sesión y volver a entrar
curl -Lo kind https://kind.sigs.k8s.io/dl/v0.33.0/kind-linux-amd64 && chmod +x kind && sudo mv kind /usr/local/bin/
curl -LO "https://dl.k8s.io/release/$(curl -Ls https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl" && chmod +x kubectl && sudo mv kubectl /usr/local/bin/
# Terraform: https://developer.hashicorp.com/terraform/install#linux
```

En Arch/CachyOS: `sudo pacman -S git docker kind kubectl terraform nodejs npm`.

**macOS (Homebrew)**

```bash
brew install --cask docker                       # abrir Docker Desktop una vez
brew install git kind kubectl node@24 hashicorp/tap/terraform
```

**Windows 11 (WSL2)**

```powershell
wsl --install -d Ubuntu                          # en PowerShell como administrador, después reiniciar
```

Instalar Docker Desktop y activar _Settings → Resources → WSL Integration → Ubuntu_. Después, abrir **Ubuntu** y seguir los pasos de Linux (sin `docker.io`: Docker lo da Docker Desktop). Clonar el repo dentro de Ubuntu (`~/`), no en `C:\`.

Comprobar: `docker info`, `kind version`, `kubectl version --client`, `terraform version`.

## Entorno local (desarrollo)

```bash
cp .env.example .env          # completar POSTGRES_PASSWORD, JWT_SECRET y ADMIN_PASSWORD
docker compose up -d          # PostgreSQL

cd backend
npm install
npm run db:migrate
npm run db:seed-catalogos
npm run db:seed-admin
npm run dev                   # API en :3000, métricas en :9464
npm test                      # 56 tests
```

## Entorno de prueba (Kubernetes)

```bash
cp terraform/terraform.tfvars.example terraform/terraform.tfvars
# completar admin_password y grafana_admin_password (mínimo 8 caracteres)

./scripts/entorno.sh prender  # cluster, app y monitoreo (4 a 6 minutos)
./scripts/entorno.sh estado   # consumo de CPU y RAM
./scripts/entorno.sh apagar   # borra todo y libera recursos
```

| Servicio   | URL                                        |
| ---------- | ------------------------------------------ |
| API        | http://kinesiogest.localhost               |
| Grafana    | http://grafana.localhost (usuario `admin`) |
| Prometheus | http://prometheus.localhost                |

## Validar el despliegue

```bash
kubectl get pods,svc,ingress,hpa -n kinesiogest
curl http://kinesiogest.localhost/          # devuelve la versión
curl http://kinesiogest.localhost/health

# Autoscaling: las réplicas suben de 2 hacia 10
kubectl apply -f k8s/pruebas/generador-carga.yaml
kubectl get hpa backend -n kinesiogest -w
kubectl delete pod generador-carga -n kinesiogest
```

## Validar el monitoreo

- **Prometheus → Targets:** `serviceMonitor/kinesiogest/backend/0` en estado UP.
- **Prometheus → Alerts:** 4 reglas (`BackendCaido`, `ErroresAltos`, `LatenciaAlta`, `HPAalMaximo`).
- **Grafana → Dashboards → KinesioGest - Backend:** tráfico, errores, latencia, réplicas, CPU y memoria.

## Pipeline

`.github/workflows/ci.yml`: tests, CodeQL (SAST) y `npm audit` en cada push. En los PR y push a `main`, además, despliegue efímero en kind con Terraform, smoke tests, OWASP ZAP (DAST) y `terraform destroy`. Con el push a `main` se publica la imagen en GHCR.

## Evidencias

Capturas en [`docs/evidencias/`](docs/evidencias/) · [Ejecuciones del pipeline](https://github.com/peshiito/devops-proyecto-final-pedrobaez/actions) · [Imagen en GHCR](https://github.com/peshiito/devops-proyecto-final-pedrobaez/pkgs/container/kinesiogest-backend)

## Recursos consultados

- [Docker de novato a pro](https://www.youtube.com/watch?v=CV_Uf3Dq-EU) · [Kubernetes de novato a pro](https://www.youtube.com/watch?v=DCoBcpOA7W4) (Pelado Nerd)
- [Curso de Terraform en español](https://www.youtube.com/watch?v=jV-Br83-QV4)
- [GitHub Actions: CI/CD gratuito y fácil](https://www.youtube.com/watch?v=MNBf-ylhtK0)
- [Prometheus y Grafana en Node.js](https://www.youtube.com/watch?v=dqrobGvAKhE)
- [OWASP ZAP: explicación y configuración](https://www.youtube.com/watch?v=F0Hk1Hb2IAQ)
