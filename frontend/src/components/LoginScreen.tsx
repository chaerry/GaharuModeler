import React, { useState } from 'react';
import { Loader2, KeyRound, User, ShieldCheck, Sparkles } from 'lucide-react';

interface LoginScreenProps {
  onLoginSuccess: (token: string, username: string) => void;
  onEnableDemo: () => void;
}

export function LoginScreen({ onLoginSuccess, onEnableDemo }: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');

    try {
      // Call backend Quarkus auth proxy endpoint (/api/auth/login)
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();

      if (res.ok && data.access_token) {
        const token = `Bearer ${data.access_token}`;
        localStorage.setItem('accessToken', token);
        localStorage.setItem('loginUser', username);
        onLoginSuccess(token, username);
      } else {
        const msg =
          data.error_description ||
          data.error ||
          'Authentication failed. Please check credentials.';
        setErrorMsg(msg);
      }
    } catch (err) {
      console.error('Login error:', err);
      setErrorMsg('Failed to connect to authentication server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
        background: 'radial-gradient(circle at 50% 30%, #0f172a 0%, #030712 100%)',
        padding: '24px',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Background ambient glowing orbs */}
      <div
        style={{
          position: 'absolute',
          width: '380px',
          height: '380px',
          background: '#3b82f6',
          filter: 'blur(120px)',
          opacity: 0.18,
          top: '15%',
          left: '25%',
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: '380px',
          height: '380px',
          background: '#8b5cf6',
          filter: 'blur(120px)',
          opacity: 0.18,
          bottom: '15%',
          right: '25%',
          pointerEvents: 'none',
        }}
      />

      <div
        className="glass-panel animate-fade-in"
        style={{
          width: '100%',
          maxWidth: '440px',
          padding: '44px 36px',
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          gap: '28px',
          position: 'relative',
          zIndex: 10,
          background: 'rgba(255, 255, 255, 0.03)',
          backdropFilter: 'blur(12px)',
          borderRadius: '16px',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
        }}
      >
        {/* Brand Header */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '14px',
          }}
        >
          <div
            style={{
              width: '64px',
              height: '64px',
              borderRadius: '16px',
              background:
                'linear-gradient(135deg, rgba(59,130,246,0.2) 0%, rgba(139,92,246,0.2) 100%)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 8px 16px rgba(0,0,0,0.3)',
            }}
          >
            <ShieldCheck size={32} style={{ color: '#3b82f6' }} />
          </div>
          <div>
            <h1
              style={{
                fontSize: '28px',
                fontWeight: '800',
                letterSpacing: '-0.02em',
                margin: 0,
                background: 'linear-gradient(135deg, #ffffff 0%, #cbd5e1 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              Gaharu Modeller
            </h1>
            <p
              style={{
                color: '#94a3b8',
                fontSize: '13px',
                marginTop: '6px',
                fontWeight: '500',
              }}
            >
              BPMN Workflow Management Portal
            </p>
          </div>
        </div>

        {errorMsg && (
          <div
            style={{
              padding: '12px 16px',
              borderRadius: '8px',
              background: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: '#f87171',
              fontSize: '13px',
              textAlign: 'left',
            }}
          >
            {errorMsg}
          </div>
        )}

        {/* Login Form */}
        <form
          onSubmit={handleLoginSubmit}
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '18px',
            textAlign: 'left',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label
              style={{
                fontSize: '13px',
                fontWeight: '600',
                color: '#94a3b8',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <User size={14} /> Keycloak Username
            </label>
            <input
              type="text"
              className="form-input"
              style={{
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                color: 'white',
                padding: '10px 12px',
                borderRadius: '6px',
                outline: 'none',
              }}
              placeholder="e.g. che or task-user"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label
              style={{
                fontSize: '13px',
                fontWeight: '600',
                color: '#94a3b8',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <KeyRound size={14} /> Password
            </label>
            <input
              type="password"
              className="form-input"
              style={{
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                color: 'white',
                padding: '10px 12px',
                borderRadius: '6px',
                outline: 'none',
              }}
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            className="btn-primary"
            disabled={loading}
            style={{
              width: '100%',
              justifyContent: 'center',
              padding: '12px',
              marginTop: '8px',
              fontSize: '15px',
              cursor: 'pointer',
              borderRadius: '6px',
              border: 'none',
              background: '#3b82f6',
              color: 'white',
              fontWeight: '600',
            }}
          >
            {loading ? <Loader2 size={18} className="animate-spin" /> : 'Authenticate via Keycloak'}
          </button>
        </form>

        {/* Interactive Demo Option */}
        <div
          style={{
            borderTop: '1px solid rgba(255, 255, 255, 0.1)',
            paddingTop: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <p style={{ fontSize: '12px', color: '#64748b' }}>
            Or run in local development environment:
          </p>
          <button
            type="button"
            onClick={onEnableDemo}
            className="btn-secondary"
            style={{
              width: '100%',
              justifyContent: 'center',
              fontSize: '13px',
              padding: '10px',
              cursor: 'pointer',
              borderRadius: '6px',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              background: 'transparent',
              color: '#cbd5e1',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <Sparkles size={14} style={{ color: '#eab308' }} />
            Enter Interactive Demo (Guest Mode)
          </button>
        </div>
      </div>
    </div>
  );
}
