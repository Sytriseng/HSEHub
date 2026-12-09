export interface MicrosoftGraphConfig {
  tenantId?: string
  clientId?: string
  clientSecret?: string
  redirectUri?: string
  scopes: string[]
}

export function getMicrosoftGraphConfig(processEnv: NodeJS.ProcessEnv = process.env): MicrosoftGraphConfig {
  return {
    tenantId: processEnv.MICROSOFT_TENANT_ID,
    clientId: processEnv.MICROSOFT_CLIENT_ID,
    clientSecret: processEnv.MICROSOFT_CLIENT_SECRET,
    redirectUri: processEnv.MICROSOFT_REDIRECT_URI,
    scopes: (processEnv.MICROSOFT_SCOPES ?? 'openid profile email offline_access').split(/\s+/).filter(Boolean),
  }
}

export function microsoftIntegrationConfigured(config: MicrosoftGraphConfig): boolean {
  return Boolean(config.tenantId && config.clientId && config.clientSecret && config.redirectUri)
}
