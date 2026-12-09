package id.co.aitiserve.gaharu.entity;

import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "process_models")
public class ProcessModel extends PanacheEntityBase {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    public UUID id;

    @Column(name = "file_name", nullable = false, length = 255)
    public String fileName;

    @Column(name = "bpmn_process_id", nullable = false, unique = true, length = 255)
    public String bpmnProcessId;

    @Column(length = 255)
    public String name;

    @Column(name = "target_engine", nullable = false, length = 64)
    public String targetEngine = "Camunda 8.8";

    @Column(name = "is_executable", nullable = false)
    public boolean isExecutable = true;

    @Column(name = "current_version_num", nullable = false)
    public int currentVersionNum = 1;

    @Column(name = "lock_version", nullable = false)
    public int lockVersion = 0;

    @Column(name = "created_by", length = 128)
    public String createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    public OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "updated_at", nullable = false)
    public OffsetDateTime updatedAt = OffsetDateTime.now();

    @Column(name = "deleted_at")
    public OffsetDateTime deletedAt;

    @OneToMany(mappedBy = "model", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("versionNumber DESC")
    public List<ProcessModelVersion> versions = new ArrayList<>();
}
