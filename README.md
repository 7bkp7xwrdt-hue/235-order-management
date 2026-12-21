
# 235 Order Management API

## Project Overview

235 Order Management API is a RESTful backend application designed to manage clothing manufacturing orders for Factory 235.

The system supports order creation, retrieval, status updates, and deletion. It includes API key authentication, database integration, structured JSON logging, automated tests, Docker containerization, automated CI/CD, and performance monitoring with alerts.

- Live API: https://two35-order-management.onrender.com
- Health check: https://two35-order-management.onrender.com/health

Developer: Youssouf Abderahman (20222022511), Software Engineering, ESOF401 Software Deployment and Maintenance.

## Technologies Used

- Node.js 22 and Express.js
- MongoDB Atlas and Mongoose
- Pino and pino-http (structured JSON logging)
- Jest and Supertest (automated tests)
- Docker and Docker Compose
- GitHub Actions
- Render
- Prometheus and Grafana
- Grafana Loki and Grafana Alloy (log collection, bonus tool)

## Main Features

- RESTful API with full CRUD operations
- API key authentication
- MongoDB data validation (minimum order quantity of 100 pieces, allowed status values)
- Health check endpoint
- Structured JSON logs with secrets and personal data removed
- Automated tests against a separate test database
- Docker image and a Docker Compose stack (API, MongoDB, Prometheus, Grafana)
- Continuous integration and automatic deployment
- Prometheus metrics, Grafana dashboard and e-mail alerts
- Central log search in Grafana with Loki ("235 Logs" dashboard)

## Project Structure

    235-order-management/
    ├── .github/workflows/ci.yml      CI pipeline
    ├── controllers/orderController.js CRUD logic and validation
    ├── models/Order.js               Mongoose schema
    ├── routes/orderRoutes.js         Routes and API key middleware
    ├── tests/                        Jest + Supertest tests
    ├── scripts/generate-traffic.sh   Normal + error traffic for the local API
    ├── grafana/                      Exported Grafana data sources, dashboards, alert rule, contact point
    ├── loki/config.yaml              Loki (log storage) configuration
    ├── alloy/config.alloy            Grafana Alloy (log shipper) configuration
    ├── app.js                        Express app, metrics, HTTP logging
    ├── server.js                     Starts the app and connects to MongoDB
    ├── logger.js                     Pino JSON logger with redaction
    ├── Dockerfile
    ├── docker-compose.yml
    ├── docker-compose.grafana.yml    Optional: load ./grafana into a fresh Grafana
    ├── prometheus.yml
    ├── .env.example                  Template for local settings (no secrets)
    ├── .dockerignore / .gitignore
    └── package.json

## API Endpoints

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | /health | Check server health | Public |
| GET | /api/orders | Retrieve all orders (newest first) | API key |
| GET | /api/orders/:id | Retrieve one order | API key |
| POST | /api/orders | Create a new order | API key |
| PUT | /api/orders/:id | Update order status | API key |
| DELETE | /api/orders/:id | Delete an order | API key |
| GET | /metrics | Prometheus metrics | API key |

Valid statuses: Pending, Sample, Production, Shipping, Delivered, Cancelled. New orders always start as Pending. The minimum quantity is 100.

## Authentication

Protected endpoints require an API key in this HTTP header:

    x-api-key: YOUR_API_KEY

A missing or wrong key returns `401 Unauthorized`. Never commit real keys: `.env` and `api_key.txt` are listed in `.gitignore` and `.dockerignore`.

## Run Locally (Node.js)

    git clone https://github.com/7bkp7xwrdt-hue/235-order-management.git
    cd 235-order-management
    npm install
    cp .env.example .env      # then fill in MONGO_URI and API_KEY
    npm start                 # or: npm run dev

## Automated Tests

The tests use Jest and Supertest and cover every CRUD operation, API key authentication, the 100-piece minimum, invalid data and invalid statuses, the metrics endpoint and the JSON logging (including that keys and personal data are not logged).

They never touch production data:

