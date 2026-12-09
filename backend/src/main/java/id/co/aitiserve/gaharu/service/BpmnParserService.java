package id.co.aitiserve.gaharu.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.NodeList;
import org.xml.sax.InputSource;

import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilder;
import javax.xml.parsers.DocumentBuilderFactory;
import java.io.StringReader;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;

@ApplicationScoped
public class BpmnParserService {

    public static final String BPMN_NS    = "http://www.omg.org/spec/BPMN/20100524/MODEL";
    public static final String BPMNDI_NS  = "http://www.omg.org/spec/BPMN/20100524/DI";
    public static final String DC_NS      = "http://www.omg.org/spec/DD/20100524/DC";
    public static final String DI_NS      = "http://www.omg.org/spec/DD/20100524/DI";
    public static final String ZEEBE_NS   = "http://camunda.org/schema/zeebe/1.0";
    public static final String MODELER_NS = "http://camunda.org/schema/modeler/1.0";

    @Inject
    ObjectMapper objectMapper;

    public record ParsedBpmn(
        String bpmnProcessId,
        String processName,
        String versionTag,
        boolean executable,
        String executionPlatform,
        String executionPlatformVersion,
        String documentation,
        String sha256,
        ObjectNode diagramJson,
        ArrayNode variablesSchema,
        List<ExtractedElement> elements
    ) {}

    public record ExtractedElement(
        String elementId,
        String elementType,
        String name,
        String sourceRef,
        String targetRef,
        Double x,
        Double y,
        Double width,
        Double height,
        ObjectNode properties
    ) {}

    public ParsedBpmn parse(String bpmnXml) {
        if (bpmnXml == null || bpmnXml.isBlank()) {
            throw new IllegalArgumentException("BPMN XML must not be blank");
        }
        try {
            Document doc = createSecureBuilder().parse(new InputSource(new StringReader(bpmnXml)));
            Element defs = doc.getDocumentElement();

            String platform = defs.getAttributeNS(MODELER_NS, "executionPlatform");
            String platformVer = defs.getAttributeNS(MODELER_NS, "executionPlatformVersion");

            Map<String, double[]> boundsByElement = extractBounds(doc);
            Map<String, List<double[]>> waypointsByEdge = extractWaypoints(doc);

            NodeList processes = doc.getElementsByTagNameNS(BPMN_NS, "process");
            if (processes.getLength() == 0) {
                throw new IllegalArgumentException("BPMN XML missing <bpmn:process> element");
            }

            Element processEl = (Element) processes.item(0);
            String processId = processEl.getAttribute("id");
            if (processId.isBlank()) {
                throw new IllegalArgumentException("<bpmn:process> must define an id attribute");
            }
            String processName = processEl.getAttribute("name");
            boolean executable = !processEl.hasAttribute("isExecutable")
                || Boolean.parseBoolean(processEl.getAttribute("isExecutable"));

            String versionTag = findFirstAttribute(processEl, ZEEBE_NS, "versionTag", "value");
            String documentation = findDirectTextContent(processEl, BPMN_NS, "documentation");
            ObjectNode processExtensions = extractDirectExtensionProperties(processEl);

            Map<String, ExtractedElement> elementsById = new LinkedHashMap<>();
            ArrayNode nodesJson = objectMapper.createArrayNode();
            ArrayNode flowsJson = objectMapper.createArrayNode();
            ArrayNode variablesSchema = objectMapper.createArrayNode();
            Set<String> seenVars = new LinkedHashSet<>();

            NodeList children = processEl.getChildNodes();
            for (int i = 0; i < children.getLength(); i++) {
                if (!(children.item(i) instanceof Element el)) continue;
                if (!BPMN_NS.equals(el.getNamespaceURI())) continue;

                String local = el.getLocalName();
                if ("extensionElements".equals(local) || "documentation".equals(local)) continue;

                String id = el.getAttribute("id");
                if (id.isBlank()) continue;

                String name = el.getAttribute("name");
                ObjectNode extProps = extractDirectExtensionProperties(el);
                collectVariablesFromElement(id, name, extProps, variablesSchema, seenVars);

                if ("sequenceFlow".equals(local)) {
                    String src = el.getAttribute("sourceRef");
                    String tgt = el.getAttribute("targetRef");
                    elementsById.put(id, new ExtractedElement(
                        id, "bpmn:SequenceFlow", name, src, tgt, null, null, null, null, extProps
                    ));

                    ObjectNode flowObj = flowsJson.addObject()
                        .put("id", id)
                        .put("name", name)
                        .put("sourceRef", src)
                        .put("targetRef", tgt);
                    List<double[]> wps = waypointsByEdge.get(id);
                    if (wps != null && !wps.isEmpty()) {
                        ArrayNode wpArr = flowObj.putArray("waypoints");
                        for (double[] wp : wps) {
                            wpArr.addObject().put("x", wp[0]).put("y", wp[1]);
                        }
                    }
                } else {
                    double[] b = boundsByElement.get(id);
                    Double x = b != null ? b[0] : null;
                    Double y = b != null ? b[1] : null;
                    Double w = b != null ? b[2] : null;
                    Double h = b != null ? b[3] : null;
                    String type = "bpmn:" + capitalize(local);

                    elementsById.put(id, new ExtractedElement(id, type, name, null, null, x, y, w, h, extProps));

                    ObjectNode nodeObj = nodesJson.addObject()
                        .put("id", id)
                        .put("type", type)
                        .put("name", name);
                    if (b != null) {
                        nodeObj.putObject("bounds")
                            .put("x", x).put("y", y).put("width", w).put("height", h);
                    }
                    if (!extProps.isEmpty()) {
                        nodeObj.set("extensions", extProps);
                    }
                }
            }

            ObjectNode diagramJson = objectMapper.createObjectNode();
            ObjectNode procObj = diagramJson.putObject("process")
                .put("id", processId)
                .put("name", processName)
                .put("executable", executable);
            if (versionTag != null && !versionTag.isBlank()) procObj.put("versionTag", versionTag);
            if (!platform.isBlank()) procObj.put("platform", platform);
            if (!platformVer.isBlank()) procObj.put("platformVersion", platformVer);
            if (documentation != null && !documentation.isBlank()) procObj.put("documentation", documentation);
            if (!processExtensions.isEmpty()) procObj.set("extensions", processExtensions);

            diagramJson.set("nodes", nodesJson);
            diagramJson.set("flows", flowsJson);

            return new ParsedBpmn(
                processId,
                processName,
                versionTag,
                executable,
                platform,
                platformVer,
                documentation,
                sha256(bpmnXml),
                diagramJson,
                variablesSchema,
                List.copyOf(elementsById.values())
            );
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalArgumentException("Invalid BPMN 2.0 XML: " + e.getMessage(), e);
        }
    }

