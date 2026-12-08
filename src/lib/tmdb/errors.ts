export class TmdbError extends Error {
  readonly status: number;
  readonly path: string;

  constructor(message: string, status: number, path: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "TmdbError";
    this.status = status;
    this.path = path;
  }

  get isNotFound() {
    return this.status === 404;
  }
}
