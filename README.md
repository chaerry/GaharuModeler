# Gaharu Modeller

A full-stack, Camunda-style web BPMN 2.0 workflow modeler built with **Quarkus 3**, **PostgreSQL**, and **React + `bpmn-js`**. It provides an interactive browser canvas for designing and linting BPMN diagrams, a schema-driven properties panel (`zeebe` / Camunda 8.8 extensions), raw XML editing, and versioned PostgreSQL persistence for both lossless BPMN XML and parsed JSONB graph representations.

---

## Architecture Overview

```text
┌──────────────────────────────────────────────────────────────────────┐
│                   Frontend (React 18 + Vite + TypeScript)            │
│  • Multi-tab BPMN workspace & Repository drawer                      │
│  • bpmn-js canvas + diagram-js-minimap + bpmn-js-bpmnlint          │
│  • bpmn-js-properties-panel (ZeebePropertiesProviderModule)          │
│  • Bottom Diagnostics Drawer (Problems, Output, Variables, Testing)  │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │ REST / JSON + XML (/api/v1/models)
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│                   Backend (Quarkus 3.35.4 / Java 21)                 │
│  • ProcessModelResource (JAX-RS / Quarkus REST + OpenAPI/Swagger UI) │
│  • BpmnParserService (XXE-hardened DOM parser → XML + JSONB AST)     │
│  • Hibernate ORM with Panache + Flyway + Keycloak OIDC               │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │ JDBC (port 5433)
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│                        PostgreSQL 16+ (gaharu_modeller)              │
│  • process_models            • process_model_versions (XML + JSONB)  │
│  • process_elements          • model_validation_issues               │
│  • model_deployments                                                 │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Project Structure

```text
Gaharu_Modeller/
├── application.properties                  # Reference Quarkus/OIDC/DB configuration
├── GaharuModeller.md                       # Initial architecture prompt
├── README.md
├── backend/
│   ├── pom.xml                             # Quarkus 3.35.4 Maven build
│   └── src/
│       ├── main/
│       │   ├── java/id/co/aitiserve/gaharu/
│       │   │   ├── api/ProcessModelResource.java
│       │   │   ├── dto/ModelDtos.java
│       │   │   ├── entity/
│       │   │   │   ├── ModelDeployment.java
│       │   │   │   ├── ModelValidationIssue.java
│       │   │   │   ├── ProcessElement.java
│       │   │   │   ├── ProcessModel.java
│       │   │   │   └── ProcessModelVersion.java
│       │   │   └── service/
│       │   │       ├── BpmnParserService.java
│       │   │       └── ProcessModelService.java
│       │   └── resources/
│       │       ├── application.properties
│       │       └── db/migration/V1__init_bpmn_modeler.sql
│       └── test/
│           └── java/id/co/aitiserve/gaharu/service/BpmnParserServiceTest.java
└── frontend/
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts                      # Proxies /api -> http://localhost:8099
    ├── index.html
    └── src/
        ├── App.tsx                         # Studio shell, tabs, drawers, status bar
        ├── main.tsx
        ├── vite-env.d.ts
        ├── api/modelsApi.ts                # REST client for /api/v1/models
        ├── components/BpmnCanvas.tsx       # bpmn-js + properties panel + lint + minimap
        ├── config/bpmnlintConfig.ts        # Browser-bundled BPMN lint rules
        ├── data/defaultDiagrams.ts         # Starter ParallelGateway_Process & blank template
        ├── styles/app.css
        └── types/modeler.ts
