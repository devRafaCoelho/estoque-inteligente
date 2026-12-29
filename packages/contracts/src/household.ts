import { z } from 'zod';
import { EmailInputSchema } from './common.js';

const name = z.string().trim().min(2).max(120);

// Entradas

export const HouseholdCreateRequestSchema = z.object({ name });
export type HouseholdCreateRequest = z.infer<
  typeof HouseholdCreateRequestSchema
>;

export const HouseholdUpdateRequestSchema = z.object({ name });
export type HouseholdUpdateRequest = z.infer<
  typeof HouseholdUpdateRequestSchema
>;

export const HouseholdInviteCreateRequestSchema = z.object({
  email: z.string().trim().max(255).pipe(EmailInputSchema),
});
export type HouseholdInviteCreateRequest = z.infer<
  typeof HouseholdInviteCreateRequestSchema
>;

export const HouseholdInviteAcceptRequestSchema = z.object({
  token: z.string().trim().min(16),
});
export type HouseholdInviteAcceptRequest = z.infer<
  typeof HouseholdInviteAcceptRequestSchema
>;

// Saídas: tolerantes com dados antigos, porque uma falha aqui vira 500.

export const HouseholdSchema = z.object({
  id: z.string(),
  name: z.string(),
  ownerUserId: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Household = z.infer<typeof HouseholdSchema>;

export const HouseholdMemberSchema = z.object({
  id: z.string(),
  householdId: z.string(),
  userId: z.string(),
  role: z.string(),
  joinedAt: z.string(),
  email: z.string().nullable(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  avatarUrl: z.string().nullable(),
});
export type HouseholdMember = z.infer<typeof HouseholdMemberSchema>;

export const HouseholdInviteSchema = z.object({
  id: z.string(),
  householdId: z.string(),
  email: z.string(),
  role: z.string(),
  expiresAt: z.string(),
  createdAt: z.string(),
});
export type HouseholdInvite = z.infer<typeof HouseholdInviteSchema>;

export const HouseholdResponseSchema = z.object({ household: HouseholdSchema });
export type HouseholdResponse = z.infer<typeof HouseholdResponseSchema>;

export const MyHouseholdResponseSchema = z.object({
  household: HouseholdSchema.nullable(),
  membership: HouseholdMemberSchema.nullable(),
});
export type MyHouseholdResponse = z.infer<typeof MyHouseholdResponseSchema>;

export const HouseholdMemberListResponseSchema = z.object({
  members: z.array(HouseholdMemberSchema),
});
export type HouseholdMemberListResponse = z.infer<
  typeof HouseholdMemberListResponseSchema
>;

export const HouseholdInviteListResponseSchema = z.object({
  invites: z.array(HouseholdInviteSchema),
});
export type HouseholdInviteListResponse = z.infer<
  typeof HouseholdInviteListResponseSchema
>;

export const HouseholdInviteCreatedResponseSchema = z.object({
  invite: HouseholdInviteSchema,
  token: z.string(),
  inviteUrl: z.string(),
  emailDelivered: z.boolean(),
  emailError: z.string().nullable(),
});
export type HouseholdInviteCreatedResponse = z.infer<
  typeof HouseholdInviteCreatedResponseSchema
>;

export const HouseholdInviteRevokeResponseSchema = z.object({
  revoked: z.literal(true),
  inviteId: z.string(),
});
export type HouseholdInviteRevokeResponse = z.infer<
  typeof HouseholdInviteRevokeResponseSchema
>;

export const HouseholdMemberRemoveResponseSchema = z.object({
  removed: z.literal(true),
  userId: z.string(),
});
export type HouseholdMemberRemoveResponse = z.infer<
  typeof HouseholdMemberRemoveResponseSchema
>;

export const HouseholdLeaveResponseSchema = z.object({
  left: z.literal(true),
  dissolved: z.boolean(),
  householdId: z.string(),
});
export type HouseholdLeaveResponse = z.infer<
  typeof HouseholdLeaveResponseSchema
>;
