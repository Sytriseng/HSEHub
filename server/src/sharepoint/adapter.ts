export interface SharePointListAdapter {
  list(siteId: string, listId: string, options: {top?: number; skipToken?: string; filter?: string; orderBy?: string}): Promise<{items: Record<string,unknown>[]; nextLink?: string}>;
  get(siteId: string, listId: string, recordId: string): Promise<Record<string,unknown>|null>;
  create(siteId: string, listId: string, fields: Record<string,unknown>): Promise<Record<string,unknown>>;
  update(siteId: string, listId: string, recordId: string, fields: Record<string,unknown>): Promise<Record<string,unknown>>;
  remove(siteId: string, listId: string, recordId: string): Promise<void>;
}

export class GraphSharePointAdapter implements SharePointListAdapter {
  constructor(private accessToken: string, private timeoutMs = 10_000) {}

  private async graph<T>(url: string, init: RequestInit = {}): Promise<T> {
    const controller = new AbortController(); const timer=setTimeout(()=>controller.abort(),this.timeoutMs)
    try {
      for (let attempt=0; attempt<4; attempt++) {
        const response=await fetch(url,{...init,signal:controller.signal,headers:{Authorization:`Bearer ${this.accessToken}`,'Content-Type':'application/json',...init.headers}})
        if(response.status===429||response.status>=500){const retryAfter=Number(response.headers.get('retry-after')||'1'); await new Promise(resolve=>setTimeout(resolve,Math.min(30_000,retryAfter*1000)*(attempt+1)));continue}
        if(!response.ok){const text=await response.text();throw new Error(`Microsoft Graph ${response.status}: ${text.slice(0,500)}`)}
        if(response.status===204)return undefined as T
        return await response.json() as T
      }
      throw new Error('Microsoft Graph request exhausted retry attempts')
    } finally { clearTimeout(timer) }
  }

  async list(siteId:string,listId:string,options:{top?:number;skipToken?:string;filter?:string;orderBy?:string}={}){const params=new URLSearchParams({$top:String(options.top??100)});if(options.skipToken)params.set('$skiptoken',options.skipToken);if(options.filter)params.set('$filter',options.filter);if(options.orderBy)params.set('$orderby',options.orderBy);const data=await this.graph<{value:Record<string,unknown>[];['@odata.nextLink']?:string}>(`https://graph.microsoft.com/v1.0/sites/${encodeURIComponent(siteId)}/lists/${encodeURIComponent(listId)}/items?expand=fields&${params.toString()}`);return{items:data.value,nextLink:data['@odata.nextLink']}}
  async get(siteId:string,listId:string,recordId:string){const data=await this.graph<{fields:Record<string,unknown>}>(`https://graph.microsoft.com/v1.0/sites/${encodeURIComponent(siteId)}/lists/${encodeURIComponent(listId)}/items/${encodeURIComponent(recordId)}?expand=fields`);return data.fields??null}
  async create(siteId:string,listId:string,fields:Record<string,unknown>){const data=await this.graph<{id:string;fields:Record<string,unknown>}>(`https://graph.microsoft.com/v1.0/sites/${encodeURIComponent(siteId)}/lists/${encodeURIComponent(listId)}/items`,{method:'POST',body:JSON.stringify({fields})});return data.fields}
  async update(siteId:string,listId:string,recordId:string,fields:Record<string,unknown>){const data=await this.graph<{fields:Record<string,unknown>}>(`https://graph.microsoft.com/v1.0/sites/${encodeURIComponent(siteId)}/lists/${encodeURIComponent(listId)}/items/${encodeURIComponent(recordId)}/fields`,{method:'PATCH',body:JSON.stringify(fields)});return data.fields??fields}
  async remove(siteId:string,listId:string,recordId:string){await this.graph(`https://graph.microsoft.com/v1.0/sites/${encodeURIComponent(siteId)}/lists/${encodeURIComponent(listId)}/items/${encodeURIComponent(recordId)}`,{method:'DELETE'})}
}

export class NotConfiguredSharePointAdapter implements SharePointListAdapter {
  private unavailable(): never { throw new Error('SharePoint integration is not configured. Authorized tenant credentials and tenant consent are required.') }
  async list(): Promise<never> { return this.unavailable() }
  async get(): Promise<never> { return this.unavailable() }
  async create(): Promise<never> { return this.unavailable() }
  async update(): Promise<never> { return this.unavailable() }
  async remove(): Promise<never> { return this.unavailable() }
}

export const sharePointListNames = [
 'HSE_Users','HSE_Roles','HSE_Departments','HSE_Sites','HSE_Categories','HSE_Equipment','HSE_Legal_Register','HSE_Contractors',
 'HSE_Incidents','HSE_NearMiss','HSE_Inspections','HSE_Corrective_Actions','HSE_HIRARC','HSE_Chemicals','HSE_Scheduled_Waste','HSE_Training_Records','HSE_Certifications','HSE_Machinery','HSE_PTW','HSE_PPE','HSE_Audit_Records','HSE_Medical_Monitoring'
] as const
