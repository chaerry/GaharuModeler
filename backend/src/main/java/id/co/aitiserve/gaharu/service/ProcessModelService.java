package id.co.aitiserve.gaharu.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import id.co.aitiserve.gaharu.dto.ModelDtos.*;
import id.co.aitiserve.gaharu.entity.*;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.Response;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@ApplicationScoped
public class ProcessModelService {

    @Inject BpmnParserService parserService;
    @Inject ObjectMapper objectMapper;

    public List<ModelSummaryDto> listModels(String query, String engine, int page, int size) {
        StringBuilder hql = new StringBuilder("deletedAt is null");
        if (query != null && !query.isBlank()) {
            hql.append(" and (lower(name) like ?1 or lower(fileName) like ?1 or lower(bpmnProcessId) like ?1)");
        }
        if (engine != null && !engine.isBlank()) {
            hql.append(query != null && !query.isBlank() ? " and targetEngine = ?2" : " and targetEngine = ?1");
        }
        hql.append(" order by updatedAt desc");

        List<ProcessModel> models;
        if (query != null && !query.isBlank() && engine != null && !engine.isBlank()) {
            models = ProcessModel.find(hql.toString(), "%" + query.toLowerCase() + "%", engine)
                .page(page, size).list();
        } else if (query != null && !query.isBlank()) {
            models = ProcessModel.find(hql.toString(), "%" + query.toLowerCase() + "%")
                .page(page, size).list();
        } else if (engine != null && !engine.isBlank()) {
            models = ProcessModel.find(hql.toString(), engine)
                .page(page, size).list();
        } else {
            models = ProcessModel.find(hql.toString()).page(page, size).list();
        }

        return models.stream().map(m -> {
            ProcessModelVersion ver = findVersion(m, m.currentVersionNum);
            return new ModelSummaryDto(
                m.id, m.fileName, m.bpmnProcessId, m.name, m.targetEngine, m.isExecutable,
                m.currentVersionNum, ver != null ? ver.versionTag : null, m.lockVersion,
                ver != null ? ver.errorCount : 0, ver != null ? ver.warningCount : 0, m.updatedAt
            );
        }).toList();
    }

    @Transactional
    public ModelDetailDto createModel(CreateModelRequest req, String actor) {
        var parsed = parserService.parse(req.bpmnXml());
        if (ProcessModel.find("bpmnProcessId = ?1 and deletedAt is null", parsed.bpmnProcessId()).count() > 0) {
            throw new WebApplicationException("Process ID already exists: " + parsed.bpmnProcessId(), Response.Status.CONFLICT);
        }

        ProcessModel model = new ProcessModel();
        model.fileName = req.fileName();
        model.bpmnProcessId = parsed.bpmnProcessId();
        model.name = parsed.processName();
        model.targetEngine = req.targetEngine() != null && !req.targetEngine().isBlank()
            ? req.targetEngine() : "Camunda 8.8";
        model.isExecutable = parsed.executable();
        model.currentVersionNum = 1;
        model.createdBy = actor;
        model.persist();

        ProcessModelVersion v1 = new ProcessModelVersion();
        v1.model = model;
        v1.versionNumber = 1;
        v1.status = "DRAFT";
        v1.createdBy = actor;
        applyParsedData(v1, req.bpmnXml(), parsed, List.of());
        v1.persist();

        return toDetailDto(model, v1);
    }

    public ModelDetailDto getModel(UUID id, Integer versionNumber) {
        ProcessModel model = requireModel(id);
        int targetVer = versionNumber != null ? versionNumber : model.currentVersionNum;
        ProcessModelVersion ver = requireVersion(model, targetVer);
        return toDetailDto(model, ver);
    }

