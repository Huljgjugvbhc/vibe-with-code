import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useTheme } from "@/components/theme-provider";
import { 
  ArrowLeft, 
  MessageCircle, 
  Users, 
  Mail, 
  Server,
  Sun,
  Moon,
  TrendingUp,
  Check,
  Eye
} from "lucide-react";

interface AdminStats {
  activeChats: number;
  totalUsers: number;
  messagesCount: number;
}

interface ChatRoomDetail {
  id: string;
  linkId: string;
  createdAt: string;
  lastActivity: string;
  isActive: boolean;
  userCount: number;
  onlineUsers: number;
  messageCount: number;
}

export default function AdminPage() {
  const { theme, setTheme } = useTheme();

  const { data: stats, isLoading: statsLoading } = useQuery<AdminStats>({
    queryKey: ["/api/admin/stats"],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  const { data: chatRoomsData, isLoading: roomsLoading } = useQuery<{ chatRooms: ChatRoomDetail[] }>({
    queryKey: ["/api/admin/chat-rooms"],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  const toggleTheme = () => {
    setTheme(theme === "light" ? "dark" : "light");
  };

  const formatTimeAgo = (dateString: string) => {
    const now = new Date();
    const date = new Date(dateString);
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));
    
    if (diffInMinutes < 1) return "Just now";
    if (diffInMinutes < 60) return `${diffInMinutes} min ago`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)} hours ago`;
    return `${Math.floor(diffInMinutes / 1440)} days ago`;
  };

  return (
    <div className="min-h-screen bg-background theme-transition">
      {/* Navigation */}
      <nav className="bg-card border-b border-border theme-transition">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <MessageCircle className="w-4 h-4 text-primary-foreground" />
              </div>
              <h1 className="text-xl font-bold text-foreground">ChatLink Admin</h1>
            </div>
            
            <div className="flex items-center space-x-4">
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
              <Link href="/">
                <Button variant="outline" data-testid="button-back-home">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back to Home
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-foreground">Admin Dashboard</h2>
          <p className="text-muted-foreground mt-1">Monitor active chat sessions and system status</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card className="theme-transition">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Active Chats</p>
                  <p className="text-2xl font-bold text-foreground" data-testid="stat-active-chats">
                    {statsLoading ? "..." : stats?.activeChats || 0}
                  </p>
                </div>
                <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center">
                  <MessageCircle className="w-6 h-6 text-primary" />
                </div>
              </div>
              <p className="text-xs text-accent mt-2 flex items-center">
                <TrendingUp className="w-3 h-3 mr-1" />
                Live monitoring
              </p>
            </CardContent>
          </Card>

          <Card className="theme-transition">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Total Users</p>
                  <p className="text-2xl font-bold text-foreground" data-testid="stat-total-users">
                    {statsLoading ? "..." : stats?.totalUsers || 0}
                  </p>
                </div>
                <div className="w-12 h-12 bg-accent/10 rounded-lg flex items-center justify-center">
                  <Users className="w-6 h-6 text-accent" />
                </div>
              </div>
              <p className="text-xs text-accent mt-2 flex items-center">
                <TrendingUp className="w-3 h-3 mr-1" />
                All time
              </p>
            </CardContent>
          </Card>

          <Card className="theme-transition">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Messages Today</p>
                  <p className="text-2xl font-bold text-foreground" data-testid="stat-messages-count">
                    {statsLoading ? "..." : stats?.messagesCount || 0}
                  </p>
                </div>
                <div className="w-12 h-12 bg-secondary/50 rounded-lg flex items-center justify-center">
                  <Mail className="w-6 h-6 text-secondary-foreground" />
                </div>
              </div>
              <p className="text-xs text-accent mt-2 flex items-center">
                <TrendingUp className="w-3 h-3 mr-1" />
                Today's activity
              </p>
            </CardContent>
          </Card>

          <Card className="theme-transition">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Server Uptime</p>
                  <p className="text-2xl font-bold text-foreground">99.9%</p>
                </div>
                <div className="w-12 h-12 bg-accent/10 rounded-lg flex items-center justify-center">
                  <Server className="w-6 h-6 text-accent" />
                </div>
              </div>
              <p className="text-xs text-accent mt-2 flex items-center">
                <Check className="w-3 h-3 mr-1" />
                All systems operational
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Active Chats Table */}
        <Card className="theme-transition overflow-hidden">
          <CardHeader className="px-6 py-4 border-b border-border">
            <CardTitle className="text-lg font-semibold text-foreground">Active Chat Sessions</CardTitle>
            <p className="text-sm text-muted-foreground">Real-time monitoring of ongoing conversations</p>
          </CardHeader>
          <CardContent className="p-0">
            {roomsLoading ? (
              <div className="p-8 text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
                <p className="text-muted-foreground">Loading chat sessions...</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-secondary/50">
                    <tr>
                      <th className="text-left py-3 px-6 text-sm font-medium text-secondary-foreground">Chat ID</th>
                      <th className="text-left py-3 px-6 text-sm font-medium text-secondary-foreground">Users</th>
                      <th className="text-left py-3 px-6 text-sm font-medium text-secondary-foreground">Messages</th>
                      <th className="text-left py-3 px-6 text-sm font-medium text-secondary-foreground">Started</th>
                      <th className="text-left py-3 px-6 text-sm font-medium text-secondary-foreground">Status</th>
                      <th className="text-left py-3 px-6 text-sm font-medium text-secondary-foreground">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {chatRoomsData?.chatRooms?.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-muted-foreground">
                          No active chat sessions
                        </td>
                      </tr>
                    ) : (
                      chatRoomsData?.chatRooms?.map((chat) => (
                        <tr 
                          key={chat.id} 
                          className="hover:bg-secondary/30 theme-transition"
                          data-testid={`chat-row-${chat.linkId}`}
                        >
                          <td className="py-4 px-6">
                            <code className="text-sm bg-secondary text-secondary-foreground px-2 py-1 rounded">
                              {chat.linkId}
                            </code>
                          </td>
                          <td className="py-4 px-6">
                            <div className="flex items-center space-x-2">
                              <div className="flex -space-x-1">
                                {Array.from({ length: Math.min(chat.onlineUsers, 3) }).map((_, i) => (
                                  <div 
                                    key={i}
                                    className="w-6 h-6 bg-primary rounded-full border-2 border-background"
                                  />
                                ))}
                                {chat.onlineUsers > 3 && (
                                  <div className="w-6 h-6 bg-muted rounded-full border-2 border-background flex items-center justify-center">
                                    <span className="text-xs text-muted-foreground">
                                      +{chat.onlineUsers - 3}
                                    </span>
                                  </div>
                                )}
                              </div>
                              <span className="text-sm text-foreground">
                                {chat.onlineUsers} online
                              </span>
                            </div>
                          </td>
                          <td className="py-4 px-6">
                            <span className="text-sm text-foreground">{chat.messageCount}</span>
                          </td>
                          <td className="py-4 px-6">
                            <span className="text-sm text-muted-foreground">
                              {formatTimeAgo(chat.createdAt)}
                            </span>
                          </td>
                          <td className="py-4 px-6">
                            <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-accent/10 text-accent">
                              <div className="w-1.5 h-1.5 bg-accent rounded-full mr-1"></div>
                              Active
                            </span>
                          </td>
                          <td className="py-4 px-6">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-muted-foreground hover:text-foreground"
                              data-testid={`button-view-chat-${chat.linkId}`}
                            >
                              <Eye className="w-4 h-4" />
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
