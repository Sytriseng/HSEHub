import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const migration = readFileSync(
  new URL('../../migrations/006_hse_dashboard_reporting.sql', import.meta.url),
  'utf8',
)

describe('HSE dashboard migration safety', () => {
  it('keeps demo and actual extinguisher inspections attached to matching asset datasets', () => {
    expect(migration).toContain('UNIQUE (id, is_demo)')
    expect(migration).toContain(
      'FOREIGN KEY (asset_id, is_demo) REFERENCES hse_fire_extinguisher_assets(id, is_demo)',
    )
  })

  it('remains additive and contains no destructive database operations', () => {
    expect(migration).toContain('ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false')
    expect(migration).toMatch(/IF RELATION_OWNER IS DISTINCT FROM CURRENT_USER/i)
    expect(migration).not.toMatch(/\b(DROP\s+(TABLE|SCHEMA)|TRUNCATE|DELETE\s+FROM)\b/i)
  })
})
