'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/src/context/AuthContext';
import { useSettings } from '@/src/context/SettingsContext'; // Use Global Context
import { superAdminApi, adminApi, settingsApi, BASE_URL, default as api } from '@/src/lib/api';
import toast from 'react-hot-toast';
import {
  Bell, Palette, Mail, Database, Save, Loader2, Check, RefreshCw,
  Eye, EyeOff, Code, Copy, Key, ShieldCheck, CheckCircle2, Sparkles
} from 'lucide-react';
import styles from './Settings.module.scss';

export default function SettingsPage() {
  const { user } = useAuth();
  const { settings, loading: fetching, saving: loading, updateSetting, saveSettings, resetSettings } = useSettings();

  const [activeTab, setActiveTab] = useState('notifications');
  const [saved, setSaved] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  // 3D Estimator Embed Keys State
  const [embedKeys, setEmbedKeys] = useState([]);
  const [loadingKeys, setLoadingKeys] = useState(false);
  const [generatingKey, setGeneratingKey] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [rawGeneratedKey, setRawGeneratedKey] = useState(null);
  const [estimatorPageUrl, setEstimatorPageUrl] = useState('');
  const [allowedOriginsText, setAllowedOriginsText] = useState('');
  const [tenantSubdomain, setTenantSubdomain] = useState('');
  const [savingEmbedSettings, setSavingEmbedSettings] = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);
  const [testEmailStatus, setTestEmailStatus] = useState(null);
  const [crmKeys, setCrmKeys] = useState([]);
  const [rawCrmKey, setRawCrmKey] = useState(null);
  const [generatingCrmKey, setGeneratingCrmKey] = useState(false);
  const [copiedCrm, setCopiedCrm] = useState(false);

  const handleUpdateSetting = (category, key, value) => {
    setHasChanges(true);
    updateSetting(category, key, value);
  };

  const handleSaveSettings = async () => {
    const success = await saveSettings();
    if (success) {
      setSaved(true);
      setHasChanges(false);
      setTimeout(() => setSaved(false), 2000);
    }
  };

  const resetToDefaults = async () => {
    await resetSettings();
    setHasChanges(false);
  };

  const handleTestEmail = async () => {
    setTestingEmail(true);
    setTestEmailStatus(null);
    try {
      if (hasChanges) {
        await saveSettings();
        setHasChanges(false);
      }
      const res = await settingsApi.testEmail({ sendTest: true, to: user?.email });
      const msg = res.data?.message || 'SMTP verified and test email sent!';
      setTestEmailStatus({ ok: true, message: msg });
      toast.success(msg);
    } catch (err) {
      const msg = err.response?.data?.message || 'SMTP verification failed';
      setTestEmailStatus({ ok: false, message: msg });
      toast.error(msg);
    } finally {
      setTestingEmail(false);
    }
  };

  // Role & Permission checks for 3D Embed Key:
  // Allowed ONLY for:
  //  1. Root Super Admin (RSA)
  //  2. Delegated Super Admin (DSA)
  //  3. Tenant Admin created by RSA (adminType === 'tenant' or not 'data-viewer')
  // Blocked for:
  //  - Data-viewer Admin created by DSA
  //  - Regular Users
  const isRoot = user?.role === 'root' || user?.isRoot || user?.dbRole === 'root';
  const isDsa = !isRoot && (user?.role === 'superadmin' || user?.isDsa || user?.dbRole === 'delegated');
  const isTenantAdmin = user?.role === 'admin' && user?.adminType !== 'data-viewer';
  const isParentOrRoot = isRoot || isDsa || isTenantAdmin;
  // Root Super Admin cannot see or generate embed keys. Only DSA or Tenant Admins (created by root) can.
  const canAccessEmbedKey = Boolean(!isRoot && (isDsa || isTenantAdmin));

  const getEstimatorBase = () =>
    (process.env.NEXT_PUBLIC_ESTIMATOR_URL || 'https://gripestimator.com/vmgEstimatorStaging').replace(/\/+$/, '');

  const getEmbedScriptUrl = () => {
    if (process.env.NEXT_PUBLIC_EMBED_SCRIPT_URL) {
      return process.env.NEXT_PUBLIC_EMBED_SCRIPT_URL.trim();
    }
    const apiBase = (BASE_URL || 'https://gripestimator.com').replace(/\/+$/, '');
    return `${apiBase}/api/bridge/embed.js`;
  };

  const effectiveSubdomain = (tenantSubdomain || user?.subdomain || '').trim();
  const activeEmbedKey = embedKeys.find((k) => k?.isActive !== false);
  const hasActiveEmbedKey = Boolean(rawGeneratedKey || activeEmbedKey);

  const getScriptCode = (key) => {
    const k = key || 'YOUR_EMBED_KEY';
    const identityAttr = effectiveSubdomain
      ? `  data-site="${effectiveSubdomain}"`
      : `  data-tenant="${k}"`;
    return `<div id="grip-estimator"></div>\n<script\n  src="${getEmbedScriptUrl()}"\n${identityAttr}\n  data-estimator-url="${getEstimatorBase()}"\n  async>\n</script>`;
  };

  const getCrmApiBase = () => {
    try {
      return `${new URL(getEstimatorBase()).origin}/estimator/api/crm`;
    } catch {
      return 'https://gripestimator.com/estimator/api/crm';
    }
  };

  const getCrmEndpoints = (crmKeyValue) => {
    const k = crmKeyValue || 'YOUR_TENANT_CRM_API_KEY';
    const crmBase = getCrmApiBase();
    return [
      {
        title: `1. Pull Tenant Leads (Scoped to ${effectiveSubdomain || 'your tenant'})`,
        method: 'GET',
        url: `${crmBase}/leads?limit=100`,
        request: `Headers:\n  X-CRM-API-Key: ${k}\n\nQuery Params:\n  limit=100 (optional, max 200)\n  status=new (optional filter)`,
        response: `{\n  "success": true,\n  "data": [\n    {\n      "leadId": "faf7b593-faca-4d7b-af4c-e747c1bd42f0",\n      "provider": "${effectiveSubdomain || 'your-tenant'}",\n      "status": "new",\n      "firstName": "John",\n      "lastName": "Doe",\n      "fullName": "John Doe",\n      "email": "customer@example.com",\n      "phone": "5550199999",\n      "leadValue": 8295,\n      "consent": { "given": true, "textVersion": "v1" },\n      "buildingSpecifications": { "...": "..." },\n      "buildingAttributes": { "...": "..." }\n    }\n  ],\n  "pagination": { "count": 1, "hasMore": false, "nextCursor": null }\n}`
      },
      {
        title: '2. Incremental Sync (By updatedAt Timestamp)',
        method: 'GET',
        url: `${crmBase}/leads?since=<ISO_TIMESTAMP>&limit=100`,
        request: `Headers:\n  X-CRM-API-Key: ${k}\n\nQuery Params:\n  since=2026-12-10T00:00:00.000Z (ISO-8601, inclusive on updatedAt)\n  before=<ISO_TIMESTAMP> (optional cursor for pagination)\n  limit=100 (optional, max 200)`,
        response: `{\n  "success": true,\n  "data": [ /* leads updated on or after since */ ],\n  "pagination": { "count": 1, "hasMore": false, "nextCursor": null }\n}`
      },
      {
        title: '3. Get Single Lead by leadId',
        method: 'GET',
        url: `${crmBase}/leads/<leadId>`,
        request: `Headers:\n  X-CRM-API-Key: ${k}`,
        response: `{\n  "success": true,\n  "data": {\n    "leadId": "<leadId>",\n    "status": "new",\n    "...": "..."\n  }\n}`
      },
      {
        title: '4. Acknowledge Synced Lead',
        method: 'POST',
        url: `${crmBase}/leads/<leadId>/ack`,
        request: `Headers:\n  X-CRM-API-Key: ${k}\n  Content-Type: application/json\n\nBody:\n{\n  "externalId": "<YOUR_CRM_RECORD_ID>"\n}`,
        response: `{\n  "success": true,\n  "message": "Lead acknowledged."\n}`
      }
    ];
  };

  const getCrmSnippet = (crmKeyValue) => {
    return getCrmEndpoints(crmKeyValue)
      .map((ep) => `${ep.title}\nMETHOD - ${ep.method}\nURL - ${ep.url}\nREQUEST -\n${ep.request}\nRESPONSE -\n${ep.response}`)
      .join('\n\n----------------------------------------\n\n');
  };

  const fetchEmbedKeys = async () => {
    if (!canAccessEmbedKey) return;
    setLoadingKeys(true);
    try {
      const apiClient = (user?.role === 'superadmin' || user?.role === 'delegated' || user?.role === 'root')
        ? superAdminApi
        : adminApi;
      const [embedRes, crmRes] = await Promise.all([
        apiClient.listMyEmbedKeys(),
        apiClient.listMyCrmKeys().catch(() => ({ data: { data: [] } }))
      ]);
      setEmbedKeys(embedRes.data?.data || []);
      setEstimatorPageUrl(embedRes.data?.estimatorPageUrl || '');
      setAllowedOriginsText((embedRes.data?.allowedOrigins || []).join('\n'));
      setTenantSubdomain(embedRes.data?.subdomain || user?.subdomain || '');
      setCrmKeys(crmRes.data?.data || []);
    } catch (e) {
      console.error('Error fetching embed keys:', e);
    } finally {
      setLoadingKeys(false);
    }
  };

  const handleSaveEmbedSettings = async (e) => {
    e.preventDefault();
    if (!canAccessEmbedKey) return;
    setSavingEmbedSettings(true);
    try {
      const apiClient = user?.role === 'admin' ? adminApi : superAdminApi;
      const originsList = allowedOriginsText
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await apiClient.updateEmbedSettings({
        estimatorPageUrl: estimatorPageUrl.trim(),
        allowedOrigins: originsList
      });
      const updated = res.data?.data || {};
      setEstimatorPageUrl(updated.estimatorPageUrl || '');
      setAllowedOriginsText((updated.allowedOrigins || []).join('\n'));
      toast.success('Client domain & origin security settings saved!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save embed domain settings');
    } finally {
      setSavingEmbedSettings(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'embedKey') {
      if (!canAccessEmbedKey) {
        setActiveTab('notifications');
      } else {
        fetchEmbedKeys();
      }
    } else if (!isParentOrRoot && (activeTab === 'integrations' || activeTab === 'system')) {
      setActiveTab('notifications');
    }
  }, [activeTab, canAccessEmbedKey, isParentOrRoot]);

  const handleGenerateKey = async () => {
    if (!canAccessEmbedKey) return;
    setGeneratingKey(true);
    try {
      let res;
      if (user?.role === 'admin') {
        res = await adminApi.generateMyEmbedKey();
      } else {
        res = await superAdminApi.generateMyEmbedKey();
      }
      const newKey = res.data?.data?.key;
      setRawGeneratedKey(newKey);
      toast.success('3D Estimator Embed Key generated successfully!');
      fetchEmbedKeys();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to generate key');
    } finally {
      setGeneratingKey(false);
    }
  };

  const handleGenerateCrmKey = async () => {
    if (!canAccessEmbedKey) return;
    setGeneratingCrmKey(true);
    try {
      const apiClient = user?.role === 'admin' ? adminApi : superAdminApi;
      const res = await apiClient.generateMyCrmKey();
      const newKey = res.data?.data?.key;
      setRawCrmKey(newKey || null);
      toast.success('CRM API Key generated! Copy it now — it will only be shown once.');
      fetchEmbedKeys();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to generate CRM API key');
    } finally {
      setGeneratingCrmKey(false);
    }
  };

  const handleRevokeCrmKey = async (keyId) => {
    if (!canAccessEmbedKey || !keyId) return;
    try {
      const apiClient = user?.role === 'admin' ? adminApi : superAdminApi;
      await apiClient.revokeMyCrmKey(keyId);
      toast.success('CRM API Key revoked.');
      fetchEmbedKeys();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to revoke CRM API key');
    }
  };

  const handleCopy = (text, type) => {
    navigator.clipboard.writeText(text);
    if (type === 'key') {
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
      toast.success('Embed Key copied to clipboard!');
    } else if (type === 'script') {
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2000);
      toast.success('JavaScript Embed Code copied!');
    } else if (type === 'crm') {
      setCopiedCrm(true);
      setTimeout(() => setCopiedCrm(false), 2000);
      toast.success('CRM API instructions copied!');
    }
  };

  const tabs = [
    { id: 'notifications', label: 'Notifications', icon: <Bell size={18} /> },
    { id: 'appearance', label: 'Appearance', icon: <Palette size={18} /> },
    ...(isParentOrRoot ? [{ id: 'integrations', label: 'Integrations', icon: <Mail size={18} /> }] : []),
    ...(canAccessEmbedKey ? [{ id: 'embedKey', label: '3D Embed Key', icon: <Code size={18} /> }] : []),
    ...(isParentOrRoot ? [{ id: 'system', label: 'System', icon: <Database size={18} /> }] : []),
  ];

  if (fetching) {
    return (
      <div className={styles.loadingContainer}>
        <Loader2 className={styles.spinner} size={48} />
        <p>Loading your preferences...</p>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div className={styles.headerContent}>
          <h1>Settings</h1>
          <p>Manage your application preferences and configurations</p>
        </div>

        <div className={styles.headerActions}>
          <button
            className={styles.resetBtn}
            onClick={resetToDefaults}
            title="Reset to defaults"
          >
            <RefreshCw size={18} />
            Reset
          </button>

          <button
            className={`${styles.saveBtn} ${saved ? styles.saved : ''}`}
            onClick={handleSaveSettings}
            disabled={loading || !hasChanges}
          >
            {loading ? (
              <>
                <Loader2 size={18} className={styles.spinner} />
                Saving…
              </>
            ) : saved ? (
              <>
                <Check size={18} />
                Saved!
              </>
            ) : (
              <>
                <Save size={18} />
                Save Changes
              </>
            )}
          </button>
        </div>
      </div>

      {hasChanges && (
        <div className={styles.unsavedBanner}>
          You have unsaved changes. Click "Save Changes" to apply them.
        </div>
      )}

      <div className={styles.layout}>
        <nav className={styles.nav}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              className={`${styles.navItem} ${activeTab === tab.id ? styles.active : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>

        <div className={styles.content}>
          {activeTab === 'notifications' && (
            <div className={styles.section}>
              <h3>Notification Preferences</h3>
              <p>Choose how you want to be notified about important events</p>

              <div className={styles.group}>
                {[
                  { key: 'emailNotifications', label: 'Email Notifications', desc: 'Receive notifications via email' },
                  { key: 'pushNotifications', label: 'Push Notifications', desc: 'Browser push notifications' },
                  { key: 'inAppToasts', label: 'In-App Popups & Toasts', desc: 'Display realtime popup banners on screen' },
                  { key: 'weeklyReports', label: 'Weekly Reports', desc: 'Get a weekly summary report' },
                  { key: 'newLeadAlerts', label: 'New Lead Alerts', desc: 'Alert when new leads arrive' },
                  { key: 'assignmentAlerts', label: 'Assignment Alerts', desc: 'Alert when leads are assigned or shared' },
                ].map((item) => (
                  <label key={item.key} className={styles.toggleGroup}>
                    <div className={styles.toggleInfo}>
                      <span className={styles.toggleLabel}>{item.label}</span>
                      <span className={styles.toggleDesc}>{item.desc}</span>
                    </div>
                    <div
                      className={`${styles.toggle} ${settings.notifications[item.key] ? styles.on : ''}`}
                      onClick={() =>
                        handleUpdateSetting('notifications', item.key, !settings.notifications[item.key])
                      }
                    >
                      <div className={styles.toggleKnob} />
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'appearance' && (
            <div className={styles.section}>
              <h3>Appearance Settings</h3>
              <p>Customize the look and feel of your application</p>

              <div className={styles.group}>
                <div className={styles.themeSelector}>
                  <span className={styles.fieldLabel}>Theme</span>
                  <div className={styles.themeOptions}>
                    {['dark', 'light',].map((theme) => (
                      <button
                        key={theme}
                        className={`${styles.themeOption} ${settings.appearance.theme === theme ? styles.selected : ''}`}
                        onClick={() => handleUpdateSetting('appearance', 'theme', theme)}
                      >
                        <div className={`${styles.themePreview} ${styles[theme]}`} />
                        <span>{theme.charAt(0).toUpperCase() + theme.slice(1)}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {[
                  { key: 'compactMode', label: 'Compact Mode', desc: 'Reduce spacing and padding' },
                  { key: 'sidebarCollapsed', label: 'Collapsed Sidebar', desc: 'Sidebar collapsed by default' },
                ].map((item) => (
                  <label key={item.key} className={styles.toggleGroup}>
                    <div className={styles.toggleInfo}>
                      <span className={styles.toggleLabel}>{item.label}</span>
                      <span className={styles.toggleDesc}>{item.desc}</span>
                    </div>
                    <div
                      className={`${styles.toggle} ${settings.appearance[item.key] ? styles.on : ''}`}
                      onClick={() =>
                        handleUpdateSetting('appearance', item.key, !settings.appearance[item.key])
                      }
                    >
                      <div className={styles.toggleKnob} />
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'integrations' && (
            <div className={styles.section}>
              <h3>Email Integration</h3>
              <p>Configure email settings for notifications and reports</p>

              <div className={styles.group}>
                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Email Provider</label>
                  <select
                    className={styles.fieldSelect}
                    value={settings.integration.emailProvider}
                    onChange={(e) => handleUpdateSetting('integration', 'emailProvider', e.target.value)}
                  >
                    <option value="smtp">SMTP (Recommended)</option>
                    <option value="sendgrid">SendGrid API</option>
                    <option value="mailgun">Mailgun API</option>
                  </select>
                </div>

                <div className={styles.formGrid}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>SMTP Host</label>
                    <input
                      className={styles.fieldInput}
                      type="text"
                      value={settings.integration.smtpHost}
                      onChange={(e) => handleUpdateSetting('integration', 'smtpHost', e.target.value)}
                      placeholder="smtp.gmail.com"
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>SMTP Port</label>
                    <input
                      className={styles.fieldInput}
                      type="text"
                      value={settings.integration.smtpPort}
                      onChange={(e) => handleUpdateSetting('integration', 'smtpPort', e.target.value)}
                      placeholder="587"
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Username</label>
                    <input
                      className={styles.fieldInput}
                      type="text"
                      value={settings.integration.smtpUser}
                      onChange={(e) => handleUpdateSetting('integration', 'smtpUser', e.target.value)}
                      placeholder="username@example.com"
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Password</label>
                    <div className={styles.passwordField}>
                      <input
                        className={styles.fieldInput}
                        type={showPassword ? 'text' : 'password'}
                        value={settings.integration.smtpPassword}
                        onChange={(e) => handleUpdateSetting('integration', 'smtpPassword', e.target.value)}
                        placeholder="••••••••"
                      />
                      <button
                        className={styles.passwordToggle}
                        onClick={() => setShowPassword(!showPassword)}
                        type="button"
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                </div>

                <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={handleTestEmail}
                    disabled={testingEmail}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '10px 16px',
                      borderRadius: 8,
                      background: 'var(--primary, #4f46e5)',
                      color: '#fff',
                      border: 'none',
                      cursor: 'pointer',
                      fontWeight: 600,
                      fontSize: '0.88rem'
                    }}
                  >
                    {testingEmail ? <Loader2 className={styles.spinner} size={16} /> : <Mail size={16} />}
                    {testingEmail ? 'Verifying SMTP...' : 'Verify & Send Test Email'}
                  </button>
                  {testEmailStatus && (
                    <span style={{
                      fontSize: '0.85rem',
                      fontWeight: 500,
                      color: testEmailStatus.ok ? '#34d399' : '#f87171'
                    }}>
                      {testEmailStatus.message}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'embedKey' && (
            <div className={styles.section}>
              <h3>3D Estimator Website Integration & Embed Key</h3>
              <p>Embed the 3D Estimator directly on your website. Any quote submitted by your visitors will automatically land in your Leads dashboard.</p>

              {loadingKeys ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 30, color: 'var(--text-secondary)' }}>
                  <Loader2 className={styles.spinner} size={24} />
                  <span>Loading your active embed keys...</span>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                  {/* Step 1: Client Domain & Security Settings Card */}
                  <form
                    onSubmit={handleSaveEmbedSettings}
                    style={{
                      background: 'var(--bg-surface-hover, #1e2235)',
                      border: '1px solid var(--border, #2e354f)',
                      borderRadius: '16px',
                      padding: '24px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 8, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <ShieldCheck size={20} color="#34d399" />
                        <h4 style={{ margin: 0, color: 'var(--text-primary)', fontSize: '1.05rem', fontWeight: 700 }}>
                          Step 1: Client Domain &amp; White-Label Share Security
                        </h4>
                      </div>
                      <span style={{
                        padding: '4px 10px',
                        borderRadius: 6,
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        background: 'rgba(52, 211, 153, 0.14)',
                        color: '#34d399'
                      }}>
                        STEP 1
                      </span>
                    </div>
                    <p style={{ margin: '0 0 16px', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                      Configure your website&apos;s estimator page URL and authorized browser origins first. Live Share &amp; Saved Design links will automatically use your domain, and requests from unauthorized origins are blocked.
                    </p>

                    <div className={styles.fieldGroup} style={{ marginBottom: 14 }}>
                      <label className={styles.fieldLabel}>Client Estimator Page URL (HTTPS)</label>
                      <input
                        className={styles.fieldInput}
                        type="url"
                        value={estimatorPageUrl}
                        onChange={(e) => setEstimatorPageUrl(e.target.value)}
                        placeholder="https://yourdomain.com/estimator"
                      />
                      <span className={styles.fieldHint}>
                        Point your website&apos;s &quot;Show on 3D&quot; button to this path (e.g. /estimator) instead of /#estimator.
                      </span>
                    </div>

                    <div className={styles.fieldGroup} style={{ marginBottom: 16 }}>
                      <label className={styles.fieldLabel}>Allowed Origins (one per line or comma-separated)</label>
                      <textarea
                        className={styles.fieldInput}
                        rows={3}
                        value={allowedOriginsText}
                        onChange={(e) => setAllowedOriginsText(e.target.value)}
                        placeholder={'https://yourdomain.com\nhttps://www.yourdomain.com'}
                        style={{ resize: 'vertical', fontFamily: 'monospace', fontSize: '0.85rem' }}
                      />
                      <span className={styles.fieldHint}>
                        HTTPS required (localhost allowed for dev). Wildcards (*) are disallowed for ISO/SOC 2 origin isolation.
                      </span>
                    </div>

                    <button
                      type="submit"
                      disabled={savingEmbedSettings}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '10px 18px',
                        borderRadius: 8,
                        background: '#059669',
                        color: '#fff',
                        border: 'none',
                        cursor: 'pointer',
                        fontWeight: 600,
                        fontSize: '0.9rem'
                      }}
                    >
                      {savingEmbedSettings ? <Loader2 className={styles.spinner} size={16} /> : <Save size={16} />}
                      {savingEmbedSettings ? 'Saving Domain Settings...' : 'Save Domain & Origin Settings'}
                    </button>
                  </form>

                  {/* Step 2: Current Key Card */}
                  <div style={{
                    background: 'var(--bg-surface-hover, #1e2235)',
                    border: '1px solid var(--border, #2e354f)',
                    borderRadius: '16px',
                    padding: '24px'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, gap: 10, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <Key size={20} color="var(--primary, #4f46e5)" />
                        <span style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>
                          Step 2: Active Embed Key
                        </span>
                      </div>
                      <span style={{
                        padding: '4px 10px',
                        borderRadius: 6,
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        background: hasActiveEmbedKey ? '#064e3b' : '#374151',
                        color: hasActiveEmbedKey ? '#34d399' : '#9ca3af'
                      }}>
                        {hasActiveEmbedKey ? 'Active' : 'No Key Generated'}
                      </span>
                    </div>

                    {rawGeneratedKey ? (
                      <div style={{ marginBottom: 16 }}>
                        <div style={{ fontSize: '0.85rem', color: '#38bdf8', marginBottom: 6, fontWeight: 600 }}>
                          ✨ Newly Generated Key (Save this now!):
                        </div>
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          background: 'rgba(0,0,0,0.3)',
                          padding: '12px 16px',
                          borderRadius: 8,
                          border: '1px solid #0284c7'
                        }}>
                          <code style={{ fontSize: '0.95rem', color: '#f8fafc', wordBreak: 'break-all', flex: 1 }}>
                            {rawGeneratedKey}
                          </code>
                          <button
                            onClick={() => handleCopy(rawGeneratedKey, 'key')}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                              padding: '8px 14px',
                              borderRadius: 6,
                              background: copiedKey ? '#059669' : 'var(--primary, #4f46e5)',
                              color: '#fff',
                              border: 'none',
                              cursor: 'pointer',
                              fontWeight: 600,
                              fontSize: '0.85rem'
                            }}
                          >
                            {copiedKey ? <CheckCircle2 size={16} /> : <Copy size={16} />}
                            {copiedKey ? 'Copied!' : 'Copy Key'}
                          </button>
                        </div>
                      </div>
                    ) : activeEmbedKey ? (
                      <div style={{ marginBottom: 16 }}>
                        <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 6 }}>
                          Active Key Prefix (Scope: {activeEmbedKey.scope || 'create-lead-only'}):
                        </div>
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          background: 'rgba(0,0,0,0.25)',
                          padding: '12px 16px',
                          borderRadius: 8,
                          border: '1px solid var(--border)'
                        }}>
                          <code style={{ fontSize: '0.95rem', color: '#94a3b8', wordBreak: 'break-all', flex: 1 }}>
                            {activeEmbedKey.key || activeEmbedKey.keyPrefix || 'Active Key Configured'}
                          </code>
                          <button
                            onClick={() => handleCopy(activeEmbedKey.key || activeEmbedKey.keyPrefix, 'key')}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                              padding: '8px 14px',
                              borderRadius: 6,
                              background: copiedKey ? '#059669' : 'var(--primary, #4f46e5)',
                              color: '#fff',
                              border: 'none',
                              cursor: 'pointer',
                              fontWeight: 600,
                              fontSize: '0.85rem'
                            }}
                          >
                            {copiedKey ? <CheckCircle2 size={16} /> : <Copy size={16} />}
                            {copiedKey ? 'Copied!' : 'Copy'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div style={{ padding: '16px 0', color: 'var(--text-muted)', fontSize: '0.95rem' }}>
                        You do not have an active 3D embed key yet. Save your domain settings in Step 1, then click <strong>Generate 3D Embed Key</strong> below to unlock your Smart Embed Script.
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: 12, marginTop: 16 }}>
                      <button
                        onClick={handleGenerateKey}
                        disabled={generatingKey}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          padding: '10px 18px',
                          borderRadius: 8,
                          background: 'var(--primary, #4f46e5)',
                          color: '#fff',
                          border: 'none',
                          cursor: 'pointer',
                          fontWeight: 600,
                          fontSize: '0.9rem'
                        }}
                      >
                        {generatingKey ? <Loader2 className={styles.spinner} size={16} /> : <Sparkles size={16} />}
                        {hasActiveEmbedKey ? 'Generate New / Rotate Key' : 'Generate 3D Embed Key'}
                      </button>
                    </div>
                  </div>

                  {/* Step 3: Smart Embed Script (Zero-Key & White-Label Share) */}
                  <div style={{
                    background: 'var(--bg-surface-hover, #1e2235)',
                    border: '1px solid var(--border, #2e354f)',
                    borderRadius: '16px',
                    padding: '24px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 8, flexWrap: 'wrap' }}>
                      <h4 style={{ margin: 0, color: 'var(--text-primary)', fontSize: '1.05rem', fontWeight: 700 }}>
                        Step 3: Smart Embed Script (Recommended — Zero-Key &amp; White-Label Share)
                      </h4>
                      <span style={{
                        padding: '4px 10px',
                        borderRadius: 6,
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        background: hasActiveEmbedKey ? 'rgba(56, 189, 248, 0.14)' : '#374151',
                        color: hasActiveEmbedKey ? '#38bdf8' : '#9ca3af'
                      }}>
                        {hasActiveEmbedKey ? 'READY TO EMBED' : 'LOCKED UNTIL KEY GENERATED'}
                      </span>
                    </div>

                    {hasActiveEmbedKey ? (
                      <>
                        <p style={{ margin: '0 0 14px', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                          Paste this snippet on your website&apos;s <code>/estimator</code> page. {effectiveSubdomain ? (
                            <>Uses public site slug (<code>data-site=&quot;{effectiveSubdomain}&quot;</code>) with short-lived origin-bound tokens—no permanent API keys in HTML or Share URLs.</>
                          ) : (
                            <>Automatically forwards <code>?room=</code> and saved-design links on your domain and syncs URL state securely.</>
                          )}
                        </p>

                        <div style={{ position: 'relative' }}>
                          <pre style={{
                            background: '#0f172a',
                            color: '#34d399',
                            padding: '16px',
                            borderRadius: 8,
                            fontSize: '0.85rem',
                            overflowX: 'auto',
                            border: '1px solid #1e293b'
                          }}>
                            {getScriptCode(rawGeneratedKey || activeEmbedKey?.key || activeEmbedKey?.keyPrefix)}
                          </pre>
                          <button
                            onClick={() => handleCopy(getScriptCode(rawGeneratedKey || activeEmbedKey?.key || activeEmbedKey?.keyPrefix), 'script')}
                            style={{
                              position: 'absolute',
                              top: 10,
                              right: 10,
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                              padding: '6px 12px',
                              borderRadius: 6,
                              background: copiedScript ? '#059669' : '#334155',
                              color: '#fff',
                              border: 'none',
                              cursor: 'pointer',
                              fontSize: '0.8rem',
                              fontWeight: 600
                            }}
                          >
                            {copiedScript ? <CheckCircle2 size={14} /> : <Copy size={14} />}
                            {copiedScript ? 'Copied Script Code!' : 'Copy Script'}
                          </button>
                        </div>
                      </>
                    ) : (
                      <div style={{
                        background: 'rgba(15, 23, 42, 0.7)',
                        border: '1px dashed var(--border, #334155)',
                        borderRadius: 12,
                        padding: '18px 20px',
                        marginTop: 8
                      }}>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 10, fontSize: '0.95rem' }}>
                          Complete these steps to reveal your Smart Embed Script:
                        </div>
                        <ol style={{ margin: 0, paddingLeft: 20, color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: 1.7 }}>
                          <li>
                            <strong>Step 1 — Save Domain &amp; Origins:</strong> Enter your website&apos;s <code>/estimator</code> HTTPS URL and allowed origins above, then click <strong>Save Domain &amp; Origin Settings</strong>.
                          </li>
                          <li>
                            <strong>Step 2 — Generate Embed Key:</strong> Click <strong>Generate 3D Embed Key</strong> in Step 2 above.
                          </li>
                          <li>
                            <strong>Step 3 — Copy &amp; Paste Script:</strong> Your personalized embed script snippet will appear right here as soon as your key is generated.
                          </li>
                        </ol>
                      </div>
                    )}
                  </div>

                  {/* GRIPP CRM Lead Pull API Integration */}
                  <div style={{
                    background: 'var(--bg-surface-hover, #1e2235)',
                    border: '1px solid var(--border, #2e354f)',
                    borderRadius: '16px',
                    padding: '24px'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
                      <div>
                        <h4 style={{ margin: '0 0 4px', color: 'var(--text-primary)', fontSize: '1.05rem', fontWeight: 700 }}>
                          GRIPP CRM Lead Pull API (Tenant-Isolated &amp; Audit-Logged)
                        </h4>
                        <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                          Share this tenant-scoped API key with your CRM to pull only your consented leads. Keys are shown only once at creation.
                        </p>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => handleCopy(getCrmSnippet(rawCrmKey || crmKeys.find((k) => k.isActive)?.keyPrefix), 'crm')}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '10px 14px',
                            borderRadius: 8,
                            background: copiedCrm ? '#059669' : '#334155',
                            color: '#fff',
                            border: 'none',
                            cursor: 'pointer',
                            fontSize: '0.85rem',
                            fontWeight: 600
                          }}
                        >
                          {copiedCrm ? <CheckCircle2 size={15} /> : <Copy size={15} />}
                          {copiedCrm ? 'Copied CRM API!' : 'Copy CRM API Docs'}
                        </button>
                        <button
                          type="button"
                          onClick={handleGenerateCrmKey}
                          disabled={generatingCrmKey}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 8,
                            padding: '10px 16px',
                            borderRadius: 8,
                            background: '#0ea5e9',
                            color: '#fff',
                            border: 'none',
                            cursor: 'pointer',
                            fontWeight: 600,
                            fontSize: '0.88rem'
                          }}
                        >
                          {generatingCrmKey ? <Loader2 className={styles.spinner} size={16} /> : <Key size={16} />}
                          Generate CRM API Key
                        </button>
                      </div>
                    </div>

                    {rawCrmKey && (
                      <div style={{
                        marginBottom: 14,
                        padding: '12px 14px',
                        borderRadius: 8,
                        background: 'rgba(16, 185, 129, 0.12)',
                        border: '1px solid rgba(16, 185, 129, 0.35)',
                        fontSize: '0.85rem',
                        wordBreak: 'break-all'
                      }}>
                        <strong style={{ color: '#34d399', display: 'block', marginBottom: 4 }}>
                          New CRM API Key (copy now — hidden after reload):
                        </strong>
                        <code>{rawCrmKey}</code>
                      </div>
                    )}

                    {crmKeys.length > 0 && (
                      <div style={{ marginBottom: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {crmKeys.map((ck) => (
                          <div key={ck._id || ck.keyPrefix} style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '8px 12px',
                            borderRadius: 8,
                            background: '#0f172a',
                            border: '1px solid #1e293b',
                            fontSize: '0.82rem'
                          }}>
                            <span>
                              <code>{ck.keyPrefix}</code> — {ck.isActive ? 'Active' : 'Revoked/Expired'}
                            </span>
                            {ck.isActive && (
                              <button
                                type="button"
                                onClick={() => handleRevokeCrmKey(ck._id)}
                                style={{
                                  padding: '4px 10px',
                                  borderRadius: 6,
                                  background: '#7f1d1d',
                                  color: '#fecaca',
                                  border: 'none',
                                  cursor: 'pointer',
                                  fontSize: '0.78rem'
                                }}
                              >
                                Revoke
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                      {getCrmEndpoints(rawCrmKey || crmKeys.find((k) => k.isActive)?.keyPrefix).map((ep) => (
                        <div
                          key={ep.title}
                          style={{
                            background: '#0f172a',
                            border: '1px solid #1e293b',
                            borderRadius: 10,
                            padding: '16px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 10
                          }}
                        >
                          <div style={{ fontWeight: 700, color: '#f8fafc', fontSize: '0.92rem' }}>
                            {ep.title}
                          </div>

                          <div style={{ display: 'grid', gridTemplateColumns: '96px 1fr', gap: 8, alignItems: 'center', fontSize: '0.83rem' }}>
                            <span style={{ color: '#94a3b8', fontWeight: 700 }}>METHOD</span>
                            <span>
                              <code style={{
                                padding: '2px 8px',
                                borderRadius: 4,
                                background: ep.method === 'POST' ? 'rgba(245, 158, 11, 0.16)' : 'rgba(16, 185, 129, 0.16)',
                                color: ep.method === 'POST' ? '#fbbf24' : '#34d399',
                                fontWeight: 700
                              }}>
                                {ep.method}
                              </code>
                            </span>

                            <span style={{ color: '#94a3b8', fontWeight: 700 }}>URL</span>
                            <code style={{ color: '#38bdf8', wordBreak: 'break-all' }}>{ep.url}</code>
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <span style={{ color: '#94a3b8', fontWeight: 700, fontSize: '0.8rem' }}>REQUEST</span>
                            <pre style={{
                              margin: 0,
                              background: '#020617',
                              color: '#e2e8f0',
                              padding: '10px 12px',
                              borderRadius: 6,
                              fontSize: '0.8rem',
                              overflowX: 'auto',
                              border: '1px solid #1e293b'
                            }}>
                              {ep.request}
                            </pre>
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <span style={{ color: '#94a3b8', fontWeight: 700, fontSize: '0.8rem' }}>RESPONSE (200 OK)</span>
                            <pre style={{
                              margin: 0,
                              background: '#020617',
                              color: '#a7f3d0',
                              padding: '10px 12px',
                              borderRadius: 6,
                              fontSize: '0.8rem',
                              overflowX: 'auto',
                              border: '1px solid #1e293b'
                            }}>
                              {ep.response}
                            </pre>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'system' && (
            <div className={styles.section}>
              <h3>System Configuration</h3>
              <p>Manage system-wide settings and maintenance</p>

              <div className={styles.group}>
                <label className={styles.toggleGroup}>
                  <div className={styles.toggleInfo}>
                    <span className={styles.toggleLabel}>Automatic Backups</span>
                    <span className={styles.toggleDesc}>Automatically back up your data</span>
                  </div>
                  <div
                    className={`${styles.toggle} ${settings.system.autoBackup ? styles.on : ''}`}
                    onClick={() =>
                      handleUpdateSetting('system', 'autoBackup', !settings.system.autoBackup)
                    }
                  >
                    <div className={styles.toggleKnob} />
                  </div>
                </label>

                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Backup Frequency</label>
                  <select
                    className={styles.fieldSelect}
                    value={settings.system.backupFrequency}
                    onChange={(e) => handleUpdateSetting('system', 'backupFrequency', e.target.value)}
                    disabled={!settings.system.autoBackup}
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>

                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Data Retention (Days)</label>
                  <input
                    className={styles.fieldInput}
                    type="number"
                    value={settings.system.retentionPeriod}
                    onChange={(e) => handleUpdateSetting('system', 'retentionPeriod', e.target.value)}
                    placeholder="90"
                    min="1"
                    max="365"
                  />
                  <span className={styles.fieldHint}>
                    Data older than {settings.system.retentionPeriod} days will be archived
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
