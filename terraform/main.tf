# 1. El cluster de Kubernetes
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

# 3. La base de la app
module "app_base" {
  source = "./modules/app-base"

  namespace      = var.namespace
  admin_password = var.admin_password

  depends_on = [module.cluster]
}

#  4. Monitoreo: Prometheus + Grafana 
module "monitoreo" {
  source = "./modules/monitoreo"
  count  = var.habilitar_monitoreo ? 1 : 0

  namespace              = var.namespace_monitoreo
  chart_version          = var.kube_prometheus_stack_version
  grafana_admin_password = var.grafana_admin_password

  depends_on = [module.plataforma]
}