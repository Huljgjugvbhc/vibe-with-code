import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { useTheme } from "@/components/theme-provider";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { MessageCircle, Plus, Copy, Clock, Zap, Link as LinkIcon, Sun, Moon, Settings } from "lucide-react";

export default function HomePage() {
  const [, setLocation] = useLocation();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const [generatedLink, setGeneratedLink] = useState<string>("");
  const [joinInput, setJoinInput] = useState<string>("");

  const generateLinkMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/chat-rooms");
      return response.json();
    },
    onSuccess: (data) => {
      const fullLink = `${window.location.origin}/chat/${data.chatRoom.linkId}`;
      setGeneratedLink(fullLink);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to generate chat link. Please try again.",
        variant: "destructive",
      });
    },
  });

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(generatedLink);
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

  const handleJoinChat = () => {
    const linkId = extractLinkId(joinInput);
    if (linkId) {
      setLocation(`/chat/${linkId}`);
    } else {
      toast({
        title: "Error",
        description: "Please enter a valid chat link or ID.",
        variant: "destructive",
      });
    }
  };

  const extractLinkId = (input: string): string | null => {
    if (!input.trim()) return null;
    
    // Extract from full URL
    const urlMatch = input.match(/\/chat\/([a-zA-Z0-9]+)/);
    if (urlMatch) return urlMatch[1];
    
    // Check if it's just the ID
    if (/^[a-zA-Z0-9]+$/.test(input.trim())) {
      return input.trim();
    }
    
    return null;
  };

  const toggleTheme = () => {
    setTheme(theme === "light" ? "dark" : "light");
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
              <h1 className="text-xl font-bold text-foreground">ChatLink</h1>
            </div>
            
            <div className="flex items-center space-x-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleTheme}
                data-testid="button-theme-toggle"
                className="theme-transition"
              >
                {theme === "light" ? (
                  <Moon className="w-4 h-4" />
                ) : (
                  <Sun className="w-4 h-4" />
                )}
              </Button>
              <Link href="/admin">
                <Button
                  variant="ghost"
                  className="text-muted-foreground hover:text-foreground theme-transition"
                  data-testid="link-admin"
                >
                  <Settings className="w-4 h-4 mr-2" />
                  Admin
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="text-center mb-12">
          <h2 className="text-4xl font-bold text-foreground mb-4">
            Create Temporary Chat Rooms
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Generate unique shareable links for private conversations. Messages are automatically deleted when the session ends.
          </p>
        </div>

        <Card className="mb-12 theme-transition">
          <CardContent className="p-8">
            <div className="flex flex-col items-center space-y-6">
              <Button
                onClick={() => generateLinkMutation.mutate()}
                disabled={generateLinkMutation.isPending}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold py-4 px-8 rounded-xl transition-colors flex items-center space-x-3"
                data-testid="button-generate-link"
              >
                <Plus className="w-5 h-5" />
                <span>
                  {generateLinkMutation.isPending ? "Generating..." : "Generate New Chat Link"}
                </span>
              </Button>

              {generatedLink && (
                <div className="w-full max-w-lg fade-in" data-testid="container-generated-link">
                  <Card className="bg-secondary theme-transition">
                    <CardContent className="p-4">
                      <label className="block text-sm font-medium text-secondary-foreground mb-2">
                        Your Chat Link:
                      </label>
                      <div className="flex items-center space-x-2">
                        <Input
                          value={generatedLink}
                          readOnly
                          className="flex-1 bg-background border border-border text-foreground theme-transition"
                          data-testid="input-generated-link"
                        />
                        <Button
                          onClick={copyToClipboard}
                          className="bg-accent hover:bg-accent/90 text-accent-foreground"
                          data-testid="button-copy-link"
                        >
                          <Copy className="w-4 h-4" />
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground mt-2">
                        Share this link with someone to start chatting. The chat will be deleted after 24 hours of inactivity.
                      </p>
                    </CardContent>
                  </Card>
                </div>
              )}

              <div className="text-center w-full max-w-md">
                <p className="text-sm text-muted-foreground mb-4">Or join an existing chat:</p>
                <div className="flex items-center space-x-2">
                  <Input
                    value={joinInput}
                    onChange={(e) => setJoinInput(e.target.value)}
                    placeholder="Paste chat link or ID here..."
                    className="flex-1 bg-input border border-border text-foreground placeholder:text-muted-foreground theme-transition"
                    onKeyPress={(e) => e.key === "Enter" && handleJoinChat()}
                    data-testid="input-join-chat"
                  />
                  <Button
                    onClick={handleJoinChat}
                    className="bg-primary hover:bg-primary/90 text-primary-foreground"
                    data-testid="button-join-chat"
                  >
                    Join
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Features Grid */}
        <div className="grid md:grid-cols-3 gap-6">
          <Card className="theme-transition">
            <CardContent className="p-6">
              <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                <LinkIcon className="w-6 h-6 text-primary" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">Shareable Links</h3>
              <p className="text-muted-foreground text-sm">
                Generate unique links that can be shared with anyone for instant private conversations.
              </p>
            </CardContent>
          </Card>

          <Card className="theme-transition">
            <CardContent className="p-6">
              <div className="w-12 h-12 bg-accent/10 rounded-lg flex items-center justify-center mb-4">
                <Clock className="w-6 h-6 text-accent" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">Temporary Chats</h3>
              <p className="text-muted-foreground text-sm">
                Messages are automatically deleted when sessions end, ensuring privacy and security.
              </p>
            </CardContent>
          </Card>

          <Card className="theme-transition">
            <CardContent className="p-6">
              <div className="w-12 h-12 bg-secondary/50 rounded-lg flex items-center justify-center mb-4">
                <Zap className="w-6 h-6 text-secondary-foreground" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">Real-time</h3>
              <p className="text-muted-foreground text-sm">
                Instant messaging with real-time delivery and typing indicators for seamless communication.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
