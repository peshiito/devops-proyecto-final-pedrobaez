# 1. El cluster de Kubernetes (kind)
module "cluster" {
  source = "./modules/cluster"

  nombre         = var.cluster_nombre
  puerto_http    = var.puerto_http
  node_port_http = var.node_port_http
}

# 2. La plataforma: Ingress controller + metricas
module "plataforma" {
  source = "./modules/plataforma"

  node_port_http         = var.node_port_http
  traefik_version        = var.traefik_version
  metrics_server_version = var.metrics_server_version

  depends_on = [module.cluster]
}

# 3. La base de la app: namespace y secretos
module "app_base" {
  source = "./modules/app-base"

  namespace      = var.namespace
  admin_password = var.admin_password

  depends_on = [module.cluster]
}