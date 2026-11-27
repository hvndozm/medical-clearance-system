import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  Unique,
  type Relation,
} from 'typeorm';
import { ApplicationStatus } from '../../common/enums/application-status.enum.js';
import { Semester } from '../../common/enums/semester.enum.js';
import { MedicalClearance } from '../../medical-clearances/entities/medical-clearance.entity.js';
import { MedicalDocument } from '../../medical-documents/entities/medical-document.entity.js';
import { Student } from '../../students/entities/student.entity.js';
import { User } from '../../users/entities/user.entity.js';

/** Applications — medical clearance requests and clinic review results. */
@Entity('Applications')
@Unique('UQ_Applications_StudentID_AcademicYear_Semester', [
  'studentId',
  'academicYear',
  'semester',
])
@Check('CHK_Applications_Semester', "`Semester` IN ('First','Second','Summer')")
@Check(
  'CHK_Applications_Status',
  "`Status` IN ('Pending','UnderReview','NeedsRevision','Approved','Rejected')",
)
export class Application {
  @PrimaryGeneratedColumn('increment', { name: 'ApplicationID', type: 'int' })
  applicationId: number;

  @Column({ name: 'StudentID', type: 'int' })
  studentId: number;

  /** Format "2026-2027". */
  @Column({ name: 'AcademicYear', type: 'varchar', length: 9 })
  academicYear: string;

  @Column({ name: 'Semester', type: 'varchar', length: 10 })
  semester: Semester;

  @Column({
    name: 'Status',
    type: 'varchar',
    length: 20,
    default: ApplicationStatus.Pending,
  })
  status: ApplicationStatus;

  @Column({
    name: 'SubmittedAt',
    type: 'datetime',
    default: () => 'CURRENT_TIMESTAMP',
  })
  submittedAt: Date;

  @Column({ name: 'ReviewedBy', type: 'int', nullable: true })
  reviewedBy: number | null;

  @Column({ name: 'ReviewedAt', type: 'datetime', nullable: true })
  reviewedAt: Date | null;

  @Column({
    name: 'ReviewRemarks',
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  reviewRemarks: string | null;

  @ManyToOne(() => Student, (student) => student.applications, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'StudentID',
    referencedColumnName: 'studentId',
    foreignKeyConstraintName: 'FK_Applications_Students',
  })
  student?: Relation<Student>;

  @ManyToOne(() => User, (user) => user.reviewedApplications, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'ReviewedBy',
    referencedColumnName: 'userId',
    foreignKeyConstraintName: 'FK_Applications_ReviewedBy_Users',
  })
  reviewer?: Relation<User> | null;

  @OneToMany(() => MedicalDocument, (document) => document.application)
  medicalDocuments?: Relation<MedicalDocument>[];

  @OneToOne(() => MedicalClearance, (clearance) => clearance.application)
  clearance?: Relation<MedicalClearance> | null;
}
