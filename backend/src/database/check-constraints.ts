import { DataSource } from 'typeorm';

/**
 * TypeORM's `synchronize` never creates CHECK constraints for the MySQL
 * driver (it skips them for the whole MySQL/MariaDB family). This helper
 * reads the @Check() definitions from the entity metadata — so the entities
 * stay the single source of truth — and adds any that are missing.
 *
 * Identifiers and expressions come only from our own entity code, never from
 * user input. Values in the lookup query are bound as parameters.
 *
 * Returns the names of the constraints that were added.
 */
export async function ensureCheckConstraints(
  dataSource: DataSource,
): Promise<string[]> {
  const added: string[] = [];

  for (const metadata of dataSource.entityMetadatas) {
    if (metadata.checks.length === 0) {
      continue;
    }

    const existing: { name: string }[] = await dataSource.query(
      `SELECT CONSTRAINT_NAME AS name
         FROM information_schema.TABLE_CONSTRAINTS
        WHERE CONSTRAINT_SCHEMA = DATABASE()
          AND TABLE_NAME = ?
          AND CONSTRAINT_TYPE = 'CHECK'`,
      [metadata.tableName],
    );
    const existingNames = new Set(existing.map((row) => row.name));

    for (const check of metadata.checks) {
      if (existingNames.has(check.name)) {
        continue;
      }
      await dataSource.query(
        `ALTER TABLE \`${metadata.tableName}\` ADD CONSTRAINT \`${check.name}\` CHECK (${check.expression})`,
      );
      added.push(check.name);
    }
  }

  return added;
}
