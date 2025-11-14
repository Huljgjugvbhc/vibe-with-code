import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { insertChatRoomSchema, insertMessageSchema, insertChatSessionSchema } from "@shared/schema";
import { randomBytes } from "crypto";

interface ConnectedClient {
  ws: WebSocket;
  userId: string;
  chatRoomId: string;
  username: string;
}

const connectedClients = new Map<string, ConnectedClient>();

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);

  // WebSocket server for real-time chat
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url!, `http://${req.headers.host}`);
    const chatRoomId = url.searchParams.get('chatRoomId');
    const userId = url.searchParams.get('userId');
    const username = url.searchParams.get('username');

    if (!chatRoomId || !userId || !username) {
      ws.close(1000, 'Missing required parameters');
      return;
    }

    const clientId = `${userId}-${chatRoomId}`;
    connectedClients.set(clientId, { ws, userId, chatRoomId, username });

    // Update user online status
    storage.updateSessionOnlineStatus(userId, chatRoomId, true);
    broadcastUserCount(chatRoomId);

    ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data.toString());
        
        if (message.type === 'chat_message') {
          // Save message to database
          const savedMessage = await storage.createMessage({
            chatRoomId,
            userId,
            content: message.content,
          });

          // Update chat room activity
          await storage.updateChatRoomActivity(chatRoomId);

          // Broadcast message to all clients in the same chat room
          broadcastToChatRoom(chatRoomId, {
            type: 'new_message',
            message: {
              ...savedMessage,
              username,
            },
          });
        } else if (message.type === 'typing') {
          // Broadcast typing indicator
          broadcastToChatRoom(chatRoomId, {
            type: 'user_typing',
            userId,
            username,
            isTyping: message.isTyping,
          }, userId);
        } else if (message.type === 'webrtc_offer') {
          // Forward WebRTC offer to target user
          const targetClient = Array.from(connectedClients.values()).find(
            c => c.userId === message.targetUserId && c.chatRoomId === chatRoomId
          );
          if (targetClient && targetClient.ws.readyState === WebSocket.OPEN) {
            targetClient.ws.send(JSON.stringify({
              type: 'webrtc_offer',
              fromUserId: userId,
              fromUsername: username,
              offer: message.offer,
            }));
          }
        } else if (message.type === 'webrtc_answer') {
          // Forward WebRTC answer to caller
          const targetClient = Array.from(connectedClients.values()).find(
            c => c.userId === message.targetUserId && c.chatRoomId === chatRoomId
          );
          if (targetClient && targetClient.ws.readyState === WebSocket.OPEN) {
            targetClient.ws.send(JSON.stringify({
              type: 'webrtc_answer',
              fromUserId: userId,
              answer: message.answer,
            }));
          }
        } else if (message.type === 'webrtc_ice_candidate') {
          // Forward ICE candidate to target user
          const targetClient = Array.from(connectedClients.values()).find(
            c => c.userId === message.targetUserId && c.chatRoomId === chatRoomId
          );
          if (targetClient && targetClient.ws.readyState === WebSocket.OPEN) {
            targetClient.ws.send(JSON.stringify({
              type: 'webrtc_ice_candidate',
              fromUserId: userId,
              candidate: message.candidate,
            }));
          }
        } else if (message.type === 'call_ended') {
          // Broadcast call ended notification
          broadcastToChatRoom(chatRoomId, {
            type: 'call_ended',
            fromUserId: userId,
            fromUsername: username,
          }, userId);
        }
      } catch (error) {
        console.error('Error handling WebSocket message:', error);
      }
    });

    ws.on('close', async () => {
      connectedClients.delete(clientId);
      await storage.updateSessionOnlineStatus(userId, chatRoomId, false);
      broadcastUserCount(chatRoomId);
    });

    // Send chat history to the newly connected user
    sendChatHistory(ws, chatRoomId);
  });

  function broadcastToChatRoom(chatRoomId: string, message: any, excludeUserId?: string) {
    connectedClients.forEach((client) => {
      if (client.chatRoomId === chatRoomId && 
          client.ws.readyState === WebSocket.OPEN &&
          client.userId !== excludeUserId) {
        client.ws.send(JSON.stringify(message));
      }
    });
  }

  async function broadcastUserCount(chatRoomId: string) {
    const userCount = await storage.getOnlineUserCount(chatRoomId);
    broadcastToChatRoom(chatRoomId, {
      type: 'user_count_update',
      count: userCount,
    });
  }

  async function sendChatHistory(ws: WebSocket, chatRoomId: string) {
    try {
      const messages = await storage.getMessagesByChatRoom(chatRoomId);
      const sessions = await storage.getChatSessionsByChatRoom(chatRoomId);
      
      const messagesWithUsernames = messages.map(msg => {
        const session = sessions.find(s => s.userId === msg.userId);
        return {
          ...msg,
          username: session?.username || `User-${msg.userId.substring(0, 8)}`,
        };
      });

      ws.send(JSON.stringify({
        type: 'chat_history',
        messages: messagesWithUsernames,
      }));
    } catch (error) {
      console.error('Error sending chat history:', error);
    }
  }

  // REST API routes
  app.post('/api/chat-rooms', async (req, res) => {
    try {
      const linkId = randomBytes(8).toString('hex');
      const chatRoom = await storage.createChatRoom(linkId);
      res.json({ chatRoom });
    } catch (error) {
      console.error('Error creating chat room:', error);
      res.status(500).json({ message: 'Failed to create chat room' });
    }
  });

  app.get('/api/chat-rooms/:linkId', async (req, res) => {
    try {
      const { linkId } = req.params;
      const chatRoom = await storage.getChatRoomByLinkId(linkId);
      
      if (!chatRoom) {
        return res.status(404).json({ message: 'Chat room not found' });
      }

      res.json({ chatRoom });
    } catch (error) {
      console.error('Error fetching chat room:', error);
      res.status(500).json({ message: 'Failed to fetch chat room' });
    }
  });

  app.post('/api/chat-rooms/:chatRoomId/join', async (req, res) => {
    try {
      const { chatRoomId } = req.params;
      const { userId, username } = req.body;

      if (!userId || !username) {
        return res.status(400).json({ message: 'userId and username are required' });
      }

      const chatRoom = await storage.getChatRoomById(chatRoomId);
      if (!chatRoom) {
        return res.status(404).json({ message: 'Chat room not found' });
      }

      const session = await storage.createChatSession({
        chatRoomId,
        userId,
        username,
        isOnline: true,
      });

      res.json({ session });
    } catch (error) {
      console.error('Error joining chat room:', error);
      res.status(500).json({ message: 'Failed to join chat room' });
    }
  });

  app.get('/api/admin/stats', async (req, res) => {
    try {
      const stats = await storage.getAdminStats();
      res.json(stats);
    } catch (error) {
      console.error('Error fetching admin stats:', error);
      res.status(500).json({ message: 'Failed to fetch stats' });
    }
  });

  app.get('/api/chat-rooms/:chatRoomId/sessions', async (req, res) => {
    try {
      const { chatRoomId } = req.params;
      const sessions = await storage.getChatSessionsByChatRoom(chatRoomId);
      res.json({ sessions });
    } catch (error) {
      console.error('Error fetching chat sessions:', error);
      res.status(500).json({ message: 'Failed to fetch chat sessions' });
    }
  });

  app.get('/api/admin/chat-rooms', async (req, res) => {
    try {
      const chatRooms = await storage.getActiveChatRooms();
      const chatRoomsWithDetails = await Promise.all(
        chatRooms.map(async (room) => {
          const sessions = await storage.getChatSessionsByChatRoom(room.id);
          const messages = await storage.getMessagesByChatRoom(room.id);
          const onlineUsers = await storage.getOnlineUserCount(room.id);
          
          return {
            ...room,
            userCount: sessions.length,
            onlineUsers,
            messageCount: messages.length,
          };
        })
      );
      
      res.json({ chatRooms: chatRoomsWithDetails });
    } catch (error) {
      console.error('Error fetching admin chat rooms:', error);
      res.status(500).json({ message: 'Failed to fetch chat rooms' });
    }
  });

  return httpServer;
}
