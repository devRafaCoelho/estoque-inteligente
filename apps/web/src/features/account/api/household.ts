import {
  HouseholdInviteCreatedResponseSchema,
  HouseholdInviteListResponseSchema,
  HouseholdInviteRevokeResponseSchema,
  HouseholdLeaveResponseSchema,
  HouseholdMemberListResponseSchema,
  HouseholdMemberRemoveResponseSchema,
  HouseholdResponseSchema,
  MyHouseholdResponseSchema,
  type HouseholdCreateRequest,
  type HouseholdInviteAcceptRequest,
  type HouseholdInviteCreateRequest,
  type HouseholdUpdateRequest,
} from '@estoque/contracts';
import { api, seg } from '../../../shared/api-client';

const HOUSEHOLDS = '/api/households';
const householdPath = (id: string) => `${HOUSEHOLDS}/${seg(id)}`;

export const getMyHousehold = () =>
  api.get(`${HOUSEHOLDS}/me`, MyHouseholdResponseSchema);

export const createHousehold = (payload: HouseholdCreateRequest) =>
  api.post(HOUSEHOLDS, HouseholdResponseSchema, payload);

export const updateHousehold = (
  householdId: string,
  payload: HouseholdUpdateRequest,
) => api.patch(householdPath(householdId), HouseholdResponseSchema, payload);

export const listHouseholdMembers = (householdId: string) =>
  api.get(
    `${householdPath(householdId)}/members`,
    HouseholdMemberListResponseSchema,
  );

export const listHouseholdInvites = (householdId: string) =>
  api.get(
    `${householdPath(householdId)}/invites`,
    HouseholdInviteListResponseSchema,
  );

export const inviteHouseholdMember = (
  householdId: string,
  payload: HouseholdInviteCreateRequest,
) =>
  api.post(
    `${householdPath(householdId)}/invites`,
    HouseholdInviteCreatedResponseSchema,
    payload,
  );

export const revokeHouseholdInvite = (householdId: string, inviteId: string) =>
  api.delete(
    `${householdPath(householdId)}/invites/${seg(inviteId)}`,
    HouseholdInviteRevokeResponseSchema,
  );

export const removeHouseholdMember = (householdId: string, userId: string) =>
  api.delete(
    `${householdPath(householdId)}/members/${seg(userId)}`,
    HouseholdMemberRemoveResponseSchema,
  );

export const acceptHouseholdInvite = (payload: HouseholdInviteAcceptRequest) =>
  api.post(`${HOUSEHOLDS}/invites/accept`, MyHouseholdResponseSchema, payload);

export const leaveHousehold = (householdId: string) =>
  api.post(`${householdPath(householdId)}/leave`, HouseholdLeaveResponseSchema);