    @Transactional
    public ModelDetailDto saveDraft(UUID id, SaveDraftRequest req) {
        ProcessModel model = requireModel(id);
        if (model.lockVersion != req.lockVersion()) {
            throw new WebApplicationException(
                "Optimistic lock conflict: expected " + model.lockVersion + " but got " + req.lockVersion(),
                Response.Status.CONFLICT
            );
        }

        var parsed = parserService.parse(req.bpmnXml());
        model.fileName = req.fileName();
        model.bpmnProcessId = parsed.bpmnProcessId();
        model.name = parsed.processName();
        if (req.targetEngine() != null && !req.targetEngine().isBlank()) {
            model.targetEngine = req.targetEngine();
        }
        model.isExecutable = parsed.executable();
        model.lockVersion += 1;
        model.updatedAt = OffsetDateTime.now();

        ProcessModelVersion draft = requireVersion(model, model.currentVersionNum);
        if (!"DRAFT".equals(draft.status)) {
            int nextVer = model.currentVersionNum + 1;
            ProcessModelVersion newDraft = new ProcessModelVersion();
            newDraft.model = model;
            newDraft.versionNumber = nextVer;
            newDraft.status = "DRAFT";
            applyParsedData(newDraft, req.bpmnXml(), parsed, req.problems());
            newDraft.persist();
            model.currentVersionNum = nextVer;
            draft = newDraft;
        } else {
            applyParsedData(draft, req.bpmnXml(), parsed, req.problems());
        }

        return toDetailDto(model, draft);
    }

    @Transactional
    public VersionSummaryDto publishVersion(UUID id, PublishVersionRequest req, String actor) {
        ProcessModel model = requireModel(id);
        ProcessModelVersion current = requireVersion(model, model.currentVersionNum);
        current.versionTag = req.versionTag();
        current.status = "PUBLISHED";
        current.updatedAt = OffsetDateTime.now();

        // Automatically open next editable DRAFT version
        int nextNum = model.currentVersionNum + 1;
        ProcessModelVersion nextDraft = new ProcessModelVersion();
        nextDraft.model = model;
        nextDraft.versionNumber = nextNum;
        nextDraft.versionTag = req.versionTag();
        nextDraft.status = "DRAFT";
        nextDraft.bpmnXml = current.bpmnXml;
        nextDraft.diagramJson = current.diagramJson;
        nextDraft.variablesSchema = current.variablesSchema;
        nextDraft.documentation = current.documentation;
        nextDraft.checksumSha256 = current.checksumSha256;
        nextDraft.createdBy = actor;
        nextDraft.persist();

        model.currentVersionNum = nextNum;
        model.lockVersion += 1;

        return new VersionSummaryDto(
            current.id, current.versionNumber, current.versionTag, current.status,
            current.checksumSha256, current.errorCount, current.warningCount, current.createdAt
        );
    }

    public List<VersionSummaryDto> listVersions(UUID id) {
        ProcessModel model = requireModel(id);
        return ProcessModelVersion.<ProcessModelVersion>find("model = ?1 order by versionNumber desc", model)
            .list().stream()
            .map(v -> new VersionSummaryDto(
                v.id, v.versionNumber, v.versionTag, v.status,
                v.checksumSha256, v.errorCount, v.warningCount, v.createdAt
            ))
            .toList();
    }

    public List<ElementSearchHitDto> searchElements(String elementType, String name) {
        List<ProcessElement> matches = ProcessElement.find(
            "(?1 is null or elementType = ?1) and (?2 is null or lower(name) like ?2)",
            elementType != null && !elementType.isBlank() ? elementType : null,
            name != null && !name.isBlank() ? "%" + name.toLowerCase() + "%" : null
        ).page(0, 50).list();

        return matches.stream()
            .filter(e -> e.modelVersion.model.deletedAt == null)
            .map(e -> new ElementSearchHitDto(
                e.modelVersion.model.id,
                e.modelVersion.model.fileName,
                e.modelVersion.model.bpmnProcessId,
                e.modelVersion.versionNumber,
                e.elementId,
                e.elementType,
                e.name,
                e.properties
            )).toList();
    }

    @Transactional
    public DeploymentResultDto deployModel(UUID id, String actor) {
        ProcessModel model = requireModel(id);
        ProcessModelVersion ver = requireVersion(model, model.currentVersionNum);

        if (ver.errorCount > 0) {
            throw new WebApplicationException(
                "Cannot deploy model with " + ver.errorCount + " validation error(s).",
                Response.Status.BAD_REQUEST
            );
        }

        // Persist deployment audit record (ready to wire io.camunda:camunda-client-java)
        ModelDeployment dep = new ModelDeployment();
        dep.modelVersion = ver;
        dep.engineTarget = model.targetEngine;
        dep.deploymentKey = "dep-" + UUID.randomUUID().toString().substring(0, 8);
        dep.processDefKey = model.bpmnProcessId + ":" + ver.versionNumber;
        dep.status = "DEPLOYED";
        dep.responsePayload = objectMapper.createObjectNode()
            .put("bpmnProcessId", model.bpmnProcessId)
            .put("version", ver.versionNumber)
            .put("engine", model.targetEngine);
        dep.deployedBy = actor;
        dep.persist();

        return new DeploymentResultDto(
            dep.id, ver.id, dep.engineTarget, dep.deploymentKey, dep.status, dep.deployedAt
        );
    }

