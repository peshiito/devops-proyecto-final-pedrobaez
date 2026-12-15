variable "cluster_nombre" {
  description = "Nombre del cluster de kind"
  type        = string
  default     = "kinesiogest"
}

variable "puerto_http" {
  description = "Puerto de tu PC por el que se entra al cluster"
  type        = number
  default     = 80
}

variable "node_port_http" {
  description = "NodePort donde escucha Traefik dentro del cluster"
  type        = number
  default     = 30080
}

variable "namespace" {
  description = "Namespace de la aplicación"
  type        = string
  default     = "kinesiogest"
}

variable "traefik_version" {
  description = "Versión del chart de Traefik (Ingress controller)"
  type        = string
  default     = "43.2.0"
}

variable "metrics_server_version" {
  description = "Versión del chart de metrics-server (lo usa el HPA)"
  type        = string
  default     = "3.14.0"
}

variable "admin_password" {
  description = "Contraseña del primer usuario admin de KinesioGest"
  type        = string
  sensitive   = true
}

# ─────────── Monitoreo ───────────
variable "habilitar_monitoreo" {
  description = "Instalar Prometheus y Grafana (en el CI se apaga para ahorrar tiempo)"
  type        = bool
  default     = true
}

variable "namespace_monitoreo" {
  description = "Namespace de Prometheus y Grafana"
  type        = string
  default     = "monitoreo"
}

variable "kube_prometheus_stack_version" {
  description = "Versión del chart kube-prometheus-stack"
  type        = string
  default     = "96.2.1"
}

variable "grafana_admin_password" {
  description = "Contraseña del usuario admin de Grafana"
  type        = string
  sensitive   = true
  default     = null

  validation {
    condition     = !var.habilitar_monitoreo || try(length(var.grafana_admin_password) >= 8, false)
    error_message = "Con el monitoreo habilitado, grafana_admin_password debe tener al menos 8 caracteres."
  }
}