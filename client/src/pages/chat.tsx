import { useState, useEffect, useRef } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { useTheme } from "@/components/theme-provider";
import { useToast } from "@/hooks/use-toast";
import { useWebSocket } from "@/hooks/use-websocket";
import { useVoiceChat } from "@/hooks/use-voice-chat";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { 
  ArrowLeft, 
  User, 
  Share, 
  LogOut, 
  Send, 
  Paperclip,
  Sun,
  Moon,
  Phone,
  PhoneOff,
  Mic,
  MicOff
} from "lucide-react";

interface Message {
  id: string;
  userId: string;
  username: string;
  content: string;
  timestamp: string;
}

interface TypingUser {
  userId: string;
  username: string;
}

export default function ChatPage() {
  const { linkId } = useParams();
  const [, setLocation] = useLocation();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageInput, setMessageInput] = useState("");
  const [userCount, setUserCount] = useState(0);
  const [typingUsers, setTypingUsers] = useState<TypingUser[]>([]);
  const [currentUserId] = useState(() => `user_${Date.now()}_${Math.random().toString(36).substring(2)}`);
  const [currentUsername] = useState(() => `User-${currentUserId.substring(5, 13)}`);
  const [onlineUsers, setOnlineUsers] = useState<Array<{ userId: string; username: string }>>([]);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout>();

  // Fetch chat room data
  const { data: chatRoomData, isLoading, error } = useQuery({
    queryKey: ["/api/chat-rooms", linkId],
    enabled: !!linkId,
  });

  const chatRoomId = chatRoomData?.chatRoom?.id;

  // WebSocket connection
  const { isConnected, sendMessage } = useWebSocket({
    chatRoomId: chatRoomId || "",
    userId: currentUserId,
    username: currentUsername,
    onMessage: (data) => {
      switch (data.type) {
        case "chat_history":
          setMessages(data.messages);
          break;
        case "new_message":
          setMessages((prev) => [...prev, data.message]);
          break;
        case "user_count_update":
          setUserCount(data.count);
          break;
        case "user_typing":
          setTypingUsers((prev) => {
            const filtered = prev.filter((user) => user.userId !== data.userId);
            if (data.isTyping) {
              return [...filtered, { userId: data.userId, username: data.username }];
            }
            return filtered;
          });
          break;
        default:
          // Handle WebRTC messages
          handleWebRTCMessage(data);
          break;
      }
    },
    onOpen: () => {
      // Join the chat room
      fetch(`/api/chat-rooms/${chatRoomId}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: currentUserId, username: currentUsername }),
      });
    },
  });

  // Voice chat
  const {
    isInCall,
    isMuted,
    isRinging,
    callPartnerUsername,
    incomingOffer,
    startCall,
    answerCall,
    endCall,
    rejectCall,
    toggleMute,
    handleWebRTCMessage,
    remoteAudioRef,
  } = useVoiceChat({
    chatRoomId: chatRoomId || "",
    userId: currentUserId,
    username: currentUsername,
    sendMessage,
    onCallEnded: () => {
      toast({
        title: "Call ended",
        description: "The voice call has ended.",
      });
    },
  });

  // Fetch online users for calling
  useEffect(() => {
    if (!chatRoomId) return;
    
    const fetchOnlineUsers = async () => {
      try {
        const response = await fetch(`/api/chat-rooms/${chatRoomId}/sessions`);
        const data = await response.json();
        
        if (data.sessions) {
          // Filter out current user and only include online users
          const otherUsers = data.sessions.filter(
            (session: any) => session.userId !== currentUserId && session.isOnline
          );
          setOnlineUsers(otherUsers.map((s: any) => ({
            userId: s.userId,
            username: s.username
          })));
        }
      } catch (error) {
        console.error("Error fetching online users:", error);
      }
    };

    fetchOnlineUsers();
    
    // Refresh every 5 seconds to keep user list updated
    const interval = setInterval(fetchOnlineUsers, 5000);
    return () => clearInterval(interval);
  }, [chatRoomId, currentUserId]);

  const handleStartCall = async () => {
    if (onlineUsers.length === 0) {
      toast({
        title: "No users available",
        description: "You need at least one other user online in the room to start a call.",
        variant: "destructive",
      });
      return;
    }

    // Call the first available online user
    const targetUser = onlineUsers[0];
    startCall(targetUser.userId, targetUser.username);
    
    toast({
      title: "Calling...",
      description: `Calling ${targetUser.username}`,
    });
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSendMessage = () => {
    if (!messageInput.trim() || !isConnected) return;

    sendMessage({
      type: "chat_message",
      content: messageInput.trim(),
    });

    setMessageInput("");
    
    // Stop typing indicator
    sendMessage({
      type: "typing",
      isTyping: false,
    });
  };

  const handleTyping = () => {
    sendMessage({
      type: "typing",
      isTyping: true,
    });

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Set new timeout to stop typing indicator
    typingTimeoutRef.current = setTimeout(() => {
      sendMessage({
        type: "typing",
        isTyping: false,
      });
    }, 1000);
  };

  const handleLeaveChat = () => {
    if (confirm("Are you sure you want to leave this chat? This will end the session for you.")) {
      setLocation("/");
    }
  };

  const handleShareChat = async () => {
    const fullLink = `${window.location.origin}/chat/${linkId}`;
    try {
      await navigator.clipboard.writeText(fullLink);
      toast({
        title: "Success",
        description: "Chat link copied to clipboard!",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to copy link to clipboard.",
        variant: "destructive",
      });
    }
  };

  const toggleTheme = () => {
    setTheme(theme === "light" ? "dark" : "light");
  };

  const formatTime = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString([], { 
      hour: "2-digit", 
      minute: "2-digit" 
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading chat room...</p>
        </div>
      </div>
    );
  }

  if (error || !chatRoomData?.chatRoom) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="p-8 text-center">
          <h2 className="text-xl font-semibold text-foreground mb-2">Chat Room Not Found</h2>
          <p className="text-muted-foreground mb-4">The chat room you're looking for doesn't exist or has expired.</p>
          <Button onClick={() => setLocation("/")} data-testid="button-back-home">
            Go Back Home
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-background theme-transition">
      {/* Chat Header */}
      <div className="bg-card border-b border-border px-4 py-3 flex items-center justify-between theme-transition">
        <div className="flex items-center space-x-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setLocation("/")}
            className="lg:hidden"
            data-testid="button-back-home"
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-accent rounded-full flex items-center justify-center">
              <User className="w-4 h-4 text-accent-foreground" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">Anonymous Chat</h3>
              <p className="text-xs text-muted-foreground" data-testid="text-user-count">
                {userCount} user{userCount !== 1 ? "s" : ""} online
              </p>
            </div>
          </div>
        </div>
        
        <div className="flex items-center space-x-2">
          {isInCall ? (
            <>
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleMute}
                data-testid="button-toggle-mute"
                className={isMuted ? "text-destructive" : ""}
              >
                {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </Button>
              <Button
                variant="destructive"
                size="icon"
                onClick={endCall}
                data-testid="button-end-call"
              >
                <PhoneOff className="w-4 h-4" />
              </Button>
            </>
          ) : (
            <Button
              variant="ghost"
              size="icon"
              onClick={handleStartCall}
              data-testid="button-start-call"
              disabled={userCount < 2}
              title={userCount < 2 ? "Need at least 2 users to start a call" : "Start voice call"}
            >
              <Phone className="w-4 h-4" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            data-testid="button-theme-toggle"
          >
            {theme === "light" ? (
              <Moon className="w-4 h-4" />
            ) : (
              <Sun className="w-4 h-4" />
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleShareChat}
            data-testid="button-share-chat"
          >
            <Share className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleLeaveChat}
            data-testid="button-leave-chat"
          >
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Chat Messages */}
      <div className="flex-1 overflow-hidden">
        <div className="h-full overflow-y-auto chat-scroll px-4 py-4 space-y-4" data-testid="container-messages">
          {/* System Message */}
          <div className="flex justify-center">
            <div className="bg-secondary/50 text-secondary-foreground text-xs px-3 py-1 rounded-full">
              Chat started • Messages will be deleted when session ends
            </div>
          </div>

          {/* Messages */}
          {messages.map((message) => {
            const isSent = message.userId === currentUserId;
            return (
              <div
                key={message.id}
                className={`flex items-start space-x-3 fade-in ${
                  isSent ? "justify-end" : ""
                }`}
                data-testid={`message-${message.id}`}
              >
                {!isSent && (
                  <div className="w-8 h-8 bg-muted rounded-full flex items-center justify-center flex-shrink-0">
                    <User className="w-4 h-4 text-muted-foreground" />
                  </div>
                )}
                <div className="flex-1 max-w-xs sm:max-w-md">
                  <div
                    className={`${
                      isSent
                        ? "bg-chat-bubble-sent text-primary-foreground rounded-tr-md ml-auto"
                        : "bg-chat-bubble text-foreground rounded-tl-md"
                    } rounded-2xl px-4 py-2 theme-transition`}
                  >
                    <p className="text-sm">{message.content}</p>
                  </div>
                  <p className={`text-xs text-muted-foreground mt-1 px-2 ${isSent ? "text-right" : ""}`}>
                    {formatTime(message.timestamp)}
                  </p>
                </div>
                {isSent && (
                  <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center flex-shrink-0">
                    <User className="w-4 h-4 text-primary-foreground" />
                  </div>
                )}
              </div>
            );
          })}

          {/* Typing Indicators */}
          {typingUsers.map((user) => (
            <div key={user.userId} className="flex items-start space-x-3 fade-in">
              <div className="w-8 h-8 bg-muted rounded-full flex items-center justify-center flex-shrink-0">
                <User className="w-4 h-4 text-muted-foreground" />
              </div>
              <div className="bg-chat-bubble text-foreground rounded-2xl rounded-tl-md px-4 py-2 theme-transition">
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "0.1s" }}></div>
                  <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "0.2s" }}></div>
                </div>
              </div>
            </div>
          ))}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Chat Input */}
      <div className="bg-card border-t border-border px-4 py-4 theme-transition">
        <div className="flex items-center space-x-3">
          <Button variant="ghost" size="icon" disabled>
            <Paperclip className="w-4 h-4 text-muted-foreground" />
          </Button>
          <div className="flex-1 relative">
            <Input
              value={messageInput}
              onChange={(e) => {
                setMessageInput(e.target.value);
                handleTyping();
              }}
              onKeyPress={(e) => e.key === "Enter" && handleSendMessage()}
              placeholder="Type a message..."
              className="w-full bg-input border border-border rounded-xl px-4 py-3 pr-12 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring theme-transition"
              disabled={!isConnected}
              data-testid="input-message"
            />
            <Button
              onClick={handleSendMessage}
              disabled={!messageInput.trim() || !isConnected}
              className="absolute right-2 top-1/2 transform -translate-y-1/2 p-2 hover:bg-secondary rounded-lg theme-transition"
              size="icon"
              variant="ghost"
              data-testid="button-send-message"
            >
              <Send className="w-4 h-4 text-muted-foreground" />
            </Button>
          </div>
        </div>
      </div>

      {/* Voice call status */}
      {isInCall && (
        <div className="fixed top-20 left-1/2 transform -translate-x-1/2 bg-card border border-border rounded-lg px-4 py-2 shadow-lg z-50 theme-transition">
          <div className="flex items-center space-x-2">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
            <span className="text-sm text-foreground">
              {isRinging ? "Calling..." : `In call with ${callPartnerUsername || "User"}`}
            </span>
          </div>
        </div>
      )}

      {/* Hidden audio element for remote stream */}
      <audio ref={remoteAudioRef} autoPlay playsInline data-testid="audio-remote-stream" />

      {/* Incoming call dialog */}
      <AlertDialog open={!!incomingOffer} onOpenChange={rejectCall}>
        <AlertDialogContent data-testid="dialog-incoming-call">
          <AlertDialogHeader>
            <AlertDialogTitle>Incoming Voice Call</AlertDialogTitle>
            <AlertDialogDescription>
              {incomingOffer?.fromUsername || "A user"} is calling you. Do you want to answer?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={rejectCall} data-testid="button-reject-call">
              Decline
            </AlertDialogCancel>
            <AlertDialogAction onClick={answerCall} data-testid="button-accept-call">
              Answer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
