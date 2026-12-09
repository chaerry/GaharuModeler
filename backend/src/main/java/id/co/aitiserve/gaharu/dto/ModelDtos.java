package id.co.aitiserve.gaharu.dto;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public final class ModelDtos {

    private ModelDtos() {}

    public record ValidationIssueDto(
        String elementId,
        String elementName,
        String severity,
        String ruleId,
        String message
    ) {}

    public record CreateModelRequest(
        String fileName,
        String targetEngine,
        String bpmnXml
    ) {}

    public record SaveDraftRequest(
        String fileName,
        String targetEngine,
        String bpmnXml,
        int lockVersion,
        List<ValidationIssueDto> problems
    ) {}

    public record PublishVersionRequest(
        String versionTag
    ) {}

    public record ModelSummaryDto(
        UUID id,
        String fileName,
        String bpmnProcessId,
        String name,
        String targetEngine,
        boolean executable,
        int currentVersionNumber,
        String versionTag,
        int lockVersion,
        int errorCount,
        int warningCount,
        OffsetDateTime updatedAt
    ) {}

    public record ModelDetailDto(
        UUID id,
        String fileName,
        String bpmnProcessId,
        String name,
        String targetEngine,
        boolean executable,
        int currentVersionNumber,
        String versionTag,
        String status,
        int lockVersion,
        String bpmnXml,
        JsonNode diagramJson,
        JsonNode variablesSchema,
        String documentation,
        int errorCount,
        int warningCount,
        List<ValidationIssueDto> problems,
        OffsetDateTime updatedAt
    ) {}

    public record VersionSummaryDto(
        UUID id,
        int versionNumber,
        String versionTag,
        String status,
        String checksumSha256,
        int errorCount,
        int warningCount,
        OffsetDateTime createdAt
    ) {}

    public record ElementSearchHitDto(
        UUID modelId,
        String fileName,
        String bpmnProcessId,
        int versionNumber,
        String elementId,
        String elementType,
        String elementName,
        JsonNode properties
    ) {}

    public record DeploymentResultDto(
        UUID deploymentId,
        UUID modelVersionId,
        String engineTarget,
        String deploymentKey,
        String status,
        OffsetDateTime deployedAt
    ) {}
}
