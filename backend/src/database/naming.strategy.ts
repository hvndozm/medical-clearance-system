import { DefaultNamingStrategy, Table } from 'typeorm';

/**
 * TypeORM names the unique key it creates for a one-to-one join column with a
 * hash (e.g. "REL_3f2a..."). This strategy gives it a readable name instead,
 * e.g. "UQ_Students_UserID", so the keys are easy to find in phpMyAdmin.
 */
export class AppNamingStrategy extends DefaultNamingStrategy {
  override relationConstraintName(
    tableOrName: Table | string,
    columnNames: string[],
  ): string {
    const tableName = this.getTableName(tableOrName).replace('.', '_');
    return `UQ_${tableName}_${[...columnNames].sort().join('_')}`;
  }
}
