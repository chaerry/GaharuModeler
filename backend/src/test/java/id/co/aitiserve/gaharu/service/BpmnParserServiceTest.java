package id.co.aitiserve.gaharu.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class BpmnParserServiceTest {

    private static final String SAMPLE_XML = """
        <?xml version="1.0" encoding="UTF-8"?>
        <bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"
                          xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
                          xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"
                          xmlns:zeebe="http://camunda.org/schema/zeebe/1.0"
                          xmlns:modeler="http://camunda.org/schema/modeler/1.0"
                          id="Definitions_1"
                          targetNamespace="http://bpmn.io/schema/bpmn"
                          modeler:executionPlatform="Camunda Cloud"
                          modeler:executionPlatformVersion="8.8.0">
          <bpmn:process id="ParallelGateway_Process" name="Parallel Gateway" isExecutable="true">
            <bpmn:extensionElements>
              <zeebe:versionTag value="v.0.0.1" />
            </bpmn:extensionElements>
            <bpmn:startEvent id="StartEvent_1" />
            <bpmn:userTask id="Activity_Report" name="Report Incident" />
            <bpmn:parallelGateway id="Gateway_Split" />
            <bpmn:sequenceFlow id="Flow_1" sourceRef="StartEvent_1" targetRef="Activity_Report" />
          </bpmn:process>
          <bpmndi:BPMNDiagram id="BPMNDiagram_1">
            <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="ParallelGateway_Process">
              <bpmndi:BPMNShape id="Activity_Report_di" bpmnElement="Activity_Report">
                <dc:Bounds x="240" y="170" width="100" height="80" />
              </bpmndi:BPMNShape>
            </bpmndi:BPMNPlane>
          </bpmndi:BPMNDiagram>
        </bpmn:definitions>
        """;

    @Test
    void parsesProcessMetadataNodesFlowsAndBounds() {
        BpmnParserService service = new BpmnParserService();
        service.objectMapper = new ObjectMapper();

        var parsed = service.parse(SAMPLE_XML);

        assertEquals("ParallelGateway_Process", parsed.bpmnProcessId());
        assertEquals("Parallel Gateway", parsed.processName());
        assertEquals("v.0.0.1", parsed.versionTag());
        assertTrue(parsed.executable());
        assertEquals("Camunda Cloud", parsed.executionPlatform());
        assertEquals("8.8.0", parsed.executionPlatformVersion());
        assertEquals(4, parsed.elements().size());
        assertEquals(3, parsed.diagramJson().get("nodes").size());
        assertEquals(1, parsed.diagramJson().get("flows").size());
        assertEquals(240.0, parsed.diagramJson().get("nodes").get(1).get("bounds").get("x").asDouble());
    }

    @Test
    void rejectsXxeDoctypePayloads() {
        BpmnParserService service = new BpmnParserService();
        service.objectMapper = new ObjectMapper();

        String xxe = """
            <?xml version="1.0"?>
            <!DOCTYPE foo [ <!ENTITY xxe SYSTEM "file:///etc/passwd"> ]>
            <bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL">
              <bpmn:process id="Evil">&xxe;</bpmn:process>
            </bpmn:definitions>
            """;

        assertThrows(IllegalArgumentException.class, () -> service.parse(xxe));
    }
}
