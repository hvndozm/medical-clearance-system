import { ApplicationsModule } from './applications/applications.module.js';
import { DocumentTypesModule } from './document-types/document-types.module.js';
import { MedicalClearancesModule } from './medical-clearances/medical-clearances.module.js';
import { MedicalDocumentsModule } from './medical-documents/medical-documents.module.js';
import { StudentsModule } from './students/students.module.js';
import { UsersModule } from './users/users.module.js';

/** Feature modules shared by the API (AppModule) and the seed script. */
export const FEATURE_MODULES = [
  UsersModule,
  StudentsModule,
  DocumentTypesModule,
  ApplicationsModule,
  MedicalDocumentsModule,
  MedicalClearancesModule,
];
