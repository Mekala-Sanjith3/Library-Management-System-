# Library Management System - Viva Preparation Guide

This document explains every microservice, request flow, security mechanism, resilience pattern, design decision, and 25 likely viva questions with concise, accurate answers.

---

## 1. Service-by-Service Breakdown

1. **`discovery-server` (`:8761`)**
   - Spring Cloud Netflix Eureka server. Every microservice registers its host/IP and port here and refreshes the registry periodically. Eliminates hardcoded service URLs in `api-gateway` and Feign clients.
2. **`api-gateway` (`:8080`)**
   - Reactive Spring Cloud Gateway (Netty + WebFlux). Single entry point for the React frontend and Postman.
   - Handles CORS (`CorsConfig`), routes `/api/**` to services via `lb://<service-name>`, blocks `/internal/**` with `403 FORBIDDEN`, strips spoofed `X-User-*` / `X-Service-Token` headers, and validates JWTs (`JwtAuthenticationFilter`).
3. **`auth-service` (`:8081`, schema `auth_db`)**
   - Manages users (`MEMBER`, `LIBRARIAN`, `ADMIN`), BCrypt password hashing, JWT issuance (`JwtTokenProvider`), profile updates, member/librarian activation, and `/internal/users/{id}/status`.
   - Seeds 1 Admin, 1 Librarian, and 3 Members on startup.
4. **`book-service` (`:8082`, schema `book_db`)**
   - Manages books, authors, categories, soft deletes (`active = false`), and idempotent stock holds (`stock_holds` table keyed by `stock_ref`).
   - Enforces non-negative available stock via atomic SQL updates (`WHERE available_copies > 0 AND active = true`). Seeds 20 books.
5. **`borrow-service` (`:8083`, schema `borrow_db`)**
   - Core orchestrator for loans, renewals, reservations, member row locking (`member_locks`), and loan reports.
   - Calls `auth-service`, `book-service`, `fine-service`, and `notification-service` via OpenFeign wrapped in Resilience4j circuit breakers.
   - Runs `LoanSyncScheduler` to retry deferred `PENDING` holds, stock releases, fine syncs, and expire `READY` reservations.
6. **`fine-service` (`:8084`, schema `fine_db`)**
   - Stores overdue fines (`UNPAID` / `PAID`) with unique `loan_id` constraint for idempotency, calculates unpaid totals for borrowing eligibility, simulates fine payments (`SIM-...`), and serves fine reports.
7. **`notification-service` (`:8085`, schema `notification_db`)**
   - Persists member notices (`LOAN_ISSUED`, `DUE_SOON`, `OVERDUE`, `RESERVATION_READY`) idempotently by `event_key` and logs them via SLF4J.

---

## 2. End-to-End Request Flow (Example: Issue a Book)

1. Librarian clicks **Issue Book** in the React SPA (`http://localhost`).
2. Nginx proxies `POST /api/loans` with `Authorization: Bearer <JWT>` to `api-gateway:8080`.
3. `api-gateway` runs `JwtAuthenticationFilter`: validates JWT signature/expiry, strips any client-forged `X-User-*` headers, injects verified `X-User-Id`, `X-User-Email`, `X-User-Role`, and forwards to `lb://borrow-service`.
4. `borrow-service` runs `JwtAuthFilter` + `@PreAuthorize("hasRole('LIBRARIAN')")`.
5. `BorrowService.issueLoan()` calls:
   - `auth-service` (`GET /internal/users/{id}/status`) via Feign + `X-Service-Token` to verify the member is active.
   - `fine-service` (`GET /internal/fines/member/{id}/unpaid-total`) to confirm unpaid fines $\le$ Rs 100.
   - `book-service` (`GET /internal/books/{id}`) to fetch book metadata.
6. Inside `LoanTransactionHelper.prepareLoanUnderMemberLock()`, `borrow-service` acquires a pessimistic write lock on `member_locks` for that `memberId`, checks active+pending loans $< 3$ and no duplicate loan, saves a `PENDING` loan with a new UUID `stock_ref` (or fulfills a `READY` reservation), and **commits** the transaction.
7. Outside the transaction, `borrow-service` calls `book-service` `POST /internal/holds` with `{stockRef, bookId}`.
   - Success $\rightarrow$ updates loan to `ACTIVE` and dispatches best-effort notification.
   - `409 OUT_OF_STOCK` $\rightarrow$ marks loan `FAILED` and returns `409`.
   - Timeout / `503` $\rightarrow$ keeps loan `PENDING`; `LoanSyncScheduler` retries later using the **same `stock_ref`**.

---

## 3. JWT, Feign, and Circuit Breaker

