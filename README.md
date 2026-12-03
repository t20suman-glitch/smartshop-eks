# SmartShop

SmartShop is a small microservices application for practicing application development
and deploying services to EKS. The frontend calls the APIs through one same-origin
`/api` path; Nginx routes those requests to the user, product, and order services.

## Run locally with Docker Compose

1. Copy `.env.example` to `.env` and set unique values for `POSTGRES_PASSWORD` and
   `JWT_SECRET_KEY`.
2. From this directory, run `docker compose up --build`.
3. Open `http://localhost:8080`. Compose waits for Postgres and each API's readiness
   check before starting its dependents.

The APIs are also published on localhost ports `3001` (users), `3002` (products),
and `3003` (orders) for development. The browser should use the frontend's `/api`
proxy rather than calling those ports directly.

For frontend hot reload, run only the backend services with
`docker compose up --build postgres user-api product-api order-api`, then run
`npm ci` and `npm run dev` from `frontend/`. Vite proxies `/api` to the published
localhost API ports.

## Application flow

- Register at `/register`, then sign in at `/login`.
- On first startup, the Product API adds four sample products if the catalog is
  empty. They appear on the home and products pages and can be ordered.
- To add another product, use the Product API. For example, with PowerShell:

  ```powershell
  Invoke-RestMethod -Method Post `
    -Uri http://localhost:3002/products `
    -ContentType "application/json" `
    -Body '{"name":"Demo headphones","price":49.99,"stock":10}'
  ```

- Browse products, add them to the cart, and place an order. The order service
  validates the product by calling `PRODUCT_API_URL` before saving the order.
- `/orders` fetches the signed-in user's order history from the Order API.

The APIs expose `/health/live` for liveness and `/health/ready` for readiness.
Readiness checks the service's PostgreSQL connection. User and order tables are
created at service startup for this learning project; for production, replace this
with a migration workflow.

## Service configuration

| Variable | Used by | Purpose |
| --- | --- | --- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | All APIs and Postgres | Database credentials |
| `DB_HOST`, `DB_PORT` | All APIs | PostgreSQL endpoint |
| `JWT_SECRET_KEY` | User and order APIs | Sign and validate access tokens |
| `PRODUCT_API_URL` | Order API | Internal Product API URL |
| `VITE_API_BASE_URL` | Frontend build | API prefix, defaults to `/api` |

In EKS, provide secrets and service endpoints through Kubernetes Secrets and
ConfigMaps. Keep the frontend and API under the same public origin so the browser
can continue using the `/api` proxy without CORS configuration.
