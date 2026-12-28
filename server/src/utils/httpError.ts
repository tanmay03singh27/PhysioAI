/** An error whose message is safe to show to the user. The error handler sends it as JSON. */
export class HttpError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message)
  }
}
