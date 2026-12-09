import React, { useState, useMemo } from 'react';
import {
  Type,
  AlignLeft,
  Hash,
  Calendar,
  Code,
  FileUp,
  CheckSquare,
  List,
  CircleDot,
  Check,
  Tags,
  FileText,
  Image as ImageIcon,
  Table as TableIcon,
  Globe,
  FileSearch,
  MoveVertical,
  SeparatorHorizontal,
  Folder,
  Layers,
  Monitor,
  Trash2,
  Plus,
  ArrowUp,
  ArrowDown,
  Settings,
  AlertCircle,
} from 'lucide-react';
import type { FormSchema, FormComponent } from '../types/form';

interface FormCanvasProps {
  schema: FormSchema;
  onSchemaChanged: (schema: FormSchema) => void;
  showProperties: boolean;
  fileName?: string;
  onFileNameChange?: (name: string) => void;
}

const CATEGORIES = [
  {
    title: 'Input',
    items: [
      { type: 'textfield', label: 'Text field', icon: Type },
      { type: 'textarea', label: 'Text area', icon: AlignLeft },
      { type: 'number', label: 'Number', icon: Hash },
      { type: 'datetime', label: 'Date time', icon: Calendar },
      { type: 'expression', label: 'Expression', icon: Code },
      { type: 'file', label: 'File picker', icon: FileUp },
    ],
  },
  {
    title: 'Selection',
    items: [
      { type: 'checkbox', label: 'Checkbox', icon: CheckSquare },
      { type: 'checklist', label: 'Checkbox group', icon: List },
      { type: 'radio', label: 'Radio group', icon: CircleDot },
      { type: 'select', label: 'Select', icon: Check },
      { type: 'taglist', label: 'Tag list', icon: Tags },
    ],
  },
  {
    title: 'Presentation',
    items: [
      { type: 'textview', label: 'Text view', icon: FileText },
      { type: 'image', label: 'Image view', icon: ImageIcon },
      { type: 'table', label: 'Table', icon: TableIcon },
      { type: 'html', label: 'HTML view', icon: Globe },
      { type: 'document', label: 'Document preview', icon: FileSearch },
      { type: 'spacer', label: 'Spacer', icon: MoveVertical },
      { type: 'separator', label: 'Separator', icon: SeparatorHorizontal },
    ],
  },
  {
    title: 'Containers',
    items: [
      { type: 'group', label: 'Group', icon: Folder },
      { type: 'dynamiclist', label: 'Dynamic list', icon: Layers },
      { type: 'iframe', label: 'iFrame', icon: Monitor },
    ],
  },
];

