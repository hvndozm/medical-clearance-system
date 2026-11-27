import {
  Check,
  Column,
  Entity,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  Unique,
  type Relation,
} from 'typeorm';
import { Role } from '../../common/enums/role.enum.js';
import { Application } from '../../applications/entities/application.entity.js';
import { MedicalClearance } from '../../medical-clearances/entities/medical-clearance.entity.js';
import { Student } from '../../students/entities/student.entity.js';

/** Users — login credentials and basic info for all system users. */
@Entity('Users')
@Unique('UQ_Users_Email', ['email'])
@Check('CHK_Users_Role', "`Role` IN ('Student','ClinicStaff','Administrator')")
export class User {
  @PrimaryGeneratedColumn('increment', { name: 'UserID', type: 'int' })
  userId: number;

  @Column({ name: 'FirstName', type: 'varchar', length: 50 })
  firstName: string;

  @Column({ name: 'LastName', type: 'varchar', length: 50 })
  lastName: string;

  @Column({ name: 'Email', type: 'varchar', length: 254 })
  email: string;

  /** bcrypt hash only — never selected by default, never returned. */
  @Column({ name: 'PasswordHash', type: 'varchar', length: 255, select: false })
  passwordHash: string;

  @Column({ name: 'Role', type: 'varchar', length: 20 })
  role: Role;

  @OneToOne(() => Student, (student) => student.user)
  student?: Relation<Student> | null;

  @OneToMany(() => Application, (application) => application.reviewer)
  reviewedApplications?: Relation<Application>[];

  @OneToMany(() => MedicalClearance, (clearance) => clearance.issuer)
  issuedClearances?: Relation<MedicalClearance>[];
}
