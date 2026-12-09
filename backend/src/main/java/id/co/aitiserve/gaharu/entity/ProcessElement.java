package id.co.aitiserve.gaharu.entity;

import com.fasterxml.jackson.databind.JsonNode;
import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import java.util.UUID;

@Entity
@Table(name = "process_elements")
public class ProcessElement extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    public UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "model_version_id", nullable = false)
    public ProcessModelVersion modelVersion;

    @Column(name = "element_id", nullable = false, length = 255)
    public String elementId;

    @Column(name = "element_type", nullable = false, length = 128)
    public String elementType;

    @Column(length = 512)
    public String name;

    @Column(name = "source_ref", length = 255)
    public String sourceRef;

    @Column(name = "target_ref", length = 255)
    public String targetRef;

    @Column(name = "bounds_x")
    public Double boundsX;

    @Column(name = "bounds_y")
    public Double boundsY;

    @Column(name = "bounds_width")
    public Double boundsWidth;

    @Column(name = "bounds_height")
    public Double boundsHeight;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    public JsonNode properties;
}
