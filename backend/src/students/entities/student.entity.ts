import {
  Check,
  Column,
  Entity,
  JoinColumn,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  Unique,
  type Relation,
} from 'typeorm';
import { Application } from '../../applications/entities/application.entity.js';
import { User } from '../../users/entities/user.entity.js';

/** Students — academic information for users who are students. */
@Entity('Students')
@Unique('UQ_Students_StudentNumber', ['studentNumber'])
@Check('CHK_Students_YearLevel', '`YearLevel` >= 1')
export class Student {
  @PrimaryGeneratedColumn('increment', { name: 'StudentID', type: 'int' })
  studentId: number;

  /**
   * FK → Users.UserID (1:1). The unique key UQ_Students_UserID is created by
   * the one-to-one relation below.
   */
  @Column({ name: 'UserID', type: 'int' })
  userId: number;

  @Column({ name: 'StudentNumber', type: 'varchar', length: 30 })
  studentNumber: string;

  @Column({ name: 'Program', type: 'varchar', length: 100 })
  program: string;

  @Column({ name: 'YearLevel', type: 'int' })
  yearLevel: number;

  @OneToOne(() => User, (user) => user.student, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'UserID',
    referencedColumnName: 'userId',
    foreignKeyConstraintName: 'FK_Students_Users',
  })
  user?: Relation<User>;

  @OneToMany(() => Application, (application) => application.student)
  applications?: Relation<Application>[];
}
