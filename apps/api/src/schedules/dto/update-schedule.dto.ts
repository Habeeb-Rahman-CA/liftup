import { IsString, IsOptional, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateScheduleDto {
  @ApiPropertyOptional({
    description: 'Updated name of the workout schedule group',
  })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional({
    description: 'Updated description for this workout schedule group',
  })
  @IsOptional()
  @IsString()
  @MaxLength(250)
  description?: string | null;
}
