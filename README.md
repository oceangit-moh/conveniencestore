# convenience_store_api

Convenience Store Management System

A small store-management application with a Spring Boot REST API and a vanilla HTML, CSS, and JavaScript frontend. Manage products and inventory, create bills, and review sales.

## Features

- Product inventory: create, update, delete, list, and search products.
- Stock management and low-stock alerts for products with fewer than 10 units.
- Billing cart and checkout with stock validation and automatic stock deduction.
- Sales history and daily revenue lookup.
- Responsive browser interface served by Spring Boot.
- Request validation, transactional billing, and product locking during stock changes.

## Technology stack

- Java 17
- Spring Boot 3.5.8
- Spring Web, Spring Data JPA, and Jakarta Validation
- MySQL and MySQL Connector/J
- HTML, CSS, and vanilla JavaScript
- Maven
- H2 and Spring Boot Test for tests
- Springdoc OpenAPI / Swagger UI

## Architecture

```mermaid
flowchart LR
    Browser["Browser<br/>HTML, CSS, JavaScript"]
    Static["Spring Boot static resources<br/>src/main/resources/static"]
    API["REST controllers<br/>/api"]
    Services["Product, inventory,<br/>billing, and sales services"]
    Repositories["Spring Data repositories"]
    Entities["JPA entities<br/>Product, Sale, SaleItem"]
    Database[("MySQL")]

    Browser -->|"loads"| Static
    Browser -->|"HTTP / JSON"| API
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

4. Run the application from the project directory:

   ```bash
   mvn spring-boot:run
   ```

5. Open **http://localhost:8080/** to use the frontend. Do not open `index.html` directly as a `file://` URL; API requests need to go through the running Spring Boot application.

   - Swagger UI: http://localhost:8080/swagger-ui.html
   - OpenAPI JSON: http://localhost:8080/v3/api-docs

To build an executable JAR:

```bash
mvn clean package
java -jar target/convenience_store_api-1.0.0.jar
```

Run the tests with:

```bash
mvn test
```

Tests use an in-memory H2 database; the running application uses MySQL by default.

## Cloud deployment and CI/CD

The application can be deployed as a Maven-built Spring Boot service. For a simple
deployment, connect this GitHub repository to Railway and add a Railway MySQL
database to the project.

1. In Railway, create a project, add a MySQL database, and add this repository as
   an application service. Deploy from the `main` branch.
2. Set `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD` in the application service's
   Railway Variables settings. Use the database connection details provided by
   Railway. `DB_URL` must be a JDBC URL, for example
   `jdbc:mysql://HOST:PORT/DATABASE`.
3. If Railway does not detect the start command automatically, set it to:
   `java -jar target/convenience_store_api-1.0.0.jar`.
4. Configure the GitHub `main` branch rules to require pull requests and a passing
   **Test and build** status check. Railway can then deploy changes merged into
   `main`.

The GitHub Actions workflow at `.github/workflows/ci.yml` runs
`mvn clean verify` for pull requests to `main` and pushes to `main`. It uses Java
17 and Maven's dependency cache.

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

Stock update request:

```json
{
  "quantity": 35
}
```

The response is a product object. Quantity must be zero or greater.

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
src/
  main/
    java/com/example/store/
      controller/   REST endpoints
      dto/          Request and response types
      model/        JPA entities
      repository/   Spring Data repositories
      service/      Application and transaction logic
    resources/
      static/       Frontend served by Spring Boot
      application.properties
  test/
    java/           Integration tests
    resources/      H2 test database configuration
```
"# conveniencestore" 
