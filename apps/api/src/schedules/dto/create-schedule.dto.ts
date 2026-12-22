import {
  IsString,
  IsOptional,
  IsBoolean,
  IsNotEmpty,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateScheduleDto {
  @ApiProperty({
    description: 'Name of the workout schedule group (e.g. Gym, Home, Travel)',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name!: string;

  @ApiPropertyOptional({
    description: 'Optional description for this workout schedule group',
  })
  @IsOptional()
  @IsString()
  @MaxLength(250)
  description?: string | null;

  @ApiPropertyOptional({
    description:
      'Optional existing schedule ID to clone days and exercises from',
  })
  @IsOptional()
  @IsString()
  cloneFromScheduleId?: string;

  @ApiPropertyOptional({
    description: 'Whether to immediately set this new group as active',
  })
  @IsOptional()
  @IsBoolean()
  setAsActive?: boolean;
}