    @Transactional
    public void softDelete(UUID id) {
        ProcessModel model = requireModel(id);
        model.deletedAt = OffsetDateTime.now();
    }

    private void applyParsedData(
        ProcessModelVersion ver,
        String bpmnXml,
        BpmnParserService.ParsedBpmn parsed,
        List<ValidationIssueDto> problems
    ) {
        ver.versionTag = parsed.versionTag();
        ver.bpmnXml = bpmnXml;
        ver.diagramJson = parsed.diagramJson();
        ver.variablesSchema = parsed.variablesSchema();
        ver.documentation = parsed.documentation();
        ver.checksumSha256 = parsed.sha256();
        ver.updatedAt = OffsetDateTime.now();

        ver.elements.clear();
        ver.validationIssues.clear();
        if (ver.id != null) {
            // Flush orphan removals before inserting replacements to satisfy uq_version_element
            ver.flush();
        }

        for (var ext : parsed.elements()) {
            ProcessElement pe = new ProcessElement();
            pe.modelVersion = ver;
            pe.elementId = ext.elementId();
            pe.elementType = ext.elementType();
            pe.name = ext.name();
            pe.sourceRef = ext.sourceRef();
            pe.targetRef = ext.targetRef();
            pe.boundsX = ext.x();
            pe.boundsY = ext.y();
            pe.boundsWidth = ext.width();
            pe.boundsHeight = ext.height();
            pe.properties = ext.properties();
            ver.elements.add(pe);
        }

        int errors = 0;
        int warnings = 0;
        if (problems != null) {
            for (var p : problems) {
                ModelValidationIssue issue = new ModelValidationIssue();
                issue.modelVersion = ver;
                issue.elementId = p.elementId();
                issue.elementName = p.elementName();
                issue.severity = p.severity();
                issue.ruleId = p.ruleId();
                issue.message = p.message();
                ver.validationIssues.add(issue);
                if ("ERROR".equalsIgnoreCase(p.severity())) errors++;
                else if ("WARNING".equalsIgnoreCase(p.severity())) warnings++;
            }
        }
        ver.errorCount = errors;
        ver.warningCount = warnings;
    }

    private ProcessModel requireModel(UUID id) {
        ProcessModel model = ProcessModel.findById(id);
        if (model == null || model.deletedAt != null) {
            throw new WebApplicationException("Model not found: " + id, Response.Status.NOT_FOUND);
        }
        return model;
    }

    private ProcessModelVersion findVersion(ProcessModel model, int versionNumber) {
        return ProcessModelVersion.find("model = ?1 and versionNumber = ?2", model, versionNumber).firstResult();
    }

    private ProcessModelVersion requireVersion(ProcessModel model, int versionNumber) {
        ProcessModelVersion ver = findVersion(model, versionNumber);
        if (ver == null) {
            throw new WebApplicationException("Version " + versionNumber + " not found", Response.Status.NOT_FOUND);
        }
        return ver;
    }

    private ModelDetailDto toDetailDto(ProcessModel model, ProcessModelVersion ver) {
        List<ValidationIssueDto> problems = ver.validationIssues.stream()
            .map(i -> new ValidationIssueDto(i.elementId, i.elementName, i.severity, i.ruleId, i.message))
            .toList();
        return new ModelDetailDto(
            model.id,
            model.fileName,
            model.bpmnProcessId,
            model.name,
            model.targetEngine,
            model.isExecutable,
            ver.versionNumber,
            ver.versionTag,
            ver.status,
            model.lockVersion,
            ver.bpmnXml,
            ver.diagramJson,
            ver.variablesSchema,
            ver.documentation,
            ver.errorCount,
            ver.warningCount,
            problems,
            ver.updatedAt
        );
    }
}
