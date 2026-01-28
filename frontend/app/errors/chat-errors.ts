export class PaymentError extends Error {}

export class ModelProviderError extends Error {
  statusCode?: number
  provider?: string

  constructor(message: string, statusCode?: number, provider?: string) {
    super(message)
    this.statusCode = statusCode
    this.provider = provider
  }
}
