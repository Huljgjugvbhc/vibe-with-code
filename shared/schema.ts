import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const chatRooms = pgTable("chat_rooms", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  linkId: varchar("link_id").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  lastActivity: timestamp("last_activity").defaultNow().notNull(),
  isActive: boolean("is_active").default(true).notNull(),
});

export const messages = pgTable("messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  chatRoomId: varchar("chat_room_id").references(() => chatRooms.id, { onDelete: "cascade" }).notNull(),
  userId: varchar("user_id").notNull(),
  content: text("content").notNull(),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
});

export const chatSessions = pgTable("chat_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  chatRoomId: varchar("chat_room_id").references(() => chatRooms.id, { onDelete: "cascade" }).notNull(),
  userId: varchar("user_id").notNull(),
  username: varchar("username").notNull(),
  joinedAt: timestamp("joined_at").defaultNow().notNull(),
  isOnline: boolean("is_online").default(true).notNull(),
});

export const chatRoomsRelations = relations(chatRooms, ({ many }) => ({
  messages: many(messages),
  sessions: many(chatSessions),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  chatRoom: one(chatRooms, {
    fields: [messages.chatRoomId],
    references: [chatRooms.id],
  }),
}));

export const chatSessionsRelations = relations(chatSessions, ({ one }) => ({
  chatRoom: one(chatRooms, {
    fields: [chatSessions.chatRoomId],
    references: [chatRooms.id],
  }),
}));

export const insertChatRoomSchema = createInsertSchema(chatRooms).omit({
  id: true,
  createdAt: true,
  lastActivity: true,
});

export const insertMessageSchema = createInsertSchema(messages).omit({
  id: true,
  timestamp: true,
});

export const insertChatSessionSchema = createInsertSchema(chatSessions).omit({
  id: true,
  joinedAt: true,
});

export type InsertChatRoom = z.infer<typeof insertChatRoomSchema>;
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type InsertChatSession = z.infer<typeof insertChatSessionSchema>;

export type ChatRoom = typeof chatRooms.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type ChatSession = typeof chatSessions.$inferSelect;

export type User = {
  id: string;
  username: string;
};

export type InsertUser = Omit<User, "id">;
