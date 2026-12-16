export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
export const bad = (msg: string) => new HttpError(400, msg);
export const forbidden = (msg = "Sem permissão para esta ação.") => new HttpError(403, msg);
export const notFound = (msg = "Não encontrado.") => new HttpError(404, msg);
