export class ReplaceableRequest {
  private current: AbortController | null = null

  replace() {
    this.current?.abort()
    this.current = new AbortController()
    return this.current
  }

  cancel() {
    this.current?.abort()
    this.current = null
  }

  clear(controller: AbortController) {
    if (this.current === controller) this.current = null
  }
}
