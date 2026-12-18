# Namespace del monitoreo (lo crea Terraform para poder guardar el Secret antes que Helm)
resource "kubernetes_namespace_v1" "monitoreo" {
  metadata {
    name = var.namespace
  }
}

# Contraseña de Grafana en un Secret de Kubernetes.
# Así NO viaja en los "values" de Helm, que Terraform muestra en texto plano en plan/destroy.
resource "kubernetes_secret_v1" "grafana_admin" {
  metadata {
    name      = "grafana-admin"
    namespace = kubernetes_namespace_v1.monitoreo.metadata[0].name
  }

  data = {
    "admin-user"     = "admin"
    "admin-password" = var.grafana_admin_password
  }
}

# Prometheus + Grafana (+ node-exporter y kube-state-metrics) en un solo chart
resource "helm_release" "kube_prometheus_stack" {
  name             = "monitoreo"
  repository       = "https://prometheus-community.github.io/helm-charts"
  chart            = "kube-prometheus-stack"
  version          = var.chart_version
  namespace        = kubernetes_namespace_v1.monitoreo.metadata[0].name
  create_namespace = false
  timeout          = 600

  values = [yamlencode({
    # FinOps: no usamos alertas por mail/Slack en local
    alertmanager = { enabled = false }

    # En kind estos componentes no exponen métricas: solo darían errores
    kubeEtcd              = { enabled = false }
    kubeScheduler         = { enabled = false }
    kubeControllerManager = { enabled = false }
    kubeProxy             = { enabled = false }

    prometheus = {
      prometheusSpec = {
        # Que Prometheus lea TODOS los ServiceMonitor y reglas del cluster
        # (no solo los creados por este chart). Lo necesitamos para el backend.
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
      admin = {
        existingSecret = kubernetes_secret_v1.grafana_admin.metadata[0].name
        userKey        = "admin-user"
        passwordKey    = "admin-password"
      }

      ingress = {
        enabled          = true
        ingressClassName = "traefik"
        hosts            = ["grafana.localhost"]
        path             = "/"
        pathType         = "Prefix"
      }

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