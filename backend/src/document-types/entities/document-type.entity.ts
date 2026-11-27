import {
  Column,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
  type Relation,
} from 'typeorm';
import { MedicalDocument } from '../../medical-documents/entities/medical-document.entity.js';

/** DocumentTypes — categories of medical documents accepted by the clinic. */
@Entity('DocumentTypes')
@Unique('UQ_DocumentTypes_TypeName', ['typeName'])
export class DocumentType {
  @PrimaryGeneratedColumn('increment', { name: 'DocumentTypeID', type: 'int' })
  documentTypeId: number;

  @Column({ name: 'TypeName', type: 'varchar', length: 100 })
  typeName: string;

  @Column({
    name: 'Description',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  description: string | null;

  @OneToMany(() => MedicalDocument, (document) => document.documentType)
  medicalDocuments?: Relation<MedicalDocument>[];
}
