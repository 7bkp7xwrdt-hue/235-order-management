
# 235 Order Management API

## Project Overview

235 Order Management API is a RESTful backend application designed to manage clothing manufacturing orders for Factory 235.

The system supports order creation, retrieval, status updates, and deletion. It includes API key authentication, database integration, Docker containerization, automated CI/CD, and performance monitoring.

## Technologies Used

- Node.js
- Express.js
- MongoDB Atlas
- Mongoose
- Docker
- Docker Compose
- GitHub Actions
- Render
- Prometheus
- Grafana

## Main Features

- RESTful API architecture
- Order management (CRUD operations)
- API key authentication
- MongoDB database integration
- Order status management
- Health check endpoint
- Docker containerization
- Continuous Integration
- Automatic deployment
- Performance monitoring
- HTTP request duration metrics

## Project Structure

    235-order-management/
    ├── .github/workflows/
    ├── controllers/
    │   └── orderController.js
    ├── models/
    │   └── Order.js
    ├── routes/
    │   └── orderRoutes.js
    ├── .dockerignore
    ├── .gitignore
    ├── Dockerfile
    ├── docker-compose.yml
    ├── prometheus.yml
    ├── package.json
    ├── server.js
    └── README.md

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /health | Check server health |
| GET | /api/orders | Retrieve orders |
| POST | /api/orders | Create a new order |
| PUT | /api/orders/:id | Update order status |
| DELETE | /api/orders/:id | Delete an order |
| GET | /metrics | Retrieve monitoring metrics |

## Authentication

Protected endpoints require an API key through the following HTTP header:

    x-api-key: YOUR_API_KEY

Sensitive credentials must not be uploaded to GitHub or included in Docker images.

## Installation

Clone the repository:

    git clone https://github.com/7bkp7xwrdt-hue/235-order-management.git

Enter the project directory:

    cd 235-order-management

Install dependencies:

    npm install

Create a local .env file and configure the required database connection, API key, and environment variables according to server.js.

Start the application:

    npm start

## Example Order

    {
      "customerName": "Test Customer",
      "email": "test@example.com",
      "product": "Pajamas",
      "quantity": 100,
      "country": "Saudi Arabia",
      "notes": "API Testing",
      "status": "Pending"
    }

## Docker

Build the Docker image:

    docker build -t 235-order-management .

Run the API container:

    docker run --env-file .env -p 3000:3000 235-order-management

Adjust the port if required by the application configuration.

## CI/CD Pipeline

GitHub Actions provides automated continuous integration when changes are pushed to the repository.

Render automatically deploys new commits from the main branch.

Development workflow:

    Local Development
          |
          v
    GitHub Repository
          |
          +--> GitHub Actions CI
          |
          +--> Render Deployment

## Monitoring

Prometheus collects application performance metrics, including HTTP request duration and response status codes.

Grafana provides visualization dashboards for monitoring application performance.

After configuring the required local credentials, start the monitoring services:

    docker compose up -d

Grafana local address:

    http://localhost:3002

## Testing and Verification

| Test | Result |
|------|--------|
| Health Check | Passed |
| Unauthorized Access Rejection | Passed |
| Valid API Key Authentication | Passed |
| Retrieve Orders | Passed |
| Create Order | Passed |
| Update Order Status | Passed |
| Delete Order | Passed |
| Prometheus Metrics Endpoint | Passed |
| GitHub Actions CI | Passed |
| Render Deployment | Passed |

## Live Deployment

https://two35-order-management.onrender.com

The application is deployed on Render using Docker.

## Security

- API key authentication
- Environment variables for credentials
- Protected order endpoints
- Git ignore configuration
- Docker ignore configuration
- HTTPS deployment

## Conclusion

The project demonstrates the implementation of a RESTful API with database integration, containerization, automated integration and deployment, security controls, and application monitoring.

## Developer

Youssouf Abderahman

Software Engineering
