package id.co.aitiserve.gaharu.api;

import com.fasterxml.jackson.databind.JsonNode;
import id.co.aitiserve.gaharu.dto.ModelDtos.*;
import id.co.aitiserve.gaharu.service.ProcessModelService;
import io.quarkus.security.Authenticated;
import io.quarkus.security.identity.SecurityIdentity;
import jakarta.inject.Inject;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import java.util.List;
import java.util.UUID;

@Path("/api/v1/models")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@Authenticated
public class ProcessModelResource {

    @Inject ProcessModelService modelService;
    @Inject SecurityIdentity identity;

    @GET
    public List<ModelSummaryDto> list(
        @QueryParam("q") String query,
        @QueryParam("engine") String engine,
        @QueryParam("page") @DefaultValue("0") int page,
        @QueryParam("size") @DefaultValue("25") int size
    ) {
        return modelService.listModels(query, engine, page, size);
    }

    @POST
    public Response create(CreateModelRequest req) {
        if (req == null || req.fileName() == null || req.fileName().isBlank()) {
            throw new BadRequestException("fileName is required");
        }
        ModelDetailDto created = modelService.createModel(req, currentActor());
        return Response.status(Response.Status.CREATED).entity(created).build();
    }

    @GET
    @Path("/{id}")
    public ModelDetailDto get(@PathParam("id") UUID id, @QueryParam("version") Integer version) {
        return modelService.getModel(id, version);
    }

    @PUT
    @Path("/{id}")
    public ModelDetailDto saveDraft(@PathParam("id") UUID id, SaveDraftRequest req) {
        if (req == null || req.fileName() == null || req.fileName().isBlank()) {
            throw new BadRequestException("fileName is required");
        }
        return modelService.saveDraft(id, req);
    }

    @GET
    @Path("/{id}/xml")
    @Produces(MediaType.APPLICATION_XML)
    public Response getXml(@PathParam("id") UUID id, @QueryParam("version") Integer version) {
        ModelDetailDto detail = modelService.getModel(id, version);
        String safeFileName = detail.fileName() != null ? detail.fileName().replaceAll("[\r\n\"]", "_") : "model.bpmn";
        return Response.ok(detail.bpmnXml())
            .header("Content-Disposition", "inline; filename=\"" + safeFileName + "\"")
            .build();
    }

    @GET
    @Path("/{id}/json")
    public JsonNode getJson(@PathParam("id") UUID id, @QueryParam("version") Integer version) {
        return modelService.getModel(id, version).diagramJson();
    }

    @GET
    @Path("/{id}/versions")
    public List<VersionSummaryDto> listVersions(@PathParam("id") UUID id) {
        return modelService.listVersions(id);
    }

    @POST
    @Path("/{id}/versions")
    public Response publishVersion(@PathParam("id") UUID id, PublishVersionRequest req) {
        if (req == null || req.versionTag() == null || req.versionTag().isBlank()) {
            throw new BadRequestException("versionTag is required");
        }
        VersionSummaryDto published = modelService.publishVersion(id, req, currentActor());
        return Response.status(Response.Status.CREATED).entity(published).build();
    }

    @GET
    @Path("/search/elements")
    public List<ElementSearchHitDto> searchElements(
        @QueryParam("type") String elementType,
        @QueryParam("name") String name
    ) {
        return modelService.searchElements(elementType, name);
    }

    @POST
    @Path("/{id}/deploy")
    public DeploymentResultDto deploy(@PathParam("id") UUID id) {
        return modelService.deployModel(id, currentActor());
    }

    @DELETE
    @Path("/{id}")
    public Response delete(@PathParam("id") UUID id) {
        modelService.softDelete(id);
        return Response.noContent().build();
    }

    private String currentActor() {
        if (identity == null || identity.isAnonymous()) {
            return "anonymous";
        }
        return identity.getPrincipal().getName();
    }
}
