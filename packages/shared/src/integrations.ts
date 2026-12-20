// dates are ISO strings: this is the JSON the API sends, not the database row
export interface IntegrationSummary {
    provider: string
    name: string
    connected: boolean
    enabled: boolean
    details: Record<string, string> | null
    connectedAt: string | null
}
