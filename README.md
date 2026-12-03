# SmartShop: EKS, GitOps, and Observability Learning Lab

This repository is a small online shop for learning how application services are
built, connected, deployed, observed, and upgraded. It is a learning environment,
not a production-ready reference architecture.

## 1. Start with the application

### Services and ports

| Service | Responsibility | Container port | Kubernetes resource |
| --- | --- | ---: | --- |
| `frontend` | React UI, served by Nginx; proxies `/api` requests | 8080 | Deployment + ClusterIP Service |
| `user-api` | Registration, login, JWT issue/profile | 3001 | Deployment + ClusterIP Service |
| `product-api` | Product catalog | 3002 | Deployment + ClusterIP Service |
| `order-api` | Orders; calls Product API to validate products | 3003 | Deployment + ClusterIP Service |
| `postgres` | Shared application database | 5432 | StatefulSet + PVC, or managed RDS |

```mermaid
flowchart LR
    Browser["Browser"]
    Front["Frontend Pod<br/>React static files + Nginx :8080"]
    User["User API Pods :3001"]
    Product["Product API Pods :3002"]
    Order["Order API Pods :3003"]
    DB[("PostgreSQL")]

    Browser -->|"HTTPS /"| Front
    Browser -->|"HTTPS /api/*"| Front
    Front -->|"/api/users, /api/login"| User
    Front -->|"/api/products"| Product
    Front -->|"/api/orders"| Order
    Order -->|"PRODUCT_API_URL"| Product
    User --> DB
    Product --> DB
    Order --> DB
```

In the diagram, the frontend Nginx is a reverse proxy inside the frontend
container. A Kubernetes **Ingress** is a separate cluster resource and needs an
Ingress controller, such as the AWS Load Balancer Controller. A Compose service
is also different from a Kubernetes Service: Compose starts containers, while a
Kubernetes Service gives a changing set of Pods a stable network address.

### What the Dockerfiles do

- [`frontend/Dockerfile`](frontend/Dockerfile) has two stages: Node builds the
  React app, then unprivileged Nginx serves the static build on port 8080.
- [`user-api/Dockerfile`](user-api/Dockerfile),
  [`product-api/Dockerfile`](product-api/Dockerfile), and
  [`order-api/Dockerfile`](order-api/Dockerfile) install Python packages in a
  builder stage, then run Uvicorn in a smaller Python image as a non-root user.
- A Dockerfile builds one image. [`docker-compose.yml`](docker-compose.yml)
  runs the images together for local development. In EKS, Deployments run the
  images and Kubernetes Services provide in-cluster networking.

### Run locally

1. Copy `.env.example` to `.env`; replace the example database password and JWT
   key with local values. Never commit `.env` or real secrets.
2. From the repository root, run `docker compose up --build`.
3. Open `http://localhost:8080`. On an empty catalog the Product API adds four
   sample products. The browser uses the frontend `/api` proxy; API ports are
   published on localhost for development.
4. Register, log in, add products to the cart, place an order, and view `/orders`.

For frontend hot reload, run
`docker compose up --build postgres user-api product-api order-api`, then run
`npm ci` and `npm run dev` inside `frontend/`. Vite proxies `/api` to the local
API ports.

## 2. Target EKS architecture

This is the recommended learning target. Keep the public entry point small:
the ALB sends browser traffic to the frontend, and frontend Nginx routes `/api`
to private API Services.

```mermaid
flowchart TB
    User["Shopper / Browser"]
    DNS["DNS + TLS certificate"]
    ALB["AWS Load Balancer Controller<br/>Ingress -> ALB"]

    subgraph EKS["EKS cluster"]
        FrontSvc["frontend ClusterIP Service"]
        FrontPods["Frontend Deployment<br/>Nginx :8080"]
        UserSvc["user-api Service"]
        ProductSvc["product-api Service"]
        OrderSvc["order-api Service"]
        UserPods["user-api Deployment"]
        ProductPods["product-api Deployment"]
        OrderPods["order-api Deployment"]
        PgSvc["postgres Service"]
        Pg["PostgreSQL StatefulSet"]
        PVC[("EBS-backed PVC")]
        Vault["HashiCorp Vault integration"]

        FrontSvc --> FrontPods
        FrontPods --> UserSvc
        FrontPods --> ProductSvc
        FrontPods --> OrderSvc
        OrderSvc --> ProductSvc
        UserSvc --> UserPods
        ProductSvc --> ProductPods
        OrderSvc --> OrderPods
        UserPods --> PgSvc
        ProductPods --> PgSvc
        OrderPods --> PgSvc
        PgSvc --> Pg
        Pg --> PVC
        Vault -. "injects app secrets" .-> UserPods
        Vault -. "injects app secrets" .-> OrderPods
        Vault -. "injects app secrets" .-> Pg
    end

    User --> DNS --> ALB --> FrontSvc
```

