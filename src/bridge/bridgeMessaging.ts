// [glm-code] Bridge messaging stub

export class BoundedUUIDSet {
  private _set = new Set<string>()
  add(id: string): this { this._set.add(id); return this }
  has(id: string): boolean { return this._set.has(id) }
  delete(id: string): boolean { return this._set.delete(id) }
  get size(): number { return this._set.size }
}