    private DocumentBuilder createSecureBuilder() throws Exception {
        DocumentBuilderFactory dbf = DocumentBuilderFactory.newInstance();
        dbf.setNamespaceAware(true);
        dbf.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
        dbf.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
        dbf.setFeature("http://xml.org/sax/features/external-general-entities", false);
        dbf.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
        dbf.setXIncludeAware(false);
        dbf.setExpandEntityReferences(false);
        return dbf.newDocumentBuilder();
    }

    private Map<String, double[]> extractBounds(Document doc) {
        Map<String, double[]> map = new HashMap<>();
        NodeList shapes = doc.getElementsByTagNameNS(BPMNDI_NS, "BPMNShape");
        for (int i = 0; i < shapes.getLength(); i++) {
            Element shape = (Element) shapes.item(i);
            String ref = shape.getAttribute("bpmnElement");
            NodeList bounds = shape.getElementsByTagNameNS(DC_NS, "Bounds");
            if (!ref.isBlank() && bounds.getLength() > 0) {
                Element b = (Element) bounds.item(0);
                map.put(ref, new double[]{
                    parseDouble(b.getAttribute("x")),
                    parseDouble(b.getAttribute("y")),
                    parseDouble(b.getAttribute("width")),
                    parseDouble(b.getAttribute("height"))
                });
            }
        }
        return map;
    }

    private Map<String, List<double[]>> extractWaypoints(Document doc) {
        Map<String, List<double[]>> map = new HashMap<>();
        NodeList edges = doc.getElementsByTagNameNS(BPMNDI_NS, "BPMNEdge");
        for (int i = 0; i < edges.getLength(); i++) {
            Element edge = (Element) edges.item(i);
            String ref = edge.getAttribute("bpmnElement");
            if (ref.isBlank()) continue;
            NodeList wps = edge.getElementsByTagNameNS(DI_NS, "waypoint");
            List<double[]> points = new ArrayList<>();
            for (int j = 0; j < wps.getLength(); j++) {
                Element wp = (Element) wps.item(j);
                points.add(new double[]{parseDouble(wp.getAttribute("x")), parseDouble(wp.getAttribute("y"))});
            }
            map.put(ref, points);
        }
        return map;
    }