For production, consider managed PostgreSQL such as RDS instead of running
PostgreSQL in the cluster. If you run it in-cluster for this lab, use a
StatefulSet and PVC. An EBS volume is Availability-Zone-bound; configure
scheduling, backups, and recovery accordingly.

## 3. Observability target

The three signals answer different questions:

- **Metrics / Prometheus:** How many requests? How much latency? Are errors or
  resource usage increasing?
- **Logs / ELK:** What did a service report while handling an event?
- **Traces / OpenTelemetry + Jaeger:** Which services handled one request, and
  where did time or failure occur?

```mermaid
flowchart LR
    Browser["Browser OTel SDK"]
    APIs["User / Product / Order APIs<br/>OTel SDKs"]
    Edge["HTTPS same-origin<br/>/otel/v1/traces"]
    Collector["OpenTelemetry Collector<br/>OTLP HTTP :4318 / gRPC :4317"]
    Jaeger["Jaeger<br/>trace search and UI"]

    Apps["API /metrics endpoints"]
    Prom["Prometheus"]
    Grafana["Grafana<br/>dashboards and alerts"]
    Nodes["EKS / node metrics"]

    Stdout["JSON logs to stdout<br/>trace_id + span_id"]
    Agent["Fluent Bit DaemonSet"]
    Logstash["Logstash (optional)"]
    ES[("Elasticsearch")]
    Kibana["Kibana"]

    Browser -->|"OTLP HTTP; same origin"| Edge --> Collector
    APIs -->|"OTLP gRPC, in-cluster"| Collector --> Jaeger
    Apps -->|"Prometheus scrape"| Prom --> Grafana
    Nodes --> Prom
    APIs --> Stdout --> Agent --> ES --> Kibana
    Agent --> Logstash --> ES
    Kibana -. "open trace by trace_id" .-> Jaeger
```

For one checkout request, the trace should show the service-to-service hop:

```mermaid
sequenceDiagram
    participant B as Browser OTel SDK
    participant N as Frontend Nginx
    participant G as HTTPS OTel gateway route
    participant O as Order API
    participant P as Product API
    participant C as OTel Collector
    participant J as Jaeger

    B->>N: POST /api/orders + traceparent
    N->>O: POST /orders + traceparent
    O->>P: GET /products/{id} + traceparent
    P-->>O: Product and stock response
    O-->>N: Created order response
    N-->>B: HTTP response
    B->>G: POST /otel/v1/traces (OTLP/HTTP)
    G->>C: Forward browser spans
    O-->>C: Export API spans using OTLP
    P-->>C: Export API spans using OTLP
    C-->>J: Export trace
```

The browser SDK instruments XHR, FastAPI instrumentation creates server spans,
and Python `requests` instrumentation creates the Order-to-Product client span.
PostgreSQL query spans are not currently instrumented.

### What observability exists in the code today

| Capability | Current state | Work still needed |
| --- | --- | --- |
| API logs | Python APIs emit JSON to stdout and add `service`, `trace_id`, and `span_id` fields | Deploy a log collector and ELK storage |
| API traces | FastAPI and outbound Python `requests` are instrumented; traces export when `OTEL_EXPORTER_OTLP_ENDPOINT` is set | Deploy/configure an OpenTelemetry Collector and Jaeger |
| Browser traces | Browser SDK is initialized only when `VITE_OTEL_EXPORT_URL` is set; it instruments page load and XHR | Pass the URL at frontend build time and provide a safe HTTPS collector route |
| Metrics | No application Prometheus `/metrics` endpoint is configured yet | Add API metrics instrumentation and configure Prometheus scraping |
| Dashboards | None configured | Add Grafana dashboards and useful alerts |

