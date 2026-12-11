// 测试模式设置页：总开关 + 域名白名单。
//
// 开启后只对白名单内的页面放宽内容安全限制，并自动执行副作用动作；
// 因此开启前必须二次确认，白名单为空时明确提示「不生效」。

import { useEffect, useState } from 'react'
import { confirm } from '../shared/confirm'
import {
  DEFAULT_TEST_MODE_CONFIG,
  loadTestMode,
  saveTestMode,
  type TestModeConfig,
} from '../shared/storage'
import { normalizeHostPattern } from '../shared/test-mode'
import { useI18n } from '../shared/useI18n'
import {
  Alert,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Toggle,
  color,
  fontSize,
  radius,
  space,
} from '../ui'

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function formatTime(value: number): string {
  return new Date(value).toLocaleTimeString()
}

export default function TestModePanel() {
  const { t } = useI18n()
  const [config, setConfig] = useState<TestModeConfig>(DEFAULT_TEST_MODE_CONFIG)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const [editingPattern, setEditingPattern] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState('')
  const [editError, setEditError] = useState<string | null>(null)

  useEffect(() => {
    void (async () => {
      try {
        setConfig(await loadTestMode())
      } catch (err) {
        setError(describeError(err))
      } finally {
        setLoading(false)
      }
    })()
  }, [])

  async function persist(next: TestModeConfig): Promise<boolean> {
    setSaving(true)
    try {
      await saveTestMode(next)
      setConfig(next)
      setSavedAt(Date.now())
      setError(null)
      return true
    } catch (err) {
      setError(t('options.saveFailed', { message: describeError(err) }))
      return false
    } finally {
      setSaving(false)
    }
  }

  async function handleToggle(next: boolean) {
    if (next) {
      const ok = await confirm({
        title: t('testMode.enableConfirmTitle'),
        message: t('testMode.enableConfirmBody'),
        confirmLabel: t('testMode.enableConfirmOk'),
        confirmVariant: 'danger',
      })
      if (!ok) return
    }
    await persist({ ...config, enabled: next })
  }

  function handleAdd() {
    const normalized = normalizeHostPattern(draft)
    if (!normalized) {
      setError(t('testMode.invalidPattern'))
      return
    }
    setDraft('')
    if (config.allowlist.includes(normalized)) return
    void persist({ ...config, allowlist: [...config.allowlist, normalized] })
  }

  function handleRemove(pattern: string) {
    if (editingPattern === pattern) cancelEdit()
    void persist({ ...config, allowlist: config.allowlist.filter((item) => item !== pattern) })
  }

  function startEdit(pattern: string) {
    setEditingPattern(pattern)
    setEditDraft(pattern)
    setEditError(null)
    setError(null)
  }

  function cancelEdit() {
    setEditingPattern(null)
    setEditDraft('')
    setEditError(null)
  }

  async function commitEdit() {
    if (editingPattern === null) return
    const normalized = normalizeHostPattern(editDraft)
    if (!normalized) {
      setEditError(t('testMode.invalidPattern'))
      return
    }
    if (normalized === editingPattern) {
      cancelEdit()
      return
    }

    // 原地替换并保持顺序；改成已有条目时顺带去重，避免白名单里出现重复项
    const allowlist: string[] = []
    for (const item of config.allowlist) {
      const next = item === editingPattern ? normalized : item
      if (!allowlist.includes(next)) allowlist.push(next)
    }

    if (await persist({ ...config, allowlist })) cancelEdit()
  }

  return (
    <>
      <PageHeader title={t('options.testModeTitle')} description={t('options.testModeDesc')} />

      <Alert tone="warning" style={{ marginBottom: space.xl }}>
        {t('testMode.warning')}
      </Alert>

      <Card>
        {loading ? (
          <p style={{ color: color.textMuted, fontSize: fontSize.md, margin: 0 }}>
            {t('common.loading')}
          </p>
        ) : (
          <>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: space.lg,
              }}
            >
              <div>
                <p
                  style={{
                    margin: 0,
                    fontSize: fontSize.md,
                    fontWeight: 500,
                    color: color.text,
                  }}
                >
                  {t('testMode.enableLabel')}
                </p>
                <p
                  style={{
                    margin: '6px 0 0',
                    fontSize: fontSize.sm,
                    color: color.textMuted,
                    lineHeight: 1.6,
                  }}
                >
                  {t('testMode.enableHint')}
                </p>
              </div>
              <Toggle
                checked={config.enabled}
                onChange={(next) => void handleToggle(next)}
                ariaLabel={t('testMode.enableLabel')}
                disabled={saving}
              />
            </div>

            <p
              style={{
                margin: `${space.lg}px 0 0`,
                fontSize: fontSize.sm,
                color: config.enabled ? color.danger : color.textMuted,
                lineHeight: 1.6,
              }}
            >
              {config.enabled && config.allowlist.length > 0
                ? t('testMode.activeSummary', { hosts: config.allowlist.join('、') })
                : t('testMode.inactiveSummary')}
            </p>
          </>
        )}
      </Card>

      <div style={{ marginTop: space.xl }}>
        <Card title={t('testMode.allowlistLabel')}>
          <div style={{ display: 'flex', gap: space.md, marginTop: space.sm }}>
            <Input
              value={draft}
              placeholder={t('testMode.allowlistPlaceholder')}
              onChange={(e) => {
                setDraft(e.target.value)
                if (error) setError(null)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  handleAdd()
                }
              }}
            />
            <Button
              variant="primary"
              onClick={handleAdd}
              disabled={saving || draft.trim().length === 0}
            >
              {t('testMode.addDomain')}
            </Button>
          </div>

          <p style={{ margin: '6px 0 0', fontSize: fontSize.sm, color: color.textMuted, lineHeight: 1.6 }}>
            {t('testMode.allowlistHint')}
          </p>

          {error && (
            <Alert tone="error" style={{ marginTop: space.lg }}>
              {error}
            </Alert>
          )}

          <div style={{ marginTop: space.lg }}>
            {config.allowlist.length === 0 ? (
              <EmptyState compact icon="alert" title={t('testMode.allowlistEmpty')} />
            ) : (
              <ul
                style={{
                  listStyle: 'none',
                  margin: 0,
                  padding: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: space.sm,
                }}
              >
                {config.allowlist.map((pattern) => (
                  <li
                    key={pattern}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: space.md,
                      padding: '8px 12px',
                      border: `1px solid ${color.border}`,
                      borderRadius: radius.md,
                    }}
                  >
                    {editingPattern === pattern ? (
                      <>
                        <div
                          style={{
                            flex: 1,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '4px',
                          }}
                        >
                          <Input
                            value={editDraft}
                            autoFocus
                            aria-label={t('common.edit')}
                            onChange={(e) => {
                              setEditDraft(e.target.value)
                              if (editError) setEditError(null)
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                void commitEdit()
                              }
                              if (e.key === 'Escape') cancelEdit()
                            }}
                          />
                          {editError && (
                            <span style={{ fontSize: fontSize.xs, color: color.danger }}>
                              {editError}
                            </span>
                          )}
                        </div>
                        <div style={{ display: 'flex', gap: space.sm }}>
                          <Button
                            size="xs"
                            variant="primary"
                            onClick={() => void commitEdit()}
                            disabled={saving}
                          >
                            {t('common.save')}
                          </Button>
                          <Button
                            size="xs"
                            variant="text"
                            onClick={cancelEdit}
                            disabled={saving}
                          >
                            {t('common.cancel')}
                          </Button>
                        </div>
                      </>
                    ) : (
                      <>
                        <span style={{ fontSize: fontSize.sm, color: color.text }}>{pattern}</span>
                        <div style={{ display: 'flex', gap: space.sm }}>
                          <Button
                            size="xs"
                            variant="text"
                            onClick={() => startEdit(pattern)}
                            disabled={saving || editingPattern !== null}
                          >
                            {t('common.edit')}
                          </Button>
                          <Button
                            size="xs"
                            variant="text"
                            onClick={() => handleRemove(pattern)}
                            disabled={saving}
                          >
                            {t('testMode.removeDomain')}
                          </Button>
                        </div>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {savedAt && (
            <p style={{ margin: `${space.md}px 0 0`, fontSize: fontSize.xs, color: color.textMuted }}>
              {t('options.savedAt', { time: formatTime(savedAt) })}
            </p>
          )}
        </Card>
      </div>
    </>
  )
}