- **JWT:** Stateless HS256 token signed with `JWT_SECRET`, containing `sub` (email), `userId`, `role`, `iat`, and `exp`. Validated at **both** the Gateway and each resource service (defense in depth). Ownership is always derived from `@AuthenticationPrincipal AuthPrincipal.userId()`, never from a query/body field.
- **OpenFeign:** Declarative HTTP client interfaces (`AuthClient`, `BookClient`, `FineClient`, `NotificationClient`) integrated with Eureka load balancing (`lb://service-name`). `FeignConfig` registers a `RequestInterceptor` that adds `X-Service-Token` to every `/internal/**` call.
- **Resilience4j Circuit Breaker:** Configured per downstream dependency (`authService`, `bookService`, `fineService`, `notificationService`) with a sliding window of 10 calls, 50% failure threshold, and 10s open-state wait. Business exceptions (`ApiException` from 404/409) are ignored by the circuit breaker so normal domain conflicts don't trip it.

---

## 4. Key Design Decisions

1. **Database-per-Service:** Each service has its own MySQL schema and dedicated DB user (`auth_user` $\rightarrow$ `auth_db`, etc.). Services never query another service's tables.
2. **Idempotent Stock Holds (`stock_holds`):** Using a unique `stock_ref` generated before calling `book-service` guarantees retries never deduct stock twice.
3. **Atomic Conditional Update for Concurrency:** `UPDATE books SET available_copies = available_copies - 1 WHERE id = :bookId AND available_copies > 0 AND active = true` prevents negative inventory even under simultaneous requests.
4. **Member Row Locking (`member_locks`):** Pessimistic locking per member prevents two concurrent issue requests from both seeing 2 active loans and allowing a 4th loan.
5. **Sync Flags (`stock_synced`, `fine_synced`) + Scheduler:** If `book-service` or `fine-service` is briefly down during a book return, the loan is saved as `RETURNED` with `false` sync flags and `LoanSyncScheduler` reconciles it idempotently.

---

## 5. 25 Likely Viva Questions and Answers

1. **Q: Why use microservices instead of a monolith here?**
   **A:** Each domain (Auth, Books, Borrowing, Fines, Notifications) owns its own schema, scaling lifecycle, and failure boundary-for example, a notification outage doesn't stop book issues or returns.
2. **Q: Why does every service have its own MySQL schema and user?**
   **A:** To enforce loose coupling and data ownership. No service can bypass another's business rules via direct SQL joins; all cross-service reads/writes go through REST APIs.
3. **Q: How does the API Gateway discover services without hardcoded ports?**
   **A:** Through Eureka (`discovery-server` on `:8761`) using `lb://service-name` URIs with Spring Cloud LoadBalancer.
4. **Q: Why validate the JWT in both the Gateway and each microservice?**
   **A:** Defense in depth. The Gateway blocks unauthorized traffic at the edge and strips spoofed headers, while each downstream service still validates the JWT independently so internal ports aren't left wide open and Spring Security `@PreAuthorize` + MockMvc tests work directly.
5. **Q: How do you prevent a member from reading or modifying another member's loans, fines, or notifications?**
   **A:** Endpoints like `/api/loans/my`, `/api/fines/my`, and `/api/notifications/my` read `userId` strictly from the verified JWT (`@AuthenticationPrincipal`), and actions like `/api/loans/{id}/renew` or `/api/reservations/{id}` verify `entity.memberId.equals(principal.userId())` on the backend.
6. **Q: How are `/internal/**` endpoints protected?**
   **A:** Two layers: `api-gateway` rejects any `/internal/**` path with `403 FORBIDDEN`, and each microservice's `ServiceTokenFilter` requires a matching `X-Service-Token` header checked with constant-time `MessageDigest.isEqual`.
7. **Q: How do you ensure `available_copies` never goes negative under concurrent requests?**
   **A:** `book-service` uses a single atomic SQL update `WHERE id = :bookId AND available_copies > 0 AND active = true`. The database row lock serializes concurrent updates; if 0 rows match, `book-service` throws `409 OUT_OF_STOCK`.
8. **Q: What happens if two librarians issue a 3rd and 4th book to the same member at the exact same millisecond?**
   **A:** `borrow-service` acquires a pessimistic write lock (`SELECT ... FOR UPDATE`) on that member's row in `member_locks`. The second transaction waits until the first commits, sees 3 loans, and rejects with `409 MAX_ACTIVE_LOANS_REACHED`.
9. **Q: Why save a loan as `PENDING` with a `stock_ref` before calling `book-service`?**
   **A:** To handle network timeouts safely without two-phase commit (2PC). If `book-service` times out, the loan stays `PENDING` and the scheduler retries with the exact same `stock_ref`. Because `stock_holds.stock_ref` is unique, `book-service` never deducts a copy twice.