- Without `MONGO_URI_TEST`, a temporary in-memory MongoDB 7.0 is started (mongodb-memory-server, version pinned in `package.json`, same major version as CI and Docker Compose).
- With `MONGO_URI_TEST`, that server is used, but the database is always `235-order-management-test`. The tests refuse to run on any database whose name does not end in `-test`.

Run them:

    npm test
    npm run test:coverage     # with a coverage report

Or against a throw-away MongoDB 7 container:

    docker run -d --rm --name mongo-test -p 127.0.0.1:27018:27017 mongo:7
    MONGO_URI_TEST=mongodb://127.0.0.1:27018 npm test
    docker stop mongo-test

## Structured Logging

Logs are written as one JSON object per line (Pino). Each HTTP request is logged with method, path, status code and `responseTimeMs`; 4xx responses are logged as `warn` and 5xx as `error`. Order events (`order_created`, `order_updated`, `order_deleted`) log only the order id. Headers, request bodies and query strings are not logged, and fields such as `x-api-key`, `authorization`, `email`, `customerName` and `password` are redacted. Set the level with `LOG_LEVEL` (default `info`).

Example:

    {"level":"info","time":"...","service":"235-order-management","req":{"method":"GET","url":"/health"},"res":{"statusCode":200},"responseTimeMs":2,"msg":"GET /health 200"}

## Central Logging (Loki + Alloy)

```
API (Pino JSON) -> /var/log/235/app.log (volume api_logs) -> Grafana Alloy -> Loki -> Grafana "235 Logs"
```

- With `LOG_FILE` set (only in Docker Compose) the API writes the same redacted JSON lines to stdout **and** to `/var/log/235/app.log`. Render does not set `LOG_FILE`, so production keeps logging to stdout only.
- Alloy reads that file and adds the labels `service`, `level`, `event` and `status_code`. No order ids, e-mails or keys become labels.
- The "235 Logs" dashboard shows log lines by level (info / warn / error), HTTP 4xx/5xx by status code, rejected API keys (`event="auth_failed"`), and the warning/error and full JSON log streams.
- Useful queries in Grafana Explore (data source `loki`):

        {service="235-api", level=~"warn|error"}
        sum by (status_code) (count_over_time({service="235-api", status_code=~"4..|5.."}[5m]))
        {service="235-api"} | json | req_url="/api/orders"

**Least privilege for log collection.** A common setup mounts `/var/run/docker.sock` into the collector. Even mounted read-only, that socket gives full control of the Docker engine (root-equivalent on the host). This project avoids it: Alloy has **no Docker socket**, no published ports, a read-only root filesystem, all Linux capabilities dropped and `no-new-privileges`; it can only read the `api_logs` volume, mounted read-only. Loki is hardened the same way and listens on 127.0.0.1 only.

The log file has no rotation; at the default level it grows by roughly 1–2 MB per day (mostly health checks). Loki keeps 7 days of logs.

## Docker

Build and run only the API image:

    docker build -t 235-order-management .
    docker run --env-file .env -p 3000:3000 235-order-management

The image runs as the non-root `node` user and has a `HEALTHCHECK` on `/health`.

## Docker Compose (API, MongoDB, Prometheus, Grafana, Loki, Alloy)

1. Put your API key in `api_key.txt` (one line, not committed). It is shared as a Docker secret by the API and Prometheus.
2. Optional: set `GRAFANA_SMTP_USER` and `GRAFANA_SMTP_PASSWORD` in `.env` for e-mail alerts.
3. Start everything:

        docker compose up -d --build
        docker compose ps

| Service | Address | Notes |
|---------|---------|-------|
| API | http://localhost:3000 | Uses the local `mongo` container, not production |
| Prometheus | http://localhost:9090 | Scrapes the Render API and the local API |
| Grafana | http://localhost:3002 | Dashboards "235 Order Management - Monitoring" and "235 Logs" |
| Loki | http://localhost:3100/ready | Log storage (7 days), queried by Grafana |
| Alloy | (no port) | Ships the API log file to Loki |

