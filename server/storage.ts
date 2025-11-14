import { 
  chatRooms, 
  messages, 
  chatSessions,
  type ChatRoom, 
  type Message, 
  type ChatSession,
  type InsertChatRoom, 
  type InsertMessage, 
  type InsertChatSession,
  type User,
  type InsertUser
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, sql } from "drizzle-orm";
import { randomUUID } from "crypto";

export interface IStorage {
  // User methods
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Chat room methods
  createChatRoom(linkId: string): Promise<ChatRoom>;
  getChatRoomByLinkId(linkId: string): Promise<ChatRoom | undefined>;
  getChatRoomById(id: string): Promise<ChatRoom | undefined>;
  updateChatRoomActivity(id: string): Promise<void>;
  getActiveChatRooms(): Promise<ChatRoom[]>;
  deactivateChatRoom(id: string): Promise<void>;
  
  // Message methods
  createMessage(message: InsertMessage): Promise<Message>;
  getMessagesByChatRoom(chatRoomId: string): Promise<Message[]>;
  
  // Session methods
  createChatSession(session: InsertChatSession): Promise<ChatSession>;
  getChatSessionsByChatRoom(chatRoomId: string): Promise<ChatSession[]>;
  updateSessionOnlineStatus(userId: string, chatRoomId: string, isOnline: boolean): Promise<void>;
  getOnlineUserCount(chatRoomId: string): Promise<number>;
  
