# Ingress controller: recibe el trafico HTTP y lo reparte según los Ingress
resource "helm_release" "traefik" {
  name             = "traefik"
  repository       = "https://traefik.github.io/charts"
  chart            = "traefik"
  version          = var.traefik_version
  namespace        = "traefik"
  create_namespace = true

  values = [yamlencode({
    service = {
      spec = { type = "NodePort" }
    }
    ports = {
      web = { nodePort = var.node_port_http }
    }
  })]
}

# Mide CPU y memoria de los pods
resource "helm_release" "metrics_server" {
  name       = "metrics-server"
  repository = "https://kubernetes-sigs.github.io/metrics-server/"
  chart      = "metrics-server"
  version    = var.metrics_server_version
  namespace  = "kube-system"

  values = [yamlencode({
    args = ["--kubelet-insecure-tls"]
  })]
}