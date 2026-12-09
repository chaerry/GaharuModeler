-- Align checksum_sha256 column type with JPA String(64) mapping (VARCHAR(64))
ALTER TABLE process_model_versions
    ALTER COLUMN checksum_sha256 TYPE VARCHAR(64);
