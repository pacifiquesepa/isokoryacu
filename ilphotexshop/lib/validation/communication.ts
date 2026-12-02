import { z } from "zod";

export const conversationTypeSchema = z.enum(["customer", "merchant", "staff"]);
export const supportTicketStatusSchema = z.enum([
  "open",
  "in_progress",
  "resolved",
  "closed",
]);
export const supportTicketPrioritySchema = z.enum([
  "low",
  "normal",
  "high",
  "urgent",
]);
export const announcementAudienceSchema = z.enum([
  "all_users",
  "merchants",
  "customers",
  "admins",
  "specific_users",
]);

export const createConversationSchema = z.object({
  subject: z.string().trim().min(3).max(200),
  type: conversationTypeSchema,
  participantEmails: z.array(z.string().trim().email().max(254)).max(20).default([]),
}).strict();

export const addConversationMessageSchema = z.object({
  body: z.string().trim().min(1).max(4000),
}).strict();

export const createSupportTicketSchema = z.object({
  subject: z.string().trim().min(3).max(200),
  description: z.string().trim().min(3).max(4000),
  category: z.string().trim().min(2).max(100),
  priority: supportTicketPrioritySchema,
}).strict();

export const publicSupportTicketSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().max(254).optional(),
  phone: z.string().trim().max(32).optional(),
  category: z.enum([
    "Order",
    "Payment",
    "Product",
    "Merchant",
    "Account",
    "General",
    "System suggestion",
    "Product suggestion",
  ]),
  productName: z.string().trim().min(2).max(160).optional(),
  subject: z.string().trim().min(3).max(200),
  message: z.string().trim().min(3).max(4000),
}).strict().refine((value) => {
  const isSuggestion =
    value.category === "System suggestion" ||
    value.category === "Product suggestion";
  return isSuggestion || (Boolean(value.name) && Boolean(value.email || value.phone));
}, {
  message: "Provide your name and at least one email address or phone number",
  path: ["contact"],
}).refine(
  (value) => value.category !== "Product suggestion" || Boolean(value.productName),
  {
    message: "Provide a product name or idea",
    path: ["productName"],
  },
).refine(
  (value) =>
    (value.category !== "System suggestion" &&
      value.category !== "Product suggestion") ||
    value.message.length >= 10,
  {
    message: "Suggestions must contain at least 10 characters",
    path: ["message"],
  },
);

export const updateSupportTicketSchema = z.object({
  status: supportTicketStatusSchema,
  assignedToEmail: z.string().trim().email().max(254).optional(),
}).strict();

export const createEmailCampaignSchema = z.object({
  subject: z.string().trim().min(3).max(200),
  content: z.string().trim().min(3).max(4000),
  audience: announcementAudienceSchema,
  scheduledAt: z.string().datetime({ offset: true }).optional(),
}).strict();

export const createSmsCampaignSchema = z.object({
  name: z.string().trim().min(3).max(160),
  message: z.string().trim().min(3).max(1600),
  audience: announcementAudienceSchema,
  scheduledAt: z.string().datetime({ offset: true }).optional(),
}).strict();
