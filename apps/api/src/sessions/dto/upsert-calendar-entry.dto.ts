import {
  IsString,
  IsOptional,
  IsIn,
  IsInt,
  IsNumber,
  IsBoolean,
  IsArray,
  ValidateNested,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CalendarExerciseEntryDto {
  @ApiProperty({ description: 'Exercise ID from catalog' })
  @IsString()
  exerciseId!: string;

  @ApiProperty({
    description: 'Whether this exercise was completed or skipped',
  })
  @IsBoolean()
  completed!: boolean;

  @ApiPropertyOptional({ description: 'Number of sets performed', default: 3 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  @Type(() => Number)
  sets?: number;

  @ApiPropertyOptional({ description: 'Reps per set (for REPS exercises)' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(500)
  @Type(() => Number)
  reps?: number | null;

  @ApiPropertyOptional({
    description: 'Duration in seconds (for TIME exercises)',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(86400)
  @Type(() => Number)
  durationSeconds?: number | null;

  @ApiPropertyOptional({ description: 'Weight used (kg/lbs)' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  weight?: number | null;

  @ApiPropertyOptional({ description: 'Optional note for this exercise' })
  @IsOptional()
  @IsString()
  note?: string | null;
}

export class UpsertCalendarEntryDto {
  @ApiProperty({
    enum: [
      'COMPLETED',
      'PARTIALLY_COMPLETED',
      'SKIPPED',
      'REST',
      'NOT_WORKED_OUT',
    ],
  })
  @IsIn([
    'COMPLETED',
    'PARTIALLY_COMPLETED',
    'SKIPPED',
    'REST',
    'NOT_WORKED_OUT',
  ])
  status!:
    'COMPLETED' | 'PARTIALLY_COMPLETED' | 'SKIPPED' | 'REST' | 'NOT_WORKED_OUT';

  @ApiPropertyOptional({
    description: 'Optional workout day ID used for this entry',
  })
  @IsOptional()
  @IsString()
  workoutDayId?: string | null;

  @ApiPropertyOptional({ description: 'Session name / workout title' })
  @IsOptional()
  @IsString()
  name?: string | null;

  @ApiPropertyOptional({ description: 'Skip reason when status is SKIPPED' })
  @IsOptional()
  @IsString()
  skipReason?: string | null;

  @ApiPropertyOptional({ description: 'Optional notes for the day' })
  @IsOptional()
  @IsString()
  note?: string | null;

  @ApiPropertyOptional({ description: 'Workout duration in minutes' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(600)
  @Type(() => Number)
  durationMinutes?: number | null;

  @ApiPropertyOptional({ type: [CalendarExerciseEntryDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CalendarExerciseEntryDto)
  exercises?: CalendarExerciseEntryDto[];
}
