import type { ErrorCode } from "../types/message.type.js";

/**
 * A failed bridge call, with a code from `spec/RPC.md` or the handler's own uppercase code. Throw one
 * from a handler (`new InlayerError("OUT_OF_STOCK", "Sold out")`) to send that code to the caller.
 */
export class InlayerError extends Error {
  constructor(
    readonly code: ErrorCode | (string & {}),
    message: string,
  ) {
    super(message);
    this.name = "InlayerError";
  }
}
