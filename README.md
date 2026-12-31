# convenience_store_api

Convenience Store Management System

A small store-management application with a Spring Boot REST API and a separate Angular frontend project. Manage products and inventory, create bills, and review sales.

## Features

- Product inventory: create, update, delete, list, and search products.
- Stock management and low-stock alerts for products with fewer than 10 units.
- Billing cart and checkout with stock validation and automatic stock deduction.
- Sales history and daily revenue lookup.
- Responsive Angular browser interface hosted separately from the API.
- Request validation, transactional billing, and product locking during stock changes.

## Technology stack

- Java 17
- Spring Boot 3.5.8
- Spring Web, Spring Data JPA, and Jakarta Validation
- MySQL and MySQL Connector/J
- Maven
- H2 and Spring Boot Test for tests
- Springdoc OpenAPI / Swagger UI
- Angular 22 and TypeScript in the sibling `convenience_store_ui` project

## Architecture

```mermaid
flowchart LR
    Browser["Browser"]
    Frontend["Separate Angular service<br/>Nginx"]
    API["REST controllers<br/>/api"]
    Services["Product, inventory,<br/>billing, and sales services"]
    Repositories["Spring Data repositories"]
    Entities["JPA entities<br/>Product, Sale, SaleItem"]
    Database[("MySQL")]

    Browser --> Frontend
    Frontend -->|"HTTP / JSON"| API
    API --> Services
    Services --> Repositories
    Repositories --> Entities
    Entities -->|"Hibernate / JPA"| Database
    Services -->|"checkout updates stock<br/>and records sale"| Entities
```

## Requirements

- JDK 17 or newer
- Maven 3.6.3 or newer
- MySQL server
- For the separate UI project: Node.js 26.15.1 and Docker

## Installation and running

1. Clone the repository and change into its directory:

   ```bash
   git clone <repository-url>
   cd <repository-directory>
   ```

2. Create the MySQL database. The application creates and updates its tables on startup, but the database itself must already exist:

   ```sql
   CREATE DATABASE conveniencestore;
   ```

3. Configure the database connection if it differs from the defaults. The defaults in `src/main/resources/application.properties` are:

   | Setting | Default |
   | --- | --- |
   | JDBC URL | `jdbc:mysql://127.0.0.1:3306/conveniencestore` |
   | Username | `root` |
   | Password | `password` |

   Override them with environment variables before starting the application. For example, in PowerShell:

   ```powershell
   $env:DB_URL = "jdbc:mysql://127.0.0.1:3306/conveniencestore"
   $env:DB_USERNAME = "root"
   $env:DB_PASSWORD = "your-mysql-password"
   ```

4. Run the Spring Boot API from the project directory:

   ```bash
   mvn spring-boot:run
   ```

5. In a second terminal, start the Angular development server from its sibling
   project:

   ```powershell
   cd ..\convenience_store_ui
   npm ci
   npm start
   ```

   Open **http://localhost:4200/**. The Angular development server proxies `/api`
   requests to Spring Boot at `http://localhost:8080`. The local API base URL is
   empty in `public/app-config.json`; Swagger UI remains at
   `http://localhost:8080/swagger-ui.html`.

Build the backend Docker image from this repository:

```bash
docker build -t convenience-store-api .
```

Build or test the Angular project from `..\convenience_store_ui`:

```bash
cd ..\convenience_store_ui
npm test
npm run build
```

Run the backend tests with `mvn verify`. Backend tests use an in-memory H2
database; the running application uses MySQL by default.

## Cloud deployment and CI/CD

Deploy the backend and frontend as separate Railway services, with MySQL as a
third service:

1. Deploy this backend repository to Railway with a MySQL service. Set
   `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD` on the backend service. Generate a
   public HTTPS domain for the API.
2. In the separate `convenience_store_ui` project, set `apiBaseUrl` in
   `public/app-config.json` to the backend's public URL, without a trailing
   slash.
3. Push the UI project to its own GitHub repository and connect that repository
   to a separate Railway service. It uses its own Dockerfile to build Angular
   and serve it with Nginx. Generate a public HTTPS domain for the UI.
4. Set the backend service's `CORS_ALLOWED_ORIGINS` variable to the exact UI
   origin, such as `https://your-frontend.up.railway.app`.
5. Require passing CI checks before merging each repository's `main` branch.
   Enable Railway automatic deployments and **Wait for CI** on both services.

This repository's `.github/workflows/ci.yml` tests the backend and builds its
Docker image. The separate UI project has its own workflow for Angular tests,
build, and image validation.

Keep database credentials in Railway's Variables settings; never commit them to
the repository. Before using real store data, add appropriate authentication and
access restrictions for the API, and plan database backups and schema migrations.

## API

All endpoints use JSON unless noted. The base URL below assumes the application is running locally at `http://localhost:8080`.

### Products