API, MongoDB, Prometheus and Grafana have health checks; the API waits until MongoDB is healthy. Loki is checked through its `/ready` endpoint. Ports are bound to 127.0.0.1 only.

## Run the Whole Project From Scratch

1. Clone the repository and install dependencies:

        git clone https://github.com/7bkp7xwrdt-hue/235-order-management.git
        cd 235-order-management
        npm install

2. Create your local settings (never committed):

        cp .env.example .env          # fill in GRAFANA_SMTP_USER, GRAFANA_SMTP_PASSWORD, GRAFANA_ALERT_EMAIL
        echo "choose-a-long-random-key" > api_key.txt

3. Run the tests:

        npm test

4. Start API, MongoDB, Prometheus and Grafana, loading the saved Grafana configuration:

        docker compose -f docker-compose.yml -f docker-compose.grafana.yml up -d --build
        docker compose ps             # all four services should be "healthy"

5. Generate traffic and open the dashboards:

        ./scripts/generate-traffic.sh 5
        # Grafana:    http://localhost:3002  (dashboards "235 Order Management - Monitoring" and "235 Logs")
        # Prometheus: http://localhost:9090/targets
        # Loki:       http://localhost:3100/ready

## Grafana Configuration as Code

The Grafana setup used in this project is exported to `grafana/` so it can be restored on a new machine:

| File | Content |
|------|---------|
| `grafana/provisioning/datasources/prometheus.yml` | Prometheus data source (`http://prometheus:9090`, no credentials) |
| `grafana/provisioning/dashboards/dashboards.yml` | Loads dashboards from `grafana/dashboards` |
| `grafana/dashboards/235-order-management-monitoring.json` | 6 panels: API Status, CPU, Memory, HTTP Requests, Response Time, Error Rate |
| `grafana/provisioning/alerting/alert-rules.yml` | "235 API Down Alert": `up{instance="two35-order-management.onrender.com"}` below 1, every 30 s, pending 1 min, severity critical |
| `grafana/provisioning/alerting/contact-points.yml` | "235 Email Alerts" e-mail contact point; the address comes from `GRAFANA_ALERT_EMAIL` |
| `grafana/provisioning/datasources/loki.yml` | Loki data source (`http://loki:3100`) |
| `grafana/provisioning/dashboards/logs.yml` + `grafana/dashboards-logs/235-logs.json` | "235 Logs" dashboard (always loaded, also on an existing Grafana) |

No passwords, keys or e-mail addresses are stored in these files. SMTP credentials stay in `.env` (`GRAFANA_SMTP_USER`, `GRAFANA_SMTP_PASSWORD`).

- **Fresh Grafana:** start with `docker-compose.grafana.yml` as in step 4. The provisioned items are created automatically.
- **Existing Grafana that already has these items:** do not add the override; the normal `docker compose up -d` keeps the current Grafana data in the `grafana_data` volume.

## Generate Traffic

`scripts/generate-traffic.sh` sends successful requests (200/201) and error requests (400 invalid data, 401 missing or wrong key, 404 unknown id) to the **local** API only. It refuses any non-local `BASE_URL`, reads the key from `API_KEY` or `api_key.txt` without printing it, and deletes the test orders it creates.

    ./scripts/generate-traffic.sh          # 5 rounds
    ./scripts/generate-traffic.sh 20       # 20 rounds

## CI/CD Pipeline

GitHub Actions runs on every push and pull request to `main`:

1. Checkout and set up Node.js 22 (`actions/checkout@v6`, `actions/setup-node@v6`, which run on Node 24)
2. `npm ci`
3. JavaScript syntax check
4. `npm test` against a separate MongoDB service container
5. `docker compose config` validation
6. Docker image build

Render automatically deploys new commits from the `main` branch.

    Local Development → GitHub → GitHub Actions (CI) 
                               → Render (deployment)

## Monitoring and Alerts

