# Library Management System (Capstone Project)

A full-stack **Library Management System** built with **React (Vite + Bootstrap)** and **Spring Boot 3.4 / Spring Cloud 2024.0 microservices**, using **MySQL 8.4** (one isolated schema and database user per service), **Eureka** service discovery, **Spring Cloud Gateway**, **OpenFeign**, **Resilience4j**, and **JWT** role-based security.

---

## 1. Architecture Diagram

```mermaid
flowchart TD
  UI["React SPA (Nginx :80 / Vite :5173)"] --> GW["API Gateway (:8080)"]
  GW -. "Discover routes" .-> EU["Eureka Discovery Server (:8761)"]
  GW --> A["auth-service (:8081)"]
  GW --> B["book-service (:8082)"]
  GW --> BR["borrow-service (:8083)"]
  GW --> F["fine-service (:8084)"]
  GW --> N["notification-service (:8085)"]

  BR -->|"Feign + CB (/internal/**)"| A
  BR -->|"Feign + CB (/internal/**)"| B
  BR -->|"Feign + CB (/internal/**)"| F
  BR -->|"Feign + CB (/internal/**)"| N

  A --> DB1[("MySQL: auth_db")]
  B --> DB2[("MySQL: book_db")]
  BR --> DB3[("MySQL: borrow_db")]
  F --> DB4[("MySQL: fine_db")]
  N --> DB5[("MySQL: notification_db")]
```

---

## 2. Quick Start (One Command with Docker Compose)

### Prerequisites
- Docker Desktop (with Docker Compose)
- *(Optional for local dev without Docker)*: Java 17+, Maven 3.9+, Node.js 20+, MySQL 8.4

### Run Everything
1. Copy the environment template (optional — `docker-compose.yml` also provides matching local defaults):
   ```bash
   cp .env.example .env
   ```
2. Start MySQL, all 7 Spring Boot services, and the React frontend:
   ```bash
   docker compose up --build
   ```
3. Open the application:
   - **Frontend UI:** http://localhost
   - **API Gateway:** http://localhost:8080
   - **Eureka Dashboard:** http://localhost:8761
   - **Swagger UI (per service):**
     - Auth: http://localhost:8081/swagger-ui.html
     - Book: http://localhost:8082/swagger-ui.html
     - Borrow: http://localhost:8083/swagger-ui.html
     - Fine: http://localhost:8084/swagger-ui.html
     - Notification: http://localhost:8085/swagger-ui.html

### Run Tests Locally
- **Backend (all 7 modules with H2 in-memory DB):**
  ```bash
  cd backend
  mvn test
  ```
- **Frontend (Vitest + React Testing Library):**
  ```bash
  cd frontend
  npm install
  npm test
  npm run build
  ```

---

## 3. Seeded Test Credentials

`auth-service` (`DataSeeder.java`) seeds **1 Admin, 1 Librarian, and 3 Members**, and `book-service` (`DataSeeder.java`) seeds **20 books** across 6 categories and 17 authors on startup:

| Role | Name | Email | Password |
|---|---|---|---|
| `ADMIN` | Library Admin | `admin@library.com` | `Admin@123` |
| `LIBRARIAN` | Head Librarian | `librarian@library.com` | `Librarian@123` |
| `MEMBER` | Alice Johnson | `alice@library.com` | `Member@123` |
| `MEMBER` | Bob Williams | `bob@library.com` | `Member@123` |
| `MEMBER` | Charlie Patel | `charlie@library.com` | `Member@123` |

---

## 4. ER Diagrams (One Isolated Schema per Service)

Cross-service references (`member_id`, `book_id`, `loan_id`) are stored as plain IDs—there are **no cross-database foreign keys**.

### `auth_db` (`auth-service`)
```mermaid
erDiagram
    USERS {
        bigint id PK
        varchar name
        varchar email UK
        varchar password_hash
        varchar role "ADMIN | LIBRARIAN | MEMBER"
        boolean active
        datetime created_at
        datetime updated_at
    }
```

### `book_db` (`book-service`)
```mermaid
erDiagram
    CATEGORIES ||--o{ BOOKS : classifies
    BOOKS }o--o{ AUTHORS : written_by
    CATEGORIES {
        bigint id PK
        varchar name UK
    }
    AUTHORS {
        bigint id PK
        varchar name UK
    }
    BOOKS {
        bigint id PK
        varchar isbn UK
        varchar title
        varchar description
        int published_year
        int total_copies
        int available_copies
        boolean active
        bigint category_id FK
        datetime created_at
        datetime updated_at
    }
    STOCK_HOLDS {
        bigint id PK
        varchar stock_ref UK
        bigint book_id
        varchar status "HELD | RELEASED"
        datetime created_at
        datetime released_at
    }
```

### `borrow_db` (`borrow-service`)
```mermaid
erDiagram
    LOANS {
        bigint id PK
        bigint member_id
        bigint book_id
        varchar member_name
        varchar member_email
        varchar book_title
        varchar stock_ref UK
        date issued_at
        date due_date
        date returned_at
        int renew_count
        varchar status "PENDING | ACTIVE | RETURNED | FAILED"
        boolean fine_synced
        boolean stock_synced
        datetime created_at
    }
    RESERVATIONS {
        bigint id PK
        bigint member_id
        bigint book_id
        varchar member_email
        varchar book_title
        varchar stock_ref
        varchar status "WAITING | READY | FULFILLED | CANCELLED | EXPIRED"
        datetime created_at
        datetime expires_at
    }
    MEMBER_LOCKS {
        bigint id PK
        bigint member_id UK
    }
```