The API exporter uses OTLP gRPC. In EKS, its endpoint should be the internal
Collector Service, for example
`http://otel-collector.observability.svc.cluster.local:4317`. Do not expose
ports 4317/4318 directly to the public internet.

The browser cannot resolve an internal Kubernetes Service name. Route browser
OTLP/HTTP through an HTTPS same-origin path such as `/otel/v1/traces` to a
Collector gateway, or disable browser export until that route is ready. Configure
CORS and trace-context propagation if the browser and collector use different
origins. The frontend Dockerfile currently passes the API base URL but not
`VITE_OTEL_EXPORT_URL`; wire that variable into the frontend build before
expecting browser traces in EKS.

For ELK, Fluent Bit runs as a DaemonSet to collect container stdout/stderr. It
can send directly to Elasticsearch, or send to Logstash if you want to learn
Logstash parsing and routing. The JSON logs already include trace IDs so a
log search can lead to the corresponding trace. Browser `console` messages are
not automatically part of this backend log pipeline.

## 4. EKS deployment and learning plan

Follow these stages in order. At each stage, verify the app before adding the
next system.

### Stage 1 — Build and publish images

1. Build each image from the repository root, respecting each Dockerfile's build
   context. Tag images with a Git commit SHA or release version; avoid `latest`.
2. Push the images to Amazon ECR.
3. Verify that EKS nodes can pull them using the cluster's AWS identity.
4. Keep application source and Kubernetes deployment configuration in Git.

**Learn:** image layers, multi-stage builds, ECR repositories, image tags, and
why build-time values (such as Vite variables) differ from runtime environment
variables.

### Stage 2 — Create the cluster foundation

1. Create a small EKS cluster and managed node group for the lab.
2. Create a namespace such as `smartshop`.
3. Install/check compatible EKS add-ons: VPC CNI, CoreDNS, kube-proxy, and the
   EBS CSI driver if using PVCs.
4. Install the AWS Load Balancer Controller for ALB-backed Ingress.
5. Keep system/operations tools in a separate namespace such as `observability`.

**Learn:** control plane vs data plane, Pods, nodes, namespaces, IAM, add-ons,
and Kubernetes networking.

### Stage 3 — Configure persistent PostgreSQL

Choose one path:

- **Learning in-cluster:** StatefulSet + headless/ClusterIP Service + PVC +
  StorageClass backed by EBS.
- **Production-shaped:** RDS PostgreSQL; configure private network connectivity
  and security groups.

Use persistent storage for database files, not a container writable layer.
Configure database backups and test recovery; a PVC alone is not a backup.
The application currently creates tables at startup for this learning project.
Before production, use a controlled migration job (for example Alembic) and
backward-compatible schema changes.

### Stage 4 — Add ConfigMaps and Vault-managed secrets

Put non-secret values in a ConfigMap:

```text
POSTGRES_DB=smartshop
DB_HOST=<postgres Service DNS or RDS endpoint>
DB_PORT=5432
PRODUCT_API_URL=http://product-api:3002
OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector.observability.svc.cluster.local:4317
```

Store `POSTGRES_PASSWORD` and `JWT_SECRET_KEY` in HashiCorp Vault, not a
ConfigMap, Git, or an image. The User and Order APIs must use the same JWT key.

Recommended learning sequence:

1. Learn Vault policies and Kubernetes authentication with a dedicated
   Kubernetes ServiceAccount for each workload.
2. Use the HashiCorp Vault Secrets Operator to sync selected Vault values into a
   Kubernetes Secret, then map only required keys into each Deployment. This
   works with the APIs' current environment-variable configuration.
3. Observe that this approach also stores a copy in the Kubernetes API; secure
   it with least-privilege RBAC and EKS secret encryption.
4. As a follow-up, change the apps to read mounted Vault Agent files directly
   and remove the synchronized Kubernetes Secret.

Never use Vault dev mode or a long-lived root token as the EKS integration.

### Stage 5 — Deploy application workloads

For each stateless service, create:

1. A Deployment using its ECR image and runtime ConfigMap/secret references.
2. A ClusterIP Service selecting the Deployment Pods.
3. CPU/memory requests and limits.
4. Readiness and liveness probes. Use `/health/ready` and `/health/live` for
   APIs; frontend Nginx has `/health`.

