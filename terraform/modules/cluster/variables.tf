variable "nombre" {
  type = string
}

variable "puerto_http" {
  type = number
}

variable "node_port_http" {
  type = number
}

variable "kubeconfig_path" {
  description = "Dónde se guarda la configuración para que kubectl se conecte"
  type        = string
  default     = "~/.kube/config"
}