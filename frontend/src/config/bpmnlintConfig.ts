// Pre-bundled bpmnlint configuration & custom Zeebe/Camunda rules for Vite browser builds.
// Produces the exact orange warning diagnostics on User Tasks missing a Form, plus structural checks.

const userTaskFormRule = () => ({
  check(node: any, reporter: any) {
    if (node.$type === 'bpmn:UserTask') {
      const extElements = node.extensionElements?.values || [];
      const hasForm = extElements.some(
        (ext: any) =>
          ext.$type === 'zeebe:FormDefinition' &&
          (Boolean(ext.formKey) || Boolean(ext.formId) || Boolean(ext.externalReference))
      );
      if (!hasForm) {
        reporter.report(node.id, 'A <User Task> should have a defined <Form>');
      }
    }
  },
});

const startEventRequiredRule = () => ({
  check(node: any, reporter: any) {
    if (node.$type === 'bpmn:Process') {
      const hasStart = (node.flowElements || []).some(
        (el: any) => el.$type === 'bpmn:StartEvent'
      );
      if (!hasStart) {
        reporter.report(node.id, 'Process is missing a <Start Event>');
      }
    }
  },
});

const endEventRequiredRule = () => ({
  check(node: any, reporter: any) {
    if (node.$type === 'bpmn:Process') {
      const hasEnd = (node.flowElements || []).some(
        (el: any) => el.$type === 'bpmn:EndEvent'
      );
      if (!hasEnd) {
        reporter.report(node.id, 'Process is missing an <End Event>');
      }
    }
  },
});

const noDisconnectedRule = () => ({
  check(node: any, reporter: any) {
    if (
      node.$type !== 'bpmn:SequenceFlow' &&
      node.$parent?.$type === 'bpmn:Process' &&
      node.id &&
      (node.$type.endsWith('Task') ||
        node.$type.endsWith('Gateway') ||
        node.$type.endsWith('Event'))
    ) {
      const incoming = node.incoming || [];
      const outgoing = node.outgoing || [];
      if (incoming.length === 0 && outgoing.length === 0) {
        reporter.report(node.id, 'Element is disconnected from the process flow');
      }
    }
  },
});

const cache: Record<string, any> = {
  'bpmnlint/user-task-form': userTaskFormRule,
  'bpmnlint/start-event-required': startEventRequiredRule,
  'bpmnlint/end-event-required': endEventRequiredRule,
  'bpmnlint/no-disconnected': noDisconnectedRule,
};

export const bpmnlintConfig = {
  config: {
    rules: {
      'user-task-form': 'warn',
      'start-event-required': 'error',
      'end-event-required': 'warn',
      'no-disconnected': 'warn',
    },
  },
  resolver: {
    resolveRule(_pkg: string, ruleName: string) {
      const rule = cache[`bpmnlint/${ruleName}`];
      if (!rule) {
        throw new Error(`Unknown bpmnlint rule: ${ruleName}`);
      }
      return rule;
    },
  },
};
