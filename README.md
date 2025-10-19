# Consul Service Discovery — API Gateway + Dummy Services

This mini-project demonstrates service discovery with Consul using three dummy services (Service A, B, C) and an API Gateway that discovers and routes to them.

It was built to practice and understand:

- How services register with Consul
- How to query Consul for service information
- Implement a basic service discovery mechanism
- Understand service-to-service communication in a microservices architecture

---

Note: In this project, Consul was set up and run using Docker (dev mode with UI). You can also run a local Consul binary instead.

---

## Repository layout

```
api-gateway/
  index.js
  package.json
service-a/
  index.js
  package.json
service-b/
  index.js
  package.json
service-c/
  index.js
  package.json
```

---

## What’s inside

- Service A, B, C
  - Node/Express services exposing a simple endpoint at `/` that returns:
    - service name, timestamp, and a greeting
  - On startup, each service registers itself with the local Consul agent via HTTP API and sets up an HTTP health check.
  - On shutdown (SIGINT), each deregisters from Consul.
- API Gateway
  - Node/Express app exposing `GET /api/:serviceName`
  - Looks up `:serviceName` in Consul (`/v1/catalog/service/:serviceName`), picks the first instance, then proxies a GET to that service and returns the JSON response.

Default ports:

- service-a: 3000
- service-b: 3001
- service-c: 3002
- api-gateway: 4000
- consul agent: 8500 (HTTP), 8600 (DNS)

---

## Prerequisites

- Node.js 18+ and npm
- Consul 1.14+ (or any recent version)
  - macOS: `brew install consul` (or run Consul via Docker; see Setup step 1)
- curl (for quick testing)

Optional:
- Docker Desktop (useful if you run Consul in Docker or want to containerize services; see the note about `host.docker.internal` below)

---

## Environment variables

- Services (A/B/C)
  - `PORT` (optional): override service port
  - `SERVICE_NAME` (optional): override service name (defaults are `service-a`, `service-b`, `service-c`)
- API Gateway
  - `PORT` (optional): gateway port (default `4000`)
  - Consul base URL: the code reads it from `USER_SERVICE_URL` (defaults to `http://localhost:8500`). Example:
    - `USER_SERVICE_URL=http://localhost:8500`

Note: The API Gateway expects Consul’s HTTP API to be reachable at the URL above.

---

## Important note about `host.docker.internal`

The services register with Consul using the address `host.docker.internal` and define an HTTP health check against `http://host.docker.internal:<PORT>/`.

- If you run everything directly on your Mac (no Docker), change the Address and health check host to `localhost` in each service file (`service-*/index.js`) for the most reliable results.
- If you run Consul in Docker and services on your host: keep the health check using `host.docker.internal` so the Consul container can reach your host services, but ensure the service Address that the gateway will call is reachable from the gateway. If the gateway runs on the host, prefer Address=`localhost` and only keep the Check.HTTP with `host.docker.internal`.
- If you run both Consul and the API Gateway in Docker (and services either in Docker or on the host), `host.docker.internal` is typically correct for containers to reach the host. Make sure whatever Address you register is resolvable from the gateway’s runtime environment.

This only affects service registration metadata and health checks. The API Gateway resolves the service address from Consul and then calls the service. If `host.docker.internal` doesn’t resolve from where the gateway runs, calls will fail. Adjust accordingly.

---

## Setup

1) Start Consul in dev mode with UI

Option A — Docker (used in this project):

```bash
docker run --name consul-dev \
  -p 8500:8500 \
  -p 8600:8600/udp \
  hashicorp/consul:latest \
  agent -dev -ui -client 0.0.0.0
```

Option B — Local binary:

```bash
consul agent -dev -ui
```

- UI: http://localhost:8500/ui
- HTTP API: http://localhost:8500

2) Install dependencies (run once per package)

```
(cd service-a && npm install)
(cd service-b && npm install)
(cd service-c && npm install)
(cd api-gateway && npm install)
```

3) Run the services

In separate terminals:

```
node service-a/index.js
node service-b/index.js
node service-c/index.js
```

4) Run the API Gateway

```
node api-gateway/index.js
```

You should see logs indicating that each service registered with Consul and the gateway is listening.

---

## Try it

- Call Service A directly:

```
curl http://localhost:3000/
```

- Call Service B directly:

```
curl http://localhost:3001/
```

- Call Service C directly:

```
curl http://localhost:3002/
```

- Route through the API Gateway using service discovery:

```
# service-a via gateway
curl http://localhost:4000/api/service-a

# service-b via gateway
curl http://localhost:4000/api/service-b

# service-c via gateway
curl http://localhost:4000/api/service-c
```

Example JSON response:

```
{
  "service": "service-a",
  "timestamp": "2025-10-19T12:34:56.789Z",
  "message": "Hello from service-a"
}
```

---

## Verify in Consul

- UI:
  - Open http://localhost:8500/ui and check Services → you should see `service-a`, `service-b`, and `service-c`.
- HTTP API:

```
# List all services
curl http://localhost:8500/v1/catalog/services | jq .

# Get all instances of service-a
curl http://localhost:8500/v1/catalog/service/service-a | jq .
```

- DNS (optional):

```
# Requires Consul DNS enabled on 127.0.0.1:8600
# Example A record lookup
# dig @127.0.0.1 -p 8600 service-a.service.consul A
```

---

## How it works

- Services register via Consul Agent HTTP API (`PUT /v1/agent/service/register`), providing:
  - Name, ID, Address, Port
  - An HTTP health check pointing to their `/` endpoint
- On shutdown, services call `PUT /v1/agent/service/deregister/:id` to clean up.
- The API Gateway calls `GET /v1/catalog/service/:serviceName` to fetch instances, selects the first result, constructs the URL `http://<Address>:<ServicePort>`, calls it, and returns the payload.

Notes:
- The gateway currently doesn’t filter by health status or load-balance across multiple instances—it just picks the first from the catalog.
- You can switch to the Health API for healthy instances only: `/v1/health/service/<name>?passing=true`.

---

## Troubleshooting

- Consul not running
  - Symptoms: 500 errors from the gateway when calling `/api/:serviceName`, timeouts on Consul API requests.
  - Fix: Start Consul (`consul agent -dev -ui`). Ensure it’s reachable at `http://localhost:8500` or update `USER_SERVICE_URL` in the gateway.

- `host.docker.internal` can’t be resolved
  - If you’re running everything locally (no Docker), change the services’ registration address and check URL from `host.docker.internal` to `localhost`.

- Port already in use
  - Change `PORT` env var for the service or gateway.

- Gateway uses the wrong Consul URL
  - Set `USER_SERVICE_URL` to your Consul base URL before starting the gateway.

---

## Next steps (ideas for improvement)

- Use Consul Health API and only choose passing instances
- Implement simple load balancing (round-robin) across instances
- Make service Address configurable via env (e.g., `SERVICE_HOST`)
- Add Dockerfiles and/or docker-compose for one-command spin-up
- Replace magic strings with config, add start scripts, and basic tests

---

## License

MIT (for learning purposes)
