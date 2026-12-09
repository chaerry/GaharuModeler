-- Gaharu Modeller Initial Schema (PostgreSQL 16+)
-- Persists lossless BPMN 2.0 XML, parsed JSONB graph AST, normalized elements,
-- live bpmnlint diagnostics, and engine deployment history.

CREATE TABLE IF NOT EXISTS process_models (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_name           VARCHAR(255) NOT NULL,
    bpmn_process_id     VARCHAR(255) NOT NULL,
    name                VARCHAR(255),
    target_engine       VARCHAR(64)  NOT NULL DEFAULT 'Camunda 8.8',
    is_executable       BOOLEAN      NOT NULL DEFAULT TRUE,
    current_version_num INTEGER      NOT NULL DEFAULT 1,
    lock_version        INTEGER      NOT NULL DEFAULT 0,
    created_by          VARCHAR(128),
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,

    CONSTRAINT uq_process_models_bpmn_id UNIQUE (bpmn_process_id)
);

CREATE INDEX IF NOT EXISTS idx_process_models_updated_at
    ON process_models (updated_at DESC)
    WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS process_model_versions (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    model_id            UUID         NOT NULL REFERENCES process_models(id) ON DELETE CASCADE,
    version_number      INTEGER      NOT NULL,
    version_tag         VARCHAR(64),
    status              VARCHAR(20)  NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
    bpmn_xml            TEXT         NOT NULL,
    diagram_json        JSONB        NOT NULL,
    variables_schema    JSONB        NOT NULL DEFAULT '[]'::jsonb,
    documentation       TEXT,
    checksum_sha256     CHAR(64)     NOT NULL,
    error_count         INTEGER      NOT NULL DEFAULT 0,
    warning_count       INTEGER      NOT NULL DEFAULT 0,
    created_by          VARCHAR(128),
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_model_version UNIQUE (model_id, version_number)
);

CREATE INDEX IF NOT EXISTS idx_pmv_model_version
    ON process_model_versions (model_id, version_number DESC);

CREATE INDEX IF NOT EXISTS idx_pmv_diagram_json_gin
    ON process_model_versions USING GIN (diagram_json jsonb_path_ops);

CREATE TABLE IF NOT EXISTS process_elements (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    model_version_id    UUID         NOT NULL REFERENCES process_model_versions(id) ON DELETE CASCADE,
    element_id          VARCHAR(255) NOT NULL,
    element_type        VARCHAR(128) NOT NULL,
    name                VARCHAR(512),
    source_ref          VARCHAR(255),
    target_ref          VARCHAR(255),
    bounds_x            DOUBLE PRECISION,
    bounds_y            DOUBLE PRECISION,
    bounds_width        DOUBLE PRECISION,
    bounds_height       DOUBLE PRECISION,
    properties          JSONB        NOT NULL DEFAULT '{}'::jsonb,

    CONSTRAINT uq_version_element UNIQUE (model_version_id, element_id)
);

CREATE INDEX IF NOT EXISTS idx_elements_type_name
    ON process_elements (element_type, name);

CREATE INDEX IF NOT EXISTS idx_elements_properties_gin
    ON process_elements USING GIN (properties jsonb_path_ops);

CREATE TABLE IF NOT EXISTS model_validation_issues (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    model_version_id    UUID         NOT NULL REFERENCES process_model_versions(id) ON DELETE CASCADE,
    element_id          VARCHAR(255) NOT NULL,
    element_name        VARCHAR(512),
    severity            VARCHAR(16)  NOT NULL CHECK (severity IN ('ERROR', 'WARNING', 'INFO')),
    rule_id             VARCHAR(128) NOT NULL,
    message             TEXT         NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_validation_version
    ON model_validation_issues (model_version_id, severity);

CREATE TABLE IF NOT EXISTS model_deployments (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    model_version_id    UUID         NOT NULL REFERENCES process_model_versions(id) ON DELETE RESTRICT,
    engine_target       VARCHAR(64)  NOT NULL,
    deployment_key      VARCHAR(255),
    process_def_key     VARCHAR(255),
    status              VARCHAR(32)  NOT NULL CHECK (status IN ('PENDING', 'DEPLOYED', 'FAILED')),
    response_payload    JSONB,
    deployed_by         VARCHAR(128),
    deployed_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_process_models_updated ON process_models;
CREATE TRIGGER trg_process_models_updated
    BEFORE UPDATE ON process_models
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_process_model_versions_updated ON process_model_versions;
CREATE TRIGGER trg_process_model_versions_updated
    BEFORE UPDATE ON process_model_versions
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
