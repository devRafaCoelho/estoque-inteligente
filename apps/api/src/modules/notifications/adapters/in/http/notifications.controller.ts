import {
  NotificationListQuerySchema,
  NotificationListResponseSchema,
  NotificationReadAllResponseSchema,
  NotificationResponseSchema,
  NotificationUnreadCountResponseSchema,
  PushConfigResponseSchema,
  PushDeviceRequestSchema,
  PushSubscribeRequestSchema,
  PushUnsubscribeRequestSchema,
  type Notification as NotificationDto,
  type NotificationListQuery,
  type NotificationListResponse,
  type NotificationReadAllResponse,
  type NotificationResponse,
  type NotificationUnreadCountResponse,
  type PushConfigResponse,
  type PushDeviceRequest,
  type PushSubscribeRequest,
  type PushUnsubscribeRequest,
} from '@estoque/contracts';
import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../../../../shared/auth/auth.decorators.js';
import { ContractResponse } from '../../../../../shared/openapi/openapi.js';
import {
  CountUnread,
  ListNotifications,
  MarkAllNotificationsRead,
  MarkNotificationRead,
} from '../../../application/use-cases/inbox.js';
import { ManagePushSubscriptions } from '../../../application/use-cases/push-subscriptions.js';
import type { Notification } from '../../../domain/notification.js';

const toDto = (n: Notification): NotificationDto => ({
  id: n.id,
  type: n.type,
  title: n.title,
  body: n.body,
  productId: n.productId,
  payload: { ...n.payload },
  readAt: n.readAt?.toISOString() ?? null,
  createdAt: n.createdAt.toISOString(),
  unread: n.readAt === null,
});

@ApiTags('notifications')
@ApiBearerAuth()
@Controller('api/notifications')
export class NotificationsController {
  constructor(
    private readonly listNotifications: ListNotifications,
    private readonly countUnread: CountUnread,
    private readonly markRead: MarkNotificationRead,
    private readonly markAllRead: MarkAllNotificationsRead,
    private readonly push: ManagePushSubscriptions,
  ) {}

  @Get()
  @ContractResponse(NotificationListResponseSchema)
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query({ schema: NotificationListQuerySchema })
    query: NotificationListQuery,
  ): Promise<NotificationListResponse> {
    const page = await this.listNotifications.execute(user.id, query);
    return { ...page, notifications: page.notifications.map(toDto) };
  }

  @Get('unread-count')
  @ContractResponse(NotificationUnreadCountResponseSchema)
  async unreadCount(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<NotificationUnreadCountResponse> {
    return { unreadCount: await this.countUnread.execute(user.id) };
  }

  @Post('read-all')
  @HttpCode(200)
  @ContractResponse(NotificationReadAllResponseSchema)
  async readAll(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<NotificationReadAllResponse> {
    return { updated: await this.markAllRead.execute(user.id), unreadCount: 0 };
  }

  @Get('push/config')
  @ContractResponse(PushConfigResponseSchema)
  pushConfig(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PushConfigResponse> {
    return this.push.config(user.id);
  }

  @Post('push/subscribe')
  @HttpCode(200)
  @ContractResponse(PushConfigResponseSchema)
  subscribe(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: PushSubscribeRequestSchema }) body: PushSubscribeRequest,
    @Headers('user-agent') userAgent?: string,
  ): Promise<PushConfigResponse> {
    return this.push.subscribe(
      user.id,
      { endpoint: body.endpoint, ...body.keys },
      userAgent || null,
    );
  }

  @Post('push/unsubscribe')
  @HttpCode(200)
  @ContractResponse(PushConfigResponseSchema)
  unsubscribe(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: PushUnsubscribeRequestSchema })
    body: PushUnsubscribeRequest,
  ): Promise<PushConfigResponse> {
    return this.push.unsubscribe(user.id, body.endpoint);
  }

  @Post('push/devices')
  @HttpCode(200)
  @ContractResponse(PushConfigResponseSchema)
  registerDevice(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: PushDeviceRequestSchema }) body: PushDeviceRequest,
  ): Promise<PushConfigResponse> {
    return this.push.registerDevice(user.id, body.token);
  }

  @Post('push/devices/remove')
  @HttpCode(200)
  @ContractResponse(PushConfigResponseSchema)
  removeDevice(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: PushDeviceRequestSchema }) body: PushDeviceRequest,
  ): Promise<PushConfigResponse> {
    return this.push.removeDevice(user.id, body.token);
  }

  @Post(':id/read')
  @HttpCode(200)
  @ContractResponse(NotificationResponseSchema)
  async read(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<NotificationResponse> {
    return { notification: toDto(await this.markRead.execute(user.id, id)) };
  }
}
