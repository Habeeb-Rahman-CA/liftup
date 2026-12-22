import { IsBoolean, IsOptional, IsString, Matches } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateNotificationPreferenceDto {
  @ApiPropertyOptional({ description: 'Master push notifications toggle' })
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional({ description: 'Enable daily workout reminder' })
  @IsOptional()
  @IsBoolean()
  workoutReminderEnabled?: boolean;

  @ApiPropertyOptional({
    description: 'Daily workout reminder time in 24h HH:mm format (e.g. 07:30)',
  })
  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, {
    message: 'workoutReminderTime must be in HH:mm 24-hour format',
  })
  workoutReminderTime?: string;
}
