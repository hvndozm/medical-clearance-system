import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  type Relation,
} from 'typeorm';
import { Application } from '../../applications/entities/application.entity.js';
import { DocumentType } from '../../document-types/entities/document-type.entity.js';

/** MedicalDocuments — uploaded document details and their location in local storage. */
@Entity('MedicalDocuments')
@Unique('UQ_MedicalDocuments_FilePath', ['filePath'])
export class MedicalDocument {
  @PrimaryGeneratedColumn('increment', { name: 'DocumentID', type: 'int' })
  documentId: number;

  @Column({ name: 'ApplicationID', type: 'int' })
  applicationId: number;

  @Column({ name: 'DocumentTypeID', type: 'int' })
  documentTypeId: number;

  /** Sanitized basename of the uploaded file. */
  @Column({ name: 'OriginalFileName', type: 'varchar', length: 255 })
  originalFileName: string;

  /** Server-generated file name (internal — never returned in responses). */
  @Column({ name: 'FilePath', type: 'varchar', length: 255 })
  filePath: string;

  @Column({
    name: 'UploadedAt',
    type: 'datetime',
    default: () => 'CURRENT_TIMESTAMP',
  })
  uploadedAt: Date;

  @ManyToOne(() => Application, (application) => application.medicalDocuments, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'ApplicationID',
    referencedColumnName: 'applicationId',
    foreignKeyConstraintName: 'FK_MedicalDocuments_Applications',
  })
  application?: Relation<Application>;

  @ManyToOne(() => DocumentType, (type) => type.medicalDocuments, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'DocumentTypeID',
    referencedColumnName: 'documentTypeId',
    foreignKeyConstraintName: 'FK_MedicalDocuments_DocumentTypes',
  })
  documentType?: Relation<DocumentType>;
}