```

---

## Technology Stack

### Backend (`backend/`)
- **Runtime:** Java 21, Quarkus `3.35.4`
- **REST & OpenAPI:** `quarkus-rest`, `quarkus-rest-jackson`, `quarkus-smallrye-openapi` (Swagger UI enabled)
- **Persistence:** `quarkus-hibernate-orm-panache`, `quarkus-jdbc-postgresql`, `quarkus-flyway`
- **Security:** `quarkus-oidc` (Keycloak service mode)
- **XML Parsing:** JDK `DocumentBuilderFactory` hardened against XXE (`disallow-doctype-decl`, `FEATURE_SECURE_PROCESSING`, disabled external entities)

### Frontend (`frontend/`)
- **Framework:** React `18.3`, TypeScript `5.6`, Vite `6.x`
- **BPMN Modeling:** `bpmn-js`, `bpmn-js-properties-panel`, `@bpmn-io/properties-panel`, `zeebe-bpmn-moddle`
- **Canvas Tooling:** `bpmn-js-bpmnlint`, `bpmnlint`, `diagram-js-minimap`, `lucide-react`

---

## PostgreSQL Database Schema

Defined in `backend/src/main/resources/db/migration/V1__init_bpmn_modeler.sql` and managed automatically at startup via Flyway:

| Table | Purpose |
| :--- | :--- |
| `process_models` | Logical BPMN model identity (`file_name`, `bpmn_process_id`, `name`, `target_engine`, `is_executable`, `current_version_num`, `lock_version` for optimistic concurrency, soft-delete `deleted_at`). |
| `process_model_versions` | Versioned snapshots storing raw `bpmn_xml` (`TEXT`), parsed `diagram_json` (`JSONB` with GIN index), `variables_schema` (`JSONB`), `version_tag`, `status` (`DRAFT`, `PUBLISHED`, `ARCHIVED`), `checksum_sha256`, and lint counts. |
| `process_elements` | Normalized BPMN nodes and `bpmn:SequenceFlow` records extracted from XML (`element_id`, `element_type`, `name`, `source_ref`, `target_ref`, DI bounds `bounds_x/y/width/height`, and `properties` `JSONB` with GIN index). |
| `model_validation_issues` | Persisted `bpmnlint` diagnostics (`element_id`, `element_name`, `severity`, `rule_id`, `message`). |
| `model_deployments` | Deployment audit log tracking target engine, `deployment_key`, `process_def_key`, status, and JSONB response payload. |

---

## REST API Endpoints

Base path: `/api/v1/models` (served on port `8099`, Swagger UI available at `/q/swagger-ui`).

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/models` | List active models (`?q=`, `?engine=`, `?page=`, `?size=`). |
| `POST` | `/api/v1/models` | Create a new BPMN model from XML, parse metadata/AST, and save v1 `DRAFT`. |
| `GET` | `/api/v1/models/{id}` | Fetch full model detail, XML, parsed `diagramJson`, `variablesSchema`, and `problems` (`?version=` optional). |
| `PUT` | `/api/v1/models/{id}` | Save `DRAFT` changes with optimistic locking (`lockVersion`), re-parsing XML into `diagram_json`, `process_elements`, and validation issues. |
| `GET` | `/api/v1/models/{id}/xml` | Download raw BPMN 2.0 XML (`application/xml`). |
| `GET` | `/api/v1/models/{id}/json` | Retrieve parsed `diagram_json` representation (`application/json`). |
| `GET` | `/api/v1/models/{id}/versions` | List version history for a model. |
| `POST` | `/api/v1/models/{id}/versions` | Publish current draft with a `versionTag` (e.g., `v.0.0.1`) and open the next editable draft version. |
| `GET` | `/api/v1/models/search/elements` | Search across diagrams by `type` (e.g., `bpmn:UserTask`) and/or element `name`. |
| `POST` | `/api/v1/models/{id}/deploy` | Validate error-free model state and record a deployment in `model_deployments`. |
| `DELETE` | `/api/v1/models/{id}` | Soft-delete a model (`deleted_at = NOW()`). |

---

## Configuration (`application.properties`)

The backend configuration at `backend/src/main/resources/application.properties` uses:
- **HTTP & OpenAPI:** `quarkus.http.port=8099`, `quarkus.swagger-ui.always-include=true`
- **Keycloak OIDC:** `quarkus.oidc.application-type=service`, `quarkus.oidc.auth-server-url=https://keycloak.aitiserve.co.id:8095/realms/aitiserve`, `quarkus.oidc.client-id=it360_gaharu`
- **PostgreSQL & Flyway:** `jdbc:postgresql://145.79.8.141:5433/gaharu_modeller`, `quarkus.flyway.migrate-at-start=true`, `quarkus.flyway.baseline-on-migrate=true`, `quarkus.hibernate-orm.schema-management.strategy=none`
- **CORS:** Enabled for `http://localhost:5173`, `5174`, `3000` (and `127.0.0.1` equivalents)
- **Test Profile (`%test.*`):** Disables external OIDC, Flyway startup migration, and Hibernate startup checks so unit tests run offline.

---

## Getting Started

### 1. Run the Quarkus Backend
Ensure the PostgreSQL database (`145.79.8.141:5433/gaharu_modeller`) and Keycloak server are reachable from your environment:

```bash
cd backend
mvn quarkus:dev
```

- API base URL: `http://localhost:8099/api/v1/models`
- Swagger UI: `http://localhost:8099/q/swagger-ui`

### 2. Run the React Frontend

```bash
cd frontend
npm install
npm run dev
```

- Studio URL: `http://localhost:5173` (Vite proxies `/api/*` requests to `http://localhost:8099`).
- If Keycloak bearer authentication is enforced, store a valid JWT under `localStorage.setItem('gaharu_oidc_token', '<token>')` or attach your frontend OIDC login flow.

---

## Implemented Studio Features

- **Starter Diagram:** Opens with `ParallelGateway_Process.bpmn` (`Report Incident` → Parallel Gateway → `Approve Resolution` & `Report to PIC 1` → Parallel Gateway → End Event).
- **Live Linting (`Problems` Drawer):** Flags User Tasks without a defined Form (`A <User Task> should have a defined <Form>`), missing Start/End events, and disconnected elements; clicking a problem focuses and selects that element on the canvas.
- **Visual & XML Modes:** Toggle between the interactive `bpmn-js` canvas and raw XML editor from the bottom status bar.
- **Multi-Tab & Repository Support:** Create new blank diagrams (`+`), import local `.bpmn`/`.xml` files, open persisted models from PostgreSQL, and save drafts with optimistic lock protection.

---

## Verification

- **Backend build & tests:**
  ```bash
  mvn -f backend/pom.xml -o package
  ```
  Verified `BpmnParserServiceTest` (2/2 tests passing: XML metadata/bounds/AST extraction and XXE DOCTYPE rejection) and Quarkus package augmentation.
- **Frontend type-check & production bundle:**
  ```bash
  npm --prefix frontend run build
  ```
  Verified `tsc -b && vite build` passes with zero errors and generates `frontend/dist/`.
