/// <reference types="vite/client" />

declare module 'bpmn-js/lib/Modeler' {
  const BpmnModeler: any;
  export default BpmnModeler;
}
declare module 'bpmn-js-properties-panel' {
  export const BpmnPropertiesPanelModule: any;
  export const BpmnPropertiesProviderModule: any;
  export const ZeebePropertiesProviderModule: any;
}
declare module 'zeebe-bpmn-moddle/resources/zeebe.json' {
  const zeebeModdle: any;
  export default zeebeModdle;
}
declare module 'bpmn-js-bpmnlint' {
  const lintModule: any;
  export default lintModule;
}
declare module 'diagram-js-minimap' {
  const minimapModule: any;
  export default minimapModule;
}
