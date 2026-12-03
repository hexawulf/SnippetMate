declare module 'bootstrap/js/dist/modal' {
  export default class Modal {
    constructor(element: Element | null, options?: Record<string, unknown>)
    show(): void
    hide(): void
    dispose(): void
    static getInstance(element: Element): Modal | null
  }
}
