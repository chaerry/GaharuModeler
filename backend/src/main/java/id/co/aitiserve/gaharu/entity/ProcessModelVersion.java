package id.co.aitiserve.gaharu.entity;

import com.fasterxml.jackson.databind.JsonNode;
import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "process_model_versions")
public class ProcessModelVersion extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    public UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "model_id", nullable = false)
    public ProcessModel model;

    @Column(name = "version_number", nullable = false)
    public int versionNumber;

    @Column(name = "version_tag", length = 64)
    public String versionTag;

    @Column(nullable = false, length = 20)
    public String status = "DRAFT";

    @Column(name = "bpmn_xml", nullable = false, columnDefinition = "TEXT")
    public String bpmnXml;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "diagram_json", nullable = false, columnDefinition = "jsonb")
    public JsonNode diagramJson;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "variables_schema", nullable = false, columnDefinition = "jsonb")
    public JsonNode variablesSchema;

    @Column(columnDefinition = "TEXT")
    public String documentation;

    @Column(name = "checksum_sha256", nullable = false, length = 64)
    public String checksumSha256;

    @Column(name = "error_count", nullable = false)
    public int errorCount;

    @Column(name = "warning_count", nullable = false)
    public int warningCount;

    @Column(name = "created_by", length = 128)
    public String createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    public OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "updated_at", nullable = false)
    public OffsetDateTime updatedAt = OffsetDateTime.now();

    @OneToMany(mappedBy = "modelVersion", cascade = CascadeType.ALL, orphanRemoval = true)
    public List<ProcessElement> elements = new ArrayList<>();

    @OneToMany(mappedBy = "modelVersion", cascade = CascadeType.ALL, orphanRemoval = true)
    public List<ModelValidationIssue> validationIssues = new ArrayList<>();
}
