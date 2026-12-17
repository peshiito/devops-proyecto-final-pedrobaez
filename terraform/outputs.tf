output "cluster" {
  description = "Nombre del cluster creado"
  value       = module.cluster.nombre
}

output "namespace" {
  description = "Namespace donde se despliega KinesioGest"
  value       = module.app_base.namespace
}

output "url_app" {
  description = "Dirección de la API una vez desplegada"
  value       = "http://kinesiogest.localhost"
}

output "url_grafana" {
  description = "Grafana (usuario admin)"
  value       = var.habilitar_monitoreo ? "http://grafana.localhost" : "monitoreo deshabilitado"
}

output "url_prometheus" {
  description = "Prometheus"
  value       = var.habilitar_monitoreo ? "http://prometheus.localhost" : "monitoreo deshabilitado"
}

output "siguiente_paso" {
  description = "Qué hacer después del apply"
  value       = "kind load docker-image kinesiogest-backend:0.3.0 --name ${module.cluster.nombre} && kubectl apply -f k8s/ && kubectl apply -f k8s/monitoreo/"
}