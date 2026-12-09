import { useEffect, useRef } from 'react';
import BpmnModeler from 'bpmn-js/lib/Modeler';
import {
  BpmnPropertiesPanelModule,
  BpmnPropertiesProviderModule,
  ZeebePropertiesProviderModule,
} from 'bpmn-js-properties-panel';
import zeebeModdle from 'zeebe-bpmn-moddle/resources/zeebe.json';
import lintModule from 'bpmn-js-bpmnlint';
import minimapModule from 'diagram-js-minimap';
import { bpmnlintConfig } from '../config/bpmnlintConfig';
import type { LintProblem } from '../types/modeler';

import 'bpmn-js/dist/assets/diagram-js.css';
import 'bpmn-js/dist/assets/bpmn-js.css';
import 'bpmn-js/dist/assets/bpmn-font/css/bpmn-embedded.css';
import '@bpmn-io/properties-panel/dist/assets/properties-panel.css';
import 'diagram-js-minimap/assets/diagram-js-minimap.css';
import 'bpmn-js-bpmnlint/dist/assets/css/bpmn-js-bpmnlint.css';

interface BpmnCanvasProps {
  xml: string;
  showProperties: boolean;
  onModelerReady: (modeler: any) => void;
  onXmlChanged: (xml: string, problems: LintProblem[]) => void;
  onProblemsChanged: (problems: LintProblem[]) => void;
}

export function BpmnCanvas({
  xml,
  showProperties,
  onModelerReady,
  onXmlChanged,
  onProblemsChanged,
}: BpmnCanvasProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const propertiesRef = useRef<HTMLDivElement>(null);
  const modelerRef = useRef<any>(null);
  const lastImportedXmlRef = useRef<string>('');
  const latestProblemsRef = useRef<LintProblem[]>([]);

  useEffect(() => {
    if (!canvasRef.current || !propertiesRef.current) return;

    const modeler = new BpmnModeler({
      container: canvasRef.current,
      propertiesPanel: {
        parent: propertiesRef.current,
      },
      additionalModules: [
        BpmnPropertiesPanelModule,
        BpmnPropertiesProviderModule,
        ZeebePropertiesProviderModule,
        lintModule,
        minimapModule,
      ],
      moddleExtensions: {
        zeebe: zeebeModdle,
      },
      linting: {
        bpmnlint: bpmnlintConfig,
        active: true,
      },
    });

    modelerRef.current = modeler;
    onModelerReady(modeler);

    if (xml) {
      modeler
        .importXML(xml)
        .then(() => {
          lastImportedXmlRef.current = xml;
          const canvas = modeler.get('canvas');
          canvas.zoom('fit-viewport');
        })
        .catch((err: unknown) => {
          console.error('Failed to import BPMN XML:', err);
        });
    }

    const eventBus = modeler.get('eventBus');
    const elementRegistry = modeler.get('elementRegistry');

    eventBus.on('linting.completed', (event: { issues: Record<string, any[]> }) => {
      const flattened: LintProblem[] = [];
      for (const [elementId, issues] of Object.entries(event.issues || {})) {
        const el = elementRegistry.get(elementId);
        const elementName = el?.businessObject?.name || elementId;
        for (const issue of issues) {
          flattened.push({
            elementId,
            elementName,
            severity: issue.category === 'error' ? 'ERROR' : 'WARNING',
            ruleId: issue.rule,
            message: issue.message,
          });
        }
      }
      latestProblemsRef.current = flattened;
      onProblemsChanged(flattened);
    });

    let debounceTimer: ReturnType<typeof setTimeout>;
    eventBus.on('commandStack.changed', () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(async () => {
        try {
          const result = await modeler.saveXML({ format: true });
          if (result.xml) {
            lastImportedXmlRef.current = result.xml;
            onXmlChanged(result.xml, latestProblemsRef.current);
          }
        } catch {
          // Ignore transient serialization errors during intermediate drag states
        }
      }, 450);
    });

    return () => {
      clearTimeout(debounceTimer);
      modeler.destroy();
      modelerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const modeler = modelerRef.current;
    if (!modeler || !xml || xml === lastImportedXmlRef.current) return;

    modeler
      .importXML(xml)
      .then(() => {
        lastImportedXmlRef.current = xml;
        const canvas = modeler.get('canvas');
        canvas.zoom('fit-viewport');
      })
      .catch((err: unknown) => {
        console.error('Failed to import BPMN XML:', err);
      });
  }, [xml]);

  return (
    <div className="canvas-workspace">
      <div ref={canvasRef} className="bpmn-canvas-host" />
      <div
        ref={propertiesRef}
        className="bpmn-properties-host"
        style={{ display: showProperties ? 'block' : 'none' }}
      />
    </div>
  );
}
