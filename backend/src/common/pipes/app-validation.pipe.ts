import { ArgumentMetadata, Injectable, ValidationPipe } from '@nestjs/common';

/**
 * The global ValidationPipe, except that path params are left as raw text.
 *
 * With `transform: true`, ValidationPipe converts a `number` path param with
 * Number(), so "1e3" became 1000 and " 12" became 12 before ParseIdPipe could
 * reject them. Path params are converted and range-checked by ParseIdPipe
 * only; query strings and bodies are still validated through their DTOs.
 */
@Injectable()
export class AppValidationPipe extends ValidationPipe {
  protected override transformPrimitive(
    value: unknown,
    metadata: ArgumentMetadata,
  ): unknown {
    if (metadata.type === 'param') {
      return value;
    }
    return super.transformPrimitive(value, metadata) as unknown;
  }
}