Use Kubernetes Service DNS for internal calls. For example, the Order API's
`PRODUCT_API_URL` should use `http://product-api:3002` when both Services are in
the same namespace. The browser continues to call `/api`; it should not call
Pod IPs or internal service DNS directly.

Verify service health and the complete user journey before adding Ingress.

### Stage 6 — Publish the app with Ingress

Create an Ingress using the AWS Load Balancer Controller:

1. Route `/` to the frontend ClusterIP Service on port 8080.
2. Terminate TLS at the ALB with an ACM certificate and use a DNS name.
3. Configure ALB health checks to reach the frontend `/health` endpoint.
4. Keep API Services private; frontend Nginx forwards `/api` paths inside the
   cluster.

Later, experiment with routing API paths directly from ALB to API Services.
That requires carefully handling the `/api` prefix so the API receives the
paths it serves (`/users`, `/products`, `/orders`).

### Stage 7 — Add OpenTelemetry and Jaeger

1. Deploy an OpenTelemetry Collector as a Deployment/Service in the
   `observability` namespace.
2. Configure OTLP receivers: gRPC on 4317 for APIs and HTTP on 4318 for browser
   export.
3. Configure a Collector exporter to Jaeger and deploy Jaeger. Use
   Jaeger all-in-one only for a small lab; plan persistent/scalable storage for
   longer retention.
4. Set `OTEL_EXPORTER_OTLP_ENDPOINT` on API Deployments to the internal
   Collector gRPC Service.
5. Add a same-origin HTTPS route for browser OTLP/HTTP, then pass
   `VITE_OTEL_EXPORT_URL` into the frontend build. Do not expose an unauthenticated
   telemetry receiver publicly.
6. Generate a request: browser → frontend → API → Order API → Product API.
   Search Jaeger for one trace and inspect the server/client spans.

**Learn:** spans, trace IDs, context propagation, OTLP, sampling, Collector
receivers/processors/exporters, and why the Collector decouples apps from
backends.

### Stage 8 — Add Prometheus and Grafana

1. Install `kube-prometheus-stack` with Helm for Prometheus, Grafana,
   kube-state-metrics, and node-exporter.
2. Add HTTP request count, latency, and error metrics to each FastAPI service;
   expose a private `/metrics` endpoint.
3. Add ServiceMonitor/PodMonitor resources (or scrape annotations) and verify
   Prometheus discovers all API targets.
4. Create Grafana dashboards for request rate, error rate, latency, Pod health,
   CPU/memory, and database availability.
5. Configure a few actionable alerts and test them.

The application does not currently expose `/metrics`. Add instrumentation
(such as a FastAPI Prometheus instrumentator) before expecting Prometheus to
show application request metrics. Keep metric labels low-cardinality: do not
label metrics with user IDs, order IDs, or arbitrary product names.

### Stage 9 — Centralize logs with ELK

1. Run Fluent Bit as a DaemonSet to collect container stdout/stderr from every
   node.
2. Parse the APIs' JSON logs and preserve `service`, `trace_id`, and `span_id`.
3. Send logs to Elasticsearch directly, or through Logstash if practicing
   transforms and routing.
4. Use Kibana to search by service, severity, and trace ID.
5. Set retention and disk limits. Use persistent storage for Elasticsearch in
   the lab; do not assume Pod-local files survive replacement.

Elasticsearch can consume significant memory and storage. Start with a small
learning configuration and monitor resource use; do not treat a single-node
lab deployment as highly available.

### Stage 10 — Practice rollouts, PDBs, and node upgrades

For API Deployments, start with two replicas if cluster capacity allows. Use
readiness probes and a rolling strategy such as:

```yaml
strategy:
  type: RollingUpdate
  rollingUpdate:
    maxUnavailable: 0
    maxSurge: 1
```

Watch the rollout and verify requests still work. Keep database changes
backward-compatible while old and new Pods overlap.

Add a PodDisruptionBudget (PDB), for example `minAvailable: 1` for a two-replica
API. A PDB helps with voluntary disruptions such as node drains. It does not
replace Deployment rolling-update settings and cannot prevent involuntary
failures.

For a worker-node upgrade:

