import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  Unique,
  type Relation,
} from 'typeorm';
import { Application } from '../../applications/entities/application.entity.js';
import { User } from '../../users/entities/user.entity.js';

/** MedicalClearances — issued clearances and location of their PDF certificates. */
@Entity('MedicalClearances')
@Unique('UQ_MedicalClearances_ClearanceNumber', ['clearanceNumber'])
@Unique('UQ_MedicalClearances_CertificatePath', ['certificatePath'])
export class MedicalClearance {
  @PrimaryGeneratedColumn('increment', { name: 'ClearanceID', type: 'int' })
  clearanceId: number;

  /**
   * FK → Applications.ApplicationID (1:1). The unique key
   * UQ_MedicalClearances_ApplicationID is created by the one-to-one relation.
   */
  @Column({ name: 'ApplicationID', type: 'int' })
  applicationId: number;

  /** Format "MC-2026-00001". */
  @Column({ name: 'ClearanceNumber', type: 'varchar', length: 30 })
  clearanceNumber: string;

  @Column({ name: 'IssuedBy', type: 'int' })
  issuedBy: number;

  @Column({
    name: 'IssuedAt',
    type: 'datetime',
    default: () => 'CURRENT_TIMESTAMP',
  })
  issuedAt: Date;

  /** Server-generated PDF file name (internal — never returned in responses). */
  @Column({ name: 'CertificatePath', type: 'varchar', length: 255 })
  certificatePath: string;

  @OneToOne(() => Application, (application) => application.clearance, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'ApplicationID',
    referencedColumnName: 'applicationId',
    foreignKeyConstraintName: 'FK_MedicalClearances_Applications',
  })
  application?: Relation<Application>;

  @ManyToOne(() => User, (user) => user.issuedClearances, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'IssuedBy',
    referencedColumnName: 'userId',
    foreignKeyConstraintName: 'FK_MedicalClearances_IssuedBy_Users',
  })
  issuer?: Relation<User>;
}
