import { randomUUID } from 'node:crypto'

export interface StorageFileMetadata { id: string; name: string; size: number; contentType: string; folder: string }

export class MockStorageAdapter {
  readonly mode = 'mock'
  private files = new Map<string,StorageFileMetadata>()

  constructor() {
    this.files.set('demo-1',{id:'demo-1',name:'HSE-demo-policy.pdf',size:1024,contentType:'application/pdf',folder:'HSE/Demo'})
  }

  list(folder='HSE/Demo') { return [...this.files.values()].filter((file)=>file.folder===folder) }
  upload(file: Omit<StorageFileMetadata,'id'> & {id?:string}) { const id=file.id??`demo-${randomUUID()}`; const stored={id,...file}; this.files.set(id,stored); return stored }
  remove(id:string) { return this.files.delete(id) }
}
