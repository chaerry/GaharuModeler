import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Database,
  FileCode2,
  FolderOpen,
  Play,
  Plus,
  Rocket,
  Save,
  Settings2,
  Upload,
  X,
  LogOut,
  User,
  ChevronDown,
  FileJson,
} from 'lucide-react';
import { BpmnCanvas } from './components/BpmnCanvas';
import { FormCanvas } from './components/FormCanvas';
import { LoginScreen } from './components/LoginScreen';
import { modelsApi } from './api/modelsApi';
import { createBlankBpmnXml, PARALLEL_GATEWAY_SAMPLE_XML } from './data/defaultDiagrams';
import { createBlankFormSchema } from './data/defaultForms';
import type { LintProblem, ModelSummary, TabDocument } from './types/modeler';
import type { FormSchema } from './types/form';

type BottomTab = 'Output' | 'Problems' | 'Task testing' | 'Variables';

export function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return !!(localStorage.getItem('accessToken') || localStorage.getItem('gaharu_oidc_token'));
  });
  const [currentUser, setCurrentUser] = useState<string>(() => {
    return localStorage.getItem('loginUser') || 'admin';
  });
  const [tabs, setTabs] = useState<TabDocument[]>([
    {
      localId: 'sample-parallel',
      fileName: 'ParallelGateway_Process.bpmn',
      targetEngine: 'Camunda 8.8',
      lockVersion: 0,
      xml: PARALLEL_GATEWAY_SAMPLE_XML,
      dirty: false,
      problems: [],
      docType: 'bpmn',
    },
  ]);
  const [activeTabId, setActiveTabId] = useState<string>('sample-parallel');
  const [viewMode, setViewMode] = useState<'DIAGRAM' | 'XML'>('DIAGRAM');
  const [showProperties, setShowProperties] = useState<boolean>(true);
  const [showBottomPanel, setShowBottomPanel] = useState<boolean>(true);
  const [bottomTab, setBottomTab] = useState<BottomTab>('Problems');
  const [showNewMenu, setShowNewMenu] = useState<boolean>(false);
  const [outputLog, setOutputLog] = useState<string[]>([
    '[Gaharu Modeller] Studio initialized (Camunda 8.8 compatible)',
  ]);
  const [savedModels, setSavedModels] = useState<ModelSummary[]>([]);
  const [showOpenDrawer, setShowOpenDrawer] = useState<boolean>(false);
  const [showDeployModal, setShowDeployModal] = useState<boolean>(false);
  const [deployName, setDeployName] = useState<string>('boundary-events');
  const [deployTenantId, setDeployTenantId] = useState<string>('');
  const [deployEndpoint, setDeployEndpoint] = useState<string>('https://[IP_ADDRESS]/api/processDefinitions/upload');
  const [authType, setAuthType] = useState<'NONE' | 'BASIC' | 'BEARER'>('BEARER');
  const [basicUsername, setBasicUsername] = useState<string>('');
  const [basicPassword, setBasicPassword] = useState<string>('');
  const [bearerToken, setBearerToken] = useState<string>(() => localStorage.getItem('gaharu_oidc_token') || '');
  const [deploying, setDeploying] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [editingTabId, setEditingTabId] = useState<string | null>(null);
  const [editFileName, setEditFileName] = useState<string>('');
  const modelerRef = useRef<any>(null);

  const activeTab = useMemo(
    () => tabs.find((t) => t.localId === activeTabId) || tabs[0],
    [tabs, activeTabId]
  );

  const appendLog = useCallback((line: string) => {
    setOutputLog((prev) => [`[${new Date().toLocaleTimeString()}] ${line}`, ...prev.slice(0, 49)]);
  }, []);

  const refreshSavedModels = useCallback(async () => {
    try {
      const list = await modelsApi.list();
      setSavedModels(list);
    } catch {
      // Backend may be offline during standalone UI preview
    }
  }, []);

  useEffect(() => {
    refreshSavedModels();
  }, [refreshSavedModels]);

  const updateActiveTab = useCallback(
    (patch: Partial<TabDocument>) => {
      setTabs((prev) =>
        prev.map((t) => (t.localId === activeTabId ? { ...t, ...patch } : t))
      );
    },
    [activeTabId]
  );

  const handleCreateBpmnTab = () => {
    setShowNewMenu(false);
    const idx = tabs.length + 1;
    const processId = `Process_${Date.now().toString().slice(-5)}`;
    const newTab: TabDocument = {
      localId: `tab-${Date.now()}`,
      fileName: `diagram_${idx}.bpmn`,
      targetEngine: 'Camunda 8.8',
      lockVersion: 0,
      xml: createBlankBpmnXml(processId, `Process ${idx}`),
      dirty: true,
      problems: [],
      docType: 'bpmn',
    };
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTab.localId);
    setViewMode('DIAGRAM');
    appendLog(`Created new BPMN diagram '${newTab.fileName}'`);
  };

  const handleCreateFormTab = () => {
    setShowNewMenu(false);
    const idx = tabs.length + 1;
    const formId = `Form_${Date.now().toString().slice(-5)}`;
    const formSchema = createBlankFormSchema(formId);
    const newTab: TabDocument = {
      localId: `form-tab-${Date.now()}`,
      fileName: `form_${idx}.form`,
      targetEngine: 'Camunda 8.8',
      lockVersion: 0,
      xml: JSON.stringify(formSchema, null, 2),
      dirty: true,
      problems: [],
      docType: 'form',
      formSchema,
    };
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTab.localId);
    appendLog(`Created new Form '${newTab.fileName}'`);
  };

  const handleCloseTab = (localId: string) => {
    if (tabs.length === 1) return;
    const remaining = tabs.filter((t) => t.localId !== localId);
    setTabs(remaining);
    if (activeTabId === localId) {
      setActiveTabId(remaining[remaining.length - 1].localId);
    }
  };

  const handleSaveToPostgres = async () => {
    if (!activeTab) return;
    setSaving(true);
    try {
      let currentXml = activeTab.xml;
      if (modelerRef.current && viewMode === 'DIAGRAM') {
        const res = await modelerRef.current.saveXML({ format: true });
        if (res.xml) currentXml = res.xml;
      }

      if (!activeTab.remoteId) {
        const created = await modelsApi.create({
          fileName: activeTab.fileName,
          targetEngine: activeTab.targetEngine,
          bpmnXml: currentXml,
        });
        const updated = await modelsApi.saveDraft(created.id, {
          fileName: created.fileName,
          targetEngine: created.targetEngine,
          bpmnXml: currentXml,
          lockVersion: created.lockVersion,
          problems: activeTab.problems,
        });
        updateActiveTab({
          remoteId: updated.id,
          lockVersion: updated.lockVersion,
          xml: currentXml,
          diagramJson: updated.diagramJson,
          dirty: false,
        });
        appendLog(`Created & persisted '${updated.fileName}' to PostgreSQL (id=${updated.id})`);
      } else {
        const updated = await modelsApi.saveDraft(activeTab.remoteId, {
          fileName: activeTab.fileName,
          targetEngine: activeTab.targetEngine,
          bpmnXml: currentXml,
          lockVersion: activeTab.lockVersion,
          problems: activeTab.problems,
        });
        updateActiveTab({
          lockVersion: updated.lockVersion,
          xml: currentXml,
          diagramJson: updated.diagramJson,
          dirty: false,
        });
        appendLog(`Saved draft '${updated.fileName}' (lockVersion=${updated.lockVersion})`);
      }
      refreshSavedModels();
    } catch (err: any) {
      appendLog(`Save failed: ${err?.message || 'Backend unreachable'}`);
      setBottomTab('Output');
      setShowBottomPanel(true);
    } finally {
      setSaving(false);
    }
  };

  const handleDeployClick = () => {
    if (activeTab) {
      setDeployName(activeTab.fileName.replace(/\.bpmn$|\.xml$/i, ''));
    }
    setShowDeployModal(true);
  };

  const handleExecuteDeploy = async () => {
    if (!activeTab) return;
    setDeploying(true);
    try {
      let currentXml = activeTab.xml;
      if (modelerRef.current && viewMode === 'DIAGRAM') {
        const res = await modelerRef.current.saveXML({ format: true });
        if (res.xml) currentXml = res.xml;
      }

      const headers: Record<string, string> = {};
      if (authType === 'BEARER' && bearerToken) {
        headers['Authorization'] = `Bearer ${bearerToken}`;
      } else if (authType === 'BASIC' && (basicUsername || basicPassword)) {
        const encoded = btoa(`${basicUsername}:${basicPassword}`);
        headers['Authorization'] = `Basic ${encoded}`;
      }

      const formData = new FormData();
      const blob = new Blob([currentXml], { type: 'text/xml' });
      formData.append('file', blob, activeTab.fileName || 'diagram.bpmn');
      formData.append('deploymentName', deployName);
      if (deployTenantId) {
        formData.append('tenantId', deployTenantId);
      }

      const res = await fetch(deployEndpoint, {
        method: 'POST',
        headers,
        body: formData,
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `HTTP ${res.status}`);
      }

      const resultData = await res.json().catch(() => ({ status: 'SUCCESS' }));
      appendLog(`Successfully deployed '${deployName}' to endpoint ${deployEndpoint}`);
      setBottomTab('Output');
      setShowBottomPanel(true);
      setShowDeployModal(false);
    } catch (err: any) {
      appendLog(`Deployment failed: ${err?.message || 'Network error'}`);
      setBottomTab('Output');
      setShowBottomPanel(true);
    } finally {
      setDeploying(false);
    }
  };

  const handleOpenRemoteModel = async (id: string) => {
    const existing = tabs.find((t) => t.remoteId === id);
    if (existing) {
      setActiveTabId(existing.localId);
      setShowOpenDrawer(false);
      return;
    }
    try {
      const detail = await modelsApi.get(id);
      const tab: TabDocument = {
        localId: `remote-${detail.id}`,
        remoteId: detail.id,
        fileName: detail.fileName,
        targetEngine: detail.targetEngine,
        lockVersion: detail.lockVersion,
        xml: detail.bpmnXml,
        dirty: false,
        problems: detail.problems || [],
        diagramJson: detail.diagramJson,
      };
      setTabs((prev) => [...prev, tab]);
      setActiveTabId(tab.localId);
      setShowOpenDrawer(false);
      appendLog(`Loaded '${detail.fileName}' from PostgreSQL`);
    } catch (err: any) {
      appendLog(`Failed to load model: ${err?.message}`);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      const newTab: TabDocument = {
        localId: `upload-${Date.now()}`,
        fileName: file.name,
        targetEngine: 'Camunda 8.8',
        lockVersion: 0,
        xml: content,
        dirty: true,
        problems: [],
      };
      setTabs((prev) => [...prev, newTab]);
      setActiveTabId(newTab.localId);
      setViewMode('DIAGRAM');
      appendLog(`Imported local file '${file.name}'`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const focusProblemElement = (elementId: string) => {
    if (!modelerRef.current) return;
    setViewMode('DIAGRAM');
    const registry = modelerRef.current.get('elementRegistry');
    const selection = modelerRef.current.get('selection');
    const canvas = modelerRef.current.get('canvas');
    const element = registry.get(elementId);
    if (element) {
      selection.select(element);
      canvas.scrollToElement(element);
    }
  };

  const handleToggleViewMode = async () => {
    if (viewMode === 'DIAGRAM') {
      if (modelerRef.current) {
        try {
          const res = await modelerRef.current.saveXML({ format: true });
          if (res.xml) {
            updateActiveTab({ xml: res.xml });
          }
        } catch {
          // ignore
        }
      }
      setViewMode('XML');
    } else {
      setViewMode('DIAGRAM');
    }
  };

  const errorsCount = activeTab.problems.filter((p) => p.severity === 'ERROR').length;
  const warningsCount = activeTab.problems.filter((p) => p.severity === 'WARNING').length;

  const handleLogout = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('gaharu_oidc_token');
    localStorage.removeItem('loginUser');
    setIsAuthenticated(false);
  };

  if (!isAuthenticated) {
    return (
      <LoginScreen
        onLoginSuccess={(token, user) => {
          setIsAuthenticated(true);
          setCurrentUser(user);
          setBearerToken(token);
          appendLog(`Authenticated as ${user}`);
          refreshSavedModels();
        }}
        onEnableDemo={() => {
          setIsAuthenticated(true);
          setCurrentUser('demo-user');
          localStorage.setItem('accessToken', 'demo-token');
          appendLog('Entered demo mode');
          refreshSavedModels();
        }}
      />
    );
  }

  return (
    <div className="modeler-shell">
      {/* Top Tab Bar */}
      <header className="top-tab-bar">
        <div className="tabs-list">
          {tabs.map((tab) => {
            const isActive = tab.localId === activeTab.localId;
            return (
              <div
                key={tab.localId}
                className={`tab-item ${isActive ? 'active' : ''}`}
                onClick={() => setActiveTabId(tab.localId)}
              >
                <Settings2 size={14} className="tab-icon" />
                {editingTabId === tab.localId ? (
                  <input
                    autoFocus
                    className="tab-edit-input"
                    value={editFileName}
                    onChange={(e) => setEditFileName(e.target.value)}
                    onBlur={() => {
                      if (editFileName.trim() && editFileName !== tab.fileName) {
                        updateActiveTab({ fileName: editFileName.trim(), dirty: true });
                      }
                      setEditingTabId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        if (editFileName.trim() && editFileName !== tab.fileName) {
                          updateActiveTab({ fileName: editFileName.trim(), dirty: true });
                        }
                        setEditingTabId(null);
                      } else if (e.key === 'Escape') {
                        setEditingTabId(null);
                      }
                    }}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      background: 'white',
                      border: '1px solid #2563eb',
                      borderRadius: '2px',
                      padding: '0 4px',
                      fontSize: '12px',
                      width: '120px',
                      outline: 'none',
                    }}
                  />
                ) : (
                  <span
                    className="tab-label"
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      setEditingTabId(tab.localId);
                      setEditFileName(tab.fileName);
                    }}
                    title="Double click to rename"
                  >
                    {tab.fileName}
                    {tab.dirty ? ' *' : ''}
                  </span>
                )}
                {tabs.length > 1 && (
                  <button
                    className="tab-close"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCloseTab(tab.localId);
                    }}
                    title="Close tab"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div style={{ position: 'relative', marginLeft: '4px' }}>
          <button className="icon-btn" onClick={() => setShowNewMenu((v) => !v)} title="New file">
            <Plus size={16} />
          </button>
          {showNewMenu && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                background: '#ffffff',
                border: '1px solid var(--border-glass, #cbd5e1)',
                borderRadius: '6px',
                boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                zIndex: 100,
                width: '180px',
                padding: '4px',
              }}
            >
              <button
                onClick={handleCreateBpmnTab}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  textAlign: 'left',
                  background: 'transparent',
                  border: 'none',
                  fontSize: '12px',
                  cursor: 'pointer',
                  borderRadius: '4px',
                  color: '#0f172a',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = '#f1f5f9')}
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
              >
                <FileCode2 size={14} style={{ color: '#2563eb' }} />
                New BPMN Diagram
              </button>
              <button
                onClick={handleCreateFormTab}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  textAlign: 'left',
                  background: 'transparent',
                  border: 'none',
                  fontSize: '12px',
                  cursor: 'pointer',
                  borderRadius: '4px',
                  color: '#0f172a',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = '#f1f5f9')}
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
              >
                <FileJson size={14} style={{ color: '#059669' }} />
                New Form (.form)
              </button>
            </div>
          )}
        </div>

        <div className="top-actions">
          <div className="user-info mr-2 flex items-center gap-2 text-slate-500" style={{ display: 'flex', alignItems: 'center', gap: '6px', marginRight: '12px', color: '#64748b' }}>
            <User size={14} />
            <span className="font-medium">{currentUser}</span>
          </div>
          <button
            className="toolbar-pill"
            onClick={() => {
              refreshSavedModels();
              setShowOpenDrawer((v) => !v);
            }}
          >
            <FolderOpen size={14} />
            <span>Repository ({savedModels.length})</span>
          </button>

          <label className="toolbar-pill cursor-pointer">
            <Upload size={14} />
            <span>Import</span>
            <input type="file" accept=".bpmn,.xml" hidden onChange={handleFileUpload} />
          </label>

          <button
            className="toolbar-pill primary"
            onClick={handleSaveToPostgres}
            disabled={saving}
          >
            <Save size={14} />
            <span>{saving ? 'Saving...' : 'Save'}</span>
          </button>

          <button className="icon-btn ml-1" onClick={handleLogout} title="Logout" style={{ marginLeft: '8px' }}>
            <LogOut size={16} />
          </button>
        </div>
      </header>

      {/* Repository Drawer */}
      {showOpenDrawer && (
        <div className="repo-drawer">
          <div className="repo-drawer-header">
            <span className="flex items-center gap-2 font-semibold">
              <Database size={15} /> Saved Process Models
            </span>
            <button className="icon-btn" onClick={() => setShowOpenDrawer(false)}>
              <X size={15} />
            </button>
          </div>
          {savedModels.length === 0 ? (
            <p className="repo-empty">
              No persisted models found (or Quarkus backend on :8099 is not started yet). Click{' '}
              <strong>Save to DB</strong> to persist the active diagram.
            </p>
          ) : (
            <div className="repo-grid">
              {savedModels.map((m) => (
                <button
                  key={m.id}
                  className="repo-card"
                  onClick={() => handleOpenRemoteModel(m.id)}
                >
                  <div className="repo-card-title">{m.fileName}</div>
                  <div className="repo-card-meta">
                    {m.bpmnProcessId} · {m.targetEngine} · v{m.currentVersionNumber}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Canvas / XML Workspace */}
      <main className="main-stage">
        {activeTab.docType === 'form' ? (
          <FormCanvas
            schema={activeTab.formSchema || createBlankFormSchema()}
            onSchemaChanged={(formSchema: FormSchema) => {
              updateActiveTab({
                formSchema,
                xml: JSON.stringify(formSchema, null, 2),
                dirty: true,
              });
            }}
            showProperties={showProperties}
            fileName={activeTab.fileName}
            onFileNameChange={(fileName) => updateActiveTab({ fileName, dirty: true })}
          />
        ) : viewMode === 'DIAGRAM' ? (
          <BpmnCanvas
            xml={activeTab.xml}
            showProperties={showProperties}
            onModelerReady={(m) => {
              modelerRef.current = m;
            }}
            onXmlChanged={(xml, problems) => {
              updateActiveTab({ xml, problems, dirty: true });
            }}
            onProblemsChanged={(problems) => {
              updateActiveTab({ problems });
            }}
          />
        ) : (
          <div className="xml-editor-pane">
            <textarea
              className="xml-textarea"
              value={activeTab.xml}
              onChange={(e) => {
                const newXml = e.target.value;
                if (activeTab.docType === 'form') {
                  try {
                    const parsed = JSON.parse(newXml);
                    updateActiveTab({ xml: newXml, formSchema: parsed, dirty: true });
                  } catch {
                    updateActiveTab({ xml: newXml, dirty: true });
                  }
                } else {
                  updateActiveTab({ xml: newXml, dirty: true });
                }
              }}
              spellCheck={false}
            />
          </div>
        )}
      </main>

      {/* Bottom Diagnostics / Inspector Drawer */}
      {showBottomPanel && (
        <section className="bottom-drawer">
          <div className="bottom-drawer-tabs">
            {(['Output', 'Problems', 'Task testing', 'Variables'] as BottomTab[]).map((tab) => (
              <button
                key={tab}
                className={`drawer-tab ${bottomTab === tab ? 'active' : ''}`}
                onClick={() => setBottomTab(tab)}
              >
                {tab}
                {tab === 'Problems' && activeTab.problems.length > 0 && (
                  <span className="drawer-badge">{activeTab.problems.length}</span>
                )}
              </button>
            ))}
            <button
              className="icon-btn ml-auto"
              onClick={() => setShowBottomPanel(false)}
              title="Close panel"
            >
              <X size={14} />
            </button>
          </div>

          <div className="bottom-drawer-body">
            {bottomTab === 'Problems' && (
              <div className="problems-list">
                {activeTab.problems.length === 0 ? (
                  <div className="empty-state">No BPMN lint problems detected.</div>
                ) : (
                  activeTab.problems.map((p, idx) => (
                    <button
                      key={`${p.elementId}-${p.ruleId}-${idx}`}
                      className="problem-row"
                      onClick={() => focusProblemElement(p.elementId)}
                    >
                      {p.severity === 'ERROR' ? (
                        <AlertCircle size={15} className="text-red-600 shrink-0" />
                      ) : (
                        <AlertTriangle size={15} className="text-orange-500 shrink-0" />
                      )}
                      <span className="problem-element">{p.elementName}</span>
                      <span className="problem-message">{p.message}</span>
                    </button>
                  ))
                )}
              </div>
            )}

            {bottomTab === 'Output' && (
              <div className="output-log">
                {outputLog.map((line, i) => (
                  <div key={i} className="output-line">
                    {line}
                  </div>
                ))}
              </div>
            )}

            {bottomTab === 'Variables' && (
              <div className="empty-state">
                {activeTab.diagramJson
                  ? `Extracted JSON AST synced (${JSON.stringify(activeTab.diagramJson).length} bytes). Define Zeebe I/O mappings in the Properties Panel to inspect process variables.`
                  : 'Save to PostgreSQL or add Zeebe input/output mappings in the Properties Panel to inspect process variables.'}
              </div>
            )}

            {bottomTab === 'Task testing' && (
              <div className="empty-state">
                Select a Service or User Task and configure Example Data in the Properties Panel to test task payloads.
              </div>
            )}
          </div>
        </section>
      )}

      {/* Bottom Status Bar */}
      <footer className="status-bar">
        <div className="status-left">
          <button
            className={`status-btn ${viewMode === 'XML' ? 'active' : ''}`}
            onClick={handleToggleViewMode}
          >
            <FileCode2 size={13} />
            <span>{viewMode === 'XML' ? 'Diagram' : 'XML'}</span>
          </button>

          <select
            className="engine-select"
            value={activeTab.targetEngine}
            onChange={(e) => updateActiveTab({ targetEngine: e.target.value, dirty: true })}
          >
            <option value="Camunda 8.8">Camunda 8.8</option>
            <option value="Camunda 8.7">Camunda 8.7</option>
            <option value="Camunda 7.22">Camunda 7.22</option>
          </select>

          <button className="status-btn" onClick={handleDeployClick} title="Deploy to engine">
            <Rocket size={13} />
          </button>

          <button
            className="status-btn"
            onClick={() => appendLog('Process simulation run queued.')}
            title="Run process instance"
          >
            <Play size={13} />
          </button>

          <button
            className="status-btn lint-summary"
            onClick={() => {
              setBottomTab('Problems');
              setShowBottomPanel((v) => !v);
            }}
          >
            <AlertCircle size={13} className="text-slate-600" />
            <span>{errorsCount}</span>
            <AlertTriangle size={13} className="text-orange-500 ml-1" />
            <span>{warningsCount}</span>
          </button>

          <button
            className="status-btn"
            onClick={() => {
              setBottomTab('Variables');
              setShowBottomPanel(true);
            }}
          >
            Variables
          </button>
        </div>

        <div className="status-right">
          <button className="status-btn" onClick={() => setShowProperties((v) => !v)}>
            {showProperties ? 'Hide Properties' : 'Show Properties'}
          </button>
          <span className="version-badge">Gaharu 1.0.0</span>
        </div>
      </footer>

      {/* Deploy Dialog Modal */}
      {showDeployModal && (
        <div className="modal-overlay" onClick={() => setShowDeployModal(false)}>
          <div className="deploy-modal" onClick={(e) => e.stopPropagation()}>
            <div className="deploy-modal-header">
              <h3 className="deploy-modal-title">Deploy diagram</h3>
              <button className="icon-btn" onClick={() => setShowDeployModal(false)}>
                <X size={15} />
              </button>
            </div>

            <div className="deploy-modal-body">
              <div className="form-group">
                <label className="form-label">Deployment name</label>
                <input
                  type="text"
                  className="form-input"
                  value={deployName}
                  onChange={(e) => setDeployName(e.target.value)}
                  placeholder="e.g. boundary-events"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Tenant ID</label>
                <input
                  type="text"
                  className="form-input"
                  value={deployTenantId}
                  onChange={(e) => setDeployTenantId(e.target.value)}
                  placeholder="Optional"
                />
              </div>

              <div className="form-group">
                <label className="form-label">REST endpoint</label>
                <input
                  type="text"
                  className="form-input"
                  value={deployEndpoint}
                  onChange={(e) => setDeployEndpoint(e.target.value)}
                  placeholder="http://..."
                />
                <span className="form-error-text">Should point to a running Gaharu REST API.</span>
              </div>

              <div className="form-group">
                <label className="form-label">Authentication Type</label>
                <select
                  className="engine-select"
                  value={authType}
                  onChange={(e) => setAuthType(e.target.value as 'NONE' | 'BASIC' | 'BEARER')}
                  style={{ padding: '8px 12px', fontSize: '13px', borderRadius: '4px', width: '100%' }}
                >
                  <option value="NONE">None</option>
                  <option value="BASIC">Basic Authentication</option>
                  <option value="BEARER">Bearer Token</option>
                </select>
              </div>

              {authType === 'BASIC' && (
                <>
                  <div className="form-group">
                    <label className="form-label">Username</label>
                    <input
                      type="text"
                      className="form-input"
                      value={basicUsername}
                      onChange={(e) => setBasicUsername(e.target.value)}
                      placeholder="Username"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Password</label>
                    <input
                      type="password"
                      className="form-input"
                      value={basicPassword}
                      onChange={(e) => setBasicPassword(e.target.value)}
                      placeholder="Password"
                    />
                  </div>
                </>
              )}

              {authType === 'BEARER' && (
                <div className="form-group">
                  <label className="form-label">Bearer Token</label>
                  <input
                    type="text"
                    className="form-input"
                    value={bearerToken}
                    onChange={(e) => setBearerToken(e.target.value)}
                    placeholder="eyJhbGciOi..."
                  />
                </div>
              )}

              <div
                className="additional-files-section"
                onClick={() => appendLog('Additional files attachment toggled.')}
              >
                <span>Include additional files</span>
                <Plus size={16} />
              </div>
            </div>

            <div className="deploy-modal-footer">
              <button className="btn-secondary" onClick={() => setShowDeployModal(false)}>
                Cancel
              </button>
              <button className="btn-primary" onClick={handleExecuteDeploy} disabled={deploying}>
                {deploying ? 'Deploying...' : 'Deploy'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
