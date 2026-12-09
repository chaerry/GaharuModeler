import type { FormSchema } from '../types/form';

export const DEFAULT_FORM_SCHEMA: FormSchema = {
  schemaVersion: 15,
  exporter: {
    name: 'Gaharu Modeller',
    version: '1.0.0',
  },
  type: 'default',
  id: 'Form_1g0294w',
  executionPlatform: 'Camunda Cloud',
  executionPlatformVersion: '8.8.0',
  components: [
    {
      id: 'field_text_1',
      type: 'textfield',
      key: 'applicantName',
      label: 'Applicant Name',
      description: 'Enter your full legal name',
      validate: {
        required: true,
        minLength: 2,
        maxLength: 100,
      },
    },
    {
      id: 'field_number_1',
      type: 'number',
      key: 'loanAmount',
      label: 'Requested Loan Amount ($)',
      defaultValue: 10000,
      validate: {
        required: true,
        min: 500,
        max: 500000,
      },
    },
    {
      id: 'field_select_1',
      type: 'select',
      key: 'employmentStatus',
      label: 'Employment Status',
      values: [
        { label: 'Full-time Employed', value: 'FULL_TIME' },
        { label: 'Self-Employed', value: 'SELF_EMPLOYED' },
        { label: 'Contractor', value: 'CONTRACTOR' },
        { label: 'Other', value: 'OTHER' },
      ],
      validate: {
        required: true,
      },
    },
    {
      id: 'field_textarea_1',
      type: 'textarea',
      key: 'loanPurpose',
      label: 'Purpose of Loan',
      description: 'Provide brief details on how the funds will be utilized.',
    },
    {
      id: 'field_checkbox_1',
      type: 'checkbox',
      key: 'termsAccepted',
      label: 'I accept the terms and conditions',
      validate: {
        required: true,
      },
    },
  ],
};

export function createBlankFormSchema(formId: string = `Form_${Math.random().toString(36).substring(2, 9)}`): FormSchema {
  return {
    schemaVersion: 15,
    exporter: {
      name: 'Gaharu Modeller',
      version: '1.0.0',
    },
    type: 'default',
    id: formId,
    executionPlatform: 'Camunda Cloud',
    executionPlatformVersion: '8.8.0',
    components: [
      {
        id: `field_${Date.now().toString().slice(-5)}`,
        type: 'textfield',
        key: 'textField1',
        label: 'Text field',
        validate: {
          required: false,
        },
      },
    ],
  };
}
