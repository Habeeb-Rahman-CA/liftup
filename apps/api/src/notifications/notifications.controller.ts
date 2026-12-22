import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Headers,
  Query,
  UseGuards,
  UnauthorizedException,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Public } from '../auth/decorators/public.decorator.js';
import { NotificationsService } from './notifications.service.js';
import { SubscribePushDto, UnsubscribePushDto } from './dto/subscribe.dto.js';
import { UpdateNotificationPreferenceDto } from './dto/update-preferences.dto.js';
import type { NotificationPreferenceDto } from '@liftup/types';

@ApiTags('Notifications')
@Controller({ path: 'notifications', version: '1' })
export class NotificationsController {
  private readonly logger = new Logger(NotificationsController.name);

  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly configService: ConfigService,
  ) {}

  @Get('vapid-public-key')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get VAPID public key for Web Push subscription' })
  getVapidPublicKey() {
    return this.notificationsService.getVapidPublicKey();
  }

  @Get('preferences')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get current user notification preferences' })
  getPreferences(
    @CurrentUser('id') userId: string,
  ): Promise<NotificationPreferenceDto> {
    return this.notificationsService.getPreferences(userId);
  }

  @Post('subscribe')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Register a Web Push subscription for this device' })
  subscribe(
    @CurrentUser('id') userId: string,
    @Body() dto: SubscribePushDto,
  ): Promise<NotificationPreferenceDto> {
    return this.notificationsService.subscribe(userId, dto);
  }

  @Delete('unsubscribe')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Remove a Web Push subscription for this device' })
  unsubscribe(
    @CurrentUser('id') userId: string,
    @Body() dto: UnsubscribePushDto,
  ): Promise<NotificationPreferenceDto> {
    return this.notificationsService.unsubscribe(userId, dto.endpoint);
  }

  @Patch('preferences')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Update daily workout reminder preferences' })
  updatePreferences(
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateNotificationPreferenceDto,
  ): Promise<NotificationPreferenceDto> {
    return this.notificationsService.updatePreferences(userId, dto);
  }

  @Post('test')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({
    summary: 'Send a test push notification to subscribed devices',
  })
  sendTest(
    @CurrentUser('id') userId: string,
    @CurrentUser('timezone') timezone: string | null,
  ) {
    return this.notificationsService.sendTestNotification(userId, timezone);
  }

  @Public()
  @Get('dispatch')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Trigger due daily workout reminders via GET (secured by X-Cron-Secret)',
  })
  async dispatchDueRemindersGet(
    @Headers('x-cron-secret') cronSecret?: string,
    @Headers('authorization') authHeader?: string,
    @Query('secret') querySecret?: string,
  ) {
    return this.dispatchDueReminders(cronSecret, authHeader, querySecret);
  }

  @Public()
  @Post('dispatch')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Trigger due daily workout reminders (secured by X-Cron-Secret)',
  })
  async dispatchDueReminders(
    @Headers('x-cron-secret') cronSecret?: string,
    @Headers('authorization') authHeader?: string,
    @Query('secret') querySecret?: string,
  ) {
    const expectedSecret = this.configService
      .get<string>('CRON_SECRET')
      ?.trim();
    const bearerSecret = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : undefined;
    const providedSecret = (cronSecret || bearerSecret || querySecret)?.trim();

    if (
      !expectedSecret ||
      !providedSecret ||
      providedSecret !== expectedSecret
    ) {
      this.logger.warn(
        `Cron dispatch rejected: CRON_SECRET set=${Boolean(expectedSecret)}, secret provided=${Boolean(providedSecret)}`,
      );
      throw new UnauthorizedException('Invalid or missing cron secret');
    }
    return this.notificationsService.dispatchDueWorkoutReminders();
  }
}