    private ObjectNode extractDirectExtensionProperties(Element element) {
        ObjectNode props = objectMapper.createObjectNode();
        Element extEl = findDirectChild(element, BPMN_NS, "extensionElements");
        if (extEl == null) return props;

        NodeList zeebeProps = extEl.getElementsByTagNameNS(ZEEBE_NS, "property");
        if (zeebeProps.getLength() > 0) {
            ObjectNode custom = props.putObject("extensionProperties");
            for (int i = 0; i < zeebeProps.getLength(); i++) {
                Element p = (Element) zeebeProps.item(i);
                custom.put(p.getAttribute("name"), p.getAttribute("value"));
            }
        }

        NodeList listeners = extEl.getElementsByTagNameNS(ZEEBE_NS, "executionListener");
        if (listeners.getLength() > 0) {
            ArrayNode arr = props.putArray("executionListeners");
            for (int i = 0; i < listeners.getLength(); i++) {
                Element l = (Element) listeners.item(i);
                arr.addObject()
                    .put("eventType", l.getAttribute("eventType"))
                    .put("type", l.getAttribute("type"));
            }
        }

        NodeList forms = extEl.getElementsByTagNameNS(ZEEBE_NS, "formDefinition");
        if (forms.getLength() > 0) {
            Element f = (Element) forms.item(0);
            props.putObject("formDefinition")
                .put("formKey", f.getAttribute("formKey"))
                .put("formId", f.getAttribute("formId"));
        }

        NodeList ioInputs = extEl.getElementsByTagNameNS(ZEEBE_NS, "input");
        if (ioInputs.getLength() > 0) {
            ArrayNode arr = props.putArray("inputs");
            for (int i = 0; i < ioInputs.getLength(); i++) {
                Element in = (Element) ioInputs.item(i);
                arr.addObject()
                    .put("source", in.getAttribute("source"))
                    .put("target", in.getAttribute("target"));
            }
        }

        NodeList ioOutputs = extEl.getElementsByTagNameNS(ZEEBE_NS, "output");
        if (ioOutputs.getLength() > 0) {
            ArrayNode arr = props.putArray("outputs");
            for (int i = 0; i < ioOutputs.getLength(); i++) {
                Element out = (Element) ioOutputs.item(i);
                arr.addObject()
                    .put("source", out.getAttribute("source"))
                    .put("target", out.getAttribute("target"));
            }
        }
        return props;
    }

    private void collectVariablesFromElement(
        String elementId,
        String elementName,
        ObjectNode extProps,
        ArrayNode variablesSchema,
        Set<String> seenVars
    ) {
        if (extProps.has("inputs")) {
            extProps.get("inputs").forEach(in -> {
                String target = in.path("target").asText("");
                if (!target.isBlank() && seenVars.add("IN:" + target + ":" + elementId)) {
                    variablesSchema.addObject()
                        .put("name", target)
                        .put("direction", "input")
                        .put("expression", in.path("source").asText(""))
                        .put("scopeElementId", elementId)
                        .put("scopeElementName", elementName);
                }
            });
        }
        if (extProps.has("outputs")) {
            extProps.get("outputs").forEach(out -> {
                String target = out.path("target").asText("");
                if (!target.isBlank() && seenVars.add("OUT:" + target + ":" + elementId)) {
                    variablesSchema.addObject()
                        .put("name", target)
                        .put("direction", "output")
                        .put("expression", out.path("source").asText(""))
                        .put("scopeElementId", elementId)
                        .put("scopeElementName", elementName);
                }
            });
        }
    }

    private Element findDirectChild(Element parent, String ns, String localName) {
        NodeList children = parent.getChildNodes();
        for (int i = 0; i < children.getLength(); i++) {
            if (children.item(i) instanceof Element el
                && ns.equals(el.getNamespaceURI())
                && localName.equals(el.getLocalName())) {
                return el;
            }
        }
        return null;
    }

    private String findFirstAttribute(Element parent, String ns, String tag, String attr) {
        NodeList list = parent.getElementsByTagNameNS(ns, tag);
        return list.getLength() > 0 ? ((Element) list.item(0)).getAttribute(attr) : null;
    }

    private String findDirectTextContent(Element parent, String ns, String tag) {
        Element el = findDirectChild(parent, ns, tag);
        return el != null ? el.getTextContent() : null;
    }

    private double parseDouble(String raw) {
        return raw == null || raw.isBlank() ? 0.0 : Double.parseDouble(raw);
    }

    private String capitalize(String s) {
        return s == null || s.isEmpty() ? s : Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }

    private String sha256(String input) throws Exception {
        byte[] hash = MessageDigest.getInstance("SHA-256").digest(input.getBytes(StandardCharsets.UTF_8));
        return HexFormat.of().formatHex(hash);
    }
}
