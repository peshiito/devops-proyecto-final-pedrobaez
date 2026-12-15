# Prometheus + Grafana (+ node-exporter y kube-state-metrics) 
resource "helm_release" "kube_prometheus_stack" {
  name             = "monitoreo"
  repository       = "https://prometheus-community.github.io/helm-charts"
  chart            = "kube-prometheus-stack"
  version          = var.chart_version
  namespace        = var.namespace
  create_namespace = true
  timeout          = 600

  values = [yamlencode({
    # FinOps:alertas por mail/Slack en local
    alertmanager = { enabled = false }

    kubeEtcd              = { enabled = false }
    kubeScheduler         = { enabled = false }
    kubeControllerManager = { enabled = false }
    kubeProxy             = { enabled = false }

    prometheus = {
      prometheusSpec = {
        serviceMonitorSelectorNilUsesHelmValues = false
        podMonitorSelectorNilUsesHelmValues     = false
        ruleSelectorNilUsesHelmValues           = false

        # FinOps: guardar solo 2 días de datos
        retention = "2d"

        resources = {
          requests = { cpu = "100m", memory = "400Mi" }
          limits   = { memory = "1Gi" }
        }
      }

      ingress = {
        enabled          = true
        ingressClassName = "traefik"
        hosts            = ["prometheus.localhost"]
        paths            = ["/"]
        pathType         = "Prefix"
      }
    }

    grafana = {
      adminPassword = var.grafana_admin_password

      ingress = {
        enabled          = true
        ingressClassName = "traefik"
        hosts            = ["grafana.localhost"]
        path             = "/"
        pathType         = "Prefix"
      }

      # Grafana carga dashboards desde ConfigMaps con esta etiqueta
      sidecar = {
        dashboards = {
          enabled         = true
          label           = "grafana_dashboard"
          labelValue      = "1"
          searchNamespace = "ALL"
        }
      }

      resources = {
        requests = { cpu = "50m", memory = "128Mi" }
        limits   = { memory = "512Mi" }
      }
    }
  })]
}