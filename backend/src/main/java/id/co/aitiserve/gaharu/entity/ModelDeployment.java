package id.co.aitiserve.gaharu.entity;

import com.fasterxml.jackson.databind.JsonNode;
import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "model_deployments")
public class ModelDeployment extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    public UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "model_version_id", nullable = false)
    public ProcessModelVersion modelVersion;

    @Column(name = "engine_target", nullable = false, length = 64)
    public String engineTarget;

    @Column(name = "deployment_key", length = 255)
    public String deploymentKey;

    @Column(name = "process_def_key", length = 255)
    public String processDefKey;

    @Column(nullable = false, length = 32)
    public String status;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "response_payload", columnDefinition = "jsonb")
    public JsonNode responsePayload;

    @Column(name = "deployed_by", length = 128)
    public String deployedBy;

    @Column(name = "deployed_at", nullable = false)
    public OffsetDateTime deployedAt = OffsetDateTime.now();
}