10. **Q: What happens if `book-service` returns `409 OUT_OF_STOCK` after the `PENDING` loan was saved?**
    **A:** `BorrowService` updates the `PENDING` loan to `FAILED` and returns `409 Conflict` to the client, leaving stock untouched.
11. **Q: What if `fine-service` or `auth-service` is down when issuing a book?**
    **A:** `RemoteServiceGateway` triggers the Resilience4j circuit breaker fallback and throws `503 DEPENDENCY_UNAVAILABLE`, refusing the loan so deactivated or fine-blocked members cannot borrow.
12. **Q: What if `notification-service` is down during issue or return?**
    **A:** `notificationService` circuit breaker fallback only logs a warning and returns normally-notifications never block loan issue or return.
13. **Q: How does `notification-service` avoid duplicate notifications on retries?**
    **A:** Every notification includes a deterministic unique `event_key` (e.g., `loan-overdue-12`). `NotificationService.createIdempotent` returns the existing record if `event_key` already exists.
14. **Q: How does `fine-service` avoid creating duplicate fines for the same late return?**
    **A:** `fines.loan_id` has a `UNIQUE` constraint, and `FineService.createFineIdempotent` checks `findByLoanId` before inserting.
15. **Q: Explain the reservation queue flow when a book has 0 available copies.**
    **A:** A member reserves the book (`WAITING`). When a borrower returns a copy, `borrow-service` finds the oldest `WAITING` reservation, transfers the `stock_ref` directly to it, sets status to `READY` for 2 days, and skips releasing the copy back to general stock.
16. **Q: What happens if the member does not pick up a `READY` reservation within 2 days?**
    **A:** `LoanSyncScheduler` marks expired `READY` reservations as `EXPIRED` and either passes the `stock_ref` to the next `WAITING` member or calls `book-service` to release the copy back to `available_copies`.
17. **Q: When is loan renewal blocked?**
    **A:** When the loan is not `ACTIVE`, is already overdue, has reached `renew_count >= 1`, another member has a `WAITING` reservation for that book, or a different member tries to renew it.
18. **Q: Why use soft delete (`active = false`) instead of hard `DELETE` for books?**
    **A:** Hard deleting a book would break historical loan, reservation, and fine audit trails. Soft delete hides the book from active catalogue searches and prevents new issues while preserving history.
19. **Q: How is stock adjustment handled when editing a book's `totalCopies`?**
    **A:** `BookService.updateBook` calculates `issued = totalCopies_old - availableCopies_old`. If the new `totalCopies < issued`, it rejects with `409 INVALID_STOCK_ADJUSTMENT`; otherwise `availableCopies = newTotalCopies - issued`.
20. **Q: Why do you ignore `ApiException` in Resilience4j circuit breaker config?**
    **A:** A `404 Not Found` or `409 Conflict` is a valid business response, not a service outage. Ignoring `ApiException` ensures business errors don't falsely open the circuit breaker.
21. **Q: How does the React frontend handle expired JWT tokens?**
    **A:** `AuthContext` decodes the JWT `exp` claim to schedule an auto-logout timer, and the Axios response interceptor catches `401` responses on protected API calls, clears storage, and dispatches an `lms:auth-expired` event to redirect to `/login`.
22. **Q: Why does Docker use Nginx in front of the React app instead of Vite dev server?**
    **A:** `vite build` produces static minified assets served efficiently by Nginx (`nginx:1.27-alpine`), which also proxies `/api/` to `http://api-gateway:8080/api/` inside the Docker network so the browser avoids cross-origin issues.
23. **Q: How did you make business rules configurable without changing code?**
    **A:** `LibraryRulesProperties` binds `@ConfigurationProperties(prefix = "library")` in `borrow-service` to environment variables (`LIBRARY_MAX_ACTIVE_LOANS`, `LIBRARY_LOAN_PERIOD_DAYS`, `LIBRARY_FINE_PER_DAY`, `LIBRARY_MAX_UNPAID_FINE`, etc.).
24. **Q: How did you test concurrency and authorization without a live MySQL cluster?**
    **A:** Each service has an `application-test.yml` using H2 in MySQL compatibility mode (`MODE=MySQL`). `StockHoldConcurrencyTest` uses a `CountDownLatch` thread pool to race 6 threads for 1 copy, and `*ControllerTest` classes use `MockMvc` with real JWTs to verify `401`/`403`/`200` RBAC rules.
25. **Q: How would you scale this system for production?**
    **A:** Replace H2/single MySQL with managed MySQL instances per service, add an event broker (Kafka/RabbitMQ) for async notifications instead of synchronous Feign, externalize config via Spring Cloud Config, and add distributed tracing (Micrometer + Zipkin).
