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