1. Check Kubernetes, EKS add-on, and node AMI compatibility.
2. Upgrade the EKS control plane one supported minor version at a time.
3. Upgrade compatible add-ons.
4. Add or upgrade a node group with enough spare capacity.
5. Cordon and drain old nodes gradually; watch PDBs and Pod readiness.
6. Verify workloads and storage attachment, then remove old nodes.

Remember that EBS volumes are AZ-bound and stateful Pods may not move freely
between zones. Test database maintenance and backup/restore separately from
stateless API upgrades.

### Stage 11 — Manage deployments with Argo CD

1. Put Kubernetes manifests or a Helm chart in a Git repository.
2. Install Argo CD and register the repository.
3. Create an Argo CD Application for the `smartshop` namespace.
4. Start with manual sync and inspect the diff.
5. After verification, enable automated sync. Add pruning/self-heal deliberately
   and understand what deleting a manifest will do.
6. Keep secret values out of Git; use the Vault integration from Stage 4.

**Learn:** desired state, reconciliation, drift detection, sync waves, and
Git-based rollback.

### Stage 12 — Add Jenkins CI and connect it to Argo CD

Use Jenkins for CI and Argo CD for CD:

```mermaid
flowchart LR
    Dev["Developer push"]
    Jenkins["Jenkins pipeline<br/>test / lint / build / scan"]
    ECR["Amazon ECR<br/>immutable image tag"]
    GitOps["GitOps repository<br/>image tag updated"]
    Argo["Argo CD<br/>reconcile desired state"]
    EKS["EKS workloads"]

    Dev --> Jenkins --> ECR
    Jenkins -->|"commit new image tag"| GitOps
    GitOps --> Argo --> EKS
```

Pipeline stages:

1. Checkout source and run frontend lint/build and API checks.
2. Build images tagged with the commit SHA.
3. Scan images and fail on your selected policy.
4. Push approved images to ECR using an AWS workload identity—not long-lived
   access keys stored in Jenkins.
5. Update the image tag in the GitOps repository.
6. Let Argo CD deploy it and report rollout health.

Run Jenkins with restricted access, TLS, backups, and a minimal plugin set.
Use ephemeral agents where possible. Avoid having Jenkins and Argo CD both
apply the same application manifests.

## 5. Signals and useful first checks

| Question | Tool |
| --- | --- |
| Is the service reachable and ready? | Kubernetes probes and `kubectl get pods,svc,ingress` |
| Are requests slow or failing? | Prometheus and Grafana |
| What did the API log for this request? | Kibana, search by `trace_id` |
| Which service/span caused the delay? | Jaeger, search by trace ID |
| Did a rollout complete? | `kubectl rollout status deployment/<name>` and Argo CD |
| Did a node drain respect availability? | Node conditions, Pod events, and PDB status |

## 6. Configuration and safety notes

| Setting | Purpose |
| --- | --- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | PostgreSQL credentials/database |
| `DB_HOST`, `DB_PORT` | PostgreSQL endpoint |
| `JWT_SECRET_KEY` | Shared signing/verification key for User and Order APIs |
| `PRODUCT_API_URL` | Internal Product API endpoint used by Order API |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | Internal Collector OTLP gRPC endpoint for API traces |
| `VITE_API_BASE_URL` | Frontend API prefix, normally `/api` |
| `VITE_OTEL_EXPORT_URL` | Browser OTLP/HTTP endpoint, supplied at frontend build time |

ConfigMaps are for non-secret configuration. Use Vault for credentials and
signing keys. Do not bake environment-specific secrets into container images.
Use separate persistent volumes and retention plans for PostgreSQL, Prometheus,
and Elasticsearch.

## 7. Recommended learning order at a glance

```text
Docker / Compose
      ↓
ECR images → EKS namespace + ConfigMaps
      ↓
PostgreSQL persistence + Vault secrets
      ↓
Deployments + ClusterIP Services + probes
      ↓
ALB Ingress + TLS
      ↓
OpenTelemetry + Jaeger → Prometheus + Grafana → Fluent Bit + ELK
      ↓
Rolling updates + PDBs + node upgrades
      ↓
Argo CD GitOps
      ↓
Jenkins CI → ECR → GitOps commit → Argo CD rollout
```
