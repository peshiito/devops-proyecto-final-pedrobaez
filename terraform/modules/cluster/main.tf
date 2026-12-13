# Cluster local de 1 nodo dentro de Docker
resource "kind_cluster" "this" {
  name            = var.nombre
  wait_for_ready  = true
  kubeconfig_path = pathexpand(var.kubeconfig_path)

  kind_config {
    kind        = "Cluster"
    api_version = "kind.x-k8s.io/v1alpha4"

    node {
      role = "control-plane"

      # Puerto de PC del NodePort de Traefik
      extra_port_mappings {
        container_port = var.node_port_http
        host_port      = var.puerto_http
        protocol       = "TCP"
      }
    }
  }
}