| Method | Path | Description | Success |
| --- | --- | --- | --- |
| `GET` | `/api/products` | List products | `200 OK` |
| `GET` | `/api/products/search?name={text}` | Case-insensitive partial name search | `200 OK` |
| `POST` | `/api/products` | Create a product | `201 Created` |
| `PUT` | `/api/products/{id}` | Update a product by ID | `200 OK` |
| `DELETE` | `/api/products/{id}` | Delete a product | `204 No Content` |

Create and update requests use the same fields:

```json
{
  "name": "Coffee",
  "price": 2.50,
  "quantity": 20
}
```

Product name must be nonblank and at most 120 characters; price must be at least `0.01`; quantity must be zero or greater. Create, update, and list responses have this shape:

```json
{
  "id": 1,
  "name": "Coffee",
  "price": 2.50,
  "quantity": 20
}
```

The product `version` used for optimistic locking is stored in the database but is not currently included in API responses.

### Inventory

| Method | Path | Description | Success |
| --- | --- | --- | --- |
| `GET` | `/api/inventory/low-stock` | List products with quantity below 10 | `200 OK` |
| `PUT` | `/api/inventory/{productId}` | Set a product's stock quantity | `200 OK` |
| `POST` | `/api/inventory/{productId}/receive` | Add received delivery units to current stock | `200 OK` |

Stock update request:

```json
{
  "quantity": 35
}
```

The response is a product object. Quantity must be zero or greater.

To receive a delivery without replacing the existing stock count:

```json
{
  "quantity": 12
}
```

The receive quantity must be at least 1. The endpoint locks the product while
adding units, so a concurrent checkout cannot silently overwrite the stock
receipt. It returns the updated product object.

### Billing

| Method | Path | Description | Success |
| --- | --- | --- | --- |
| `POST` | `/api/bills` | Validate stock, deduct quantities, and create a sale | `201 Created` |

Bill request:

```json
{
  "items": [
    {
      "productId": 1,
      "quantity": 2
    }
  ]
}
```

The `items` array must not be empty; product IDs must be positive and quantities at least 1. The server uses the products' stored prices, calculates tax at 8.25%, and performs the stock deduction and sale creation in one transaction.

Example response:

```json
{
  "id": 1,
  "createdAt": "2026-12-30T17:20:00",
  "items": [
    {
      "productName": "Coffee",
      "unitPrice": 2.50,
      "quantity": 2,
      "lineTotal": 5.00
    }
  ],
  "subtotal": 5.00,
  "tax": 0.41,
  "total": 5.41
}
```

### Sales

| Method | Path | Description | Success |
| --- | --- | --- | --- |
| `GET` | `/api/sales` | List recorded sales, including their items | `200 OK` |
| `GET` | `/api/sales/daily-revenue?date=YYYY-MM-DD` | Sum sales for the given date | `200 OK` |

Daily revenue is returned as a JSON number, for example:

```json
5.41
```

### Errors

Validation and malformed request errors return `400 Bad Request`. A missing product returns `404 Not Found`. Insufficient stock returns `409 Conflict`. Error responses have this shape:

```json
{
  "timestamp": "2026-12-30T17:20:00",
  "status": 409,
  "error": "Conflict",
  "message": "Insufficient stock for product Coffee: requested 2, available 1."
}
```

## Sample requests

The following examples use `curl` syntax:

Create a product:

```bash
curl -X POST http://localhost:8080/api/products \
  -H "Content-Type: application/json" \
  -d '{"name":"Coffee","price":2.50,"quantity":20}'
```

Search products:

```bash
curl "http://localhost:8080/api/products/search?name=coffee"
```

Get low-stock products:

```bash
curl http://localhost:8080/api/inventory/low-stock
```

Set stock to 35:

```bash
curl -X PUT http://localhost:8080/api/inventory/1 \
  -H "Content-Type: application/json" \
  -d '{"quantity":35}'
```

Receive 12 units for product 1:

```bash
curl -X POST http://localhost:8080/api/inventory/1/receive \
  -H "Content-Type: application/json" \
  -d '{"quantity":12}'
```

Create a bill for two units of product 1:

```bash
curl -X POST http://localhost:8080/api/bills \
  -H "Content-Type: application/json" \
  -d '{"items":[{"productId":1,"quantity":2}]}'
```

Read sales history and daily revenue:

```bash
curl http://localhost:8080/api/sales
curl "http://localhost:8080/api/sales/daily-revenue?date=2026-12-30"
```

## Project layout

```text
Dockerfile        Backend-only Spring Boot image
src/
  main/
    java/com/example/store/
      controller/   REST endpoints
      dto/          Request and response types
      model/        JPA entities
      repository/   Spring Data repositories
      service/      Application and transaction logic
    resources/
      application.properties
  test/
    java/           Integration tests
    resources/      H2 test database configuration
```
"# conveniencestore" 
