import type { LintProblem, ModelDetail, ModelSummary } from '../types/modeler';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1/models';

function buildHeaders(extra?: Record<string, string>): HeadersInit {
  const token = localStorage.getItem('accessToken') || localStorage.getItem('gaharu_oidc_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: token.startsWith('Bearer ') ? token : `Bearer ${token}` } : {}),
    ...extra,
  };
}

async function handleJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const modelsApi = {
  async list(q = ''): Promise<ModelSummary[]> {
    const url = q ? `${API_BASE}?q=${encodeURIComponent(q)}` : API_BASE;
    const res = await fetch(url, { headers: buildHeaders() });
    return handleJson<ModelSummary[]>(res);
  },

  async get(id: string): Promise<ModelDetail> {
    const res = await fetch(`${API_BASE}/${id}`, { headers: buildHeaders() });
    return handleJson<ModelDetail>(res);
  },

  async create(payload: {
    fileName: string;
    targetEngine: string;
    bpmnXml: string;
  }): Promise<ModelDetail> {
    const res = await fetch(API_BASE, {
      method: 'POST',
      headers: buildHeaders(),
      body: JSON.stringify(payload),
    });
    return handleJson<ModelDetail>(res);
  },

  async saveDraft(
    id: string,
    payload: {
      fileName: string;
      targetEngine: string;
      bpmnXml: string;
      lockVersion: number;
      problems: LintProblem[];
    }
  ): Promise<ModelDetail> {
    const res = await fetch(`${API_BASE}/${id}`, {
      method: 'PUT',
      headers: buildHeaders(),
      body: JSON.stringify(payload),
    });
    return handleJson<ModelDetail>(res);
  },

  async publishVersion(id: string, versionTag: string): Promise<unknown> {
    const res = await fetch(`${API_BASE}/${id}/versions`, {
      method: 'POST',
      headers: buildHeaders(),
      body: JSON.stringify({ versionTag }),
    });
    return handleJson(res);
  },

  async deploy(id: string): Promise<{ deploymentKey: string; status: string }> {
    const res = await fetch(`${API_BASE}/${id}/deploy`, {
      method: 'POST',
      headers: buildHeaders(),
    });
    return handleJson(res);
  },
};
