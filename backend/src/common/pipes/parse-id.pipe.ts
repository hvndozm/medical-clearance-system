import {
  ArgumentMetadata,
  BadRequestException,
  Injectable,
  ParseIntPipe,
} from '@nestjs/common';
import { MAX_ID } from '../utils/validation.util.js';

/**
 * ParseIntPipe for `{id}` path params, limited to the MySQL INT id range:
 * non-numeric, zero, negative and huge values all become 400 in the standard
 * "Validation failed." format.
 */
@Injectable()
export class ParseIdPipe extends ParseIntPipe {
  override async transform(
    value: string,
    metadata: ArgumentMetadata,
  ): Promise<number> {
    const name = metadata.data ?? 'id';
    const invalid = new BadRequestException({
      message: 'Validation failed.',
      errors: [`${name} must be a positive integer between 1 and ${MAX_ID}.`],
    });

    let id: number | null | undefined;
    try {
      id = await super.transform(value, metadata);
    } catch {
      throw invalid;
    }
    if (
      typeof id !== 'number' ||
      !Number.isSafeInteger(id) ||
      id < 1 ||
      id > MAX_ID
    ) {
      throw invalid;
    }
    return id;
  }
}
