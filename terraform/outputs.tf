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

output "siguiente_paso" {
  description = "Qué hacer después del apply"
  value       = "kind load docker-image kinesiogest-backend:0.1.0 --name ${module.cluster.nombre} && kubectl apply -f k8s/"
}