# Database

`medical_clearance_db.sql` in this folder is the **phpMyAdmin export** of the project
database `medical_clearance_db` (MariaDB on XAMPP). It will be added at the end of the
project.

It contains the six tables from the data dictionary — `Users`, `Students`,
`DocumentTypes`, `Applications`, `MedicalDocuments` and `MedicalClearances` — with their
primary keys, foreign keys, unique keys and CHECK constraints.

## How it is created

The tables are not written by hand: TypeORM creates them from the entity classes in
`backend/src/**/entities/` when the API starts with `DB_SYNCHRONIZE=true`, and
`npm run seed` adds the CHECK constraints and the demo data. See the setup steps in the main
[README](../README.md).

## Exporting it (phpMyAdmin)

1. Open phpMyAdmin → select `medical_clearance_db` → **Export**.
2. Method **Quick**, format **SQL** → **Export**.
3. Save the file here as `database/medical_clearance_db.sql`.

## Importing it

1. Create the database and the `mcs_app` user (SQL in the main README).
2. phpMyAdmin → select `medical_clearance_db` → **Import** → choose
   `medical_clearance_db.sql` → **Import**.

> Before committing the export, make sure it holds only demo data. Password hashes in the
> `Users` table are bcrypt hashes of the seed passwords — use demo passwords you do not use
> anywhere else.