### `fine_db` (`fine-service`)
```mermaid
erDiagram
    FINES {
        bigint id PK
        bigint loan_id UK
        bigint member_id
        varchar member_email
        varchar book_title
        int overdue_days
        decimal amount
        varchar status "UNPAID | PAID"
        datetime created_at
        datetime paid_at
        varchar payment_reference
    }
```

### `notification_db` (`notification-service`)
```mermaid
erDiagram
    NOTIFICATIONS {
        bigint id PK
        bigint member_id
        varchar type
        varchar message
        varchar event_key UK
        datetime created_at
        boolean is_read
    }
```

---

## 5. API Reference (All Client Requests via Gateway `:8080`)

All error responses follow `{ "timestamp", "status", "code", "message", "path" }`.

| Service | Method & Path | Access | Notes |
|---|---|---|---|
| **Auth** | `POST /api/auth/register` | Public | Always creates `MEMBER` |
| **Auth** | `POST /api/auth/login` | Public | Returns JWT + user profile |
| **Auth** | `GET /api/users/me`, `PUT /api/users/me` | `MEMBER`, `LIBRARIAN`, `ADMIN` | Uses JWT `userId` |
| **Auth** | `GET /api/members`, `PATCH /api/members/{id}/status` | `LIBRARIAN`, `ADMIN` | Search/paginate & activate/disable |
| **Auth** | `POST /api/librarians`, `GET /api/librarians`, `PATCH /api/librarians/{id}/status` | `ADMIN` | Manage librarians |
| **Book** | `GET /api/books`, `GET /api/books/{id}`, `GET /api/categories`, `GET /api/authors` | `MEMBER`, `LIBRARIAN`, `ADMIN` | Search, filters, pagination |
| **Book** | `POST /api/books`, `PUT /api/books/{id}`, `DELETE /api/books/{id}` | `LIBRARIAN`, `ADMIN` | `DELETE` soft-deletes (`active=false`) |
| **Book** | `POST /api/categories`, `POST /api/authors` | `LIBRARIAN`, `ADMIN` | Create categories/authors |
| **Borrow** | `POST /api/loans`, `POST /api/loans/{id}/return` | `LIBRARIAN` | Issue & return books |
| **Borrow** | `POST /api/loans/{id}/renew` | `MEMBER` (own), `LIBRARIAN` | Once, if not overdue & no `WAITING` |
| **Borrow** | `GET /api/loans/my` | `MEMBER` | Member's own loans |
| **Borrow** | `GET /api/loans`, `POST /api/loans/{id}/simulate-overdue` | `LIBRARIAN`, `ADMIN` | All loans + demo overdue helper |
| **Borrow** | `POST /api/reservations`, `DELETE /api/reservations/{id}`, `GET /api/reservations/my` | `MEMBER` (own) | Reserve when `availableCopies == 0` |
| **Borrow** | `GET /api/reservations` | `LIBRARIAN`, `ADMIN` | All reservations |
| **Fine** | `GET /api/fines/my`, `GET /api/fines/my/unpaid-total` | `MEMBER` | Member's own fines |
| **Fine** | `GET /api/fines` | `LIBRARIAN`, `ADMIN` | All fines |
| **Fine** | `POST /api/fines/{id}/pay` | `LIBRARIAN` | Simulated fine payment |
| **Notify** | `GET /api/notifications/my`, `PATCH /api/notifications/{id}/read` | `MEMBER` (own) | In-app notifications |
| **Reports** | `GET /api/reports/loans`, `GET /api/reports/fines` | `ADMIN`, `LIBRARIAN` | Aggregated statistics |

`/internal/**` endpoints on downstream services are blocked at the Gateway (`403 FORBIDDEN`) and require `X-Service-Token` for service-to-service Feign calls.

---

## 6. End-to-End Verification & Postman Collection

Import `postman/LibraryManagement.postman_collection.json` into Postman and run it against `http://localhost:8080` to verify:
`register -> login -> search -> issue -> simulate overdue -> return -> fine created -> fine paid -> reports -> RBAC 403 check`.

---

## 7. Configurable Business Rules (`.env.example`)

| Variable | Default | Meaning |
|---|---|---|
| `LIBRARY_MAX_ACTIVE_LOANS` | `3` | Max active + pending loans per member |
| `LIBRARY_LOAN_PERIOD_DAYS` | `14` | Loan duration and renewal extension (days) |
| `LIBRARY_MAX_RENEWALS` | `1` | Max renewals allowed per loan |
| `LIBRARY_RESERVATION_HOLD_DAYS` | `2` | Days a `READY` reservation holds a returned copy |
| `LIBRARY_FINE_PER_DAY` | `5.00` | Overdue fine in Rs per late day |
| `LIBRARY_MAX_UNPAID_FINE` | `100.00` | Unpaid fine threshold above which borrowing is blocked |

---

## 8. Screenshot Checklist (For Capstone Submission)

- [ ] Eureka dashboard (`http://localhost:8761`) showing all 6 registered services (`API-GATEWAY`, `AUTH-SERVICE`, `BOOK-SERVICE`, `BORROW-SERVICE`, `FINE-SERVICE`, `NOTIFICATION-SERVICE`)
- [ ] Register & Login pages showing validation and role-based redirect
- [ ] Member Dashboard & Book Catalogue with search, category filter, and availability badges
- [ ] Librarian Issue / Return Desk issuing a book and simulating overdue
- [ ] Member My Loans page showing `ACTIVE`, `OVERDUE`, and `Renew (+14d)`
- [ ] Member Fines & Notifications pages showing Rs 5/day fine and `OVERDUE` notice
- [ ] Librarian marking fine `PAID` with `SIM-` payment reference
- [ ] Admin Dashboard, Manage Librarians/Members, and Reports page
- [ ] Postman collection test run showing all 13 requests passing
- [ ] Automated test results (`mvn test` across 7 modules + `npm test` in `frontend`)