The API exposes `http_requests_total`, `http_request_duration_seconds` and default Node.js process metrics at `/metrics`. Prometheus scrapes the production API on Render every 15 seconds. The Grafana dashboard shows API status, CPU, memory, requests per second, response time and error rate. The alert rule "235 API Down Alert" fires when `up` for the Render instance is below 1 for one minute and sends e-mail through Gmail SMTP.

## Verification Results (December 2026, local Docker Compose on macOS)

| Check | Result |
|-------|--------|
| Automated tests (`npm test`, separate test database) | 38 / 38 passed (2 suites), locally and in GitHub Actions |
| End-to-end verification script (services, security, logging, Grafana, Prometheus, Render) | 30 / 30 checks passed |
| Services | API, MongoDB, Prometheus, Grafana healthy; Loki ready; Alloy running without restarts |
| Log pipeline security | Alloy runs as non-root uid 473, read-only filesystem, all capabilities dropped, no Docker socket, log volume read-only |
| Logs in Loki | labels `level` (info, warn), `event`, `status_code` (200, 201, 400, 401, 404); no API key, e-mail or customer name found in stored logs |
| "235 Logs" dashboard (after test traffic) | 267 log lines, 59 warnings/errors, 45 HTTP 4xx, 0 HTTP 5xx |
| Prometheus targets | Render API and local API both UP |
| Grafana | existing dashboard, alert rule, contact point and SMTP settings unchanged; Loki data source and "235 Logs" dashboard added |
| Render production | `/health` returns HTTP 200 |
| Secret scan (gitleaks, full history + files to commit) | no leaks found |

## Release and Production Verification (21 December 2026)

The final changes were merged through a reviewed Pull Request, not pushed directly to `main`.

| Step | Result |
|------|--------|
| Commit `10fca2a` on branch `final-improvements` | 31 files; secret scan clean; `.env` and `api_key.txt` not included |
| [Pull Request #1](https://github.com/7bkp7xwrdt-hue/235-order-management/pull/1) | CI [run #8](https://github.com/7bkp7xwrdt-hue/235-order-management/actions/runs/50801549791): success, 38/38 tests, Docker build |
| Merge into `main` (merge commit `ed92636`) | CI [run #9](https://github.com/7bkp7xwrdt-hue/235-order-management/actions/runs/50803006056): success, all steps green |
| Render automatic deploy | `GET /` returns `Running` (version 1.0.0); `GET /health` returns `OK` |

![GitHub Actions run #8: all steps succeeded](docs/evidence/ci-run-8-steps.jpg)
*GitHub Actions run #8 (Pull Request #1): checkout, Node.js setup, dependencies, syntax check, 38 automated tests, Compose validation and Docker build all succeeded in 59 s.*

![Test step: 38 of 38 tests passed](docs/evidence/ci-run-8-tests-38-passed.jpg)
*Test step of run #8: 2 suites and 38 of 38 tests passed against a MongoDB 7.0.50 service container; the API key in the log is shown only as `[REDACTED]`.*

![Grafana 235 Logs dashboard](docs/evidence/grafana-235-logs-dashboard.jpg)
*Grafana "235 Logs" dashboard (local stack, last hour): 271 log lines, 59 warnings/errors, 45 HTTP 4xx (400/401/404) and 0 HTTP 5xx.*

![Render root and health endpoints](docs/evidence/render-root-and-health.png)
*Live API on Render after the merge: `/` reports `Running`, `/health` reports `OK` (uptime 293 s, i.e. restarted with the merged version).*

## Security

- API key authentication on all order routes and on `/metrics`
- Secrets only in environment variables, `.env` and Docker secrets
- `.gitignore` and `.dockerignore` exclude `.env` and `api_key.txt`
- Gitleaks scan of the full Git history: no leaks found
- Logs redact keys and personal data
- Non-root Docker user with read-only app code; HTTPS on Render
- Log collection without the Docker socket (Alloy and Loki: read-only filesystem, no capabilities)

## Developer

Youssouf Abderahman

Software Engineering
