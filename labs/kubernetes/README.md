# Laboratório de Kubernetes

Roteiro para rodar a imagem da API num cluster local e praticar o diagnóstico de falhas. É só para estudo: a produção continua no Render ([ADR-0014](../../docs/adr/0014-fora-do-escopo-graphql-bff-k8s-microsservicos.md)).

| Arquivo         | Objetos                         |
| --------------- | ------------------------------- |
| `postgres.yaml` | Deployment e Service do banco   |
| `api.yaml`      | ConfigMap, Deployment e Service |

## Pré-requisitos

Docker, `kubectl` e [kind](https://kind.sigs.k8s.io/docs/user/quick-start/#installation). No Windows: `winget install Kubernetes.kind`. Rode os comandos em Bash (Git Bash serve), na raiz do repositório.

## 1. Subir

```bash
kind create cluster --name estoque-lab
docker build -f apps/api/Dockerfile -t estoque-api:lab .
kind load docker-image estoque-api:lab --name estoque-lab

kubectl create namespace estoque-lab
kubectl config set-context --current --namespace=estoque-lab

# Segredos descartáveis, gerados na hora.
PASSWORD=$(openssl rand -hex 16)
kubectl create secret generic lab-secrets \
  --from-literal=POSTGRES_PASSWORD="$PASSWORD" \
  --from-literal=DATABASE_URL="postgresql://postgres:$PASSWORD@postgres:5432/estoque" \
  --from-literal=JWT_SECRET="$(openssl rand -hex 32)"

kubectl apply -f labs/kubernetes/postgres.yaml
kubectl rollout status deployment/postgres
kubectl apply -f labs/kubernetes/api.yaml
kubectl rollout status deployment/api
```

O banco sobe primeiro porque a API aplica as migrations antes de abrir a porta.

## 2. Explorar

```bash
kubectl get pods,services,configmaps,secrets
kubectl get endpointslices
kubectl logs deployment/api

# Chama o Service pelo nome, de dentro do cluster.
kubectl exec deployment/api -- node -e "fetch('http://api/health').then(r => r.text()).then(console.log)"

# Apague o pod: o Deployment cria outro.
kubectl delete pod -l app=api
kubectl get pods -w   # Ctrl+C para sair
```

Para acessar do computador, rode `kubectl port-forward service/api 8080:80` e abra `http://localhost:8080/api/docs`.

As três probes usam `/health`:

- **startup** espera as migrations;
- **readiness** decide se o pod recebe tráfego;
- **liveness** reinicia um container travado.

## 3. CrashLoopBackOff

O container inicia e morre repetidamente, e o Kubernetes espera cada vez mais entre as tentativas.

```bash
kubectl set env deployment/api PORT=abc
kubectl get pods -l app=api
```

Diagnostique o pod com falha:

```bash
kubectl describe pod <pod>            # código de saída e eventos
kubectl logs <pod> --previous         # logs da execução que morreu
```

Os logs mostram `Configuração inválida: PORT`. O pod antigo continua atendendo, porque o novo nunca ficou pronto. Corrija:

```bash
kubectl set env deployment/api PORT-
kubectl rollout status deployment/api
```

## 4. ImagePullBackOff

O Kubernetes não consegue baixar a imagem. Primeiro aparece `ErrImagePull`.

```bash
kubectl set image deployment/api api=estoque-api:inexistente
kubectl get pods -l app=api
kubectl describe pod <pod>            # veja a seção Events
```

Aqui não há logs, pois o container nem iniciou. As causas comuns são nome ou tag errados e falta de credencial do registro. Corrija:

```bash
kubectl apply -f labs/kubernetes/api.yaml
kubectl rollout status deployment/api
```

## 5. Limpar

```bash
kind delete cluster --name estoque-lab
docker image rm estoque-api:lab
```
