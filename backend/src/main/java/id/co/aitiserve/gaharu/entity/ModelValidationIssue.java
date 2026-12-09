package id.co.aitiserve.gaharu.entity;

import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "model_validation_issues")
public class ModelValidationIssue extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    public UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "model_version_id", nullable = false)
    public ProcessModelVersion modelVersion;

    @Column(name = "element_id", nullable = false, length = 255)
    public String elementId;

    @Column(name = "element_name", length = 512)
    public String elementName;

    @Column(nullable = false, length = 16)
    public String severity;

    @Column(name = "rule_id", nullable = false, length = 128)
    public String ruleId;

    @Column(nullable = false, columnDefinition = "TEXT")
    public String message;
}
