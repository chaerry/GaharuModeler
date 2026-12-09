export interface FormComponent {
  id: string;
  type: string;
  key: string;
  label?: string;
  description?: string;
  defaultValue?: any;
  validate?: {
    required?: boolean;
    minLength?: number;
    maxLength?: number;
    min?: number;
    max?: number;
    pattern?: string;
    [key: string]: any;
  };
  values?: Array<{ label: string; value: any }>;
  components?: FormComponent[];
  [key: string]: any;
}

export interface FormSchema {
  schemaVersion: number;
  exporter: {
    name: string;
    version: string;
  };
  type: string;
  id: string;
  components: FormComponent[];
  executionPlatform?: string;
  executionPlatformVersion?: string;
}

export interface FormPaletteCategory {
  title: string;
  items: Array<{
    type: string;
    label: string;
    iconName: string;
  }>;
}