  // Admin methods
  getAdminStats(): Promise<{
    activeChats: number;
    totalUsers: number;
    messagesCount: number;
  }>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    // For this app, users are temporary and identified by session
    return { id, username: `User-${id.substring(0, 8)}` };
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    // For this app, users are temporary
    return undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    return { ...insertUser, id };
  }

  async createChatRoom(linkId: string): Promise<ChatRoom> {
    const [chatRoom] = await db
      .insert(chatRooms)
      .values({ linkId })
      .returning();
    return chatRoom;
  }

  async getChatRoomByLinkId(linkId: string): Promise<ChatRoom | undefined> {
    const [chatRoom] = await db
      .select()
      .from(chatRooms)
      .where(and(eq(chatRooms.linkId, linkId), eq(chatRooms.isActive, true)));
    return chatRoom || undefined;
  }

  async getChatRoomById(id: string): Promise<ChatRoom | undefined> {
    const [chatRoom] = await db
      .select()
      .from(chatRooms)
      .where(eq(chatRooms.id, id));
    return chatRoom || undefined;
  }

  async updateChatRoomActivity(id: string): Promise<void> {
    await db
      .update(chatRooms)
      .set({ lastActivity: sql`NOW()` })
      .where(eq(chatRooms.id, id));
  }

  async getActiveChatRooms(): Promise<ChatRoom[]> {
    return await db
      .select()
      .from(chatRooms)
      .where(eq(chatRooms.isActive, true))
      .orderBy(desc(chatRooms.lastActivity));
  }

  async deactivateChatRoom(id: string): Promise<void> {
    await db
      .update(chatRooms)
      .set({ isActive: false })
      .where(eq(chatRooms.id, id));
  }

  async createMessage(message: InsertMessage): Promise<Message> {
    const [newMessage] = await db
      .insert(messages)
      .values(message)
      .returning();
    return newMessage;
  }

  async getMessagesByChatRoom(chatRoomId: string): Promise<Message[]> {
    return await db
      .select()
      .from(messages)
      .where(eq(messages.chatRoomId, chatRoomId))
      .orderBy(messages.timestamp);
  }

  async createChatSession(session: InsertChatSession): Promise<ChatSession> {
    const [newSession] = await db
      .insert(chatSessions)
      .values(session)
      .returning();
    return newSession;
  }

  async getChatSessionsByChatRoom(chatRoomId: string): Promise<ChatSession[]> {
    return await db
      .select()
      .from(chatSessions)
      .where(eq(chatSessions.chatRoomId, chatRoomId));
  }

  async updateSessionOnlineStatus(userId: string, chatRoomId: string, isOnline: boolean): Promise<void> {
    await db
      .update(chatSessions)
      .set({ isOnline })
      .where(and(
        eq(chatSessions.userId, userId),
        eq(chatSessions.chatRoomId, chatRoomId)
      ));
  }

  async getOnlineUserCount(chatRoomId: string): Promise<number> {
    const [result] = await db
      .select({ count: sql<number>`count(*)` })
      .from(chatSessions)
      .where(and(
        eq(chatSessions.chatRoomId, chatRoomId),
        eq(chatSessions.isOnline, true)
      ));
    return result.count;
  }

  async getAdminStats(): Promise<{ activeChats: number; totalUsers: number; messagesCount: number; }> {
    const [activeChatsResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(chatRooms)
      .where(eq(chatRooms.isActive, true));

    const [totalUsersResult] = await db
      .select({ count: sql<number>`count(distinct user_id)` })
      .from(chatSessions);

    const [messagesResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(messages)
      .where(sql`timestamp >= current_date`);

    return {
      activeChats: activeChatsResult.count,
      totalUsers: totalUsersResult.count,
      messagesCount: messagesResult.count,
    };
  }
}

export class MemoryStorage implements IStorage {
  private chatRooms = new Map<string, ChatRoom>();
  private chatRoomsByLinkId = new Map<string, ChatRoom>();
  private messages = new Map<string, Message[]>();
  private sessions = new Map<string, ChatSession[]>();

  async getUser(id: string): Promise<User | undefined> {
    return { id, username: `User-${id.substring(0, 8)}` };
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    return { ...insertUser, id };
  }

  async createChatRoom(linkId: string): Promise<ChatRoom> {
    const chatRoom: ChatRoom = {
      id: randomUUID(),
      linkId,
      createdAt: new Date(),
      lastActivity: new Date(),
      isActive: true,
    };
    this.chatRooms.set(chatRoom.id, chatRoom);
    this.chatRoomsByLinkId.set(linkId, chatRoom);
    return chatRoom;
  }

  async getChatRoomByLinkId(linkId: string): Promise<ChatRoom | undefined> {
    const chatRoom = this.chatRoomsByLinkId.get(linkId);
    return chatRoom?.isActive ? chatRoom : undefined;
  }

  async getChatRoomById(id: string): Promise<ChatRoom | undefined> {
    return this.chatRooms.get(id);
  }

  async updateChatRoomActivity(id: string): Promise<void> {
    const chatRoom = this.chatRooms.get(id);
    if (chatRoom) {
      chatRoom.lastActivity = new Date();
    }
  }

  async getActiveChatRooms(): Promise<ChatRoom[]> {
    return Array.from(this.chatRooms.values())
      .filter(room => room.isActive)
      .sort((a, b) => b.lastActivity.getTime() - a.lastActivity.getTime());
  }

  async deactivateChatRoom(id: string): Promise<void> {
    const chatRoom = this.chatRooms.get(id);
    if (chatRoom) {
      chatRoom.isActive = false;
    }
  }

  async createMessage(message: InsertMessage): Promise<Message> {
    const newMessage: Message = {
      id: randomUUID(),
      ...message,
      timestamp: new Date(),
    };
    
    const roomMessages = this.messages.get(message.chatRoomId) || [];
    roomMessages.push(newMessage);
    this.messages.set(message.chatRoomId, roomMessages);
    
    return newMessage;
  }

  async getMessagesByChatRoom(chatRoomId: string): Promise<Message[]> {
    return this.messages.get(chatRoomId) || [];
  }

  async createChatSession(session: InsertChatSession): Promise<ChatSession> {
    const newSession: ChatSession = {
      id: randomUUID(),
      ...session,
      joinedAt: new Date(),
      isOnline: session.isOnline ?? true,
    };
    
    const roomSessions = this.sessions.get(session.chatRoomId) || [];
    roomSessions.push(newSession);
    this.sessions.set(session.chatRoomId, roomSessions);
    
    return newSession;
  }

  async getChatSessionsByChatRoom(chatRoomId: string): Promise<ChatSession[]> {
    return this.sessions.get(chatRoomId) || [];
  }

  async updateSessionOnlineStatus(userId: string, chatRoomId: string, isOnline: boolean): Promise<void> {
    const roomSessions = this.sessions.get(chatRoomId) || [];
    const session = roomSessions.find(s => s.userId === userId);
    if (session) {
      session.isOnline = isOnline;
    }
  }

  async getOnlineUserCount(chatRoomId: string): Promise<number> {
    const roomSessions = this.sessions.get(chatRoomId) || [];
    return roomSessions.filter(s => s.isOnline).length;
  }

  async getAdminStats(): Promise<{ activeChats: number; totalUsers: number; messagesCount: number; }> {
    const activeChats = Array.from(this.chatRooms.values()).filter(room => room.isActive).length;
    const totalUsers = new Set(
      Array.from(this.sessions.values()).flat().map(s => s.userId)
    ).size;
    const messagesCount = Array.from(this.messages.values())
      .flat()
      .filter(msg => msg.timestamp >= new Date(new Date().setHours(0, 0, 0, 0)))
      .length;

    return { activeChats, totalUsers, messagesCount };
  }
}

export const storage = new MemoryStorage();