export function FormCanvas({
  schema,
  onSchemaChanged,
  showProperties,
  fileName,
  onFileNameChange,
}: FormCanvasProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(
    schema.components[0]?.id || null
  );
  const [activeTab, setActiveTab] = useState<'Design' | 'Preview' | 'JSON'>('Design');

  const selectedComponent = useMemo(() => {
    return schema.components.find((c) => c.id === selectedComponentId) || null;
  }, [schema.components, selectedComponentId]);

  const filteredCategories = useMemo(() => {
    if (!searchQuery.trim()) return CATEGORIES;
    const q = searchQuery.toLowerCase();
    return CATEGORIES.map((cat) => ({
      ...cat,
      items: cat.items.filter((item) => item.label.toLowerCase().includes(q)),
    })).filter((cat) => cat.items.length > 0);
  }, [searchQuery]);

  const handleAddComponent = (type: string, label: string) => {
    const newId = `field_${Math.random().toString(36).substring(2, 8)}`;
    const newKey = `fieldKey_${schema.components.length + 1}`;
    const newComp: FormComponent = {
      id: newId,
      type,
      key: newKey,
      label,
      validate: {
        required: false,
      },
    };
    if (type === 'select' || type === 'radio' || type === 'checklist') {
      newComp.values = [
        { label: 'Option 1', value: 'option1' },
        { label: 'Option 2', value: 'option2' },
      ];
    }
    const updated = {
      ...schema,
      components: [...schema.components, newComp],
    };
    onSchemaChanged(updated);
    setSelectedComponentId(newId);
  };

  const handleUpdateComponent = (patch: Partial<FormComponent>) => {
    if (!selectedComponentId) return;
    const updatedComponents = schema.components.map((c) =>
      c.id === selectedComponentId ? { ...c, ...patch } : c
    );
    onSchemaChanged({ ...schema, components: updatedComponents });
  };

  const handleDeleteComponent = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const updatedComponents = schema.components.filter((c) => c.id !== id);
    onSchemaChanged({ ...schema, components: updatedComponents });
    if (selectedComponentId === id) {
      setSelectedComponentId(updatedComponents[0]?.id || null);
    }
  };

  const handleMoveComponent = (index: number, direction: 'up' | 'down', e: React.MouseEvent) => {
    e.stopPropagation();
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= schema.components.length) return;
    const comps = [...schema.components];
    const [moved] = comps.splice(index, 1);
    comps.splice(newIndex, 0, moved);
    onSchemaChanged({ ...schema, components: comps });
  };

  const renderComponentPreview = (comp: FormComponent) => {
    const isSelected = comp.id === selectedComponentId;
    return (
      <div
        key={comp.id}
        onClick={() => setSelectedComponentId(comp.id)}
        style={{
          padding: '16px',
          background: isSelected ? 'var(--bg-active, #eff6ff)' : '#ffffff',
          border: isSelected ? '2px solid var(--accent-blue, #2563eb)' : '1px solid var(--border-glass, #cbd5e1)',
          borderRadius: '8px',
          cursor: 'pointer',
          position: 'relative',
          transition: 'all 0.15s ease',
          boxShadow: isSelected ? '0 4px 12px rgba(37, 99, 235, 0.1)' : '0 1px 3px rgba(0,0,0,0.02)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontWeight: '600', fontSize: '13px', color: 'var(--text-main, #0f172a)' }}>
              {comp.label || comp.type}
            </span>
            {comp.validate?.required && <span style={{ color: '#dc2626', fontSize: '13px' }}>*</span>}
            <span style={{ fontSize: '11px', padding: '2px 6px', background: '#f1f5f9', borderRadius: '4px', color: '#64748b' }}>
              {comp.key}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }} onClick={(e) => e.stopPropagation()}>
            <button
              className="icon-btn"
              title="Move Up"
              onClick={(e) => {
                const idx = schema.components.findIndex((c) => c.id === comp.id);
                handleMoveComponent(idx, 'up', e);
              }}
            >
              <ArrowUp size={13} />
            </button>
            <button
              className="icon-btn"
              title="Move Down"
              onClick={(e) => {
                const idx = schema.components.findIndex((c) => c.id === comp.id);
                handleMoveComponent(idx, 'down', e);
              }}
            >
              <ArrowDown size={13} />
            </button>
            <button
              className="icon-btn text-red-600 hover:bg-red-50"
              title="Delete component"
              onClick={(e) => handleDeleteComponent(comp.id, e)}
            >
              <Trash2 size={13} />
            </button>
          </div>
        </div>

        {/* Input mockup based on type */}
        {comp.type === 'textarea' ? (
          <div style={{ height: '72px', border: '1px solid var(--border-glass)', borderRadius: '6px', background: '#f8fafc' }} />
        ) : comp.type === 'checkbox' ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '4px 0' }}>
            <div style={{ width: '16px', height: '16px', border: '1px solid #cbd5e1', borderRadius: '4px', background: '#fff' }} />
            <span style={{ fontSize: '12px', color: '#475569' }}>{comp.label}</span>
          </div>
        ) : comp.type === 'select' || comp.type === 'radio' ? (
          <div style={{ height: '36px', border: '1px solid var(--border-glass)', borderRadius: '6px', background: '#f8fafc', display: 'flex', alignItems: 'center', padding: '0 12px', justifyContent: 'space-between' }}>
            <span style={{ color: '#94a3b8', fontSize: '12px' }}>Select an option...</span>
          </div>
        ) : comp.type === 'spacer' ? (
          <div style={{ height: '20px', borderBottom: '1px dashed #cbd5e1' }} />
        ) : comp.type === 'separator' ? (
          <div style={{ height: '1px', background: '#cbd5e1', margin: '8px 0' }} />
        ) : (
          <div style={{ height: '36px', border: '1px solid var(--border-glass)', borderRadius: '6px', background: '#f8fafc', display: 'flex', alignItems: 'center', padding: '0 12px' }}>
            <span style={{ color: '#94a3b8', fontSize: '12px' }}>{comp.description || `Enter ${comp.label || 'value'}...`}</span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', width: '100%', height: '100%', overflow: 'hidden', background: '#f8fafc' }}>
      {/* Left Components Palette */}
      <div
        style={{
          width: '260px',
          background: '#ffffff',
          borderRight: '1px solid var(--border-glass, #cbd5e1)',
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
        }}
      >
        <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border-subtle, #e2e8f0)' }}>
          <h3 style={{ fontSize: '13px', fontWeight: '700', color: '#0f172a', marginBottom: '8px' }}>
            Components
          </h3>
          <input
            type="text"
            className="form-input"
            placeholder="Search components"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ width: '100%', padding: '6px 10px', fontSize: '12px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
          />
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '12px' }}>
          {filteredCategories.map((cat) => (
            <div key={cat.title} style={{ marginBottom: '16px' }}>
              <div style={{ fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', color: '#64748b', marginBottom: '8px', letterSpacing: '0.05em' }}>
                {cat.title}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
                {cat.items.map((item) => {
                  const IconComp = item.icon;
                  return (
                    <button
                      key={item.type}
                      onClick={() => handleAddComponent(item.type, item.label)}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        padding: '12px 8px',
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = 'var(--accent-blue, #2563eb)';
                        e.currentTarget.style.background = '#eff6ff';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = '#e2e8f0';
                        e.currentTarget.style.background = '#f8fafc';
                      }}
                    >
                      <IconComp size={18} style={{ color: 'var(--accent-blue, #2563eb)' }} />
                      <span style={{ fontSize: '11px', fontWeight: '500', color: '#334155', textAlign: 'center' }}>
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Center Canvas / Form Definition / Preview */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
        <div style={{ padding: '12px 20px', background: '#ffffff', borderBottom: '1px solid var(--border-glass)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: '13px', fontWeight: '600', color: '#0f172a' }}>
            {activeTab === 'Design' ? 'Form Definition' : activeTab === 'Preview' ? 'Form Preview' : 'Form JSON Schema'}
          </div>
          <div style={{ display: 'flex', gap: '4px', background: '#f1f5f9', padding: '2px', borderRadius: '6px' }}>
            {(['Design', 'Preview', 'JSON'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setActiveTab(t)}
                style={{
                  padding: '4px 12px',
                  fontSize: '12px',
                  borderRadius: '4px',
                  border: 'none',
                  background: activeTab === t ? '#ffffff' : 'transparent',
                  color: activeTab === t ? '#2563eb' : '#64748b',
                  fontWeight: activeTab === t ? '600' : '500',
                  cursor: 'pointer',
                  boxShadow: activeTab === t ? '0 1px 2px rgba(0,0,0,0.05)' : 'none',
                }}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '24px', background: '#f8fafc' }}>
          {activeTab === 'Design' ? (
            <div style={{ maxWidth: '640px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {schema.components.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>
                  <p>No components added yet. Click components on the left palette to build your form.</p>
                </div>
              ) : (
                schema.components.map((comp) => renderComponentPreview(comp))
              )}
            </div>
          ) : activeTab === 'Preview' ? (
            <div style={{ maxWidth: '640px', margin: '0 auto', background: '#ffffff', padding: '32px', borderRadius: '12px', border: '1px solid #cbd5e1', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>
              <h2 style={{ fontSize: '20px', fontWeight: '700', marginBottom: '20px', color: '#0f172a' }}>
                Form Preview ({schema.id})
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {schema.components.map((comp) => (
                  <div key={comp.id} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label style={{ fontSize: '13px', fontWeight: '600', color: '#334155' }}>
                      {comp.label || comp.key}
                      {comp.validate?.required && <span style={{ color: '#dc2626', marginLeft: '4px' }}>*</span>}
                    </label>
                    {comp.description && <span style={{ fontSize: '11px', color: '#64748b' }}>{comp.description}</span>}
                    {comp.type === 'textarea' ? (
                      <textarea className="form-input" style={{ minHeight: '80px', padding: '8px' }} placeholder={`Enter ${comp.label}...`} />
                    ) : comp.type === 'checkbox' ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <input type="checkbox" />
                        <span style={{ fontSize: '13px' }}>{comp.label}</span>
                      </div>
                    ) : comp.type === 'select' ? (
                      <select className="form-input" style={{ padding: '8px' }}>
                        <option value="">Select...</option>
                        {comp.values?.map((v, i) => (
                          <option key={i} value={v.value}>{v.label}</option>
                        ))}
                      </select>
                    ) : (
                      <input type={comp.type === 'number' ? 'number' : 'text'} className="form-input" style={{ padding: '8px' }} placeholder={`Enter ${comp.label}...`} />
                    )}
                  </div>
                ))}
                <button className="btn-primary" style={{ marginTop: '16px', padding: '10px', justifyContent: 'center' }} onClick={() => alert('Form submitted successfully!')}>
                  Submit Form
                </button>
              </div>
            </div>
          ) : (
            <div style={{ maxWidth: '800px', margin: '0 auto', background: '#0f172a', padding: '20px', borderRadius: '8px', color: '#38bdf8', fontFamily: 'monospace', fontSize: '12px', overflowX: 'auto' }}>
              <pre>{JSON.stringify(schema, null, 2)}</pre>
            </div>
          )}
        </div>
      </div>

      {/* Right Properties Panel */}
      {showProperties && (
        <div
          style={{
            width: '320px',
            background: '#ffffff',
            borderLeft: '1px solid var(--border-glass, #cbd5e1)',
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            overflowY: 'auto',
            padding: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Settings size={16} style={{ color: '#2563eb' }} />
              <span style={{ fontWeight: '700', fontSize: '13px', color: '#0f172a' }}>
                {selectedComponent ? `Component: ${selectedComponent.type}` : 'General Form Properties'}
              </span>
            </div>
          </div>

          {selectedComponent ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="form-group">
                <label className="form-label">Field ID / Key</label>
                <input
                  type="text"
                  className="form-input"
                  value={selectedComponent.key}
                  onChange={(e) => handleUpdateComponent({ key: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Label</label>
                <input
                  type="text"
                  className="form-input"
                  value={selectedComponent.label || ''}
                  onChange={(e) => handleUpdateComponent({ label: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Description</label>
                <input
                  type="text"
                  className="form-input"
                  value={selectedComponent.description || ''}
                  onChange={(e) => handleUpdateComponent({ description: e.target.value })}
                  placeholder="Helper text..."
                />
              </div>

              <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '12px', marginTop: '4px' }}>
                <span style={{ fontSize: '12px', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '10px' }}>
                  Validation Rules
                </span>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer', marginBottom: '10px' }}>
                  <input
                    type="checkbox"
                    checked={selectedComponent.validate?.required || false}
                    onChange={(e) =>
                      handleUpdateComponent({
                        validate: { ...selectedComponent.validate, required: e.target.checked },
                      })
                    }
                  />
                  Required field
                </label>

                {selectedComponent.type === 'textfield' && (
                  <>
                    <div className="form-group" style={{ display: 'flex', gap: '8px' }}>
                      <div style={{ flex: 1 }}>
                        <label className="form-label">Min Length</label>
                        <input
                          type="number"
                          className="form-input"
                          value={selectedComponent.validate?.minLength || ''}
                          onChange={(e) =>
                            handleUpdateComponent({
                              validate: { ...selectedComponent.validate, minLength: Number(e.target.value) },
                            })
                          }
                        />
                      </div>
                      <div style={{ flex: 1 }}>
                        <label className="form-label">Max Length</label>
                        <input
                          type="number"
                          className="form-input"
                          value={selectedComponent.validate?.maxLength || ''}
                          onChange={(e) =>
                            handleUpdateComponent({
                              validate: { ...selectedComponent.validate, maxLength: Number(e.target.value) },
                            })
                          }
                        />
                      </div>
                    </div>
                  </>
                )}

                {selectedComponent.type === 'number' && (
                  <div className="form-group" style={{ display: 'flex', gap: '8px' }}>
                    <div style={{ flex: 1 }}>
                      <label className="form-label">Min</label>
                      <input
                        type="number"
                        className="form-input"
                        value={selectedComponent.validate?.min ?? ''}
                        onChange={(e) =>
                          handleUpdateComponent({
                            validate: { ...selectedComponent.validate, min: Number(e.target.value) },
                          })
                        }
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label className="form-label">Max</label>
                      <input
                        type="number"
                        className="form-input"
                        value={selectedComponent.validate?.max ?? ''}
                        onChange={(e) =>
                          handleUpdateComponent({
                            validate: { ...selectedComponent.validate, max: Number(e.target.value) },
                          })
                        }
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {fileName !== undefined && onFileNameChange && (
                <div className="form-group">
                  <label className="form-label">File Name</label>
                  <input
                    type="text"
                    className="form-input"
                    value={fileName}
                    onChange={(e) => onFileNameChange(e.target.value)}
                  />
                </div>
              )}
              <div className="form-group">
                <label className="form-label">Form ID</label>
                <input
                  type="text"
                  className="form-input"
                  value={schema.id}
                  onChange={(e) => onSchemaChanged({ ...schema, id: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Execution Platform</label>
                <input
                  type="text"
                  className="form-input"
                  value={schema.executionPlatform || 'Camunda Cloud'}
                  onChange={(e) => onSchemaChanged({ ...schema, executionPlatform: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Platform Version</label>
                <input
                  type="text"
                  className="form-input"
                  value={schema.executionPlatformVersion || '8.8.0'}
                  onChange={(e) => onSchemaChanged({ ...schema, executionPlatformVersion: e.target.value })}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
