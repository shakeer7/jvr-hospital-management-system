# JVR Hospital Management System - Architecture Guide

## 1. Architectural Principles
* **100% On-Premise Data Sovereignty:** JVR Hospital operates in India. Patient records, medical consultations, and billing transactions are stored locally on the hospital's dedicated on-premise server. Zero patient data leaves the Local Area Network (LAN).
* **Multi-Layer Defense & Server-Side RBAC:** Authentication and authorization are enforced on every route in FastAPI. Frontend conditional views provide user experience optimization, but the backend is the authoritative boundary.
* **ACID Transactions & Concurrency Locks:** Critical hospital operations (bed allocations, pharmacy inventory decrement, receipt issuance) execute with database row-level locks to eliminate race conditions.

## 2. Component Topology
```
                  [Hospital LAN Clients]
               (Reception, Doctors, Labs, Billing)
                           | (HTTP Port 80)
                           v
               [Nginx Gateway & Reverse Proxy]
                  /                     \
        (Static assets)             (/api/* proxy)
                v                         v
       [React TypeScript SPA]    [FastAPI Python Backend]
                                          |
                                   (SQLAlchemy 2.0)
                                          v
                              [PostgreSQL 16 Database]
                                          |
                              (Automated Host Backups)
                                          v
                              [Compressed Backup Dumps]
```

## 3. Network Ports & Protocols
* **Port 80 (HTTP):** Standard hospital LAN web traffic served by Nginx.
* **Port 8000 (Internal API):** FastAPI Uvicorn application server.
* **Port 5432 (Internal Database):** PostgreSQL relational database.
